import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  register,
  verifyEmail,
  resendVerification,
  login,
  demoLogin,
  forgotPassword,
  resetPassword,
  getMe,
  logout
} from '../controllers/auth.controller.js';
import { protect } from '../middleware/auth.middleware.js';

const router = Router();

/**
 * Factory for brute-force login protection (counts failed login attempts only)
 */
export const createLoginRateLimiter = (maxAttempts = 10) =>
  rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: maxAttempts,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many failed login attempts from this IP address. Please try again after 15 minutes.',
      timestamp: new Date().toISOString()
    }
  });

/**
 * Registration rate limiter to curb automated account creation spam
 */
export const createRegisterRateLimiter = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: process.env.NODE_ENV === 'production' ? 15 : 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many registration requests from this IP address. Please try again later.',
      timestamp: new Date().toISOString()
    }
  });

/**
 * Factory for email dispatch rate limiters (resend verification & forgot password)
 */
export const createEmailActionRateLimiter = (maxRequests = 5) =>
  rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many email requests from this IP address. Please wait 15 minutes before trying again.',
      timestamp: new Date().toISOString()
    }
  });

const authMeRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP address. Please try again later.',
    timestamp: new Date().toISOString()
  }
});

export const createDemoLoginRateLimiter = (maxRequests = 20) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: maxRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many demo login attempts from this IP address. Please wait 15 minutes before trying again.',
      timestamp: new Date().toISOString()
    }
  });

const loginRateLimiter = createLoginRateLimiter(10);
const demoLoginRateLimiter = createDemoLoginRateLimiter(20);
const registerRateLimiter = createRegisterRateLimiter();
const resendVerificationRateLimiter = createEmailActionRateLimiter(5);
const forgotPasswordRateLimiter = createEmailActionRateLimiter(5);
const tokenVerificationRateLimiter = createEmailActionRateLimiter(20);

// Public authentication endpoints (with dedicated rate limiting)
router.post('/register', registerRateLimiter, register);
router.post('/verify-email', tokenVerificationRateLimiter, verifyEmail);
router.post('/resend-verification', resendVerificationRateLimiter, resendVerification);
router.post('/login', loginRateLimiter, login);
router.post('/demo-login', demoLoginRateLimiter, demoLogin);
router.post('/forgot-password', forgotPasswordRateLimiter, forgotPassword);
router.post('/reset-password', tokenVerificationRateLimiter, resetPassword);
router.post('/logout', logout);

// Protected endpoint
router.get('/me', authMeRateLimiter, protect, getMe);

export default router;
