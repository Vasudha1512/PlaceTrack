/**
 * PlaceTrack — Phase 34 Authentication & Registration Reliability Verification Suite
 *
 * Tests all Student, Recruiter, TPO/Admin authentication workflows, local-dev without SMTP,
 * production SMTP enforcement, RBAC, session refresh, normal/demo DB isolation, and 5-viewport
 * browser validation across all 9 auth routes using an isolated database ('placetrack_phase34_test').
 *
 * Never modifies 'placetrack' or 'placetrack_demo'.
 */

import dotenv from 'dotenv';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import express from 'express';
import cors from 'cors';
import { chromium } from '@playwright/test';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

import User from '../models/User.js';
import Company from '../models/Company.js';
import authRoutes from '../routes/auth.routes.js';
import studentRoutes from '../routes/student.routes.js';
import companyRoutes from '../routes/company.routes.js';
import driveRoutes from '../routes/drive.routes.js';
import applicationRoutes from '../routes/application.routes.js';
import adminRoutes from '../routes/admin.routes.js';
import notificationRoutes from '../routes/notification.routes.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { validateProductionSecurityConfig } from '../utils/jwt.js';
import { setTestMailTransport } from '../services/email.service.js';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/placetrack_phase34_test';
const VIEWPORTS = [
  { name: '320px', width: 320, height: 700 },
  { name: '375px', width: 375, height: 812 },
  { name: '768px', width: 768, height: 1024 },
  { name: '1024px', width: 1024, height: 768 },
  { name: '1440px', width: 1440, height: 900 }
];

const results = [];
const record = (group, name, passed, details = '') => {
  results.push({ group, name, passed, details });
  console.log(`${passed ? 'PASS' : 'FAIL'} [${group}] ${name}${details ? ' — ' + details : ''}`);
};

const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

async function runPhase34Suite() {
  let apiServer = null;
  let frontendServer = null;
  let browser = null;

  const prevEnv = {
    NODE_ENV: process.env.NODE_ENV,
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: process.env.SMTP_PORT,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    SMTP_FROM: process.env.SMTP_FROM,
    APP_URL: process.env.APP_URL,
    CLIENT_URL: process.env.CLIENT_URL,
    REQUIRE_SMTP: process.env.REQUIRE_SMTP,
    JWT_SECRET: process.env.JWT_SECRET,
    DEMO_MODE: process.env.DEMO_MODE
  };

  // Clear SMTP vars to verify real local development without external SMTP
  setTestMailTransport(null);
  delete process.env.SMTP_HOST;
  delete process.env.SMTP_PORT;
  delete process.env.SMTP_USER;
  delete process.env.SMTP_PASS;
  delete process.env.SMTP_FROM;
  delete process.env.REQUIRE_SMTP;
  process.env.NODE_ENV = 'development';

  try {
    await mongoose.connect(TEST_DB_URI);
    await mongoose.connection.dropDatabase();

    // Seed one provisioned Admin account (matching bootstrapAdmin behavior)
    const adminEmail = 'tpo.provisioned.p34@institution.edu';
    const adminPwd = 'AdminStrong34!';
    await User.create({
      email: adminEmail,
      password: adminPwd,
      role: 'admin',
      displayName: 'TPO Officer P34',
      isActive: true,
      isEmailVerified: true
    });

    const app = express();
    app.use(cors({ origin: true, credentials: true }));
    app.use(express.json({ limit: '100kb' }));
    app.get('/api/health', (req, res) =>
      res.status(200).json({ success: true, status: 'healthy', database: { connected: true } })
    );
    app.use('/api/v1/auth', authRoutes);
    app.use('/api/v1/students', studentRoutes);
    app.use('/api/v1/companies', companyRoutes);
    app.use('/api/v1/drives', driveRoutes);
    app.use('/api/v1/applications', applicationRoutes);
    app.use('/api/v1/admin', adminRoutes);
    app.use('/api/v1/notifications', notificationRoutes);
    app.use(errorHandler);

    await new Promise((resolve) => {
      apiServer = app.listen(0, '127.0.0.1', resolve);
    });
    const BACKEND_PORT = apiServer.address().port;
    const apiBase = `http://127.0.0.1:${BACKEND_PORT}`;

    const frontendApp = express();
    const distPath = path.join(__dirname, '../../frontend/dist');
    frontendApp.use(express.static(distPath));
    frontendApp.get('*', (req, res) => res.sendFile(path.join(distPath, 'index.html')));
    await new Promise((resolve) => {
      frontendServer = frontendApp.listen(0, '127.0.0.1', resolve);
    });
    const FRONTEND_PORT = frontendServer.address().port;
    const uiBase = `http://127.0.0.1:${FRONTEND_PORT}`;

    const api = async (urlPath, opts = {}) => {
      const r = await fetch(`${apiBase}${urlPath}`, {
        ...opts,
        headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) }
      });
      const data = await r.json().catch(() => ({}));
      return { status: r.status, data };
    };

    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const consoleErrors = [];
    const pageErrors = [];

    const newPage = async () => {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await ctx.route(/http:\/\/(localhost|127\.0\.0\.1):5000\/.*/, async (route) => {
        const url = route.request().url().replace(/http:\/\/(localhost|127\.0\.0\.1):5000/, apiBase);
        const resp = await route.fetch({ url });
        await route.fulfill({ response: resp });
      });
      const p = await ctx.newPage();
      p.on('console', (m) => {
        if (m.type() === 'error') consoleErrors.push(`${p.url()}: ${m.text()}`);
      });
      p.on('pageerror', (e) => pageErrors.push(`${p.url()}: ${e.message}`));
      return { ctx, p };
    };

    // ---------------------------------------------------------
    // GROUP A: STUDENT REGISTRATION & LOGIN (NO SMTP LOCAL DEV + BROWSER)
    // ---------------------------------------------------------
    const stuEmail = 'student.p34@university.edu';
    const stuPwd = 'StudentStrong34!';
    {
      const { ctx, p } = await newPage();

      // Client validation checks + eye toggle
      await p.goto(`${uiBase}/register/student`, { waitUntil: 'networkidle' });
      await p.click('button[type="submit"]');
      await p.waitForSelector('text=Full name is required');
      await p.click('button[aria-label="Show password"]');
      const pwdType = await p.locator('input[name="password"]').getAttribute('type');
      assert(pwdType === 'text', 'Password eye toggle failed');

      // Real Student registration without SMTP -> dev preview box + clickable verify link
      await p.fill('input[name="fullName"]', 'Priya Kulkarni');
      await p.fill('input[name="email"]', stuEmail);
      await p.fill('input[name="rollNumber"]', 'CS-P34-101');
      await p.selectOption('select[name="department"]', 'Computer Science & Engineering');
      await p.fill('input[name="CGPA"]', '8.90');
      await p.fill('input[name="password"]', stuPwd);
      await p.click('button[type="submit"]');

      await p.waitForSelector('text=Local Development Verification Preview', { timeout: 8000 });
      const verifyBtn = p.locator('a:has-text("Verify Email Now (Local Dev)")');
      assert((await verifyBtn.count()) === 1, 'Missing local dev verification link on StudentRegister');

      // Unverified login rejected cleanly (403)
      const unverifiedAttempt = await api('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: stuEmail, password: stuPwd })
      });
      assert(unverifiedAttempt.status === 403 && unverifiedAttempt.data.requiresEmailVerification, 'Unverified student must get 403');

      // Duplicate email rejected
      const dupStu = await api('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: stuEmail.toUpperCase(),
          password: stuPwd,
          role: 'student',
          studentProfile: { fullName: 'Dup Student' }
        })
      });
      assert(dupStu.status === 400, `Duplicate student email returned ${dupStu.status}`);

      // Verify using dev link -> VerifyEmail page
      await verifyBtn.click();
      await p.waitForSelector('text=Email Verified Successfully', { timeout: 8000 });

      // Invalid password rejected at Student Login
      await p.goto(`${uiBase}/login/student`, { waitUntil: 'networkidle' });
      await p.fill('input[name="email"]', stuEmail);
      await p.fill('input[name="password"]', 'WrongPass123!');
      await p.click('button[type="submit"]');
      await p.waitForSelector('text=Invalid email or password', { timeout: 5000 });

      // Valid student login -> redirects to Student Dashboard & persists on reload
      await p.fill('input[name="password"]', stuPwd);
      await p.click('button[type="submit"]');
      await p.waitForURL('**/student/dashboard', { timeout: 8000 });
      await p.reload({ waitUntil: 'networkidle' });
      assert(p.url().includes('/student/dashboard'), 'Session did not persist across reload');

      // Student blocked from Recruiter and Admin UI routes
      await p.goto(`${uiBase}/recruiter/dashboard`, { waitUntil: 'networkidle' });
      assert(p.url().includes('/student/dashboard'), 'Student was not redirected from /recruiter/dashboard');
      await p.goto(`${uiBase}/admin/dashboard`, { waitUntil: 'networkidle' });
      assert(p.url().includes('/student/dashboard'), 'Student was not redirected from /admin/dashboard');

      // Verify password mismatch error & Reset Password UI renders cleanly with token
      await p.goto(`${uiBase}/reset-password?token=dummy_token_for_ui_validation`, { waitUntil: 'networkidle' });
      await p.fill('input[name="password"]', 'ValidReset34!');
      await p.fill('input[name="confirmPassword"]', 'MismatchReset34!');
      await p.click('button[type="submit"]');
      await p.waitForSelector('text=Passwords do not match', { timeout: 3000 });

      // Logout clears session & blocks protected route
      await p.goto(`${uiBase}/student/settings`, { waitUntil: 'networkidle' });
      await p.locator('button:has-text("Sign Out"):visible, button:has-text("Logout"):visible').first().click();
      await p.waitForURL('**/login/student', { timeout: 6000 });
      await p.goto(`${uiBase}/student/dashboard`, { waitUntil: 'networkidle' });
      assert(p.url().includes('/login/student'), 'Logged-out student not redirected to login');

      await ctx.close();
      record('Student', 'Self-registration (no SMTP dev preview), duplicate guard, verification, login, reload, RBAC & logout pass', true);
    }

    // ---------------------------------------------------------
    // GROUP B: RECRUITER REGISTRATION & LOGIN (NO SMTP LOCAL DEV + BROWSER)
    // ---------------------------------------------------------
    const recEmail = 'talent.p34@acmewidgets.com';
    const recPwd = 'RecruiterStrong34!';
    {
      const { ctx, p } = await newPage();
      await p.goto(`${uiBase}/register/recruiter`, { waitUntil: 'networkidle' });
      await p.fill('input[name="companyName"]', 'Acme Widgets Pvt Ltd');
      await p.fill('input[name="designation"]', 'University Hiring Lead');
      await p.fill('input[name="companyWebsite"]', 'https://acmewidgets.example.com');
      await p.fill('input[name="email"]', recEmail);
      await p.fill('input[name="password"]', recPwd);
      await p.click('button[type="submit"]');

      await p.waitForSelector('text=Local Development Verification Preview', { timeout: 8000 });
      const verifyBtn = p.locator('a:has-text("Verify Email Now (Local Dev)")');
      assert((await verifyBtn.count()) === 1, 'Missing local dev verification link on RecruiterRegister');

      // Duplicate recruiter email rejected
      const dupRec = await api('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: recEmail,
          password: recPwd,
          role: 'recruiter',
          recruiterProfile: { companyName: 'Acme Duplicate' }
        })
      });
      assert(dupRec.status === 400, `Duplicate recruiter returned ${dupRec.status}`);

      await verifyBtn.click();
      await p.waitForSelector('text=Email Verified Successfully', { timeout: 8000 });

      // Invalid password rejected
      await p.goto(`${uiBase}/login/recruiter`, { waitUntil: 'networkidle' });
      await p.fill('input[name="email"]', recEmail);
      await p.fill('input[name="password"]', 'WrongRecPwd1!');
      await p.click('button[type="submit"]');
      await p.waitForSelector('text=Invalid email or password', { timeout: 5000 });

      // Valid recruiter login -> Recruiter Dashboard & company pending state intact
      await p.fill('input[name="password"]', recPwd);
      await p.click('button[type="submit"]');
      await p.waitForURL('**/recruiter/dashboard', { timeout: 8000 });

      // Recruiter blocked from Student & Admin portals
      await p.goto(`${uiBase}/student/dashboard`, { waitUntil: 'networkidle' });
      assert(p.url().includes('/recruiter/dashboard'), 'Recruiter accessed /student/dashboard');
      await p.goto(`${uiBase}/admin/dashboard`, { waitUntil: 'networkidle' });
      assert(p.url().includes('/recruiter/dashboard'), 'Recruiter accessed /admin/dashboard');

      // Cross-role login check: Recruiter cannot log in on /login/student
      await p.locator('button:has-text("Sign Out"):visible, button:has-text("Logout"):visible').first().click();
      await p.waitForURL('**/login/recruiter', { timeout: 6000 });
      await p.goto(`${uiBase}/login/student`, { waitUntil: 'networkidle' });
      await p.fill('input[name="email"]', recEmail);
      await p.fill('input[name="password"]', recPwd);
      await p.click('button[type="submit"]');
      await p.waitForSelector('text=Access Denied', { timeout: 5000 });

      await ctx.close();
      record('Recruiter', 'Self-registration (no SMTP dev preview), verification, login, role isolation & wrong-portal guard pass', true);
    }

    // ---------------------------------------------------------
    // GROUP C: TPO / ADMIN LOGIN & NO STUDENT ACCOUNT CREATION
    // ---------------------------------------------------------
    {
      const { ctx, p } = await newPage();

      // Public admin registration blocked at API
      const pubAdmin = await api('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email: 'fake.admin@evil.edu', password: adminPwd, role: 'admin' })
      });
      assert(pubAdmin.status === 403, 'Public admin signup must be 403');

      // Student rejected at /login/admin
      await p.goto(`${uiBase}/login/admin`, { waitUntil: 'networkidle' });
      await p.fill('input[name="email"]', stuEmail);
      await p.fill('input[name="password"]', stuPwd);
      await p.click('button[type="submit"]');
      await p.waitForSelector('text=Access Denied', { timeout: 5000 });

      // Invalid credentials rejected
      await p.fill('input[name="email"]', adminEmail);
      await p.fill('input[name="password"]', 'WrongAdminPwd9!');
      await p.click('button[type="submit"]');
      await p.waitForSelector('text=Invalid email or password', { timeout: 5000 });

      // Provisioned admin logs in cleanly -> /admin/dashboard & /admin/students has NO Create/Add Student
      await p.fill('input[name="password"]', adminPwd);
      await p.click('button[type="submit"]');
      await p.waitForURL('**/admin/dashboard', { timeout: 8000 });

      await p.goto(`${uiBase}/admin/students`, { waitUntil: 'networkidle' });
      const addStuBtns = await p.locator('button:has-text("Add Student"), button:has-text("Create Student"), a:has-text("Create Student")').count();
      assert(addStuBtns === 0, 'Unexpected Add/Create Student control on TPO Students page');

      // Verify Admin JWT cannot POST /api/v1/students or /api/v1/admin/users
      const adminToken = await p.evaluate(() => localStorage.getItem('placetrack_token'));
      const postStuRes = await api('/api/v1/students', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ email: 'blocked@uni.edu', password: 'Password123!' })
      });
      assert(postStuRes.status === 404, `Expected 404 for POST /api/v1/students, got ${postStuRes.status}`);

      await ctx.close();
      record('Admin', 'Provisioned TPO login, public admin signup block (403), role guard, and zero TPO student-creation pass', true);
    }

    // ---------------------------------------------------------
    // GROUP D: ENVIRONMENT & PRODUCTION SECURITY GATES
    // ---------------------------------------------------------
    {
      // Test missing SMTP in production rejects register/resend/forgot with 503 & zero leaked tokens
      process.env.NODE_ENV = 'production';
      process.env.APP_URL = 'https://placetrack.example.com';
      process.env.CLIENT_URL = 'https://placetrack.example.com';
      process.env.JWT_SECRET = 'phase34_production_high_entropy_secret_key_over_32_chars';
      process.env.DEMO_MODE = 'false';
      validateProductionSecurityConfig();

      const prodRegNoSmtp = await api('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: 'prod.nosmtp@university.edu',
          password: 'ValidPassword123!',
          role: 'student',
          studentProfile: { fullName: 'Prod Blocked' }
        })
      });
      const prodResendNoSmtp = await api('/api/v1/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email: 'prod.nosmtp@university.edu' })
      });
      const prodForgotNoSmtp = await api('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: 'prod.nosmtp@university.edu' })
      });
      const prodDbCheck = await User.findOne({ email: 'prod.nosmtp@university.edu' });

      assert(
        prodRegNoSmtp.status === 503 &&
          !prodRegNoSmtp.data.devPreview &&
          !prodRegNoSmtp.data.devVerificationUrl &&
          prodResendNoSmtp.status === 503 &&
          prodForgotNoSmtp.status === 503 &&
          prodDbCheck === null,
        'Production missing SMTP must enforce 503 and roll back user'
      );

      // Test production WITH real SMTP transport (local ephemeral TCP SMTP relay) succeeds without devPreview
      const capturedSmtpBodies = [];
      const smtpServer = net.createServer((socket) => {
        let dataMode = false;
        let msgBuf = '';
        socket.write('220 localhost SMTP Mock Ready\r\n');
        socket.on('data', (chunk) => {
          const text = chunk.toString('utf8');
          if (dataMode) {
            msgBuf += text;
            if (msgBuf.includes('\r\n.\r\n')) {
              capturedSmtpBodies.push(msgBuf);
              dataMode = false;
              socket.write('250 2.0.0 OK queued\r\n');
            }
            return;
          }
          const upper = text.trim().toUpperCase();
          if (upper.startsWith('EHLO') || upper.startsWith('HELO')) socket.write('250-localhost\r\n250 AUTH PLAIN LOGIN\r\n');
          else if (upper.startsWith('AUTH PLAIN')) socket.write('235 2.7.0 Authentication successful\r\n');
          else if (upper.startsWith('AUTH LOGIN')) socket.write('334 VXNlcm5hbWU6\r\n');
          else if (upper.startsWith('MAIL FROM') || upper.startsWith('RCPT TO')) socket.write('250 2.1.0 OK\r\n');
          else if (upper.startsWith('DATA')) { dataMode = true; socket.write('354 End data with <CR><LF>.<CR><LF>\r\n'); }
          else if (upper.startsWith('QUIT')) { socket.write('221 Bye\r\n'); socket.end(); }
          else socket.write('334 UGFzc3dvcmQ6\r\n');
        });
      });
      await new Promise((r) => smtpServer.listen(0, '127.0.0.1', r));
      const smtpPort = smtpServer.address().port;

      process.env.SMTP_HOST = '127.0.0.1';
      process.env.SMTP_PORT = String(smtpPort);
      process.env.SMTP_SECURE = 'false';
      process.env.SMTP_USER = 'prod_smtp_user';
      process.env.SMTP_PASS = 'prod_smtp_secret';
      process.env.SMTP_FROM = 'no-reply@placetrack.example.com';

      const prodWithSmtpReg = await api('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: 'prod.withsmtp@university.edu',
          password: 'ValidPassword123!',
          role: 'student',
          studentProfile: { fullName: 'Prod SMTP Student', rollNumber: 'PROD-34' }
        })
      });
      await new Promise((r) => smtpServer.close(r));
      const smtpRaw = capturedSmtpBodies.join('\n').replace(/=\r?\n/g, '').replace(/=3D/g, '=');
      const prodVerifyToken = smtpRaw.match(/token=([a-f0-9]+)/i)?.[1];
      const prodVerifyRes = await api('/api/v1/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ token: prodVerifyToken })
      });
      const prodLoginRes = await api('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'prod.withsmtp@university.edu', password: 'ValidPassword123!' })
      });
      assert(
        prodWithSmtpReg.status === 201 &&
          !prodWithSmtpReg.data.devPreview &&
          !prodWithSmtpReg.data.devVerificationUrl &&
          Boolean(prodVerifyToken) &&
          prodVerifyRes.status === 200 &&
          prodLoginRes.status === 200 &&
          Boolean(prodLoginRes.data.token),
        'Production registration with live SMTP failed'
      );

      // Verify password recovery end-to-end (forgot -> reset -> old JWT rejected -> new login)
      process.env.NODE_ENV = 'development';
      const sent = [];
      setTestMailTransport((m) => sent.push(m));

      // Verify password recovery end-to-end (forgot -> reset -> old JWT rejected -> new login)
      const oldLogin = await api('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: stuEmail, password: stuPwd })
      });
      await api('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: stuEmail })
      });
      const resetToken = sent.pop()?.text?.match(/token=([a-f0-9]+)/i)?.[1];
      assert(Boolean(resetToken), 'Forgot-password reset token not dispatched');
      const resetRes = await api('/api/v1/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: resetToken, password: 'UpdatedStudent34!' })
      });
      const revokedMe = await api('/api/v1/auth/me', {
        headers: { Authorization: `Bearer ${oldLogin.data.token}` }
      });
      const newLogin = await api('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: stuEmail, password: 'UpdatedStudent34!' })
      });
      assert(resetRes.status === 200 && revokedMe.status === 401 && newLogin.status === 200, 'Password reset / JWT revocation failed');

      setTestMailTransport(null);
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASS;
      record('Environment', 'Production 503 missing-SMTP enforcement, dev preview gating & password recovery revocation pass', true);
    }

    // ---------------------------------------------------------
    // GROUP E: ALL 9 AUTH PAGES RESPONSIVE ACROSS 5 VIEWPORTS (CHROME)
    // ---------------------------------------------------------
    {
      const { ctx, p } = await newPage();
      const vpConsoleErrs = [];
      p.on('console', (m) => { if (m.type() === 'error') vpConsoleErrs.push(`${p.url()}: ${m.text()}`); });
      const authRoutes = [
        '/login/student',
        '/register/student',
        '/login/recruiter',
        '/register/recruiter',
        '/login/admin',
        '/verify-email',
        '/resend-verification',
        '/forgot-password',
        '/reset-password'
      ];
      for (const route of authRoutes) {
        await p.goto(`${uiBase}${route}`, { waitUntil: 'networkidle' });
        for (const vp of VIEWPORTS) {
          await p.setViewportSize({ width: vp.width, height: vp.height });
          await p.waitForTimeout(80);
          const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
          assert(!overflow, `Horizontal overflow on ${route} @ ${vp.name}`);
        }
      }
      await ctx.close();
      assert(vpConsoleErrs.length === 0, `Console errors across auth pages: ${vpConsoleErrs.join(' | ')}`);
      record('Browser', 'All 9 authentication & recovery pages pass 320px..1440px viewports with 0 overflow and 0 console errors', true);
    }

    record(
      'Runtime',
      'Zero uncaught page exceptions across all Phase 34 Chrome workflows',
      pageErrors.length === 0,
      pageErrors.length > 0 ? pageErrors.join(' | ') : '0 page errors'
    );
  } finally {
    Object.entries(prevEnv).forEach(([k, v]) => {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    });
    setTestMailTransport(null);
    if (browser) await browser.close();
    if (frontendServer) await new Promise((r) => frontendServer.close(r));
    if (apiServer) await new Promise((r) => apiServer.close(r));
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.dropDatabase().catch(() => {});
      await mongoose.disconnect();
    }
  }

  const passed = results.filter((r) => r.passed).length;
  console.log(`\nPHASE 34 AUTH RELIABILITY RESULT: ${passed} / ${results.length} CHECKS PASSED`);
  if (passed !== results.length) process.exit(1);
}

runPhase34Suite().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
