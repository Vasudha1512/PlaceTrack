import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { isValidHttpUrl } from '../utils/sanitize.js';

let customTestTransport = null;

/**
 * Generate a cryptographically secure random token and its SHA-256 hash.
 * Only the hash should ever be persisted in MongoDB.
 * @returns {{ rawToken: string, tokenHash: string }}
 */
export const generateSecureToken = () => {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  return { rawToken, tokenHash };
};

/**
 * Compute SHA-256 hex hash for a raw verification or reset token.
 * @param {string} rawToken
 * @returns {string}
 */
export const hashToken = (rawToken) => {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
};

/**
 * Allow test suites (strictly outside production) to register an in-memory email transport
 * without writing tokens to console logs or connecting to external SMTP servers.
 * @param {Function|null} handler
 */
export const setTestMailTransport = (handler) => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Test mail transport cannot be registered in production.');
  }
  customTestTransport = handler;
};

/**
 * Check if SMTP settings are configured (or a non-production test transport is active)
 */
export const isSmtpConfigured = () => {
  if (process.env.NODE_ENV !== 'production' && typeof customTestTransport === 'function') {
    return true;
  }
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      !String(process.env.SMTP_USER).startsWith('replace_with_') &&
      !String(process.env.SMTP_PASS).startsWith('replace_with_')
  );
};

/**
 * Determine whether local development email preview fallback is allowed when SMTP is absent.
 * Strictly forbidden in production and when REQUIRE_SMTP=true.
 */
export const isDevEmailPreviewAllowed = () =>
  process.env.NODE_ENV !== 'production' && process.env.REQUIRE_SMTP !== 'true';

/**
 * Resolve and validate the frontend base URL for generating verification & password reset links
 */
export const getFrontendBaseUrl = () => {
  const isProd = process.env.NODE_ENV === 'production';
  let candidate = '';

  if (process.env.APP_URL) {
    candidate = process.env.APP_URL.trim().replace(/\/+$/, '');
  } else if (process.env.CLIENT_URL) {
    const firstOrigin = process.env.CLIENT_URL.split(',')
      .map((s) => s.trim())
      .find((s) => s && s !== '*');
    if (firstOrigin) candidate = firstOrigin.replace(/\/+$/, '');
  } else if (!isProd) {
    candidate = 'http://localhost:5173';
  }

  if (!candidate || !isValidHttpUrl(candidate)) {
    const err = new Error(
      isProd
        ? 'Application base URL configuration is invalid. Please contact the administrator.'
        : 'APP_URL / CLIENT_URL must be a valid http:// or https:// URL.'
    );
    err.statusCode = 503;
    throw err;
  }

  return candidate;
};

/**
 * Create a configured Nodemailer transporter or throw a clear configuration error
 */
const createTransporter = () => {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isSmtpConfigured()) {
    const err = new Error(
      isProd
        ? 'Email delivery service is currently unavailable. Please contact the administrator.'
        : 'SMTP configuration is missing. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM in backend/.env.'
    );
    err.statusCode = 503;
    throw err;
  }

  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
};

/**
 * Dispatch an email via configured SMTP, non-prod test transport, or explicit local dev preview
 */
const sendMail = async ({ to, subject, text, html, previewMeta = null }) => {
  const from = process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@placetrack.edu';

  if (process.env.NODE_ENV !== 'production' && typeof customTestTransport === 'function') {
    await customTestTransport({ from, to, subject, text, html });
    return { devPreview: false, previewUrl: null };
  }

  if (!isSmtpConfigured() && isDevEmailPreviewAllowed()) {
    const previewUrl = previewMeta?.url || '';
    const previewLabel = previewMeta?.label || subject;
    console.info(`📧 [DEV EMAIL PREVIEW] ${previewLabel} for ${to}: ${previewUrl}`);
    return { devPreview: true, previewUrl };
  }

  const transporter = createTransporter();
  await transporter.sendMail({ from, to, subject, text, html });
  return { devPreview: false, previewUrl: null };
};

const escapeHtml = (value) =>
  String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Send account email verification link
 */
export const sendVerificationEmail = async ({ to, name, rawToken }) => {
  const baseUrl = getFrontendBaseUrl();
  const verifyUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
  const displayName = name || 'User';
  const safeHtmlName = escapeHtml(displayName);

  const subject = 'Verify your PlaceTrack account email';
  const text = [
    `Hello ${displayName},`,
    '',
    'Thank you for registering on PlaceTrack Campus Recruitment Platform.',
    'Please verify your email address by opening the link below (valid for 24 hours):',
    verifyUrl,
    '',
    'If you did not create this account, you can safely ignore this message.'
  ].join('\n');

  const html = `
    <div style="font-family: Inter, Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #1E293B; padding: 24px; border: 1px solid #E2E8F0; border-radius: 12px;">
      <h2 style="color: #142B4A; margin-top: 0;">Verify Your PlaceTrack Email</h2>
      <p>Hello ${safeHtmlName},</p>
      <p>Thank you for registering with <strong>PlaceTrack</strong>. Please confirm your email address to activate your portal login.</p>
      <p style="margin: 24px 0;">
        <a href="${verifyUrl}" style="background-color: #2563EB; color: #FFFFFF; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600; display: inline-block;">
          Verify Email Address
        </a>
      </p>
      <p style="font-size: 13px; color: #475569;">This verification link expires in <strong>24 hours</strong> and can only be used once.</p>
      <p style="font-size: 12px; color: #64748B; word-break: break-all;">If the button does not work, copy and paste this link:<br/>${verifyUrl}</p>
    </div>
  `;

  return await sendMail({
    to,
    subject,
    text,
    html,
    previewMeta: { label: 'Verify Email', url: verifyUrl }
  });
};

/**
 * Send single-use password reset link
 */
export const sendPasswordResetEmail = async ({ to, name, rawToken }) => {
  const baseUrl = getFrontendBaseUrl();
  const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
  const displayName = name || 'User';
  const safeHtmlName = escapeHtml(displayName);

  const subject = 'PlaceTrack Password Reset Request';
  const text = [
    `Hello ${displayName},`,
    '',
    'We received a request to reset your PlaceTrack account password.',
    'Open the link below to choose a new password (valid for 30 minutes):',
    resetUrl,
    '',
    'If you did not request a password reset, please ignore this email. Your existing password remains unchanged.'
  ].join('\n');

  const html = `
    <div style="font-family: Inter, Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #1E293B; padding: 24px; border: 1px solid #E2E8F0; border-radius: 12px;">
      <h2 style="color: #142B4A; margin-top: 0;">Reset Your PlaceTrack Password</h2>
      <p>Hello ${safeHtmlName},</p>
      <p>We received a request to reset the password for your PlaceTrack account.</p>
      <p style="margin: 24px 0;">
        <a href="${resetUrl}" style="background-color: #2563EB; color: #FFFFFF; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600; display: inline-block;">
          Reset Password
        </a>
      </p>
      <p style="font-size: 13px; color: #475569;">This reset link expires in <strong>30 minutes</strong> and is valid for a single use only.</p>
      <p style="font-size: 12px; color: #64748B; word-break: break-all;">If the button does not work, copy and paste this link:<br/>${resetUrl}</p>
    </div>
  `;

  return await sendMail({
    to,
    subject,
    text,
    html,
    previewMeta: { label: 'Reset Password', url: resetUrl }
  });
};

export default {
  generateSecureToken,
  hashToken,
  setTestMailTransport,
  isSmtpConfigured,
  isDevEmailPreviewAllowed,
  sendVerificationEmail,
  sendPasswordResetEmail
};
