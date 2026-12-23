import User from '../models/User.js';
import { generateToken } from '../utils/jwt.js';
import { successResponse, errorResponse } from '../utils/apiResponse.js';
import { escapeRegex, isValidHttpUrl, validatePasswordStrength } from '../utils/sanitize.js';
import {
  DB_SCOPES,
  DEMO_DB_NAME,
  getActiveDatabaseName,
  isDemoDbReady,
  runInDbScope
} from '../config/dbContext.js';
import {
  generateSecureToken,
  hashToken,
  isSmtpConfigured,
  isDevEmailPreviewAllowed,
  sendVerificationEmail,
  sendPasswordResetEmail
} from '../services/email.service.js';

const STANDARD_DEPARTMENTS = [
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Other'
];

const DEMO_RESERVED_EMAILS = [
  'admin.demo@placetrack.edu',
  'student.demo@placetrack.edu',
  'rohit.verma@placetrack.edu',
  'recruiter.demo@techcorp.com',
  'recruiter.dataflow@dataflow.io',
  'recruiter.nexora@nexora.health',
  'recruiter.vanguard@vanguard.sec'
];

const DEMO_RESERVED_DOMAINS = ['@demo.placetrack.edu'];

const isDemoReservedEmail = (email) => {
  const normalized = String(email || '').toLowerCase().trim();
  if (!normalized) return false;
  if (DEMO_RESERVED_EMAILS.includes(normalized)) return true;
  return DEMO_RESERVED_DOMAINS.some((domain) => normalized.endsWith(domain));
};

const isProductionNonDemoMode = () =>
  process.env.NODE_ENV === 'production' && process.env.DEMO_MODE !== 'true';

const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes

const sanitizeEmailErrorMessage = (rawMessage) => {
  if (typeof rawMessage !== 'string' || !rawMessage.trim()) {
    return 'Unknown email delivery failure';
  }

  let sanitized = rawMessage.replace(/[\r\n\t]+/g, ' ').trim();

  const sensitiveValues = [
    process.env.SMTP_PASS,
    process.env.SMTP_USER,
    process.env.JWT_SECRET,
    process.env.MONGODB_URI,
    process.env.DEMO_MONGODB_URI
  ];
  for (const secret of sensitiveValues) {
    if (typeof secret === 'string' && secret.trim()) {
      sanitized = sanitized.split(secret).join('[REDACTED]');
    }
  }

  sanitized = sanitized
    .replace(/(mongodb(?:\+srv)?:\/\/|https?:\/\/)[^/\s@]+:[^/\s@]+@/gi, '$1[REDACTED]@')
    .replace(/(token=)[^\s&]+/gi, '$1[REDACTED]')
    .replace(/\b(AUTH\s+(?:PLAIN|LOGIN)\s+)\S+/gi, '$1[REDACTED]')
    .replace(/((?:pass|password|token|secret)\s*[=:]\s*)[^\s,;]+/gi, '$1[REDACTED]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]');

  return sanitized.slice(0, 240);
};

/**
 * Formats safe, non-secret diagnostic metadata for SMTP/email delivery errors.
 */
export const formatEmailFailureDiagnostic = (operation, mailError) => {
  const safeOp = typeof operation === 'string' && operation.trim() ? operation.trim() : 'unknown';
  const errObj = mailError && typeof mailError === 'object' ? mailError : {};
  const cleanField = (val, fallback = 'none') => {
    if (val === undefined || val === null || val === '') return fallback;
    return String(val).replace(/[\r\n\t]+/g, ' ').trim().slice(0, 64) || fallback;
  };

  const code = cleanField(errObj.code);
  const command = cleanField(errObj.command);
  const responseCode = cleanField(errObj.responseCode);
  const statusCode = cleanField(errObj.statusCode, '503');
  const message = sanitizeEmailErrorMessage(
    typeof errObj.message === 'string' ? errObj.message : (typeof mailError === 'string' ? mailError : '')
  );

  return `[Email Delivery Error] operation=${safeOp} code=${code} command=${command} responseCode=${responseCode} statusCode=${statusCode} message="${message}"`;
};

const logEmailDeliveryFailure = (operation, mailError) => {
  console.error(formatEmailFailureDiagnostic(operation, mailError));
};

/**
 * @desc    Register a new student or recruiter (requires email verification before login)
 * @route   POST /api/v1/auth/register
 * @access  Public
 */
export const register = async (req, res, next) => {
  try {
    const {
      email,
      password,
      role = 'student',
      studentProfile,
      recruiterProfile,
      name,
      fullName: topLevelFullName
    } = req.body;

    // 1. Strict primitive type & required checks (mitigates NoSQL operator injection)
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return errorResponse(res, 400, 'Please provide both email and password.');
    }

    if (typeof role !== 'string') {
      return errorResponse(res, 400, 'Invalid role format.');
    }

    const normalizedEmail = email.toLowerCase().trim();
    if (!/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/.test(normalizedEmail)) {
      return errorResponse(res, 400, 'Please provide a valid email address.');
    }

    // 2. Password strength & length bounds
    const passwordCheck = validatePasswordStrength(password);
    if (!passwordCheck.valid) {
      return errorResponse(res, 400, passwordCheck.message);
    }

    // 3. Security: Never allow public admin registration or privileged role escalation
    if (role === 'admin') {
      return errorResponse(
        res,
        403,
        'Public registration for the administrator role is strictly prohibited.'
      );
    }

    if (!['student', 'recruiter'].includes(role)) {
      return errorResponse(
        res,
        400,
        "Invalid role specified. Allowed registration roles are 'student' or 'recruiter'."
      );
    }

    // Prevent registering reserved demo accounts or @demo.placetrack.edu addresses in production
    if (isProductionNonDemoMode() && isDemoReservedEmail(normalizedEmail)) {
      return errorResponse(res, 403, 'This email address is reserved for demo mode and cannot be registered in production.');
    }

    // 4. Duplicate email check
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return errorResponse(res, 400, 'An account with this email address already exists.');
    }

    // 5. Build role-specific validated user payload (strict field allowlisting)
    const { rawToken, tokenHash } = generateSecureToken();
    const userData = {
      email: normalizedEmail,
      password, // Password will be hashed ONCE by User model's pre-save hook
      role,
      isActive: true,
      isEmailVerified: false,
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
      tokenVersion: 0
    };

    let displayName = normalizedEmail.split('@')[0];

    if (role === 'student') {
      const sp = studentProfile && typeof studentProfile === 'object' ? studentProfile : {};
      const resolvedName = sp.fullName || topLevelFullName || name;

      if (typeof resolvedName !== 'string' || !resolvedName.trim()) {
        return errorResponse(res, 400, 'Student full name is required.');
      }
      if (resolvedName.trim().length > 100) {
        return errorResponse(res, 400, 'Full name cannot exceed 100 characters.');
      }

      const department = sp.department || 'Computer Science & Engineering';
      if (!STANDARD_DEPARTMENTS.includes(department)) {
        return errorResponse(
          res,
          400,
          `Invalid department. Must be one of: ${STANDARD_DEPARTMENTS.join(', ')}.`
        );
      }

      const rawCGPA = sp.CGPA !== undefined ? sp.CGPA : sp.cgpa;
      const numCGPA = rawCGPA !== undefined && rawCGPA !== '' ? Number(rawCGPA) : 0;
      if (isNaN(numCGPA) || numCGPA < 0 || numCGPA > 10) {
        return errorResponse(res, 400, 'CGPA must be a valid number between 0.0 and 10.0.');
      }

      const numBacklogs = sp.backlogs !== undefined && sp.backlogs !== '' ? Number(sp.backlogs) : 0;
      if (!Number.isInteger(numBacklogs) || numBacklogs < 0) {
        return errorResponse(res, 400, 'Backlogs must be a non-negative integer.');
      }

      const gradYear = sp.graduationYear ? Number(sp.graduationYear) : new Date().getFullYear();
      if (isNaN(gradYear) || gradYear < 2000 || gradYear > 2100) {
        return errorResponse(res, 400, 'Graduation year must be between 2000 and 2100.');
      }

      const resumeUrl = sp.resumeUrl ? String(sp.resumeUrl).trim() : '';
      if (resumeUrl && !isValidHttpUrl(resumeUrl)) {
        return errorResponse(res, 400, 'Please provide a valid resume URL (must start with http:// or https://).');
      }

      const rollNumber = sp.rollNumber ? String(sp.rollNumber).trim() : undefined;
      if (rollNumber) {
        const existingRoll = await User.findOne({
          role: 'student',
          'studentProfile.rollNumber': new RegExp(`^${escapeRegex(rollNumber)}$`, 'i')
        });
        if (existingRoll) {
          return errorResponse(res, 400, 'Roll number is already registered by another student.');
        }
      }

      displayName = resolvedName.trim();
      userData.studentProfile = {
        fullName: displayName,
        rollNumber,
        department,
        graduationYear: gradYear,
        CGPA: Math.round(numCGPA * 100) / 100,
        backlogs: numBacklogs,
        skills: Array.isArray(sp.skills)
          ? sp.skills.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim())
          : [],
        resumeUrl: resumeUrl || undefined,
        phoneNumber: sp.phoneNumber ? String(sp.phoneNumber).trim() : undefined
      };
    } else if (role === 'recruiter') {
      const rp = recruiterProfile && typeof recruiterProfile === 'object' ? recruiterProfile : {};
      const resolvedCompanyOrName = rp.companyName || name || topLevelFullName;

      if (typeof resolvedCompanyOrName !== 'string' || !resolvedCompanyOrName.trim()) {
        return errorResponse(res, 400, 'Company name or recruiter name is required.');
      }

      if (rp.companyName && String(rp.companyName).trim().length > 150) {
        return errorResponse(res, 400, 'Company name cannot exceed 150 characters.');
      }

      const companyWebsite = rp.companyWebsite ? String(rp.companyWebsite).trim() : '';
      if (companyWebsite && !isValidHttpUrl(companyWebsite)) {
        return errorResponse(res, 400, 'Please provide a valid company website URL (must start with http:// or https://).');
      }

      displayName = resolvedCompanyOrName.trim();
      userData.recruiterProfile = {
        companyName: rp.companyName ? String(rp.companyName).trim() : undefined,
        designation: rp.designation ? String(rp.designation).trim() : undefined,
        companyWebsite: companyWebsite || undefined,
        // Recruiter verification status must always initially be 'pending'
        verificationStatus: 'pending'
      };
    }

    // Require SMTP in production (or when REQUIRE_SMTP=true); local dev uses preview fallback
    if (!isSmtpConfigured() && !isDevEmailPreviewAllowed()) {
      const isProd = process.env.NODE_ENV === 'production';
      return errorResponse(
        res,
        503,
        isProd
          ? 'Email verification service is currently unavailable. Please contact the administrator.'
          : 'SMTP configuration is missing. Configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM in backend/.env.'
      );
    }

    // 6. Create user in database (triggers single password hash in pre('save'))
    const user = await User.create(userData);

    // 7. Send verification email (or dev preview in local development); rollback user on failure
    let mailResult = { devPreview: false, previewUrl: null };
    try {
      mailResult = await sendVerificationEmail({
        to: user.email,
        name: displayName,
        rawToken
      });
    } catch (mailError) {
      logEmailDeliveryFailure('register', mailError);
      await User.deleteOne({ _id: user._id }).catch(() => {});
      const statusCode = mailError.statusCode || 503;
      return errorResponse(
        res,
        statusCode,
        process.env.NODE_ENV === 'production'
          ? 'Unable to send verification email right now. Please try again later.'
          : mailError.message || 'Failed to deliver verification email.'
      );
    }

    // Never return raw verification token in production/SMTP mode or issue active JWT prior to verification
    const responsePayload = {
      success: true,
      message: mailResult?.devPreview
        ? 'Account registered successfully (Local Development Preview). Use the verification link below or in the backend terminal to verify your email before signing in.'
        : 'Account registered successfully. Please verify your email address using the link sent to your inbox before signing in.',
      requiresEmailVerification: true,
      timestamp: new Date().toISOString(),
      user
    };

    if (mailResult?.devPreview && isDevEmailPreviewAllowed() && mailResult.previewUrl) {
      responsePayload.devPreview = true;
      responsePayload.devVerificationUrl = mailResult.previewUrl;
    }

    return res.status(201).json(responsePayload);
  } catch (error) {
    if (error.code === 11000) {
      return errorResponse(res, 409, 'An account with this email address already exists.');
    }
    next(error);
  }
};

/**
 * @desc    Verify account email address using single-use token
 * @route   POST /api/v1/auth/verify-email
 * @access  Public
 */
export const verifyEmail = async (req, res, next) => {
  try {
    const { token } = req.body;

    if (typeof token !== 'string' || !token.trim() || token.trim().length > 256) {
      return errorResponse(res, 400, 'Invalid or missing verification token.');
    }

    const tokenHash = hashToken(token.trim());
    const user = await User.findOne({ emailVerificationTokenHash: tokenHash }).select(
      '+emailVerificationTokenHash +emailVerificationExpires'
    );

    if (!user) {
      return errorResponse(res, 400, 'Invalid or already used verification token.');
    }

    if (!user.emailVerificationExpires || user.emailVerificationExpires.getTime() < Date.now()) {
      return errorResponse(res, 400, 'Verification token has expired. Please request a new verification email.');
    }

    user.isEmailVerified = true;
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationExpires = undefined;
    await user.save();

    return successResponse(
      res,
      200,
      'Email verified successfully. You may now sign in to your account.',
      { role: user.role }
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Resend email verification link (generic response prevents account enumeration)
 * @route   POST /api/v1/auth/resend-verification
 * @access  Public (strictly rate limited)
 */
export const resendVerification = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (typeof email !== 'string' || !email.trim()) {
      return errorResponse(res, 400, 'Please provide your email address.');
    }

    const normalizedEmail = email.toLowerCase().trim();
    if (!/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/.test(normalizedEmail)) {
      return errorResponse(res, 400, 'Please provide a valid email address.');
    }

    if (!isSmtpConfigured() && !isDevEmailPreviewAllowed()) {
      const isProd = process.env.NODE_ENV === 'production';
      return errorResponse(
        res,
        503,
        isProd
          ? 'Email delivery service is currently unavailable. Please contact the administrator.'
          : 'SMTP configuration is missing. Configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM in backend/.env.'
      );
    }

    const isDevPreviewOnly = !isSmtpConfigured() && isDevEmailPreviewAllowed();
    const genericMsg =
      'If an unverified account matches this email address, a new verification link has been sent.';

    if (isProductionNonDemoMode() && isDemoReservedEmail(normalizedEmail)) {
      return successResponse(res, 200, genericMsg);
    }

    const user = await User.findOne({ email: normalizedEmail }).select(
      '+emailVerificationTokenHash +emailVerificationExpires'
    );
    if (!user || user.isEmailVerified !== false || !user.isActive) {
      return successResponse(
        res,
        200,
        genericMsg,
        isDevPreviewOnly ? { devPreview: true } : undefined
      );
    }

    const prevTokenHash = user.emailVerificationTokenHash;
    const prevExpires = user.emailVerificationExpires;
    const { rawToken, tokenHash } = generateSecureToken();
    user.emailVerificationTokenHash = tokenHash;
    user.emailVerificationExpires = new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS);
    await user.save();

    const displayName =
      user.studentProfile?.fullName ||
      user.recruiterProfile?.companyName ||
      user.email.split('@')[0];

    try {
      await sendVerificationEmail({
        to: user.email,
        name: displayName,
        rawToken
      });
    } catch (mailError) {
      logEmailDeliveryFailure('resendVerification', mailError);
      user.emailVerificationTokenHash = prevTokenHash;
      user.emailVerificationExpires = prevExpires;
      await user.save().catch(() => {});
      return errorResponse(
        res,
        mailError.statusCode || 503,
        process.env.NODE_ENV === 'production'
          ? 'Email delivery service is temporarily unavailable. Please try again later.'
          : mailError.message || 'Failed to deliver verification email.'
      );
    }

    return successResponse(
      res,
      200,
      genericMsg,
      isDevPreviewOnly ? { devPreview: true } : undefined
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Authenticate user & get JWT token
 * @route   POST /api/v1/auth/login
 * @access  Public
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return errorResponse(res, 400, 'Please provide both email and password.');
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Production guard: Prevent demo showcase accounts from authenticating in production
    if (isProductionNonDemoMode() && isDemoReservedEmail(normalizedEmail)) {
      return errorResponse(
        res,
        403,
        'Demo showcase accounts are disabled in production. Please use institutional credentials.'
      );
    }

    // 1. Find user with password field explicitly selected
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    // 2. Uniform error message for incorrect credentials to prevent user enumeration
    if (!user) {
      return errorResponse(res, 401, 'Invalid email or password.');
    }

    // 3. Verify password hash using instance method
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return errorResponse(res, 401, 'Invalid email or password.');
    }

    // 4. Reject unverified accounts (checked after valid password to prevent enumeration)
    if (user.isEmailVerified === false) {
      return res.status(403).json({
        success: false,
        message: 'Please verify your email address before signing in. Check your inbox or request a new verification email.',
        requiresEmailVerification: true,
        timestamp: new Date().toISOString()
      });
    }

    // 5. Reject inactive accounts
    if (!user.isActive) {
      return errorResponse(res, 403, 'Your account is deactivated. Please contact the administrator.');
    }

    // 6. Generate JWT token including id, role, and tokenVersion
    const token = generateToken({
      id: user._id,
      role: user.role,
      tokenVersion: user.tokenVersion ?? 0
    });

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      timestamp: new Date().toISOString(),
      token,
      user
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Initiate password recovery flow (generic response prevents user enumeration)
 * @route   POST /api/v1/auth/forgot-password
 * @access  Public (strictly rate limited)
 */
export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;

    if (typeof email !== 'string' || !email.trim()) {
      return errorResponse(res, 400, 'Please provide your email address.');
    }

    const normalizedEmail = email.toLowerCase().trim();
    if (!/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/.test(normalizedEmail)) {
      return errorResponse(res, 400, 'Please provide a valid email address.');
    }

    if (!isSmtpConfigured() && !isDevEmailPreviewAllowed()) {
      const isProd = process.env.NODE_ENV === 'production';
      return errorResponse(
        res,
        503,
        isProd
          ? 'Email delivery service is currently unavailable. Please contact the administrator.'
          : 'SMTP configuration is missing. Configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM in backend/.env.'
      );
    }

    const isDevPreviewOnly = !isSmtpConfigured() && isDevEmailPreviewAllowed();
    const genericMsg = 'If an account with this email address exists, a password reset link has been sent.';

    // Never allow password reset emails for demo reserved accounts in production
    if (isProductionNonDemoMode() && isDemoReservedEmail(normalizedEmail)) {
      return successResponse(res, 200, genericMsg);
    }

    const user = await User.findOne({ email: normalizedEmail }).select(
      '+passwordResetTokenHash +passwordResetExpires'
    );
    if (!user || !user.isActive) {
      return successResponse(
        res,
        200,
        genericMsg,
        isDevPreviewOnly ? { devPreview: true } : undefined
      );
    }

    const prevResetHash = user.passwordResetTokenHash;
    const prevResetExpires = user.passwordResetExpires;
    const { rawToken, tokenHash } = generateSecureToken();
    user.passwordResetTokenHash = tokenHash;
    user.passwordResetExpires = new Date(Date.now() + PASSWORD_RESET_TTL_MS);
    await user.save();

    const displayName =
      user.studentProfile?.fullName ||
      user.recruiterProfile?.companyName ||
      user.email.split('@')[0];

    try {
      await sendPasswordResetEmail({
        to: user.email,
        name: displayName,
        rawToken
      });
    } catch (mailError) {
      logEmailDeliveryFailure('forgotPassword', mailError);
      user.passwordResetTokenHash = prevResetHash;
      user.passwordResetExpires = prevResetExpires;
      await user.save().catch(() => {});
      return errorResponse(
        res,
        mailError.statusCode || 503,
        process.env.NODE_ENV === 'production'
          ? 'Email delivery service is temporarily unavailable. Please try again later.'
          : mailError.message || 'Failed to deliver password reset email.'
      );
    }

    return successResponse(
      res,
      200,
      genericMsg,
      isDevPreviewOnly ? { devPreview: true } : undefined
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Reset password with single-use token & invalidate existing sessions
 * @route   POST /api/v1/auth/reset-password
 * @access  Public
 */
export const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;

    if (typeof token !== 'string' || !token.trim() || token.trim().length > 256) {
      return errorResponse(res, 400, 'Invalid or missing password reset token.');
    }

    const passwordCheck = validatePasswordStrength(password);
    if (!passwordCheck.valid) {
      return errorResponse(res, 400, passwordCheck.message);
    }

    const tokenHash = hashToken(token.trim());
    const user = await User.findOne({ passwordResetTokenHash: tokenHash }).select(
      '+passwordResetTokenHash +passwordResetExpires'
    );

    if (!user) {
      return errorResponse(res, 400, 'Invalid or already used password reset token.');
    }

    if (!user.passwordResetExpires || user.passwordResetExpires.getTime() < Date.now()) {
      return errorResponse(res, 400, 'Password reset token has expired. Please request a new password reset.');
    }

    if (!user.isActive) {
      return errorResponse(res, 403, 'Account is deactivated. Password reset is not permitted.');
    }

    // Update password, clear single-use reset token, and increment tokenVersion to revoke existing JWTs
    user.password = password;
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpires = undefined;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.passwordChangedAt = new Date();
    await user.save();

    return successResponse(
      res,
      200,
      'Password reset successful. Existing sessions have been invalidated; please sign in with your new password.'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get currently authenticated user's profile
 * @route   GET /api/v1/auth/me
 * @access  Private (Protected by protect middleware)
 */
export const getMe = async (req, res) => {
  // req.user is populated by protect middleware with password excluded
  return successResponse(res, 200, 'Current user profile retrieved.', req.user);
};

const ALLOWED_DEMO_ROLES = ['student', 'recruiter', 'admin'];

const DEMO_ACCOUNT_BY_ROLE = Object.freeze({
  student: 'student.demo@placetrack.edu',
  recruiter: 'recruiter.demo@techcorp.com',
  admin: 'admin.demo@placetrack.edu'
});

const DEMO_JWT_EXPIRES_IN = '2h';

/**
 * @desc    Passwordless, role-scoped authentication for isolated placetrack_demo accounts
 * @route   POST /api/v1/auth/demo-login
 * @access  Public (Enabled strictly when secondary placetrack_demo connection is active)
 */
export const demoLogin = async (req, res, next) => {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return errorResponse(res, 400, 'Demo login requires a valid role payload.');
    }

    const bodyKeys = Object.keys(req.body);
    if (bodyKeys.length !== 1 || bodyKeys[0] !== 'role') {
      return errorResponse(
        res,
        400,
        'Demo login accepts only a target role and rejects account identifiers or credentials.'
      );
    }

    const requestedRole = typeof req.body.role === 'string' ? req.body.role.trim() : '';
    if (!ALLOWED_DEMO_ROLES.includes(requestedRole)) {
      return errorResponse(
        res,
        400,
        "Invalid demo role specified. Allowed roles are 'student', 'recruiter', or 'admin'."
      );
    }

    if (!isDemoDbReady()) {
      console.warn('[DEMO LOGIN] Rejected request: isolated placetrack_demo connection is not active.');
      return errorResponse(
        res,
        503,
        'Demo login is currently unavailable because the isolated demo database is not connected.'
      );
    }

    return await runInDbScope(DB_SCOPES.DEMO, async () => {
      if (getActiveDatabaseName() !== DEMO_DB_NAME) {
        console.warn(`[DEMO LOGIN] Rejected request: resolved DB '${getActiveDatabaseName()}' is not '${DEMO_DB_NAME}'.`);
        return errorResponse(res, 403, 'Demo authentication requires an isolated demo database connection.');
      }

      const targetEmail = DEMO_ACCOUNT_BY_ROLE[requestedRole];
      const matchedUsers = await User.find({ email: targetEmail }).limit(2);

      if (!matchedUsers || matchedUsers.length === 0) {
        console.warn(`[DEMO LOGIN] Demo account '${targetEmail}' for role '${requestedRole}' missing in '${DEMO_DB_NAME}'.`);
        return errorResponse(
          res,
          404,
          `Demo account for role '${requestedRole}' was not found in the demo database.`
        );
      }

      if (matchedUsers.length > 1) {
        return errorResponse(res, 409, 'Ambiguous demo account records detected. Demo login aborted.');
      }

      const user = matchedUsers[0];
      if (user.role !== requestedRole) {
        return errorResponse(res, 403, 'Demo account role mismatch. Login aborted safely.');
      }

      if (user.isEmailVerified === false) {
        return errorResponse(res, 403, 'Demo account email is not verified.');
      }

      if (!user.isActive) {
        return errorResponse(res, 403, 'Demo account is deactivated.');
      }

      const token = generateToken(
        {
          id: user._id,
          role: user.role,
          tokenVersion: user.tokenVersion ?? 0,
          isDemoSession: true,
          dbScope: DB_SCOPES.DEMO
        },
        DEMO_JWT_EXPIRES_IN
      );

      return res.status(200).json({
        success: true,
        message: 'Demo login successful.',
        timestamp: new Date().toISOString(),
        token,
        user
      });
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Logout user
 * @route   POST /api/v1/auth/logout
 * @access  Public / Private
 * @note    Stateless JWTs are invalidated on the client by destroying the stored token.
 *          Password resets also increment user.tokenVersion to revoke all active JWTs server-side.
 */
export const logout = (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully. Please discard the client token.',
    timestamp: new Date().toISOString()
  });
};

export default {
  register,
  verifyEmail,
  resendVerification,
  login,
  demoLogin,
  forgotPassword,
  resetPassword,
  getMe,
  logout
};
