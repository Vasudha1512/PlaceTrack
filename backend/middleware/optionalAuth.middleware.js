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
 * Optional Protect middleware:
 * If an Authorization header with Bearer token is provided, hydrates req.user
 * inside the token's authorized database scope only when valid and active.
 */
export const optionalProtect = async (req, res, next) => {
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer ')
  ) {
    const parts = req.headers.authorization.split(' ');
    if (parts.length === 2) {
      const token = parts[1].trim();
      try {
        const decoded = verifyToken(token);
        const hasDemoFlag = decoded?.isDemoSession === true;
        const hasDemoScope = decoded?.dbScope === DB_SCOPES.DEMO;

        if (decoded?.id && mongoose.Types.ObjectId.isValid(decoded.id) && hasDemoFlag === hasDemoScope) {
          const targetScope = hasDemoFlag ? DB_SCOPES.DEMO : DB_SCOPES.PRIMARY;
          const canUseScope =
            targetScope === DB_SCOPES.PRIMARY ||
            (targetScope === DB_SCOPES.DEMO && isDemoDbReady());

          if (canUseScope) {
            const hydrateAndProceed = async () => {
              if (targetScope === DB_SCOPES.DEMO && getActiveDatabaseName() !== DEMO_DB_NAME) {
                return next();
              }
              const user = await User.findById(decoded.id).select('-password');
              const roleMatches = !decoded.role || decoded.role === user?.role;
              const tokenVersionMatches =
                user && (decoded.tokenVersion ?? 0) === (user.tokenVersion ?? 0);

              if (
                user &&
                user.isActive &&
                user.isEmailVerified !== false &&
                roleMatches &&
                tokenVersionMatches
              ) {
                req.user = user;
                req.dbScope = targetScope;
              }
              return next();
            };

            if (getCurrentDbScope() === targetScope) {
              return hydrateAndProceed();
            }
            return runInDbScope(targetScope, hydrateAndProceed);
          }
        }
      } catch {
        // Silently ignore invalid or expired token in optional auth
      }
    }
  }
  next();
};

export default optionalProtect;
