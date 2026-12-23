import jwt from 'jsonwebtoken';
import { DEMO_DB_NAME, extractMongoDatabaseName } from '../config/dbContext.js';
import { inspectConfiguredOrigins } from '../config/cors.js';

const DEV_FALLBACK_SECRET = 'placetrack_jwt_development_secret_key_2026';

/**
 * Retrieve JWT secret safely with production verification
 * Prevents insecure defaults, short secrets, or placeholders from running in production
 */
export const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  const isProd = process.env.NODE_ENV === 'production';

  if (!secret) {
    if (isProd) {
      throw new Error('FATAL: JWT_SECRET environment variable is missing in production environment.');
    }
    return DEV_FALLBACK_SECRET;
  }

  if (isProd) {
    if (
      secret === DEV_FALLBACK_SECRET ||
      secret.startsWith('replace_with_') ||
      secret.length < 32
    ) {
      throw new Error(
        'FATAL: JWT_SECRET in production must be a high-entropy secret of at least 32 characters.'
      );
    }
  }

  return secret;
};

/**
 * Validate security-critical environment variables at startup in production
 */
export const validateProductionSecurityConfig = () => {
  if (process.env.NODE_ENV !== 'production') {
    return;
  }

  // 1. Validate JWT secret strength
  getJwtSecret();

  // 2. Ensure demo mode is never active in production
  if (process.env.DEMO_MODE === 'true') {
    throw new Error('FATAL: DEMO_MODE=true is strictly prohibited when NODE_ENV=production.');
  }

  // 3. Ensure production primary connection never points to the demo database
  const mongoUri = process.env.MONGODB_URI || '';
  if (mongoUri.includes(DEMO_DB_NAME) || extractMongoDatabaseName(mongoUri) === DEMO_DB_NAME) {
    throw new Error('FATAL: Production MONGODB_URI must not point to the placetrack_demo database.');
  }

  // 4. If optional secondary demo URI is configured in production, it must target strictly placetrack_demo
  const demoMongoUri = (process.env.DEMO_MONGODB_URI || '').trim();
  if (demoMongoUri && extractMongoDatabaseName(demoMongoUri) !== DEMO_DB_NAME) {
    throw new Error('FATAL: Production DEMO_MONGODB_URI must point exclusively to the placetrack_demo database.');
  }

  // 5. Validate production CORS configuration (log safe counts before throwing so startup failures are diagnosable)
  const corsInspection = inspectConfiguredOrigins(process.env.CLIENT_URL || '');
  console.info(
    `[CORS Startup Check] CLIENT_URL configured entries: ${corsInspection.configuredEntryCount}, accepted origins: ${corsInspection.acceptedOriginCount}, wildcards: ${corsInspection.wildcardCount}, rejected entries: ${corsInspection.invalidEntryCount}`
  );

  if (corsInspection.configuredEntryCount === 0) {
    throw new Error(
      'FATAL: CLIENT_URL is missing or empty in production; explicitly configure at least one valid http(s) origin.'
    );
  }

  if (corsInspection.wildcardCount > 0) {
    if (corsInspection.acceptedOriginCount === 0 && corsInspection.invalidEntryCount === 0) {
      throw new Error(
        'FATAL: CLIENT_URL contains only wildcard (*) entries; wildcard CORS origins are prohibited in production.'
      );
    }
    throw new Error(
      'FATAL: CLIENT_URL contains wildcard (*) entries; wildcard CORS origins are prohibited in production.'
    );
  }

  if (corsInspection.acceptedOriginCount === 0) {
    throw new Error(
      'FATAL: CLIENT_URL entries failed URL normalization; provide valid http:// or https:// origin(s) without wildcards (*).'
    );
  }
};

/**
 * Generate a signed JSON Web Token (algorithm pinned to HS256)
 * @param {Object} payload - Data to embed in the token (e.g., { id, role })
 * @param {string} [expiresIn] - Expiration override (e.g., '1h', '7d')
 * @returns {string} Signed JWT
 */
export const generateToken = (payload, expiresIn = process.env.JWT_EXPIRE || '7d') => {
  const secret = getJwtSecret();
  return jwt.sign(payload, secret, { expiresIn, algorithm: 'HS256' });
};

/**
 * Verify a JSON Web Token (algorithm pinned to HS256)
 * @param {string} token
 * @returns {Object} Decoded payload
 */
export const verifyToken = (token) => {
  const secret = getJwtSecret();
  return jwt.verify(token, secret, { algorithms: ['HS256'] });
};

export default {
  getJwtSecret,
  validateProductionSecurityConfig,
  generateToken,
  verifyToken
};
