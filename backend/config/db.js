import mongoose from 'mongoose';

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
 * Connect to MongoDB database
 * Safely establishes database connection using environment variables
 */
export const connectDB = async () => {
  const isProd = process.env.NODE_ENV === 'production';
  const isDemo = process.env.DEMO_MODE === 'true';

  if (isProd && isDemo) {
    throw new Error('FATAL: DEMO_MODE cannot be enabled in a production environment.');
  }

  const defaultDemoUri = 'mongodb://127.0.0.1:27017/placetrack_demo';
  const mongoUri = isDemo ? (process.env.DEMO_MONGODB_URI || defaultDemoUri) : process.env.MONGODB_URI;

  if (!mongoUri) {
    console.warn('⚠️  MONGODB_URI environment variable is not defined.');
    console.warn('⚠️  Database connection skipped. Please configure your backend/.env file.');
    return null;
  }

  if (isDemo) {
    console.log('🌟 [DEMO SHOWCASE MODE] Isolated demonstration environment active.');
  }

  try {
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000 // 5-second timeout to avoid indefinite hanging
    });

    console.log(`✅ MongoDB Connected: ${conn.connection.host}:${conn.connection.port || 'default'} (Database: ${conn.connection.name})`);

    // Attach event listeners for connection monitoring
    mongoose.connection.on('error', (err) => {
      console.error(`❌ MongoDB connection error: ${err.message}`);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('⚠️  MongoDB disconnected. Attempting to reconnect...');
    });

    return conn;
  } catch (error) {
    const safeTarget = sanitizeMongoUri(mongoUri);
    console.error(`❌ MongoDB Connection Error (${safeTarget}): ${error.message}`);
    // Non-fatal on startup to allow server and health diagnostics to remain reachable
    return null;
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
