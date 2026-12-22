/**
 * PlaceTrack - Email Verification & Password Recovery Verification Suite (Prompt 15)
 * Executes against an isolated test database ('placetrack_email_audit_test') so primary
 * and demo databases remain completely untouched.
 */

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { chromium } from '@playwright/test';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

import User from '../models/User.js';
import authRoutes, { createEmailActionRateLimiter } from '../routes/auth.routes.js';
import adminRoutes from '../routes/admin.routes.js';
import studentRoutes from '../routes/student.routes.js';
import companyRoutes from '../routes/company.routes.js';
import { resendVerification, forgotPassword } from '../controllers/auth.controller.js';
import { optionalProtect } from '../middleware/optionalAuth.middleware.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { setTestMailTransport, hashToken, getFrontendBaseUrl } from '../services/email.service.js';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/placetrack_email_audit_test';

async function runEmailAndRecoveryTests() {
  console.log('================================================================');
  console.log('   PROMPT 15 - EMAIL VERIFICATION & PASSWORD RECOVERY SUITE     ');
  console.log('================================================================\n');

  const results = [];
  const record = (category, name, passed, details = '') => {
    results.push({ category, name, passed, details });
    const mark = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${mark} [${category}] ${name}${details ? ' - ' + details : ''}`);
  };

  let apiServer = null;
  let uiBackendServer = null;
  let uiFrontendServer = null;
  let browser = null;
  const sentEmails = [];

  const installInMemoryTransport = () => {
    sentEmails.length = 0;
    setTestMailTransport(async (mail) => {
      sentEmails.push(mail);
    });
  };

  const extractTokenFromMail = (emailAddr) => {
    const mail = [...sentEmails].reverse().find((m) => m.to === emailAddr);
    const match = mail?.text?.match(/token=([a-f0-9]+)/i);
    return match ? match[1] : null;
  };

  try {
    installInMemoryTransport();
    await mongoose.connect(TEST_DB_URI);
    await User.deleteMany({});

    const app = express();
    app.use(cors({ origin: true, credentials: true }));
    app.use(express.json({ limit: '100kb' }));
    app.use('/api/v1/auth', authRoutes);
    app.use('/api/v1/admin', adminRoutes);
    app.use('/api/v1/students', studentRoutes);
    app.use('/api/v1/companies', companyRoutes);
    // Dedicated deterministic rate-limit & optionalProtect endpoints for audit tests
    app.post('/api/v1/test-rl/resend', createEmailActionRateLimiter(3), resendVerification);
    app.post('/api/v1/test-rl/forgot', createEmailActionRateLimiter(3), forgotPassword);
    app.get('/api/v1/test-optional', optionalProtect, (req, res) => {
      res.json({ authenticated: Boolean(req.user), role: req.user?.role || null });
    });
    app.use(errorHandler);

    await new Promise((resolve) => {
      apiServer = app.listen(0, '127.0.0.1', resolve);
    });
    const baseUrl = `http://127.0.0.1:${apiServer.address().port}`;

    const api = async (urlPath, options = {}) => {
      const res = await fetch(`${baseUrl}${urlPath}`, {
        ...options,
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
      });
      const data = await res.json().catch(() => ({}));
      return { status: res.status, data };
    };

    // ---------------------------------------------------------
    // 1. Missing SMTP policy: Production blocks 503 + rolls back; Local Dev provides safe devPreview
    // ---------------------------------------------------------
    const prevSmtpEnv = {
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_PORT: process.env.SMTP_PORT,
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASS: process.env.SMTP_PASS,
      APP_URL: process.env.APP_URL,
      CLIENT_URL: process.env.CLIENT_URL,
      REQUIRE_SMTP: process.env.REQUIRE_SMTP,
      NODE_ENV: process.env.NODE_ENV
    };
    setTestMailTransport(null);
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_PORT;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    delete process.env.REQUIRE_SMTP;

    // 1a. Production missing SMTP -> 503, no token/URL leaked, rolls back user
    process.env.NODE_ENV = 'production';
    process.env.APP_URL = 'https://placetrack.example.com';
    const prodMissingSmtpReg = await api('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: 'nosmtp.prod@placetrack.test',
        password: 'ValidPassword123!',
        role: 'student',
        studentProfile: { fullName: 'No SMTP Prod Test' }
      })
    });
    const prodOrphanedUser = await User.findOne({ email: 'nosmtp.prod@placetrack.test' });

    // 1b. Local development missing SMTP -> 201 with explicit devPreview link, still unverified
    process.env.NODE_ENV = 'development';
    const devMissingSmtpReg = await api('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: 'nosmtp.dev@placetrack.test',
        password: 'ValidPassword123!',
        role: 'student',
        studentProfile: { fullName: 'No SMTP Dev Test' }
      })
    });
    const devUser = await User.findOne({ email: 'nosmtp.dev@placetrack.test' });
    const devToken = devMissingSmtpReg.data?.devVerificationUrl?.match(/token=([a-f0-9]+)/i)?.[1] || '';
    const devLoginBeforeVerify = await api('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'nosmtp.dev@placetrack.test', password: 'ValidPassword123!' })
    });
    await User.deleteOne({ email: 'nosmtp.dev@placetrack.test' });

    record(
      'SMTP Config',
      'Missing SMTP enforces 503 rollback in production and safe dev-preview verification in local development',
      prodMissingSmtpReg.status === 503 &&
        !prodMissingSmtpReg.data.token &&
        !prodMissingSmtpReg.data.devVerificationUrl &&
        prodOrphanedUser === null &&
        devMissingSmtpReg.status === 201 &&
        devMissingSmtpReg.data.devPreview === true &&
        !!devToken &&
        !devMissingSmtpReg.data.token &&
        devUser?.isEmailVerified === false &&
        devLoginBeforeVerify.status === 403
    );

    Object.entries(prevSmtpEnv).forEach(([k, v]) => {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    });
    installInMemoryTransport();

    // ---------------------------------------------------------
    // 2. Student registration: hashed token stored, raw token withheld from API
    // ---------------------------------------------------------
    const studentEmail = 'verify.student@placetrack.test';
    const studentPwd = 'ValidPassword123!';
    const stuReg = await api('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: studentEmail,
        password: studentPwd,
        role: 'student',
        studentProfile: {
          fullName: 'Verify Student',
          rollNumber: 'VER-001',
          department: 'Computer Science & Engineering',
          graduationYear: 2026,
          CGPA: 8.7
        }
      })
    });

    const rawVerifyToken = extractTokenFromMail(studentEmail);
    const dbStudentWithTokens = await User.findOne({ email: studentEmail }).select(
      '+emailVerificationTokenHash +emailVerificationExpires'
    );
    const expectedVerifyHash = rawVerifyToken ? hashToken(rawVerifyToken) : '';

    record(
      'Email Verification',
      'Student registration hashes verification token (SHA-256) in MongoDB and never returns raw token in JSON',
      stuReg.status === 201 &&
        stuReg.data.requiresEmailVerification === true &&
        !stuReg.data.token &&
        stuReg.data.user?.isEmailVerified === false &&
        stuReg.data.user?.emailVerificationTokenHash === undefined &&
        !!rawVerifyToken &&
        dbStudentWithTokens?.emailVerificationTokenHash === expectedVerifyHash &&
        dbStudentWithTokens?.emailVerificationTokenHash !== rawVerifyToken
    );

    // ---------------------------------------------------------
    // 3. Unverified student blocked from login & protected routes
    // ---------------------------------------------------------
    const unverifiedLogin = await api('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: studentEmail, password: studentPwd })
    });
    record(
      'Email Verification',
      'Unverified student cannot log in (HTTP 403 requiresEmailVerification)',
      unverifiedLogin.status === 403 && unverifiedLogin.data.requiresEmailVerification === true && !unverifiedLogin.data.token
    );

    // ---------------------------------------------------------
    // 4. Invalid & Expired verification tokens rejected
    // ---------------------------------------------------------
    const invalidVerify = await api('/api/v1/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token: 'invalid-token-12345' })
    });
    record('Email Verification', 'Invalid verification token rejected with HTTP 400', invalidVerify.status === 400);

    // Simulate expiration directly in DB for student token
    await User.updateOne(
      { email: studentEmail },
      { $set: { emailVerificationExpires: new Date(Date.now() - 60 * 1000) } }
    );
    const expiredVerify = await api('/api/v1/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token: rawVerifyToken })
    });
    record('Email Verification', 'Expired verification token rejected with HTTP 400', expiredVerify.status === 400);

    // ---------------------------------------------------------
    // 5. Resend verification rate limiting + new valid token succeeds
    // ---------------------------------------------------------
    const rl1 = await api('/api/v1/test-rl/resend', {
      method: 'POST',
      body: JSON.stringify({ email: studentEmail })
    });
    const rl2 = await api('/api/v1/test-rl/resend', {
      method: 'POST',
      body: JSON.stringify({ email: 'nonexistent.user@placetrack.test' })
    });
    const rl3 = await api('/api/v1/test-rl/resend', {
      method: 'POST',
      body: JSON.stringify({ email: studentEmail })
    });
    const rl4 = await api('/api/v1/test-rl/resend', {
      method: 'POST',
      body: JSON.stringify({ email: studentEmail })
    });
    record(
      'Rate Limit & Privacy',
      'Resend verification returns generic non-enumerating 200 and enforces HTTP 429 rate limit',
      rl1.status === 200 &&
        rl2.status === 200 &&
        rl1.data.message === rl2.data.message &&
        rl3.status === 200 &&
        rl4.status === 429
    );

    const freshVerifyToken = extractTokenFromMail(studentEmail);
    const validVerify = await api('/api/v1/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token: freshVerifyToken })
    });
    record(
      'Email Verification',
      'Valid verification token marks user verified and redirects role',
      validVerify.status === 200 && validVerify.data.data?.role === 'student'
    );

    // Reused verification token rejected
    const reusedVerify = await api('/api/v1/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token: freshVerifyToken })
    });
    record('Email Verification', 'Reused verification token rejected with HTTP 400', reusedVerify.status === 400);

    // Verified student login succeeds & obtains JWT
    const verifiedLogin = await api('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: studentEmail, password: studentPwd })
    });
    const initialJwt = verifiedLogin.data.token;
    const meBeforeReset = await api('/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${initialJwt}` }
    });
    record(
      'Auth Flow',
      'Verified student login works and /auth/me accepts valid JWT',
      verifiedLogin.status === 200 && !!initialJwt && meBeforeReset.status === 200
    );

    // ---------------------------------------------------------
    // 6. Recruiter verification & role isolation still enforced
    // ---------------------------------------------------------
    const recEmail = 'verify.recruiter@placetrack.test';
    const recReg = await api('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: recEmail,
        password: 'ValidPassword123!',
        role: 'recruiter',
        recruiterProfile: { companyName: 'Verify Corp', designation: 'HR Lead' }
      })
    });
    const recVerifyToken = extractTokenFromMail(recEmail);
    await api('/api/v1/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token: recVerifyToken })
    });
    const recLogin = await api('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: recEmail, password: 'ValidPassword123!' })
    });
    const recAdminAttempt = await api('/api/v1/admin/stats', {
      headers: { Authorization: `Bearer ${recLogin.data.token}` }
    });
    const stuAdminAttempt = await api('/api/v1/admin/stats', {
      headers: { Authorization: `Bearer ${initialJwt}` }
    });
    record(
      'RBAC',
      'Verified recruiter and student remain blocked from Admin APIs (HTTP 403)',
      recReg.status === 201 &&
        recLogin.status === 200 &&
        recAdminAttempt.status === 403 &&
        stuAdminAttempt.status === 403
    );

    // ---------------------------------------------------------
    // 7. Password Recovery: Forgot, Invalid, Expired, Weak, Valid, Reused, Session Invalidation
    // ---------------------------------------------------------
    const fpExisting = await api('/api/v1/test-rl/forgot', {
      method: 'POST',
      body: JSON.stringify({ email: studentEmail })
    });
    const fpUnknown = await api('/api/v1/test-rl/forgot', {
      method: 'POST',
      body: JSON.stringify({ email: 'missing.account@placetrack.test' })
    });
    const fp3 = await api('/api/v1/test-rl/forgot', {
      method: 'POST',
      body: JSON.stringify({ email: studentEmail })
    });
    const fp4 = await api('/api/v1/test-rl/forgot', {
      method: 'POST',
      body: JSON.stringify({ email: studentEmail })
    });
    record(
      'Password Reset',
      'Forgot password returns generic non-enumerating 200 and enforces HTTP 429 rate limit',
      fpExisting.status === 200 &&
        fpUnknown.status === 200 &&
        fpExisting.data.message === fpUnknown.data.message &&
        fp3.status === 200 &&
        fp4.status === 429
    );

    const rawResetToken = extractTokenFromMail(studentEmail);
    const dbUserReset = await User.findOne({ email: studentEmail }).select('+passwordResetTokenHash');
    const resetHashStored = !!rawResetToken && dbUserReset?.passwordResetTokenHash === hashToken(rawResetToken);

    const invalidReset = await api('/api/v1/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token: 'bogus-reset-token', password: 'NewValidPassword123!' })
    });

    // Simulate expired reset token
    await User.updateOne(
      { email: studentEmail },
      { $set: { passwordResetExpires: new Date(Date.now() - 60 * 1000) } }
    );
    const expiredReset = await api('/api/v1/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token: rawResetToken, password: 'NewValidPassword123!' })
    });

    // Trigger fresh reset token
    await api('/api/v1/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: studentEmail })
    });
    const freshResetToken = extractTokenFromMail(studentEmail);

    const weakReset = await api('/api/v1/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token: freshResetToken, password: 'weak' })
    });

    const newStudentPwd = 'UpdatedPassword987!';
    const validReset = await api('/api/v1/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token: freshResetToken, password: newStudentPwd })
    });

    const reusedReset = await api('/api/v1/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token: freshResetToken, password: 'AnotherPassword123!' })
    });

    // Existing JWT must be invalidated by tokenVersion bump
    const oldJwtAfterReset = await api('/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${initialJwt}` }
    });
    const oldPwdLogin = await api('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: studentEmail, password: studentPwd })
    });
    const newPwdLogin = await api('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: studentEmail, password: newStudentPwd })
    });

    record(
      'Password Reset',
      'Reset rejects invalid/expired/weak tokens, applies single-use reset, and invalidates prior JWT sessions',
      resetHashStored &&
        invalidReset.status === 400 &&
        expiredReset.status === 400 &&
        weakReset.status === 400 &&
        validReset.status === 200 &&
        reusedReset.status === 400 &&
        oldJwtAfterReset.status === 401 &&
        oldPwdLogin.status === 401 &&
        newPwdLogin.status === 200 &&
        !!newPwdLogin.data.token
    );

    // ---------------------------------------------------------
    // 7b. Security Audit Checks: Fail-closed User defaults, Legacy Compatibility,
    //     optionalProtect Revocation & APP_URL Validation
    // ---------------------------------------------------------
    const directStudent = await User.create({
      email: 'direct.stu@placetrack.test',
      password: 'ValidPassword123!',
      role: 'student',
      studentProfile: { fullName: 'Direct Student' }
    });
    const directRecruiter = await User.create({
      email: 'direct.rec@placetrack.test',
      password: 'ValidPassword123!',
      role: 'recruiter',
      recruiterProfile: { companyName: 'Direct Corp' }
    });
    const directAdmin = await User.create({
      email: 'direct.adm@placetrack.test',
      password: 'ValidPassword123!',
      role: 'admin'
    });
    record(
      'Defaults & Safety',
      'Direct User.create fails closed (isEmailVerified=false) for student/recruiter and true for admin',
      directStudent.isEmailVerified === false &&
        directRecruiter.isEmailVerified === false &&
        directAdmin.isEmailVerified === true
    );

    // Simulated legacy user without stored isEmailVerified field in BSON
    const legacyHash = await bcrypt.hash('LegacyPass123!', 10);
    await User.collection.insertOne({
      email: 'legacy.user@placetrack.test',
      password: legacyHash,
      role: 'student',
      isActive: true,
      studentProfile: { fullName: 'Legacy User' },
      createdAt: new Date(),
      updatedAt: new Date()
    });
    const legacyLogin = await api('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'legacy.user@placetrack.test', password: 'LegacyPass123!' })
    });
    const legacyMe = await api('/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${legacyLogin.data.token}` }
    });
    record(
      'Legacy Users',
      'Existing legacy users lacking isEmailVerified BSON field are not locked out',
      legacyLogin.status === 200 && !!legacyLogin.data.token && legacyMe.status === 200
    );

    // optionalProtect must ignore revoked old JWT after reset & honor new JWT
    const optOld = await api('/api/v1/test-optional', {
      headers: { Authorization: `Bearer ${initialJwt}` }
    });
    const optNew = await api('/api/v1/test-optional', {
      headers: { Authorization: `Bearer ${newPwdLogin.data.token}` }
    });
    record(
      'Session Revocation',
      'optionalProtect rejects JWTs revoked by password reset while accepting newly issued JWTs',
      optOld.status === 200 && optOld.data.authenticated === false && optNew.status === 200 && optNew.data.authenticated === true
    );

    // APP_URL scheme & production base URL validation
    const prevAppEnv = { APP_URL: process.env.APP_URL, CLIENT_URL: process.env.CLIENT_URL, NODE_ENV: process.env.NODE_ENV };
    let badUrlBlocked = false;
    let missingProdUrlBlocked = false;
    try {
      process.env.APP_URL = 'javascript:alert(1)';
      try {
        getFrontendBaseUrl();
      } catch (e) {
        badUrlBlocked = e.statusCode === 503;
      }
      delete process.env.APP_URL;
      delete process.env.CLIENT_URL;
      process.env.NODE_ENV = 'production';
      try {
        getFrontendBaseUrl();
      } catch (e) {
        missingProdUrlBlocked = e.statusCode === 503;
      }
    } finally {
      Object.entries(prevAppEnv).forEach(([k, v]) => {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      });
    }
    record(
      'Email Config',
      'getFrontendBaseUrl rejects non-HTTP URLs and missing production base URLs cleanly',
      badUrlBlocked && missingProdUrlBlocked
    );

    // ---------------------------------------------------------
    // 8. Browser UI Flow via Playwright against compiled frontend/dist
    // ---------------------------------------------------------
    const uiApp = express();
    uiApp.use(cors({ origin: true, credentials: true }));
    uiApp.use(express.json({ limit: '100kb' }));
    uiApp.use('/api/v1/auth', authRoutes);
    uiApp.use('/api/v1/students', studentRoutes);
    uiApp.use('/api/v1/companies', companyRoutes);
    uiApp.use('/api/v1/admin', adminRoutes);
    uiApp.use(errorHandler);

    await new Promise((resolve, reject) => {
      uiBackendServer = uiApp.listen(0, '127.0.0.1', resolve);
      uiBackendServer.on('error', reject);
    });
    const uiBackendUrl = `http://127.0.0.1:${uiBackendServer.address().port}`;

    const distApp = express();
    const distPath = path.join(__dirname, '../../frontend/dist');
    distApp.use(express.static(distPath));
    distApp.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });

    await new Promise((resolve, reject) => {
      uiFrontendServer = distApp.listen(0, '127.0.0.1', resolve);
      uiFrontendServer.on('error', reject);
    });
    const uiFrontendUrl = `http://127.0.0.1:${uiFrontendServer.address().port}`;

    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    // Route compiled frontend API requests from localhost:5000 to our isolated ephemeral test server
    await context.route('http://localhost:5000/**', async (route) => {
      const targetUrl = route.request().url().replace('http://localhost:5000', uiBackendUrl);
      const response = await route.fetch({ url: targetUrl });
      await route.fulfill({ response });
    });
    const page = await context.newPage();
    page.on('pageerror', (err) => console.error('UI PageError:', err.message));
    page.on('requestfailed', (req) => console.error('UI RequestFailed:', req.url(), req.failure()?.errorText));

    const uiEmail = 'ui.flow@placetrack.test';
    const uiPass1 = 'UiInitialPass123!';
    const uiPass2 = 'UiRecoveredPass456!';

    // Register via UI
    await page.goto(`${uiFrontendUrl}/register/student`, { waitUntil: 'networkidle' });
    await page.fill('input[name="fullName"]', 'Playwright Verifier');
    await page.fill('input[name="rollNumber"]', 'PW-VERIFY-01');
    await page.selectOption('select[name="department"]', 'Computer Science & Engineering');
    await page.fill('input[name="email"]', uiEmail);
    await page.fill('input[name="password"]', uiPass1);
    await page.click('button[type="submit"]');
    await page.waitForSelector('text=Verify Your Email', { timeout: 10000 });

    // Resend verification via UI
    await page.goto(`${uiFrontendUrl}/resend-verification`, { waitUntil: 'networkidle' });
    await page.fill('input[name="email"]', uiEmail);
    await page.click('button[type="submit"]');
    await page.waitForSelector('text=Verification Request Received', { timeout: 10000 });

    // Verify email link in UI
    const uiVerifyToken = extractTokenFromMail(uiEmail);
    await page.goto(`${uiFrontendUrl}/verify-email?token=${uiVerifyToken}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('text=Email Verified Successfully', { timeout: 10000 });

    // Forgot password in UI
    await page.goto(`${uiFrontendUrl}/forgot-password`, { waitUntil: 'networkidle' });
    await page.fill('input[name="email"]', uiEmail);
    await page.click('button[type="submit"]');
    await page.waitForSelector('text=Check Your Email', { timeout: 10000 });

    // Reset password in UI
    const uiResetToken = extractTokenFromMail(uiEmail);
    await page.goto(`${uiFrontendUrl}/reset-password?token=${uiResetToken}`, { waitUntil: 'networkidle' });
    await page.fill('input[name="password"]', uiPass2);
    await page.fill('input[name="confirmPassword"]', uiPass2);
    await page.click('button[type="submit"]');
    await page.waitForSelector('text=Password Updated', { timeout: 10000 });

    // Sign in with newly reset password in UI
    await page.goto(`${uiFrontendUrl}/login/student`, { waitUntil: 'networkidle' });
    await page.fill('input[name="email"]', uiEmail);
    await page.fill('input[name="password"]', uiPass2);
    await page.click('button[type="submit"]');
    await page.waitForURL('**/student/dashboard', { timeout: 10000 });

    record(
      'Frontend UI E2E',
      'Full UI flow: Register -> Resend -> Verify Email -> Forgot Password -> Reset Password -> Student Login',
      page.url().includes('/student/dashboard')
    );

    console.log('\n================================================================');
    const total = results.length;
    const passed = results.filter((r) => r.passed).length;
    console.log(`PROMPT 15 EMAIL & RECOVERY SUITE: ${passed} / ${total} CHECKS PASSED`);
    console.log('================================================================\n');

    if (passed !== total) {
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('❌ Test suite error:', err);
    process.exitCode = 1;
  } finally {
    setTestMailTransport(null);
    if (browser) await browser.close().catch(() => {});
    if (uiFrontendServer) uiFrontendServer.close();
    if (uiBackendServer) uiBackendServer.close();
    if (apiServer) apiServer.close();
    await User.deleteMany({}).catch(() => {});
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.dropDatabase().catch(() => {});
      await mongoose.disconnect();
    }
    process.exit(process.exitCode || 0);
  }
}

runEmailAndRecoveryTests();
