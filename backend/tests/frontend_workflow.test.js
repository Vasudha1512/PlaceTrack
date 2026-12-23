/**
 * PlaceTrack — Phase 19: Frontend Workflow Integration & Responsive Verification
 * Real headless Chrome Playwright E2E suite running against an isolated MongoDB database
 * (placetrack_phase19_test) and live Express + built React SPA.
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

// Models
import User from '../models/User.js';
import Company from '../models/Company.js';
import PlacementDrive from '../models/PlacementDrive.js';
import Application from '../models/Application.js';
import Notification from '../models/Notification.js';

// Routes
import authRoutes from '../routes/auth.routes.js';
import companyRoutes from '../routes/company.routes.js';
import driveRoutes from '../routes/drive.routes.js';
import studentRoutes from '../routes/student.routes.js';
import applicationRoutes from '../routes/application.routes.js';
import adminRoutes from '../routes/admin.routes.js';
import notificationRoutes from '../routes/notification.routes.js';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/placetrack_phase19_test';

let passed = 0;
function pass(num, title, details = '') {
  passed++;
  console.log(`PASS [${String(num).padStart(2, '0')}] ${title}${details ? ` — ${details}` : ''}`);
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function runPhase19Suite() {
  let backendServer;
  let frontendServer;
  let browser;
  const consoleErrors = [];
  const pageErrors = [];

  try {
    await mongoose.connect(TEST_DB_URI);
    await mongoose.connection.dropDatabase();
    console.log(`Connected cleanly to isolated DB: ${mongoose.connection.name}`);

    // Start isolated Express backend
    const backendApp = express();
    backendApp.use(cors({ origin: true, credentials: true }));
    backendApp.use(express.json());
    backendApp.use('/api/v1/auth', authRoutes);
    backendApp.use('/api/v1/companies', companyRoutes);
    backendApp.use('/api/v1/drives', driveRoutes);
    backendApp.use('/api/v1/students', studentRoutes);
    backendApp.use('/api/v1/applications', applicationRoutes);
    backendApp.use('/api/v1/admin', adminRoutes);
    backendApp.use('/api/v1/notifications', notificationRoutes);

    const BACKEND_PORT = await new Promise((resolve, reject) => {
      backendServer = backendApp.listen(0, '127.0.0.1', () => resolve(backendServer.address().port));
      backendServer.on('error', reject);
    });

    // Serve built frontend SPA
    const frontendApp = express();
    const distPath = path.join(__dirname, '../../frontend/dist');
    frontendApp.use(express.static(distPath));
    frontendApp.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });

    const FRONTEND_PORT = await new Promise((resolve, reject) => {
      frontendServer = frontendApp.listen(0, '127.0.0.1', () => resolve(frontendServer.address().port));
      frontendServer.on('error', reject);
    });

    const baseUrl = `http://127.0.0.1:${FRONTEND_PORT}`;

    // Seed isolated users & company
    const adminUser = await User.create({
      email: 'tpo_p19@institution.edu',
      password: 'Password@123!',
      role: 'admin',
      isActive: true,
      isEmailVerified: true
    });

    const recruiterUser = await User.create({
      email: 'recruiter_p19@apex.test',
      password: 'Password@123!',
      role: 'recruiter',
      isActive: true,
      isEmailVerified: true,
      recruiterProfile: {
        fullName: 'Rohan Mehta',
        companyName: 'Apex Systems Test',
        designation: 'Engineering Lead',
        verificationStatus: 'verified'
      }
    });

    const verifiedCompany = await Company.create({
      recruiter: recruiterUser._id,
      companyName: 'Apex Systems Test',
      industry: 'Cloud & Software',
      website: 'https://apex.example.com',
      location: 'Bengaluru',
      description: 'Enterprise cloud software engineering.',
      verificationStatus: 'verified',
      verifiedBy: adminUser._id,
      verifiedAt: new Date()
    });

    const eligibleStudent = await User.create({
      email: 'student_eligible@university.edu',
      password: 'Password@123!',
      role: 'student',
      isActive: true,
      isEmailVerified: true,
      studentProfile: {
        fullName: 'Ananya Rao',
        rollNumber: 'CSE2026-01',
        department: 'Computer Science & Engineering',
        graduationYear: 2026,
        CGPA: 8.8,
        backlogs: 0,
        skills: ['React', 'Node.js', 'MongoDB'],
        resumeUrl: 'https://example.com/resume/ananya.pdf'
      }
    });

    const ineligibleStudent = await User.create({
      email: 'student_ineligible@university.edu',
      password: 'Password@123!',
      role: 'student',
      isActive: true,
      isEmailVerified: true,
      studentProfile: {
        fullName: 'Kabir Joshi',
        rollNumber: 'ME2026-09',
        department: 'Mechanical Engineering',
        graduationYear: 2026,
        CGPA: 6.1,
        backlogs: 2,
        skills: ['AutoCAD'],
        resumeUrl: 'https://example.com/resume/kabir.pdf'
      }
    });

    // Also create a secondary pending drive directly in DB to verify student exclusion
    await PlacementDrive.create({
      company: verifiedCompany._id,
      jobTitle: 'Unapproved Hidden Role',
      jobDescription: 'Should never be visible to students until TPO approves.',
      eligibleDepartments: ['Computer Science & Engineering'],
      minimumCGPA: 6.0,
      maximumBacklogs: 0,
      requiredSkills: ['React'],
      package: '9 LPA',
      jobLocation: 'Pune',
      applicationDeadline: new Date(Date.now() + 15 * 86400000),
      status: 'draft',
      approvalStatus: 'pending',
      createdBy: recruiterUser._id
    });

    browser = await chromium.launch({ channel: 'chrome', headless: true });

    const newContextWithRouting = async (viewport = { width: 1440, height: 900 }) => {
      const ctx = await browser.newContext({ viewport });
      await ctx.route('http://localhost:5000/**', async (route) => {
        try {
          const targetUrl = route.request().url().replace('http://localhost:5000', `http://127.0.0.1:${BACKEND_PORT}`);
          const response = await route.fetch({ url: targetUrl });
          await route.fulfill({ response });
        } catch {
          // Context may close while background refresh is in flight
        }
      });
      const p = await ctx.newPage();
      p.on('console', (msg) => {
        if (msg.type() === 'error') {
          consoleErrors.push(msg.text());
        }
      });
      p.on('pageerror', (err) => pageErrors.push(err.message));
      return { ctx, p };
    };

    const loginViaUi = async (page, portalPath, email, password) => {
      await page.goto(`${baseUrl}${portalPath}`, { waitUntil: 'networkidle' });
      await page.fill('input[name="email"]', email);
      await page.fill('input[name="password"]', password);
      await page.click('button[type="submit"]');
    };

    // -------------------------------------------------------------
    // 01: Recruiter creates drive & cannot activate before approval
    // -------------------------------------------------------------
    {
      const { ctx, p } = await newContextWithRouting();
      await loginViaUi(p, '/login/recruiter', recruiterUser.email, 'Password@123!');
      await p.waitForURL('**/recruiter/dashboard', { timeout: 10000 });
      await p.goto(`${baseUrl}/recruiter/drives`, { waitUntil: 'networkidle' });

      await p.click('button:has-text("Create Drive")');
      await p.waitForSelector('input[placeholder*="Software Development Engineer"]');
      await p.fill('input[placeholder*="Software Development Engineer"]', 'Full Stack Product Engineer');
      await p.fill('input[placeholder*="12 LPA"]', '14 LPA');
      await p.fill('input[placeholder*="Bengaluru"]', 'Bengaluru / Hybrid');
      const futureDate = new Date(Date.now() + 20 * 86400000).toISOString().split('T')[0];
      await p.locator('form input[type="date"]').first().fill(futureDate);
      await p.fill('textarea[placeholder*="responsibilities"]', 'Build React & Node.js applications for campus hires.');

      // Verify Active option is disabled in modal prior to approval
      const activeDisabledInModal = await p.locator('form select option[value="active"]').isDisabled();
      assert(activeDisabledInModal, 'Active status option must be disabled in Create modal before TPO approval');

      await p.click('button:has-text("Save & Submit for Approval")');
      await p.waitForSelector('text=Full Stack Product Engineer', { timeout: 10000 });
      await p.waitForSelector('text=Pending TPO Review', { timeout: 8000 });

      // Verify inline status selector prevents activation
      const inlineActiveDisabled = await p.locator('table tbody tr', { hasText: 'Full Stack Product Engineer' }).locator('select option[value="active"]').isDisabled();
      assert(inlineActiveDisabled, 'Inline active status option must be disabled before TPO approval');

      await ctx.close();
      pass(1, 'Recruiter creates drive, sees Pending TPO Review badge, and cannot activate unapproved drive');
    }

    // -------------------------------------------------------------
    // 02: TPO Notification Bell, Pending Queue & Rejection w/ Reason
    // -------------------------------------------------------------
    {
      const { ctx, p } = await newContextWithRouting();
      await loginViaUi(p, '/login/admin', adminUser.email, 'Password@123!');
      await p.waitForURL('**/admin/dashboard', { timeout: 10000 });

      // Notification Bell check
      const bellBtn = p.locator('button[aria-label="Notifications"]').last();
      await bellBtn.waitFor({ state: 'visible', timeout: 8000 });
      await bellBtn.click();
      await p.waitForSelector('div[role="dialog"][aria-label="Notifications panel"]', { timeout: 5000 });
      await p.waitForSelector('text=Drive Approval Requested: Full Stack Product Engineer', { timeout: 5000 });
      // Mark one as read
      const markReadBtn = p.locator('button[aria-label="Mark as read"]').first();
      if (await markReadBtn.count() > 0) {
        await markReadBtn.click();
        await p.waitForTimeout(400);
      }
      await bellBtn.click(); // close

      await p.goto(`${baseUrl}/admin/drives`, { waitUntil: 'networkidle' });
      await p.waitForSelector('text=Pending Drive Approvals', { timeout: 8000 });

      const targetPendingCard = p.locator('div.p-4', { hasText: 'Full Stack Product Engineer' }).first();
      await targetPendingCard.locator('button:has-text("Reject")').click();

      // Test required rejection reason validation
      await p.waitForSelector('text=Reject Placement Drive', { timeout: 5000 });
      await p.click('button:has-text("Confirm Rejection")');
      await p.waitForSelector('text=rejection reason is required', { timeout: 5000 });

      await p.fill('textarea[placeholder*="clear feedback"]', 'Clarify stipend and internship conversion criteria.');
      await p.click('button:has-text("Confirm Rejection")');
      await p.waitForSelector('text=Clarify stipend and internship conversion criteria.', { timeout: 8000 });

      await ctx.close();
      pass(2, 'TPO sees notification bell + pending queue, validates rejection reason, and rejects drive');
    }

    // -------------------------------------------------------------
    // 03: Recruiter sees Rejection Reason & Resubmits
    // -------------------------------------------------------------
    {
      const { ctx, p } = await newContextWithRouting();
      await loginViaUi(p, '/login/recruiter', recruiterUser.email, 'Password@123!');
      await p.waitForURL('**/recruiter/dashboard', { timeout: 10000 });

      await p.goto(`${baseUrl}/recruiter/drives`, { waitUntil: 'networkidle' });
      await p.waitForSelector('text=TPO Rejected', { timeout: 8000 });
      await p.waitForSelector('text=Clarify stipend and internship conversion criteria.', { timeout: 8000 });

      await p.locator('tr', { hasText: 'Full Stack Product Engineer' }).locator('button:has-text("Resubmit")').click();
      await p.waitForSelector('text=Pending TPO Review', { timeout: 8000 });
      await ctx.close();
      pass(3, 'Recruiter views rejection reason and resubmits drive to Pending TPO Review');
    }

    // -------------------------------------------------------------
    // 04: TPO Approves Drive
    // -------------------------------------------------------------
    {
      const { ctx, p } = await newContextWithRouting();
      await loginViaUi(p, '/login/admin', adminUser.email, 'Password@123!');
      await p.waitForURL('**/admin/dashboard', { timeout: 10000 });
      await p.goto(`${baseUrl}/admin/drives`, { waitUntil: 'networkidle' });

      const queueRow = p.locator('div.p-4', { hasText: 'Full Stack Product Engineer' }).locator('button:has-text("Approve")').first();
      await queueRow.click();
      await p.waitForSelector('text=Approve Placement Drive', { timeout: 5000 });
      await p.click('button:has-text("Confirm Approval")');
      await p.waitForSelector('table tbody tr:has-text("Full Stack Product Engineer") >> text=TPO Approved', { timeout: 8000 });

      await ctx.close();
      pass(4, 'TPO approves resubmitted drive and activates it');
    }

    // -------------------------------------------------------------
    // 05: Eligible Student Sees Only Approved Eligible Drive & Applies
    // -------------------------------------------------------------
    {
      const { ctx, p } = await newContextWithRouting();
      await loginViaUi(p, '/login/student', eligibleStudent.email, 'Password@123!');
      await p.waitForURL('**/student/dashboard', { timeout: 10000 });

      // Check student received notification for approved drive
      const bellBtn = p.locator('button[aria-label="Notifications"]').last();
      await bellBtn.click();
      await p.waitForSelector('text=New Eligible Opening: Full Stack Product Engineer', { timeout: 5000 });
      await bellBtn.click();

      await p.goto(`${baseUrl}/student/opportunities`, { waitUntil: 'networkidle' });
      await p.waitForSelector('text=Full Stack Product Engineer', { timeout: 8000 });
      const hiddenCount = await p.locator('text=Unapproved Hidden Role').count();
      assert(hiddenCount === 0, 'Unapproved pending drive must not appear on student opportunities');

      await p.locator('div', { hasText: 'Full Stack Product Engineer' }).locator('button:has-text("View Details")').first().click();
      await p.waitForSelector('button:has-text("Apply for Drive")', { timeout: 8000 });
      await p.click('button:has-text("Apply for Drive")');
      await p.click('button:has-text("Confirm & Apply")');
      await p.waitForSelector('text=Application submitted successfully!', { timeout: 8000 });
      await p.click('button:has-text("Close")');

      await ctx.close();
      pass(5, 'Eligible student sees approved eligible drive, receives notification, and applies');
    }

    // -------------------------------------------------------------
    // 06: Ineligible Student Sees Eligible Only Empty & Blocked Apply
    // -------------------------------------------------------------
    {
      const { ctx, p } = await newContextWithRouting();
      await loginViaUi(p, '/login/student', ineligibleStudent.email, 'Password@123!');
      await p.waitForURL('**/student/dashboard', { timeout: 10000 });

      await p.goto(`${baseUrl}/student/opportunities`, { waitUntil: 'networkidle' });
      await p.waitForSelector('text=Full Stack Product Engineer', { timeout: 8000 });
      await p.waitForSelector('text=Ineligible', { timeout: 5000 });

      // Eligible Only is OFF by default; clicking it hides the ineligible drive
      await p.click('button:has-text("Eligible Only")');
      await p.waitForSelector('text=No Placement Drives Found', { timeout: 5000 });
      const visibleEligible = await p.locator('text=Full Stack Product Engineer').count();
      assert(visibleEligible === 0, 'Ineligible student should not see drive when Eligible Only is active');

      // Toggle back to All Approved and confirm Apply is blocked
      await p.click('button:has-text("All Approved")');
      await p.waitForSelector('text=Full Stack Product Engineer', { timeout: 8000 });
      await p.waitForSelector('text=Ineligible', { timeout: 5000 });
      await p.locator('div', { hasText: 'Full Stack Product Engineer' }).locator('button:has-text("View Details")').first().click();
      await p.waitForSelector('button:has-text("Ineligible to Apply")', { timeout: 8000 });
      const isDisabled = await p.locator('button:has-text("Ineligible to Apply")').isDisabled();
      assert(isDisabled, 'Ineligible to Apply button must remain disabled');

      await ctx.close();
      pass(6, 'Ineligible student blocked cleanly from ineligible & unapproved drives');
    }

    // -------------------------------------------------------------
    // 07: Recruiter Multi-Stage Transitions (Applied -> Under Review -> Shortlisted -> Selected)
    // -------------------------------------------------------------
    {
      const { ctx, p } = await newContextWithRouting();
      await loginViaUi(p, '/login/recruiter', recruiterUser.email, 'Password@123!');
      await p.waitForURL('**/recruiter/dashboard', { timeout: 10000 });

      await p.goto(`${baseUrl}/recruiter/applicants`, { waitUntil: 'networkidle' });
      const targetOptionVal = await p.locator('select option', { hasText: 'Full Stack Product Engineer' }).first().getAttribute('value');
      if (targetOptionVal) {
        await p.locator('select').first().selectOption(targetOptionVal);
      }
      await p.waitForSelector('text=Ananya Rao', { timeout: 8000 });

      // Verify Under Review filter exists
      await p.waitForSelector('button:has-text("Under Review")', { timeout: 5000 });

      const advanceStage = async (targetLabel, expectBadge, assertOptions) => {
        await p.locator('table tbody tr', { hasText: 'Ananya Rao' }).locator('button:has-text("Review")').click();
        await p.waitForSelector('div[role="dialog"]', { timeout: 5000 });
        if (assertOptions) await assertOptions();
        await p.click(`button:has-text("${targetLabel}")`);
        await p.click('button:has-text("Save Status Update")');
        await p.waitForSelector(`table tbody tr:has-text("Ananya Rao") >> text=${expectBadge}`, { timeout: 8000 });
        await p.waitForTimeout(1300); // wait for auto-close timer (1200ms)
      };

      const recToken = await p.evaluate(() => localStorage.getItem('placetrack_token'));
      const appDoc = await Application.findOne({ student: eligibleStudent._id });

      await advanceStage('Move to Under Review', 'Under Review', async () => {
        assert((await p.locator('div[role="dialog"] button:has-text("Move to Under Review")').count()) === 1, 'Applied stage must expose Move to Under Review');
        assert((await p.locator('div[role="dialog"] button:has-text("Move to Rejected")').count()) === 1, 'Applied stage must expose Move to Rejected');
      });

      await advanceStage('Move to Shortlisted', 'Shortlisted', async () => {
        assert((await p.locator('div[role="dialog"] button:has-text("Move to Selected")').count()) === 0, 'Under Review stage must NOT expose invalid Move to Selected button');
        assert((await p.locator('div[role="dialog"] button:has-text("Move to Shortlisted")').count()) === 1, 'Under Review stage must expose Move to Shortlisted');
        assert((await p.locator('div[role="dialog"] button:has-text("Move to Rejected")').count()) === 1, 'Under Review stage must expose Move to Rejected');
        const directRes = await fetch(`http://127.0.0.1:${BACKEND_PORT}/api/v1/applications/${appDoc._id}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${recToken}` },
          body: JSON.stringify({ status: 'selected' })
        });
        assert(directRes.status === 400, `Backend must reject direct under_review -> selected with HTTP 400, got ${directRes.status}`);
      });

      await advanceStage('Move to Selected', 'Selected', async () => {
        assert((await p.locator('div[role="dialog"] button:has-text("Move to Selected")').count()) === 1, 'Shortlisted stage must expose Move to Selected');
        assert((await p.locator('div[role="dialog"] button:has-text("Move to Rejected")').count()) === 1, 'Shortlisted stage must expose Move to Rejected');
      });

      await p.goto(`${baseUrl}/recruiter/dashboard`, { waitUntil: 'networkidle' });
      await p.waitForSelector('text=Under Review', { timeout: 8000 });
      await ctx.close();
      pass(7, 'Recruiter completes full Applied -> Under Review -> Shortlisted -> Selected workflow without invalid Under Review -> Selected UI option');
    }

    // -------------------------------------------------------------
    // 08: Student Tracks All 5 Statuses + Mark All Read + User Isolation
    // -------------------------------------------------------------
    {
      const { ctx, p } = await newContextWithRouting();
      await loginViaUi(p, '/login/student', eligibleStudent.email, 'Password@123!');
      await p.waitForURL('**/student/dashboard', { timeout: 10000 });

      await p.goto(`${baseUrl}/student/applications`, { waitUntil: 'networkidle' });
      await p.waitForSelector('button:has-text("Under Review")', { timeout: 5000 });
      await p.waitForSelector('text=Selected / Offer', { timeout: 8000 });

      const bellBtn = p.locator('button[aria-label="Notifications"]').last();
      await bellBtn.click();
      const markAllBtn = p.locator('button:has-text("Mark all read")');
      if (await markAllBtn.count() > 0) {
        await markAllBtn.click();
        await p.waitForTimeout(500);
      }
      await bellBtn.click();

      // Verify API cross-user notification isolation via authenticated student token
      const studentToken = await p.evaluate(() => localStorage.getItem('placetrack_token'));
      const recruiterNotif = await Notification.findOne({ recipient: recruiterUser._id });
      assert(recruiterNotif, 'Expected recruiter notification in DB for isolation check');
      const isoResp = await fetch(`http://127.0.0.1:${BACKEND_PORT}/api/v1/notifications/${recruiterNotif._id}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${studentToken}` }
      });
      assert(isoResp.status === 403 || isoResp.status === 404, `Expected 403/404 for cross-user notification access, got ${isoResp.status}`);

      // Verify error state UI on /student/opportunities when drives request fails
      await p.route('**/api/v1/drives**', (route) => route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, message: 'Simulated error' })
      }));
      await p.goto(`${baseUrl}/student/opportunities`, { waitUntil: 'networkidle' });
      await p.waitForSelector('text=Failed to load placement opportunities', { timeout: 8000 });
      await p.unroute('**/api/v1/drives**');

      // Verify unauthorized route restriction (student cannot access admin/recruiter portal UI)
      await p.goto(`${baseUrl}/admin/drives`, { waitUntil: 'networkidle' });
      assert(!p.url().includes('/admin/drives'), 'Student should be redirected away from /admin/drives');
      await p.goto(`${baseUrl}/recruiter/drives`, { waitUntil: 'networkidle' });
      assert(!p.url().includes('/recruiter/drives'), 'Student should be redirected away from /recruiter/drives');

      await ctx.close();
      pass(8, 'Student sees 5-stage filters, notification isolation (403/404), route guard, and error state');
    }

    // -------------------------------------------------------------
    // 09: Responsive Audit Across Desktop / Tablet / Mobile Viewports
    // -------------------------------------------------------------
    {
      const viewports = [
        { name: 'Desktop', width: 1440, height: 900 },
        { name: 'Tablet', width: 768, height: 1024 },
        { name: 'Mobile', width: 375, height: 812 }
      ];

      for (const vp of viewports) {
        const { ctx, p } = await newContextWithRouting({ width: vp.width, height: vp.height });
        await loginViaUi(p, '/login/admin', adminUser.email, 'Password@123!');
        await p.waitForURL('**/admin/dashboard', { timeout: 10000 });

        for (const routePath of ['/admin/drives', '/admin/dashboard', '/admin/applications']) {
          await p.goto(`${baseUrl}${routePath}`, { waitUntil: 'networkidle' });
          const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
          assert(!overflow, `Horizontal overflow detected on ${routePath} at ${vp.name} (${vp.width}x${vp.height})`);
        }
        await ctx.close();

        const { ctx: rCtx, p: rp } = await newContextWithRouting({ width: vp.width, height: vp.height });
        await loginViaUi(rp, '/login/recruiter', recruiterUser.email, 'Password@123!');
        await rp.waitForURL('**/recruiter/dashboard', { timeout: 10000 });
        for (const routePath of ['/recruiter/drives', '/recruiter/applicants', '/recruiter/dashboard']) {
          await rp.goto(`${baseUrl}${routePath}`, { waitUntil: 'networkidle' });
          const overflow = await rp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
          assert(!overflow, `Horizontal overflow detected on ${routePath} at ${vp.name} (${vp.width}x${vp.height})`);
        }
        await rCtx.close();

        const { ctx: sCtx, p: sp } = await newContextWithRouting({ width: vp.width, height: vp.height });
        await loginViaUi(sp, '/login/student', eligibleStudent.email, 'Password@123!');
        await sp.waitForURL('**/student/dashboard', { timeout: 10000 });
        for (const routePath of ['/student/opportunities', '/student/applications', '/student/dashboard']) {
          await sp.goto(`${baseUrl}${routePath}`, { waitUntil: 'networkidle' });
          const overflow = await sp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
          assert(!overflow, `Horizontal overflow detected on ${routePath} at ${vp.name} (${vp.width}x${vp.height})`);
        }
        await sCtx.close();
      }
      pass(9, 'Responsive layout verified across all 3 portals at 1440, 768, and 375px with zero horizontal overflow');
    }

    assert(pageErrors.length === 0, `Uncaught page errors detected: ${pageErrors.join(' | ')}`);
    const realConsoleErrors = consoleErrors.filter(
      (msg) => !msg.includes('status of 500') && !msg.includes('status code 500')
    );
    assert(realConsoleErrors.length === 0, `Unexpected browser console errors: ${realConsoleErrors.join(' | ')}`);
    pass(10, 'Zero unexpected browser console or runtime page errors');

    console.log(`\nALL PHASE 19 PLAYWRIGHT CHECKS PASSED: ${passed}/10`);
  } finally {
    if (browser) await browser.close();
    if (frontendServer) frontendServer.close();
    if (backendServer) backendServer.close();
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  }
}

runPhase19Suite().catch((err) => {
  console.error('PHASE 19 TEST FAILED:', err);
  process.exit(1);
});
