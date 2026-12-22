import mongoose from 'mongoose';
import { verifyToken } from '../utils/jwt.js';
import User from '../models/User.js';

/**
 * Optional Protect middleware:
 * If an Authorization header with Bearer token is provided, hydrates req.user
 * only when the token is valid, unrevoked, and belongs to a verified active account.
 * If not provided or invalid, proceeds without failing.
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
        if (decoded?.id && mongoose.Types.ObjectId.isValid(decoded.id)) {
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
