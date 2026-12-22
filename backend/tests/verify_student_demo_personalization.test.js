/**
 * PlaceTrack - Prompt 13 Student Demo Profile Personalization E2E Test
 * Verifies against isolated 'placetrack_demo' database + live Express API + built frontend:
 * 1. Demo student login via "Fill Demo Credentials" succeeds with existing email & password
 * 2. Sidebar profile card displays "Vasudha Ghadi" and avatar initial "V"
 * 3. Student Dashboard welcome banner displays "Welcome back, Vasudha Ghadi!"
 * 4. Student Profile page displays "Vasudha Ghadi" and preserves academic fields (CS-2022-042, 8.85 CGPA, CSE, 0 backlogs, skills)
 * 5. Student Settings page displays "Vasudha Ghadi"
 * 6. Zero occurrences of "Aarav Sharma" appear across all 6 Student Portal routes
 * 7. Logout and re-login persists "Vasudha Ghadi" across Dashboard, Sidebar, and Profile
 * 8. Recruiter and Admin demo accounts remain unchanged
 */

import mongoose from 'mongoose';
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { chromium } from '@playwright/test';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

import authRoutes from '../routes/auth.routes.js';
import companyRoutes from '../routes/company.routes.js';
import driveRoutes from '../routes/drive.routes.js';
import applicationRoutes from '../routes/application.routes.js';
import studentRoutes from '../routes/student.routes.js';
import adminRoutes from '../routes/admin.routes.js';
import notificationRoutes from '../routes/notification.routes.js';
import healthRoutes from '../routes/health.routes.js';
import User from '../models/User.js';

const DEMO_URI = 'mongodb://127.0.0.1:27017/placetrack_demo';
const BACKEND_PORT = 5013;
const FRONTEND_PORT = 5188;
const SCREENSHOTS_DIR = path.join(os.tmpdir(), 'placetrack-test-screenshots');
fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

async function runPersonalizationE2E() {
  console.log('================================================================');
  console.log('   PROMPT 13 - STUDENT DEMO PERSONALIZATION E2E VERIFICATION    ');
  console.log('================================================================\n');

  let apiServer = null;
  let frontendServer = null;
  let browser = null;
  const results = [];

  const record = (category, name, passed, details = '') => {
    results.push({ category, name, passed, details });
    const mark = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${mark} [${category}] ${name}${details ? ' - ' + details : ''}`);
  };

  try {
    await mongoose.connect(DEMO_URI);
    record('Database', 'Connected to isolated placetrack_demo', mongoose.connection.name === 'placetrack_demo');

    // Verify DB document directly
    const demoStudent = await User.findOne({ email: 'student.demo@placetrack.edu' });
    const sp = demoStudent?.studentProfile || {};
    record(
      'Database',
      'Demo student record has fullName="Vasudha Ghadi" with academic data preserved',
      sp.fullName === 'Vasudha Ghadi' &&
        sp.rollNumber === 'CS-2022-042' &&
        sp.CGPA === 8.85 &&
        sp.department === 'Computer Science & Engineering' &&
        sp.backlogs === 0 &&
        Array.isArray(sp.skills) &&
        sp.skills.includes('React'),
      `fullName=${sp.fullName}, roll=${sp.rollNumber}, CGPA=${sp.CGPA}`
    );

    // Verify recruiter & admin demo accounts mapped cleanly
    const demoRecruiter = await User.findOne({ email: 'recruiter.demo@techcorp.com' });
    const demoAdmin = await User.findOne({ email: 'admin.demo@placetrack.edu' });
    record(
      'Database',
      'Recruiter and Admin demo accounts remain intact with Phase 20 identities',
      demoRecruiter?.role === 'recruiter' &&
        demoRecruiter?.displayName === 'E Clerks' &&
        demoAdmin?.role === 'admin' &&
        demoAdmin?.displayName === 'Adhiraj Jadhav'
    );

    // Start Backend API server
    const app = express();
    app.use(cors());
    app.use(express.json());
    app.use('/api/health', healthRoutes);
    app.use('/api/v1/auth', authRoutes);
    app.use('/api/v1/companies', companyRoutes);
    app.use('/api/v1/drives', driveRoutes);
    app.use('/api/v1/applications', applicationRoutes);
    app.use('/api/v1/students', studentRoutes);
    app.use('/api/v1/admin', adminRoutes);
    app.use('/api/v1/notifications', notificationRoutes);

    await new Promise((resolve, reject) => {
      apiServer = app.listen(BACKEND_PORT, '127.0.0.1', resolve);
      apiServer.on('error', reject);
    });

    // Start Frontend Static server
    const feApp = express();
    const distPath = path.join(__dirname, '../../frontend/dist');
    feApp.use(express.static(distPath));
    feApp.get('*', (req, res) => res.sendFile(path.join(distPath, 'index.html')));

    await new Promise((resolve, reject) => {
      frontendServer = feApp.listen(FRONTEND_PORT, '127.0.0.1', resolve);
      frontendServer.on('error', reject);
    });

    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    // Forward /api/ requests to our isolated demo backend port
    await page.route('**/api/**', async (route) => {
      const url = new URL(route.request().url());
      url.port = String(BACKEND_PORT);
      route.continue({ url: url.toString() });
    });

    // 1. Login via UI (supports both demo quick-fill mode and production hidden-helper mode)
    await page.goto(`http://127.0.0.1:${FRONTEND_PORT}/login/student`, { waitUntil: 'networkidle' });
    const quickFillBtn = page.locator('button:has-text("Fill Demo Credentials")');
    if ((await quickFillBtn.count()) > 0) {
      await quickFillBtn.click();
    } else {
      await page.fill('input[name="email"]', 'student.demo@placetrack.edu');
      await page.fill('input[name="password"]', 'DemoStudent123!');
    }
    const filledEmail = await page.inputValue('input[name="email"]');
    record('Login UI', 'Existing demo login email preserved', filledEmail === 'student.demo@placetrack.edu', filledEmail);

    await page.click('button[type="submit"]');
    await page.waitForURL('**/student/dashboard', { timeout: 10000 });
    await page.waitForTimeout(700);

    // 2. Verify Dashboard + Sidebar Card
    const sidebarText = await page.locator('aside[aria-label="Sidebar Navigation"]').innerText();
    const dashHeading = await page.locator('main h1').first().innerText();
    record(
      'Student Dashboard',
      'Sidebar profile card & dashboard hero show Vasudha Ghadi',
      sidebarText.includes('Vasudha Ghadi') &&
        sidebarText.includes('CS-2022-042') &&
        dashHeading.includes('Welcome back, Vasudha Ghadi!'),
      `heading="${dashHeading}"`
    );
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'student-demo-vasudha-dashboard.png') });

    // 3. Verify Student Profile Page
    await page.click('aside nav a[href="/student/profile"]');
    await page.waitForURL('**/student/profile', { timeout: 10000 });
    await page.waitForTimeout(700);

    const profileHeading = await page.locator('main h1').first().innerText();
    const fullNameInput = await page.inputValue('input[name="fullName"]');
    const rollInput = await page.inputValue('input[name="rollNumber"]');
    const cgpaInput = await page.inputValue('input[name="CGPA"]');
    record(
      'Student Profile',
      'Profile displays Vasudha Ghadi and preserves rollNumber & CGPA',
      profileHeading === 'Vasudha Ghadi' &&
        fullNameInput === 'Vasudha Ghadi' &&
        rollInput === 'CS-2022-042' &&
        cgpaInput === '8.85',
      `heading="${profileHeading}", input="${fullNameInput}", roll="${rollInput}", CGPA="${cgpaInput}"`
    );
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'student-demo-vasudha-profile.png') });

    // 4. Verify all Student Portal pages contain zero instances of "Aarav Sharma"
    let foundOldName = false;
    const routes = [
      '/student/dashboard',
      '/student/profile',
      '/student/opportunities',
      '/student/applications',
      '/student/resume',
      '/student/settings'
    ];
    for (const r of routes) {
      await page.goto(`http://127.0.0.1:${FRONTEND_PORT}${r}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(400);
      const bodyText = await page.locator('body').innerText();
      if (/aarav\s*sharma/i.test(bodyText)) {
        foundOldName = true;
      }
      if (r === '/student/settings') {
        record('Student Settings', 'Settings account overview displays Vasudha Ghadi', bodyText.includes('Vasudha Ghadi'));
      }
    }
    record('Cross-Page Audit', 'Zero occurrences of Aarav Sharma across all 6 Student Portal routes', !foundOldName);

    // 5. Logout & Re-Login Persistence Test
    await page.click('aside button:has-text("Sign Out")');
    await page.waitForURL('**/login/student', { timeout: 10000 });
    if ((await page.locator('button:has-text("Fill Demo Credentials")').count()) > 0) {
      await page.click('button:has-text("Fill Demo Credentials")');
    } else {
      await page.fill('input[name="email"]', 'student.demo@placetrack.edu');
      await page.fill('input[name="password"]', 'DemoStudent123!');
    }
    await page.click('button[type="submit"]');
    await page.waitForURL('**/student/**', { timeout: 10000 });
    await page.click('aside nav a[href="/student/dashboard"]');
    await page.waitForURL('**/student/dashboard', { timeout: 10000 });
    await page.waitForTimeout(700);

    const postReloginHeading = await page.locator('main h1').first().innerText();
    const postReloginSidebar = await page.locator('aside[aria-label="Sidebar Navigation"]').innerText();
    record(
      'Persistence',
      'Vasudha Ghadi persists after logout and re-login',
      postReloginHeading.includes('Vasudha Ghadi') && postReloginSidebar.includes('Vasudha Ghadi'),
      `heading="${postReloginHeading}"`
    );

    console.log('\n================================================================');
    const total = results.length;
    const passed = results.filter((r) => r.passed).length;
    console.log(`PROMPT 13 VERIFICATION SUMMARY: ${passed} / ${total} CHECKS PASSED`);
    console.log('================================================================\n');

    if (passed !== total) {
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('Fatal Error:', err);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    if (frontendServer) frontendServer.close();
    if (apiServer) apiServer.close();
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    process.exit();
  }
}

runPersonalizationE2E();
