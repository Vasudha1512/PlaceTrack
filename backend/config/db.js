import mongoose from 'mongoose';
import {
  DEMO_DB_NAME,
  extractMongoDatabaseName,
  resolveConnectionDbName,
  setDemoConnection,
  getDemoConnection
} from './dbContext.js';

/**
 * Helper to sanitize MongoDB URI for safe logging without exposing credentials
 * @param {string} uri 
 * @returns {string} Sanitized URI
 */
const sanitizeMongoUri = (uri) => {
  if (!uri) return '';
  return uri.replace(/\/\/(.*?)@/, '//***:***@');
};

/**
 * Connect to primary MongoDB database and optional isolated secondary demo database.
 * Safely preserves primary MONGODB_URI isolation without ever swapping global connections.
 */
export const connectDB = async () => {
  const isProd = process.env.NODE_ENV === 'production';
  const isDemo = process.env.DEMO_MODE === 'true';

  if (isProd && isDemo) {
    throw new Error('FATAL: DEMO_MODE cannot be enabled in a production environment.');
  }

  const defaultDemoUri = `mongodb://127.0.0.1:27017/${DEMO_DB_NAME}`;
  const mongoUri = isDemo ? (process.env.DEMO_MONGODB_URI || defaultDemoUri) : process.env.MONGODB_URI;

  if (!mongoUri) {
    console.warn('⚠️  MONGODB_URI environment variable is not defined.');
    console.warn('⚠️  Database connection skipped. Please configure your backend/.env file.');
    return null;
  }

  if (isDemo) {
    console.log('🌟 [DEMO SHOWCASE MODE] Isolated demonstration environment active.');
  }

  let primaryConn = null;
  try {
    primaryConn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000 // 5-second timeout to avoid indefinite hanging
    });

    console.log(`✅ MongoDB Connected: ${primaryConn.connection.host}:${primaryConn.connection.port || 'default'} (Database: ${primaryConn.connection.name})`);

    // Attach event listeners for connection monitoring
    mongoose.connection.on('error', (err) => {
      console.error(`❌ MongoDB connection error: ${err.message}`);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('⚠️  MongoDB disconnected. Attempting to reconnect...');
    });
  } catch (error) {
    const safeTarget = sanitizeMongoUri(mongoUri);
    console.error(`❌ MongoDB Connection Error (${safeTarget}): ${error.message}`);
    // Non-fatal on startup to allow server and health diagnostics to remain reachable
    return null;
  }

  // Optionally initialize isolated secondary connection to placetrack_demo when DEMO_MONGODB_URI is configured
  if (!isDemo && process.env.DEMO_MONGODB_URI && process.env.DEMO_MONGODB_URI.trim()) {
    await connectDemoDB(process.env.DEMO_MONGODB_URI);
  }

  return primaryConn;
};

/**
 * Open an isolated secondary Mongoose connection strictly targeting 'placetrack_demo'.
 * Never alters the default primary mongoose connection.
 */
export const connectDemoDB = async (uriOverride) => {
  const rawUri = typeof uriOverride === 'string' ? uriOverride.trim() : (process.env.DEMO_MONGODB_URI || '').trim();
  if (!rawUri) {
    setDemoConnection(null);
    return null;
  }

  const targetDbName = extractMongoDatabaseName(rawUri);
  if (targetDbName !== DEMO_DB_NAME) {
    const msg = `DEMO_MONGODB_URI must point exclusively to '${DEMO_DB_NAME}', got '${targetDbName || 'invalid'}'. Secondary demo connection disabled.`;
    console.error(`❌ [DEMO DB GUARD] ${msg}`);
    setDemoConnection(null);
    return null;
  }

  const primaryDbName = resolveConnectionDbName(mongoose.connection);
  if (process.env.NODE_ENV === 'production' && primaryDbName === DEMO_DB_NAME) {
    console.error(`❌ [DEMO DB GUARD] Primary connection cannot share '${DEMO_DB_NAME}' in production.`);
    setDemoConnection(null);
    return null;
  }

  try {
    const existing = getDemoConnection();
    if (existing) {
      return existing;
    }

    const demoConn = await mongoose.createConnection(rawUri, {
      serverSelectionTimeoutMS: 5000
    }).asPromise();

    const actualDbName = resolveConnectionDbName(demoConn);
    if (actualDbName !== DEMO_DB_NAME) {
      await demoConn.close().catch(() => {});
      console.error(`❌ [DEMO DB GUARD] Connected database '${actualDbName}' does not match '${DEMO_DB_NAME}'. Connection closed.`);
      setDemoConnection(null);
      return null;
    }

    setDemoConnection(demoConn);
    console.log(`✅ Secondary Demo MongoDB Connected (Database: ${actualDbName})`);
    return demoConn;
  } catch (error) {
    console.error(`⚠️  Secondary Demo MongoDB Connection Failed (${sanitizeMongoUri(rawUri)}): ${error.message}`);
    setDemoConnection(null);
    return null;
  }
};

export const disconnectDemoDB = async () => {
  const existing = getDemoConnection();
  setDemoConnection(null);
  if (existing) {
    await existing.close().catch(() => {});
  }
};

/**
 * Returns whether MongoDB connection is currently active
 * @returns {boolean}
 */
export const isDbConnected = () => {
  return mongoose.connection.readyState === 1;
};

export default connectDB;
