import mongoose from 'mongoose';
import { verifyToken } from '../utils/jwt.js';
import User from '../models/User.js';

/**
 * Protect middleware: Verifies JWT Bearer token and attaches authenticated user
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

  try {
    // 2. Verify token signature, algorithm, and expiration
    const decoded = verifyToken(token);

    if (!decoded?.id || !mongoose.Types.ObjectId.isValid(decoded.id)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token payload.',
        timestamp: new Date().toISOString()
      });
    }

    // 3. Identify user from token subject/id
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

    // 8. Attach user object to request
    req.user = user;
    next();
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
};

export default protect;
