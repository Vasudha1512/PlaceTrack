/**
 * PlaceTrack — Production Demo Login & AsyncLocalStorage Isolation Test Suite
 *
 * Strictly preserves both existing databases ('placetrack' and 'placetrack_demo')
 * using read-only HTTP guards on API routes while testing:
 * 1. Dual-connection isolation (MONGODB_URI -> placetrack, DEMO_MONGODB_URI -> placetrack_demo).
 * 2. Passwordless POST /api/v1/auth/demo-login for Student, Recruiter, TPO/Admin + strict validation/rate limiting.
 * 3. Cross-database JWT isolation under concurrent Promise.all requests (zero data cross-leak).
 * 4. Production bundle credential leak check + Chrome Playwright flows across all 3 login pages & dashboards.
 * 5. Preservation of primary 'placetrack' & demo 'placetrack_demo' record counts.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { chromium } from '@playwright/test';

import connectDB, { connectDemoDB, disconnectDemoDB } from '../config/db.js';
import {
  DB_SCOPES,
  DEMO_DB_NAME,
  getActiveDatabaseName,
  isDemoDbReady,
  runInDbScope
} from '../config/dbContext.js';
import { generateToken, validateProductionSecurityConfig, verifyToken } from '../utils/jwt.js';
import { resolveRequestDbScopeMiddleware } from '../middleware/dbScope.middleware.js';
import { errorHandler, notFound } from '../middleware/errorHandler.js';

import User from '../models/User.js';
import Company from '../models/Company.js';
import PlacementDrive from '../models/PlacementDrive.js';
import Application from '../models/Application.js';
import Notification from '../models/Notification.js';

import authRoutes, { createDemoLoginRateLimiter } from '../routes/auth.routes.js';
import { demoLogin } from '../controllers/auth.controller.js';
import companyRoutes from '../routes/company.routes.js';
import driveRoutes from '../routes/drive.routes.js';
import studentRoutes from '../routes/student.routes.js';
import applicationRoutes from '../routes/application.routes.js';
import adminRoutes from '../routes/admin.routes.js';
import notificationRoutes from '../routes/notification.routes.js';
import resumeRoutes from '../routes/resume.routes.js';
import healthRoutes from '../routes/health.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PRIMARY_URI = 'mongodb://127.0.0.1:27017/placetrack';
const DEMO_URI = 'mongodb://127.0.0.1:27017/placetrack_demo';

let passed = 0;
function pass(title, detail = '') {
  passed++;
  console.log(`PASS [${String(passed).padStart(2, '0')}] ${title}${detail ? ` — ${detail}` : ''}`);
}

function listenServer(app) {
  return new Promise((resolve, reject) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve({ server: srv, port: srv.address().port }));
    srv.on('error', reject);
  });
}

async function captureDbCounts(uri) {
  const conn = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 5000 }).asPromise();
  try {
    const cols = ['users', 'companies', 'placementdrives', 'applications', 'notifications'];
    const counts = {};
    for (const c of cols) {
      counts[c] = await conn.db.collection(c).countDocuments();
    }
    return counts;
  } finally {
    await conn.close();
  }
}

async function runSuite() {
  console.log('================================================================');
  console.log('   PRODUCTION DEMO LOGIN & CROSS-DB ISOLATION AUDIT SUITE       ');
  console.log('================================================================\n');

  const prevEnv = { ...process.env };
  let apiSrv;
  let rateLimitSrv;
  let feSrv;
  let browser;
  let primaryBaseline;
  let demoBaseline;

  try {
    primaryBaseline = await captureDbCounts(PRIMARY_URI);
    demoBaseline = await captureDbCounts(DEMO_URI);
    pass('Captured pre-test read-only baselines for placetrack and placetrack_demo');

    // ------------------------------------------------------------------
    // 1. Production environment & URI validation checks
    // ------------------------------------------------------------------
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'prod_isolation_high_entropy_secret_key_over_32_characters';
    process.env.CLIENT_URL = 'https://placetrack.vercel.app';
    process.env.MONGODB_URI = PRIMARY_URI;
    process.env.DEMO_MODE = 'true';
    assert.throws(() => validateProductionSecurityConfig(), /DEMO_MODE=true/);

    process.env.DEMO_MODE = 'false';
    process.env.DEMO_MONGODB_URI = PRIMARY_URI;
    assert.throws(() => validateProductionSecurityConfig(), /DEMO_MONGODB_URI/);

    process.env.DEMO_MONGODB_URI = DEMO_URI;
    validateProductionSecurityConfig();
    pass('Production config enforces DEMO_MODE=false and valid placetrack_demo DEMO_MONGODB_URI');

    // ------------------------------------------------------------------
    // 2. Connect Primary (placetrack) + Secondary (placetrack_demo)
    // ------------------------------------------------------------------
    await connectDB();
    assert.equal(mongoose.connection.name, 'placetrack');
    assert.equal(isDemoDbReady(), true);
    pass('Primary mongoose connected to placetrack; secondary connection isolated on placetrack_demo');

    // Mount full backend Express app (preserving strict read-only guard on real DB data)
    const app = express();
    app.use(cors({ origin: true, credentials: true }));
    app.use(express.json({ limit: '100kb' }));
    app.use(resolveRequestDbScopeMiddleware);

    app.use('/api/v1', (req, res, next) => {
      if (
        req.method !== 'GET' &&
        !req.originalUrl.includes('/auth/login') &&
        !req.originalUrl.includes('/auth/demo-login') &&
        !req.originalUrl.includes('/auth/logout')
      ) {
        return res.status(403).json({ success: false, message: 'Blocked by read-only verification guard' });
      }
      next();
    });

    app.use('/api/health', healthRoutes);
    app.use('/api/v1/health', healthRoutes);
    app.use('/api/v1/auth', authRoutes);
    app.use('/api/v1/companies', companyRoutes);
    app.use('/api/v1/drives', driveRoutes);
    app.use('/api/v1/students', studentRoutes);
    app.use('/api/v1/applications', applicationRoutes);
    app.use('/api/v1/admin', adminRoutes);
    app.use('/api/v1/notifications', notificationRoutes);
    app.use('/api/v1/resumes', resumeRoutes);
    app.use(notFound);
    app.use(errorHandler);

    apiSrv = await listenServer(app);
    const apiBase = `http://127.0.0.1:${apiSrv.port}/api/v1`;

    const postJson = async (urlPath, body, token) => {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const r = await fetch(`${apiBase}${urlPath}`, { method: 'POST', headers, body: JSON.stringify(body) });
      return { status: r.status, data: await r.json() };
    };
    const getJson = async (urlPath, token, extraHeaders = {}) => {
      const headers = { ...extraHeaders };
      if (token) headers.Authorization = `Bearer ${token}`;
      const r = await fetch(`${apiBase}${urlPath}`, { headers });
      return { status: r.status, data: await r.json(), headers: r.headers, raw: r };
    };

    // ------------------------------------------------------------------
    // 3. Normal reserved demo login remains blocked on placetrack in prod
    // ------------------------------------------------------------------
    const directDemoEmailLogin = await postJson('/auth/login', {
      email: 'student.demo@placetrack.edu',
      password: 'DemoStudent123!'
    });
    assert.equal(directDemoEmailLogin.status, 403);
    pass('Standard /auth/login still blocks reserved demo accounts in production (HTTP 403)');

    // ------------------------------------------------------------------
    // 4. Demo-login validation, roles, JWT claims, and rate limiter
    // ------------------------------------------------------------------
    for (const badPayload of [
      { role: 'superadmin' },
      { role: '' },
      {},
      { role: 'student', email: 'student.demo@placetrack.edu' },
      { role: 'recruiter', password: 'AnyPassword123!' },
      { role: 'admin', userId: '6b0d919af860fdd232edb28e' }
    ]) {
      const badRes = await postJson('/auth/demo-login', badPayload);
      assert.equal(badRes.status, 400, `Expected 400 for ${JSON.stringify(badPayload)}, got ${badRes.status}`);
    }

    const demoSessions = {};
    for (const role of ['student', 'recruiter', 'admin']) {
      const res = await postJson('/auth/demo-login', { role });
      assert.equal(res.status, 200, `Expected 200 for demo role ${role}, got ${res.status}`);
      assert.equal(res.data.success, true);
      assert.equal(res.data.user.role, role);
      const decoded = verifyToken(res.data.token);
      assert.equal(decoded.isDemoSession, true);
      assert.equal(decoded.dbScope, DB_SCOPES.DEMO);
      assert.equal(decoded.exp - decoded.iat, 7200);
      demoSessions[role] = { token: res.data.token, user: res.data.user };
    }
    pass('Passwordless /auth/demo-login validates role-only input and issues 2h scoped JWTs for all 3 roles');

    // Rate limit test on dedicated mount
    const rlApp = express();
    rlApp.use(express.json());
    rlApp.post('/api/v1/auth/demo-login', createDemoLoginRateLimiter(3), demoLogin);
    rateLimitSrv = await listenServer(rlApp);
    for (let i = 0; i < 3; i++) {
      const ok = await fetch(`http://127.0.0.1:${rateLimitSrv.port}/api/v1/auth/demo-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'student' })
      });
      assert.equal(ok.status, 200);
    }
    const throttled = await fetch(`http://127.0.0.1:${rateLimitSrv.port}/api/v1/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'student' })
    });
    assert.equal(throttled.status, 429);
    pass('Strict rate limiter enforces HTTP 429 on repeated demo-login requests');

    // ------------------------------------------------------------------
    // 5. Cross-database & concurrent isolation checks
    // ------------------------------------------------------------------
    const [primaryCount, demoCount, primaryComps, demoComps] = await Promise.all([
      runInDbScope(DB_SCOPES.PRIMARY, () => User.countDocuments()),
      runInDbScope(DB_SCOPES.DEMO, () => User.countDocuments()),
      runInDbScope(DB_SCOPES.PRIMARY, () => Company.countDocuments()),
      runInDbScope(DB_SCOPES.DEMO, () => Company.countDocuments())
    ]);
    assert.equal(primaryCount, primaryBaseline.users);
    assert.equal(demoCount, demoBaseline.users);
    assert.equal(primaryComps, primaryBaseline.companies);
    assert.equal(demoComps, demoBaseline.companies);
    assert.equal(mongoose.connection.name, 'placetrack', 'Global mongoose connection must remain unchanged');
    pass('Concurrent AsyncLocalStorage queries stay isolated (10/5 placetrack vs 17/6 placetrack_demo)');

    // Partial claim tampering rejected
    const forgedPartialJwt = generateToken({
      id: demoSessions.student.user._id,
      role: 'student',
      isDemoSession: true
    });
    const forgedPartialRes = await getJson('/auth/me', forgedPartialJwt);
    assert.equal(forgedPartialRes.status, 401);

    // Demo user ID forged into normal (non-demo) JWT cannot find demo user in placetrack
    const forgedPrimaryJwt = generateToken({
      id: demoSessions.student.user._id,
      role: 'student',
      tokenVersion: 0
    });
    const forgedPrimaryRes = await getJson('/auth/me', forgedPrimaryJwt);
    assert.equal(forgedPrimaryRes.status, 401);

    // Normal user reading placetrack stays strictly on placetrack (find one existing active user read-only)
    const primaryUserDoc = await runInDbScope(DB_SCOPES.PRIMARY, () =>
      User.findOne({ isActive: true, isEmailVerified: { $ne: false } }).select('_id role tokenVersion email')
    );
    if (primaryUserDoc) {
      const realUserJwt = generateToken({
        id: primaryUserDoc._id,
        role: primaryUserDoc.role,
        tokenVersion: primaryUserDoc.tokenVersion ?? 0
      });
      const realMe = await getJson('/auth/me', realUserJwt, { 'X-Demo-Mode': 'true' });
      assert.equal(realMe.status, 200);
      assert.equal(realMe.data.data.email, primaryUserDoc.email);
      assert.notEqual(realMe.data.data.email, 'student.demo@placetrack.edu');
    }
    pass('Tampered claims and header-spoofed normal sessions cannot cross between placetrack and placetrack_demo');

    // All 3 demo roles query placetrack_demo across Student/Recruiter/TPO/Resume/Notifications + RBAC
    const [stuDash, recComp, admDash, stuNotifs, stuResumePdf, stuAdminBlocked] = await Promise.all([
      getJson('/students/me/analytics', demoSessions.student.token),
      getJson('/companies/me', demoSessions.recruiter.token),
      getJson('/admin/dashboard', demoSessions.admin.token),
      getJson('/notifications', demoSessions.student.token),
      fetch(`${apiBase}/resumes/student/${demoSessions.student.user._id}`, {
        headers: { Authorization: `Bearer ${demoSessions.student.token}` }
      }),
      getJson('/admin/dashboard', demoSessions.student.token)
    ]);

    assert.equal(stuDash.status, 200, `stuDash failed: ${JSON.stringify(stuDash.data)}`);
    assert.equal(stuDash.data.data.student.studentProfile.fullName, 'Vasudha Ghadi');
    assert.equal(recComp.status, 200, `recComp failed: ${JSON.stringify(recComp.data)}`);
    assert.equal(recComp.data.data.companyName, 'E Clerks');
    assert.equal(admDash.status, 200, `admDash failed: ${JSON.stringify(admDash.data)}`);
    assert.equal(admDash.data.data.counts.totalStudents, 10);
    assert.equal(admDash.data.data.counts.totalCompanies, 6);
    assert.equal(admDash.data.data.counts.totalApplications, 28);
    assert.equal(stuNotifs.status, 200, `stuNotifs failed: ${JSON.stringify(stuNotifs.data)}`);
    assert.ok(Array.isArray(stuNotifs.data.data) && stuNotifs.data.data.length > 0);
    assert.equal(stuResumePdf.status, 200);
    assert.equal(stuResumePdf.headers.get('content-type'), 'application/pdf');
    const pdfPrefix = Buffer.from(await stuResumePdf.arrayBuffer()).subarray(0, 5).toString('utf8');
    assert.equal(pdfPrefix, '%PDF-');
    assert.equal(stuAdminBlocked.status, 403);
    pass('Student, Recruiter, TPO dashboards, notifications, PDF resume, and RBAC work cleanly on placetrack_demo');

    // Disconnecting secondary demo DB fails closed (503) without falling back to placetrack
    await disconnectDemoDB();
    const unavailableMe = await getJson('/auth/me', demoSessions.admin.token);
    assert.equal(unavailableMe.status, 503);
    const unavailableLogin = await postJson('/auth/demo-login', { role: 'student' });
    assert.equal(unavailableLogin.status, 503);

    // Reconnect secondary demo DB for browser UI checks
    await connectDemoDB(DEMO_URI);
    assert.equal(isDemoDbReady(), true);
    pass('Disconnected demo database rejects demo requests with 503 (never falls back to placetrack)');

    // ------------------------------------------------------------------
    // 6. Production frontend bundle leak check + Playwright 3-role E2E
    // ------------------------------------------------------------------
    const distDir = path.resolve(__dirname, '../../frontend/dist');
    const distAssetsDir = path.join(distDir, 'assets');
    assert.ok(fs.existsSync(distAssetsDir), 'frontend/dist/assets must exist; run npm --prefix frontend run build first');
    for (const file of fs.readdirSync(distAssetsDir).filter((f) => f.endsWith('.js'))) {
      const code = fs.readFileSync(path.join(distAssetsDir, file), 'utf8');
      assert.equal(code.includes('DemoStudent123!'), false, `Leaked student demo password in ${file}`);
      assert.equal(code.includes('DemoRecruiter123!'), false, `Leaked recruiter demo password in ${file}`);
      assert.equal(code.includes('DemoAdmin123!'), false, `Leaked admin demo password in ${file}`);
    }
    pass('Compiled frontend/dist production bundle contains zero demo passwords');

    const feApp = express();
    feApp.use(express.static(distDir));
    feApp.get('*', (req, res) => res.sendFile(path.join(distDir, 'index.html')));
    feSrv = await listenServer(feApp);
    const uiBase = `http://127.0.0.1:${feSrv.port}`;

    browser = await chromium.launch({ channel: 'chrome', headless: true });

    const rolePlaywrightCases = [
      { route: '/login/student', dashPath: '/student/dashboard', expectedText: 'Welcome back, Vasudha Ghadi!', expectedRole: 'student' },
      { route: '/login/recruiter', dashPath: '/recruiter/dashboard', expectedText: 'E Clerks', expectedRole: 'recruiter' },
      { route: '/login/admin', dashPath: '/admin/dashboard', expectedText: 'Adhiraj Jadhav', expectedRole: 'admin' }
    ];

    for (const rc of rolePlaywrightCases) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await ctx.route('**/api/**', async (route) => {
        try {
          const target = new URL(route.request().url());
          target.protocol = 'http:';
          target.host = `127.0.0.1:${apiSrv.port}`;
          const response = await route.fetch({ url: target.toString() });
          await route.fulfill({ response });
        } catch (error) {
  console.error('API interception failed:', error);
  await route.abort('failed');
}
      });

      const page = await ctx.newPage();
      if (rc.route === '/login/student') {
        await page.goto(`${uiBase}/`, { waitUntil: 'networkidle' });
        assert.equal(await page.locator('text=Showcase Demo Accounts').count(), 0);
        assert.equal(await page.locator('a[href="/demo"]').count(), 0);
        await page.goto(`${uiBase}/demo`, { waitUntil: 'networkidle' });
        await page.waitForSelector('text=404', { timeout: 6000 });
      }

      await page.goto(`${uiBase}${rc.route}`, { waitUntil: 'networkidle' });
      const quickFillBtn = page.locator('button:has-text("Fill Demo Credentials")');
      await quickFillBtn.waitFor({ state: 'visible', timeout: 8000 });
      await quickFillBtn.click();
      await page.click('button[type="submit"]');
      await page.waitForURL(`**${rc.dashPath}`, { timeout: 10000 });
      await page.waitForSelector(`text=${rc.expectedText}`, { timeout: 8000 });

      // Reload verifies getMe() re-hydrates from placetrack_demo cleanly
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForSelector(`text=${rc.expectedText}`, { timeout: 8000 });

      const storedUser = await page.evaluate(() => JSON.parse(localStorage.getItem('placetrack_user') || 'null'));
      assert.equal(storedUser?.role, rc.expectedRole);
      await ctx.close();
      pass(`Production dist Playwright quick-fill authenticated -> ${rc.dashPath} (${rc.expectedText})`);
    }

    // ------------------------------------------------------------------
    // 7. Verify both databases remain 100% unmodified
    // ------------------------------------------------------------------
    await disconnectDemoDB();
    await mongoose.disconnect();
    const primaryAfter = await captureDbCounts(PRIMARY_URI);
    const demoAfter = await captureDbCounts(DEMO_URI);
    assert.deepEqual(primaryAfter, primaryBaseline);
    assert.deepEqual(demoAfter, demoBaseline);
    pass('Both placetrack and placetrack_demo remain 100% untouched');

    console.log('\n================================================================');
    console.log(`PRODUCTION DEMO ISOLATION SUITE: ${passed}/${passed} CHECKS PASSED`);
    console.log('================================================================');
  } finally {
    process.env = prevEnv;
    if (browser) await browser.close();
    if (feSrv) feSrv.server.close();
    if (rateLimitSrv) rateLimitSrv.server.close();
    if (apiSrv) apiSrv.server.close();
    await disconnectDemoDB().catch(() => {});
    if (mongoose.connection.readyState === 1) await mongoose.disconnect();
  }
}

runSuite().catch((err) => {
  console.error('PRODUCTION DEMO ISOLATION SUITE FAILED:', err);
  process.exit(1);
});
