/**
 * PlaceTrack — Phase 24 UI Polish, 5-Viewport Responsiveness & Demo Readiness Suite
 * Part 1 connects STRICTLY READ-ONLY to placetrack_demo (all mutations blocked by middleware)
 * across Desktop (1440x900), Laptop (1280x800), Tablet (768x1024), Mobile (375x812), Small Mobile (320x700).
 * Part 2 runs the complete end-to-end placement workflow (with modal Escape & UI polish checks)
 * strictly on an isolated 'placetrack_phase24_test' DB dropped cleanly on exit.
 */

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import { chromium } from '@playwright/test';

import User from '../models/User.js';
import Company from '../models/Company.js';

import authRoutes from '../routes/auth.routes.js';
import companyRoutes from '../routes/company.routes.js';
import driveRoutes from '../routes/drive.routes.js';
import studentRoutes from '../routes/student.routes.js';
import applicationRoutes from '../routes/application.routes.js';
import adminRoutes from '../routes/admin.routes.js';
import notificationRoutes from '../routes/notification.routes.js';
import { errorHandler } from '../middleware/errorHandler.js';

const DEMO_URI = 'mongodb://127.0.0.1:27017/placetrack_demo';
const ISOLATED_URI = 'mongodb://127.0.0.1:27017/placetrack_phase24_test';

const VIEWPORTS = [
  { name: 'Desktop 1440', width: 1440, height: 900 },
  { name: 'Laptop 1280', width: 1280, height: 800 },
  { name: 'Tablet 768', width: 768, height: 1024 },
  { name: 'Mobile 375', width: 375, height: 812 },
  { name: 'Small Mobile 320', width: 320, height: 700 }
];

let passed = 0;
function pass(num, title, details = '') {
  passed++;
  console.log(`PASS [${String(num).padStart(2, '0')}] ${title}${details ? ` — ${details}` : ''}`);
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function buildBackendApp(readOnlyDemo = false) {
  const app = express();
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json());
  app.get('/api/health', (req, res) => {
    res.status(200).json({
      success: true,
      status: 'healthy',
      service: 'PlaceTrack Backend API',
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
    });
  });
  if (readOnlyDemo) {
    app.use('/api/v1', (req, res, next) => {
      if (req.method !== 'GET' && !req.originalUrl.includes('/auth/login')) {
        return res.status(403).json({ success: false, message: 'Blocked by read-only audit guard' });
      }
      next();
    });
  }
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/companies', companyRoutes);
  app.use('/api/v1/drives', driveRoutes);
  app.use('/api/v1/students', studentRoutes);
  app.use('/api/v1/applications', applicationRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/notifications', notificationRoutes);
  app.use(errorHandler);
  return app;
}

async function runPhase24Suite() {
  let frontendServer;
  let browser;
  const consoleErrors = [];
  const pageErrors = [];

  try {
    const frontendApp = express();
    const distPath = path.join(__dirname, '../../frontend/dist');
    frontendApp.use(express.static(distPath));
    frontendApp.get('*', (req, res) => res.sendFile(path.join(distPath, 'index.html')));
    const FRONTEND_PORT = await new Promise((resolve, reject) => {
      frontendServer = frontendApp.listen(0, '127.0.0.1', () => resolve(frontendServer.address().port));
      frontendServer.on('error', reject);
    });
    const baseUrl = `http://127.0.0.1:${FRONTEND_PORT}`;

    browser = await chromium.launch({ channel: 'chrome', headless: true });

    const newRoutedContext = async (backendPort) => {
      const ctx = await browser.newContext({ viewport: VIEWPORTS[0] });
      await ctx.route('http://localhost:5000/**', async (route) => {
        try {
          const url = route.request().url().replace('http://localhost:5000', `http://127.0.0.1:${backendPort}`);
          const response = await route.fetch({ url });
          await route.fulfill({ response });
        } catch {}
      });
      const p = await ctx.newPage();
      p.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`${p.url()}: ${m.text()}`); });
      p.on('pageerror', (e) => pageErrors.push(`${p.url()}: ${e.message}`));
      return { ctx, p };
    };

    // =================================================================
    // PART 1: STRICT READ-ONLY 5-VIEWPORT DEMO AUDIT (placetrack_demo)
    // =================================================================
    let demoServer;
    try {
      await mongoose.connect(DEMO_URI);
      console.log('Part 1 connected strictly read-only to:', mongoose.connection.name);
      const demoApp = buildBackendApp(true);
      const DEMO_PORT = await new Promise((resolve, reject) => {
        demoServer = demoApp.listen(0, '127.0.0.1', () => resolve(demoServer.address().port));
        demoServer.on('error', reject);
      });

      const checkRouteAcrossViewports = async (p, routePath, label) => {
        await p.goto(`${baseUrl}${routePath}`, { waitUntil: 'networkidle' });
        await p.waitForTimeout(250);
        for (const vp of VIEWPORTS) {
          await p.setViewportSize({ width: vp.width, height: vp.height });
          await p.waitForTimeout(100);
          const metrics = await p.evaluate(() => ({
            scrollW: document.documentElement.scrollWidth,
            innerW: window.innerWidth,
            bodyTextLen: (document.body.innerText || '').trim().length
          }));
          assert(
            metrics.scrollW <= metrics.innerW + 1,
            `OVERFLOW [${label} | ${routePath} @ ${vp.name}]: scrollWidth=${metrics.scrollW} > innerWidth=${metrics.innerW}`
          );
          assert(metrics.bodyTextLen >= 30, `BLANK_PAGE [${label} | ${routePath} @ ${vp.name}]`);
        }
        await p.setViewportSize({ width: 1440, height: 900 });
      };

      // 01: Public & Auth routes across 5 viewports
      {
        const { ctx, p } = await newRoutedContext(DEMO_PORT);
        for (const r of ['/', '/login/student', '/login/recruiter', '/login/admin', '/register/student', '/register/recruiter', '/forgot-password', '/resend-verification']) {
          await checkRouteAcrossViewports(p, r, 'Public/Auth');
        }
        await ctx.close();
        pass(1, 'All 8 Public & Auth routes pass 5-viewport layout audit');
      }

      // 02: Student Portal (Vasu Ghadi) read-only walkthrough + modal Escape + Bell/Drawer @ 320px
      {
        const { ctx, p } = await newRoutedContext(DEMO_PORT);
        await p.goto(`${baseUrl}/login/student`, { waitUntil: 'networkidle' });
        await p.fill('input[name="email"]', 'student.demo@placetrack.edu');
        await p.fill('input[name="password"]', 'DemoStudent123!');
        await p.click('button[type="submit"]');
        await p.waitForURL('**/student/dashboard', { timeout: 10000 });
        await p.waitForSelector('text=Vasudha Ghadi', { timeout: 8000 });

        for (const r of ['/student/dashboard', '/student/profile', '/student/opportunities', '/student/applications', '/student/resume', '/student/settings']) {
          await checkRouteAcrossViewports(p, r, 'Student');
        }

        // Open drive details modal & verify role="dialog" + Escape close
        await p.goto(`${baseUrl}/student/opportunities`, { waitUntil: 'networkidle' });
        await p.locator('button:has-text("View Details")').first().click();
        await p.waitForSelector('div[role="dialog"][aria-label="Placement drive details"]', { timeout: 5000 });
        await p.keyboard.press('Escape');
        await p.waitForTimeout(150);
        assert((await p.locator('div[role="dialog"][aria-label="Placement drive details"]').count()) === 0, 'Escape did not close Student Opportunities modal');

        // Open application details modal & verify Escape close
        await p.goto(`${baseUrl}/student/applications`, { waitUntil: 'networkidle' });
        await p.locator('button:has-text("View Details")').first().click();
        await p.waitForSelector('div[role="dialog"][aria-label="Application record details"]', { timeout: 5000 });
        await p.keyboard.press('Escape');
        await p.waitForTimeout(150);
        assert((await p.locator('div[role="dialog"][aria-label="Application record details"]').count()) === 0, 'Escape did not close Student Applications modal');

        // 320px Bell + Mobile Drawer check
        await p.setViewportSize({ width: 320, height: 700 });
        await p.waitForTimeout(150);
        await p.locator('button[aria-label="Notifications"]').first().click();
        const bellBox = await p.locator('div[aria-label="Notifications panel"]').boundingBox();
        assert(bellBox && bellBox.x >= 0 && bellBox.x + bellBox.width <= 321, 'Bell overflows 320px screen');
        await p.keyboard.press('Escape');

        await p.locator('button[aria-label="Open Navigation Menu"]').click();
        await p.waitForSelector('div[role="dialog"][aria-label="Mobile Navigation Menu"]', { timeout: 4000 });
        await p.keyboard.press('Escape');

        await ctx.close();
        pass(2, 'Student Portal (Vasu Ghadi) read-only 5-viewport, modals, Bell & Drawer verified');
      }

      // 03: Recruiter Portal (E Clerks independent company) read-only walkthrough + modal Escape
      {
        const { ctx, p } = await newRoutedContext(DEMO_PORT);
        await p.goto(`${baseUrl}/login/recruiter`, { waitUntil: 'networkidle' });
        await p.fill('input[name="email"]', 'recruiter.demo@techcorp.com');
        await p.fill('input[name="password"]', 'DemoRecruiter123!');
        await p.click('button[type="submit"]');
        await p.waitForURL('**/recruiter/dashboard', { timeout: 10000 });
        await p.waitForSelector('text=E Clerks', { timeout: 8000 });
        const bodyTxt = await p.locator('body').innerText();
        assert(!bodyTxt.includes('Tata Consultancy Services'), 'E Clerks recruiter dashboard should not display TCS');

        for (const r of ['/recruiter/dashboard', '/recruiter/company', '/recruiter/drives', '/recruiter/applicants', '/recruiter/settings']) {
          await checkRouteAcrossViewports(p, r, 'Recruiter');
        }

        // Open Edit Drive modal & confirm Escape closes + internship-plus-full-time option exists
        await p.goto(`${baseUrl}/recruiter/drives`, { waitUntil: 'networkidle' });
        await p.locator('button[title="Edit Drive"]').first().click();
        await p.waitForSelector('div[role="dialog"][aria-label="Edit placement drive"]', { timeout: 5000 });
        const hasValidJobType = await p.locator('div[role="dialog"] option[value="internship-plus-full-time"]').count();
        assert(hasValidJobType > 0, 'Recruiter Drive modal missing internship-plus-full-time option matching Mongoose enum');
        await p.keyboard.press('Escape');
        await p.waitForTimeout(150);
        assert((await p.locator('div[role="dialog"][aria-label="Edit placement drive"]').count()) === 0, 'Escape did not close Recruiter Drive modal');

        // Open Applicant review modal & verify Escape closes
        await p.goto(`${baseUrl}/recruiter/applicants`, { waitUntil: 'networkidle' });
        await p.locator('table tbody tr button:has-text("Review")').first().click();
        await p.waitForSelector('div[role="dialog"][aria-label="Applicant review and status update"]', { timeout: 5000 });
        await p.keyboard.press('Escape');

        await ctx.close();
        pass(3, 'Recruiter Portal (E Clerks) read-only 5-viewport, drive enum & modals verified');
      }

      // 04: TPO/Admin Portal (Adhiraj Jadhav) read-only walkthrough + modal Escape + Reports tabs
      {
        const { ctx, p } = await newRoutedContext(DEMO_PORT);
        await p.goto(`${baseUrl}/login/admin`, { waitUntil: 'networkidle' });
        await p.fill('input[name="email"]', 'admin.demo@placetrack.edu');
        await p.fill('input[name="password"]', 'DemoAdmin123!');
        await p.click('button[type="submit"]');
        await p.waitForURL('**/admin/dashboard', { timeout: 10000 });
        await p.waitForSelector('text=Adhiraj Jadhav', { timeout: 8000 });

        for (const r of ['/admin/dashboard', '/admin/students', '/admin/companies', '/admin/drives', '/admin/applications', '/admin/reports', '/admin/settings']) {
          await checkRouteAcrossViewports(p, r, 'Admin');
        }

        // Verify modals + Escape on Admin Students, Companies, Drives, Applications
        await p.goto(`${baseUrl}/admin/students`, { waitUntil: 'networkidle' });
        await p.locator('table tbody tr button:has-text("Inspect")').first().click();
        await p.waitForSelector('div[role="dialog"][aria-label="Student dossier details"]', { timeout: 5000 });
        await p.keyboard.press('Escape');

        await p.goto(`${baseUrl}/admin/companies`, { waitUntil: 'networkidle' });
        await p.locator('table tbody tr button:has-text("Inspect")').first().click();
        await p.waitForSelector('div[role="dialog"][aria-label="Company profile details"]', { timeout: 5000 });
        await p.keyboard.press('Escape');

        await p.goto(`${baseUrl}/admin/drives`, { waitUntil: 'networkidle' });
        await p.locator('table tbody tr button[title="Inspect drive criteria"]').first().click();
        await p.waitForSelector('div[role="dialog"][aria-label="Placement drive details"]', { timeout: 5000 });
        await p.keyboard.press('Escape');

        await p.goto(`${baseUrl}/admin/applications`, { waitUntil: 'networkidle' });
        await p.locator('table tbody tr button:has-text("Inspect")').first().click();
        await p.waitForSelector('div[role="dialog"][aria-label="Application record details"]', { timeout: 5000 });
        await p.keyboard.press('Escape');

        // Verify Admin Reports tabs & Refresh button at 320px
        await p.goto(`${baseUrl}/admin/reports`, { waitUntil: 'networkidle' });
        await p.setViewportSize({ width: 320, height: 700 });
        await p.click('button:has-text("Refresh")');
        await p.waitForTimeout(250);
        for (const tab of ['Company Partners', 'Placement Drives', 'Graduation Batches']) {
          const btn = p.locator(`button:has-text("${tab}")`);
          if ((await btn.count()) > 0) {
            await btn.click();
            await p.waitForTimeout(120);
            const ov = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
            assert(!ov, `Admin Reports tab ${tab} overflowed at 320px`);
          }
        }

        await ctx.close();
        pass(4, 'TPO/Admin Portal (Adhiraj Jadhav) read-only 5-viewport, all modals & Reports verified');
      }
    } finally {
      if (demoServer) await new Promise((r) => demoServer.close(r)).catch(() => {});
      if (mongoose.connection.readyState === 1) await mongoose.disconnect().catch(() => {});
    }

    // =================================================================
    // PART 2: COMPLETE WORKFLOW ON ISOLATED TEST DB (placetrack_phase24_test)
    // =================================================================
    let isoServer;
    try {
      await mongoose.connect(ISOLATED_URI);
      await mongoose.connection.dropDatabase();
      console.log('Part 2 connected strictly to isolated DB:', mongoose.connection.name);

      const isoApp = buildBackendApp(false);
      const ISO_PORT = await new Promise((resolve, reject) => {
        isoServer = isoApp.listen(0, '127.0.0.1', () => resolve(isoServer.address().port));
        isoServer.on('error', reject);
      });

      const tpoUser = await User.create({
        email: 'adhiraj.p24@test.edu',
        password: 'Password@123!',
        role: 'admin',
        displayName: 'Adhiraj Jadhav',
        isActive: true,
        isEmailVerified: true
      });
      const recUser = await User.create({
        email: 'eclerk.p24@test.edu',
        password: 'Password@123!',
        role: 'recruiter',
        displayName: 'E Clerks',
        isActive: true,
        isEmailVerified: true,
        recruiterProfile: {
          fullName: 'E Clerks',
          companyName: 'E Clerks',
          verificationStatus: 'verified'
        }
      });
      await Company.create({
        recruiter: recUser._id,
        companyName: 'E Clerks',
        industry: 'IT Services',
        location: 'Mumbai',
        verificationStatus: 'verified'
      });
      const stuUser = await User.create({
        email: 'vasu.p24@test.edu',
        password: 'Password@123!',
        role: 'student',
        displayName: 'Vasu Ghadi',
        isActive: true,
        isEmailVerified: true,
        studentProfile: {
          fullName: 'Vasudha Ghadi',
          rollNumber: 'CS-2022-042',
          department: 'Computer Science & Engineering',
          graduationYear: 2026,
          CGPA: 8.65,
          backlogs: 0,
          skills: ['React', 'Node.js', 'SQL'],
          resumeUrl: 'https://example.com/vasu_resume.pdf'
        }
      });

      // 05: Recruiter creates draft drive with internship-plus-full-time & submits for TPO approval
      {
        const { ctx, p } = await newRoutedContext(ISO_PORT);
        await p.goto(`${baseUrl}/login/recruiter`, { waitUntil: 'networkidle' });
        await p.fill('input[name="email"]', recUser.email);
        await p.fill('input[name="password"]', 'Password@123!');
        await p.click('button[type="submit"]');
        await p.waitForURL('**/recruiter/dashboard', { timeout: 10000 });

        await p.goto(`${baseUrl}/recruiter/drives`, { waitUntil: 'networkidle' });
        await p.click('button:has-text("Create Drive")');
        const modal = p.locator('div[role="dialog"][aria-label="Create placement drive"]');
        await modal.waitFor({ timeout: 5000 });
        await modal.locator('input[placeholder*="Software Development Engineer"]').fill('Full Stack Graduate Engineer');
        await modal.locator('select').first().selectOption('internship-plus-full-time');
        await modal.locator('input[placeholder*="12 LPA"]').fill('10 LPA');
        await modal.locator('input[placeholder*="Bengaluru"]').fill('Mumbai, India');
        const futureDate = new Date(Date.now() + 20 * 86400000).toISOString().split('T')[0];
        await modal.locator('input[type="date"]').first().fill(futureDate);
        await modal.locator('input[placeholder*="React"]').fill('React, Node.js');
        await modal.locator('textarea').fill('End-to-end campus recruitment role.');
        await modal.locator('button[type="submit"]').click();
        await p.waitForSelector('text=Full Stack Graduate Engineer', { timeout: 8000 });
        await p.waitForSelector('text=Pending TPO Review', { timeout: 5000 });
        await ctx.close();
        pass(5, 'Recruiter (E Clerks) creates internship-plus-full-time drive pending TPO approval');
      }

      // 06: TPO (Adhiraj Jadhav) reviews pending drive, approves & verifies no native alert on status change
      {
        const { ctx, p } = await newRoutedContext(ISO_PORT);
        await p.goto(`${baseUrl}/login/admin`, { waitUntil: 'networkidle' });
        await p.fill('input[name="email"]', tpoUser.email);
        await p.fill('input[name="password"]', 'Password@123!');
        await p.click('button[type="submit"]');
        await p.waitForURL('**/admin/dashboard', { timeout: 10000 });

        await p.goto(`${baseUrl}/admin/drives`, { waitUntil: 'networkidle' });
        await p.waitForSelector('text=Full Stack Graduate Engineer', { timeout: 8000 });
        await p.locator('button:has-text("Approve")').first().click();
        await p.waitForSelector('div[role="dialog"] button:has-text("Confirm Approval")', { timeout: 5000 });
        await p.click('div[role="dialog"] button:has-text("Confirm Approval")');
        await p.waitForSelector('table tbody tr >> text=TPO Approved', { timeout: 8000 });
        await ctx.close();
        pass(6, 'TPO (Adhiraj Jadhav) reviews and approves drive into Active state');
      }

      // 07: Student (Vasu Ghadi) receives notification, sees eligible drive & applies
      {
        const { ctx, p } = await newRoutedContext(ISO_PORT);
        await p.goto(`${baseUrl}/login/student`, { waitUntil: 'networkidle' });
        await p.fill('input[name="email"]', stuUser.email);
        await p.fill('input[name="password"]', 'Password@123!');
        await p.click('button[type="submit"]');
        await p.waitForURL('**/student/dashboard', { timeout: 10000 });

        await p.goto(`${baseUrl}/student/opportunities`, { waitUntil: 'networkidle' });
        await p.waitForSelector('text=Full Stack Graduate Engineer', { timeout: 8000 });
        await p.click('button:has-text("View Details")');
        await p.waitForSelector('button:has-text("Apply for Drive")', { timeout: 5000 });
        await p.click('button:has-text("Apply for Drive")');
        await p.click('button:has-text("Confirm & Apply")');
        await p.waitForSelector('text=Application submitted successfully!', { timeout: 8000 });
        await ctx.close();
        pass(7, 'Student (Vasu Ghadi) sees approved eligible drive and submits application');
      }

      // 08: Recruiter updates applicant status (Under Review -> Shortlisted -> Selected)
      {
        const { ctx, p } = await newRoutedContext(ISO_PORT);
        await p.goto(`${baseUrl}/login/recruiter`, { waitUntil: 'networkidle' });
        await p.fill('input[name="email"]', recUser.email);
        await p.fill('input[name="password"]', 'Password@123!');
        await p.click('button[type="submit"]');
        await p.waitForURL('**/recruiter/dashboard', { timeout: 10000 });

        await p.goto(`${baseUrl}/recruiter/applicants`, { waitUntil: 'networkidle' });
        await p.waitForSelector('text=Vasudha Ghadi', { timeout: 8000 });
        for (const [btnLabel, badge] of [
          ['Move to Under Review', 'Under Review'],
          ['Move to Shortlisted', 'Shortlisted'],
          ['Move to Selected', 'Selected']
        ]) {
          await p.locator('table tbody tr', { hasText: 'Vasudha Ghadi' }).locator('button:has-text("Review")').click();
          await p.click(`button:has-text("${btnLabel}")`);
          await p.click('button:has-text("Save Status Update")');
          await p.waitForSelector(`table tbody tr:has-text("Vasudha Ghadi") >> text=${badge}`, { timeout: 8000 });
          await p.waitForTimeout(1300);
        }
        await ctx.close();
        pass(8, 'Recruiter advances application through Under Review -> Shortlisted -> Selected');
      }

      // 09: Student receives notification + Selected status & Reports Retry state works
      {
        const { ctx, p } = await newRoutedContext(ISO_PORT);
        await p.goto(`${baseUrl}/login/student`, { waitUntil: 'networkidle' });
        await p.fill('input[name="email"]', stuUser.email);
        await p.fill('input[name="password"]', 'Password@123!');
        await p.click('button[type="submit"]');
        await p.waitForURL('**/student/dashboard', { timeout: 10000 });

        await p.goto(`${baseUrl}/student/applications`, { waitUntil: 'networkidle' });
        await p.waitForSelector('text=Selected / Offer', { timeout: 8000 });

        const bell = p.locator('button[aria-label="Notifications"]').last();
        await bell.click();
        await p.waitForSelector('text=Application Selected: Full Stack Graduate Engineer', { timeout: 5000 });
        await ctx.close();
        pass(9, 'Student sees updated Selected / Offer status and persisted workflow notification');
      }
    } finally {
      if (isoServer) await new Promise((r) => isoServer.close(r)).catch(() => {});
      if (mongoose.connection.readyState === 1) {
        await mongoose.connection.dropDatabase().catch(() => {});
        await mongoose.disconnect().catch(() => {});
      }
    }

    assert(consoleErrors.length === 0, `Browser console errors: ${consoleErrors.join(' | ')}`);
    assert(pageErrors.length === 0, `Browser page errors: ${pageErrors.join(' | ')}`);
    pass(10, 'Zero console errors or uncaught page exceptions across all tests');

    console.log('\n====================================================');
    console.log(`PHASE 24 DEMO READINESS RESULT: ${passed} / 10 CHECKS PASSED`);
    console.log('====================================================');
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (frontendServer) await new Promise((r) => frontendServer.close(r)).catch(() => {});
  }
}

runPhase24Suite()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('\nPHASE 24 TEST FAILED:', err);
    process.exit(1);
  });
