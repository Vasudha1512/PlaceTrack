import mongoose from 'mongoose';
import { verifyToken } from '../utils/jwt.js';
import User from '../models/User.js';
import {
  DB_SCOPES,
  DEMO_DB_NAME,
  getActiveDatabaseName,
  getCurrentDbScope,
  isDemoDbReady,
  runInDbScope
} from '../config/dbContext.js';

/**
 * Protect middleware: Verifies JWT Bearer token, enforces database scope isolation,
 * and attaches authenticated user from the token's authorized database.
 */
export const protect = async (req, res, next) => {
  let token;

  // 1. Extract Bearer token from Authorization header
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer ')
  ) {
    const parts = req.headers.authorization.split(' ');
    if (parts.length === 2) {
      token = parts[1].trim();
    }
  }

  // Missing token check
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication failed. No token provided.',
      timestamp: new Date().toISOString()
    });
  }

  let decoded;
  try {
    // 2. Verify token signature, algorithm, and expiration
    decoded = verifyToken(token);
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Authentication token has expired. Please log in again.',
        timestamp: new Date().toISOString()
      });
    }

    return res.status(401).json({
      success: false,
      message: 'Invalid authentication token.',
      timestamp: new Date().toISOString()
    });
  }

  if (!decoded?.id || !mongoose.Types.ObjectId.isValid(decoded.id)) {
    return res.status(401).json({
      success: false,
      message: 'Invalid authentication token payload.',
      timestamp: new Date().toISOString()
    });
  }

  const hasDemoFlag = decoded.isDemoSession === true;
  const hasDemoScope = decoded.dbScope === DB_SCOPES.DEMO;
  if (hasDemoFlag !== hasDemoScope) {
    return res.status(401).json({
      success: false,
      message: 'Invalid demo session token claims.',
      timestamp: new Date().toISOString()
    });
  }

  const targetScope = hasDemoFlag ? DB_SCOPES.DEMO : DB_SCOPES.PRIMARY;

  if (targetScope === DB_SCOPES.PRIMARY && getCurrentDbScope() === DB_SCOPES.DEMO) {
    return res.status(401).json({
      success: false,
      message: 'Normal user session cannot access demo database.',
      timestamp: new Date().toISOString()
    });
  }

  if (targetScope === DB_SCOPES.DEMO && !isDemoDbReady()) {
    return res.status(503).json({
      success: false,
      message: 'Demo database connection is currently unavailable.',
      timestamp: new Date().toISOString()
    });
  }

  const verifyUserInScope = async () => {
    try {
      if (targetScope === DB_SCOPES.DEMO && getActiveDatabaseName() !== DEMO_DB_NAME) {
        return res.status(503).json({
          success: false,
          message: 'Demo database isolation check failed.',
          timestamp: new Date().toISOString()
        });
      }

      // 3. Identify user from token subject/id within scoped connection
      const user = await User.findById(decoded.id).select('-password');

      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication failed. User no longer exists.',
          timestamp: new Date().toISOString()
        });
      }

      // 4. Reject if role claim in token diverges from persisted role
      if (decoded.role && decoded.role !== user.role) {
        return res.status(401).json({
          success: false,
          message: 'Authentication session invalidated due to role mismatch. Please log in again.',
          timestamp: new Date().toISOString()
        });
      }

      // 5. Reject tokens issued prior to a password reset (tokenVersion mismatch)
      if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
        return res.status(401).json({
          success: false,
          message: 'Session invalidated due to password change. Please log in again.',
          timestamp: new Date().toISOString()
        });
      }

      // 6. Reject unverified users from accessing protected portal functionality
      if (user.isEmailVerified === false) {
        return res.status(403).json({
          success: false,
          message: 'Email verification required before accessing portal resources.',
          timestamp: new Date().toISOString()
        });
      }

      // 7. Check account status
      if (!user.isActive) {
        return res.status(403).json({
          success: false,
          message: 'Account is deactivated. Access denied.',
          timestamp: new Date().toISOString()
        });
      }

      // 8. Attach user object and resolved scope to request
      req.user = user;
      req.dbScope = targetScope;
      return next();
    } catch {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token.',
        timestamp: new Date().toISOString()
      });
    }
  };

  if (getCurrentDbScope() === targetScope) {
    return verifyUserInScope();
  }

  return runInDbScope(targetScope, verifyUserInScope);
};

export default protect;
