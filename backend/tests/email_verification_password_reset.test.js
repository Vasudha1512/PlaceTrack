/**
 * PlaceTrack - Email Verification & Password Recovery Verification Suite (Prompt 15)
 * Executes against an isolated test database ('placetrack_email_audit_test') so primary
 * and demo databases remain completely untouched.
 */

import dotenv from 'dotenv';
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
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
import { forgotPassword } from '../controllers/auth.controller.js';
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
  let tempDistPath = null;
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
    // 1. Production registration works WITHOUT SMTP and WITHOUT APP_URL; forgot-password still enforces SMTP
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
    delete process.env.APP_URL;

    process.env.NODE_ENV = 'production';
    const prodMissingSmtpReg = await api('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: 'nosmtp.prod@placetrack.test',
        password: 'ValidPassword123!',
        role: 'student',
        studentProfile: { fullName: 'No SMTP Prod Test' }
      })
    });
    const prodCreatedUser = await User.findOne({ email: 'nosmtp.prod@placetrack.test' });
    const prodForgotNoSmtp = await api('/api/v1/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: 'nosmtp.prod@placetrack.test' })
    });
    await User.deleteOne({ email: 'nosmtp.prod@placetrack.test' });

    record(
      'Registration & SMTP Policy',
      'Production registration succeeds without SMTP or APP_URL while forgot-password continues enforcing SMTP',
      prodMissingSmtpReg.status === 201 &&
        Boolean(prodMissingSmtpReg.data.token) &&
        !prodMissingSmtpReg.data.requiresEmailVerification &&
        !prodMissingSmtpReg.data.devVerificationUrl &&
        prodCreatedUser !== null &&
        prodForgotNoSmtp.status === 503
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
    record(
      'Registration Flow',
      'Student registration creates verified active user immediately without dispatching email',
      stuReg.status === 201 &&
        !stuReg.data.requiresEmailVerification &&
        Boolean(stuReg.data.token) &&
        stuReg.data.user?.isEmailVerified === true &&
        !rawVerifyToken
    );

    // ---------------------------------------------------------
    // 3. Existing unverified accounts & retired verification endpoints
    // ---------------------------------------------------------
    await User.updateOne({ email: studentEmail }, { $set: { isEmailVerified: false } });
    const unverifiedLogin = await api('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: studentEmail, password: studentPwd })
    });
    const initialJwt = unverifiedLogin.data.token;
    const meBeforeReset = await api('/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${initialJwt}` }
    });
    record(
      'Legacy Unverified Access',
      'Existing unverified student account can sign in and access /auth/me cleanly',
      unverifiedLogin.status === 200 && Boolean(initialJwt) && meBeforeReset.status === 200
    );

    const retiredVerifyRes = await api('/api/v1/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token: 'any-token' })
    });
    const retiredResendRes = await api('/api/v1/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email: studentEmail })
    });
    record(
      'Retired Endpoints',
      'Retired /verify-email and /resend-verification endpoints return HTTP 404',
      retiredVerifyRes.status === 404 && retiredResendRes.status === 404
    );

    // ---------------------------------------------------------
    // 4. Recruiter registration & role isolation still enforced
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
      'Recruiter and student remain blocked from Admin APIs (HTTP 403) without email verification step',
      recReg.status === 201 &&
        Boolean(recReg.data.token) &&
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
      'Direct User.create defaults isEmailVerified=true consistently across roles',
      directStudent.isEmailVerified === true &&
        directRecruiter.isEmailVerified === true &&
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
    const localApiBaseUrl = `${uiBackendUrl}/api`;

    const frontendDir = path.join(__dirname, '../../frontend');
    const viteBin = path.join(frontendDir, 'node_modules/vite/bin/vite.js');
    tempDistPath = path.join(os.tmpdir(), `placetrack_email_ui_${process.pid}`);
    execFileSync(process.execPath, [viteBin, 'build', '--outDir', tempDistPath, '--emptyOutDir'], {
      cwd: frontendDir,
      env: { ...process.env, VITE_API_BASE_URL: localApiBaseUrl },
      stdio: 'pipe'
    });

    const assetFiles = fs
      .readdirSync(path.join(tempDistPath, 'assets'))
      .filter((f) => f.endsWith('.js'))
      .map((f) => fs.readFileSync(path.join(tempDistPath, 'assets', f), 'utf8'));
    if (!assetFiles.some((src) => src.includes(localApiBaseUrl))) {
      throw new Error(`Isolated test frontend build did not embed local API URL ${localApiBaseUrl}`);
    }
    if (assetFiles.some((src) => src.includes('placetrack-backend-x2hz.onrender.com'))) {
      throw new Error('Isolated test frontend build leaked external Render backend URL');
    }

    const distApp = express();
    distApp.use(express.static(tempDistPath));
    distApp.get('*', (req, res) => {
      res.sendFile(path.join(tempDistPath, 'index.html'));
    });

    await new Promise((resolve, reject) => {
      uiFrontendServer = distApp.listen(0, '127.0.0.1', resolve);
      uiFrontendServer.on('error', reject);
    });
    const uiFrontendUrl = `http://127.0.0.1:${uiFrontendServer.address().port}`;

    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const escapedExternalUrls = [];
    const allowedFontHosts = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
    const isAllowedLocalOrFont = (rawUrl) => {
      if (rawUrl.startsWith('data:') || rawUrl.startsWith('blob:')) return true;
      const parsed = new URL(rawUrl);
      return (
        parsed.origin === uiFrontendUrl ||
        parsed.origin === uiBackendUrl ||
        allowedFontHosts.has(parsed.hostname)
      );
    };

    await context.route('**/*', async (route) => {
      const reqUrl = route.request().url();
      if (reqUrl.startsWith('data:') || reqUrl.startsWith('blob:')) {
        return route.continue();
      }
      const parsed = new URL(reqUrl);
      if (parsed.origin === uiFrontendUrl || parsed.origin === uiBackendUrl) {
        return route.continue();
      }
      if (parsed.hostname === 'fonts.googleapis.com') {
        return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
      }
      if (parsed.hostname === 'fonts.gstatic.com') {
        return route.fulfill({ status: 200, contentType: 'font/woff2', body: Buffer.alloc(0) });
      }
      escapedExternalUrls.push(`${route.request().resourceType()}:${reqUrl}`);
      return route.abort('blockedbyclient');
    });
    const page = await context.newPage();
    page.on('pageerror', (err) => console.error('UI PageError:', err.message));
    page.on('requestfailed', (req) => console.error('UI RequestFailed:', req.url(), req.failure()?.errorText));
    page.on('request', (req) => {
      if (!isAllowedLocalOrFont(req.url())) {
        escapedExternalUrls.push(`${req.resourceType()}:${req.url()}`);
      }
    });

    const uiEmail = 'ui.flow@placetrack.test';
    const uiPass1 = 'UiInitialPass123!';
    const uiPass2 = 'UiRecoveredPass456!';

    // Register via UI -> immediately enters Student Dashboard
    await page.goto(`${uiFrontendUrl}/register/student`, { waitUntil: 'networkidle' });
    await page.fill('input[name="fullName"]', 'Playwright Verifier');
    await page.fill('input[name="rollNumber"]', 'PW-VERIFY-01');
    await page.selectOption('select[name="department"]', 'Computer Science & Engineering');
    await page.fill('input[name="email"]', uiEmail);
    await page.fill('input[name="password"]', uiPass1);
    await page.click('button[type="submit"]');
    await page.waitForURL('**/student/dashboard', { timeout: 10000 });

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

    if (escapedExternalUrls.length > 0) {
      throw new Error(`Unexpected external requests detected: ${escapedExternalUrls.join(' | ')}`);
    }

    record(
      'Frontend UI E2E',
      'Full UI flow: Register -> Forgot Password -> Reset Password -> Student Login (local test server only)',
      page.url().includes('/student/dashboard') && escapedExternalUrls.length === 0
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
    if (tempDistPath) {
      try {
        fs.rmSync(tempDistPath, { recursive: true, force: true });
      } catch {}
    }
    await User.deleteMany({}).catch(() => {});
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.dropDatabase().catch(() => {});
      await mongoose.disconnect();
    }
    process.exit(process.exitCode || 0);
  }
}

runEmailAndRecoveryTests();
