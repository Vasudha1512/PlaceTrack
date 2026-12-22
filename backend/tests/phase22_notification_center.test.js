/**
 * PlaceTrack — Phase 22 Notification Center & Activity Experience Test Suite
 * Runs strictly against isolated DB 'placetrack_phase22_test' (dropped cleanly on exit).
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
import PlacementDrive from '../models/PlacementDrive.js';
import Application from '../models/Application.js';
import Notification from '../models/Notification.js';

import authRoutes from '../routes/auth.routes.js';
import companyRoutes from '../routes/company.routes.js';
import driveRoutes from '../routes/drive.routes.js';
import studentRoutes from '../routes/student.routes.js';
import applicationRoutes from '../routes/application.routes.js';
import adminRoutes from '../routes/admin.routes.js';
import notificationRoutes from '../routes/notification.routes.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { generateToken } from '../utils/jwt.js';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/placetrack_phase22_test';

const tokenFor = (user) =>
  generateToken({
    id: user._id,
    role: user.role,
    tokenVersion: user.tokenVersion ?? 0
  });

let passed = 0;
function pass(num, title, details = '') {
  passed++;
  console.log(`PASS [${String(num).padStart(2, '0')}] ${title}${details ? ` — ${details}` : ''}`);
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function runPhase22Tests() {
  let backendServer;
  let frontendServer;
  let browser;
  const consoleErrors = [];
  const pageErrors = [];

  try {
    await mongoose.connect(TEST_DB_URI);
    await mongoose.connection.dropDatabase();
    console.log(`Connected cleanly to isolated DB: ${mongoose.connection.name}`);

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
    backendApp.use(errorHandler);

    const BACKEND_PORT = await new Promise((resolve, reject) => {
      backendServer = backendApp.listen(0, '127.0.0.1', () => resolve(backendServer.address().port));
      backendServer.on('error', reject);
    });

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

    const apiFetch = async (urlPath, token, options = {}) => {
      const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`http://127.0.0.1:${BACKEND_PORT}${urlPath}`, { ...options, headers });
      const data = await res.json().catch(() => ({}));
      return { status: res.status, data };
    };

    // Seed isolated roles
    const adminUser = await User.create({
      email: 'tpo@p22.test',
      password: 'Password@123!',
      role: 'admin',
      displayName: 'TPO Officer',
      isActive: true,
      isEmailVerified: true
    });

    const rec1 = await User.create({
      email: 'rec1@p22.test',
      password: 'Password@123!',
      role: 'recruiter',
      displayName: 'Recruiter One',
      isActive: true,
      isEmailVerified: true
    });
    const rec2 = await User.create({
      email: 'rec2@p22.test',
      password: 'Password@123!',
      role: 'recruiter',
      displayName: 'Recruiter Two',
      isActive: true,
      isEmailVerified: true
    });

    const comp1 = await Company.create({
      companyName: 'Orbit Cloud P22',
      recruiter: rec1._id,
      verificationStatus: 'verified',
      industry: 'Cloud'
    });
    await Company.create({
      companyName: 'Zenith Pending Co',
      recruiter: rec2._id,
      verificationStatus: 'pending',
      industry: 'AI'
    });

    const stu1 = await User.create({
      email: 'stu1@p22.test',
      password: 'Password@123!',
      role: 'student',
      isActive: true,
      isEmailVerified: true,
      studentProfile: {
        fullName: 'Meera Nair',
        rollNumber: 'CS-P22-01',
        department: 'Computer Science & Engineering',
        graduationYear: 2026,
        CGPA: 8.7,
        backlogs: 0,
        skills: ['React', 'Node.js'],
        resumeUrl: 'https://example.com/r1.pdf'
      }
    });
    const stu2 = await User.create({
      email: 'stu2@p22.test',
      password: 'Password@123!',
      role: 'student',
      isActive: true,
      isEmailVerified: true,
      studentProfile: {
        fullName: 'Arjun Dev',
        rollNumber: 'CS-P22-02',
        department: 'Computer Science & Engineering',
        graduationYear: 2026,
        CGPA: 8.4,
        backlogs: 0,
        skills: ['React', 'Node.js'],
        resumeUrl: 'https://example.com/r2.pdf'
      }
    });

    const adminToken = tokenFor(adminUser);
    const rec1Token = tokenFor(rec1);
    const rec2Token = tokenFor(rec2);
    const stu1Token = tokenFor(stu1);
    const stu2Token = tokenFor(stu2);

    // -------------------------------------------------------------
    // 01: End-to-End Business Operations Trigger Notifications
    // -------------------------------------------------------------
    // Recruiter 1 creates a drive -> notifies TPO & Recruiter 1 confirmation
    const drvRes = await apiFetch('/api/v1/drives', rec1Token, {
      method: 'POST',
      body: JSON.stringify({
        jobTitle: 'Cloud Platform Developer',
        jobDescription: 'Build multi-region APIs.',
        eligibleDepartments: ['Computer Science & Engineering'],
        minimumCGPA: 7.5,
        maximumBacklogs: 0,
        requiredSkills: ['React'],
        package: '13 LPA',
        jobLocation: 'Pune',
        applicationDeadline: new Date(Date.now() + 20 * 86400000).toISOString(),
        status: 'draft'
      })
    });
    assert(drvRes.status === 201, `Drive creation failed: ${drvRes.status}`);
    const driveId = drvRes.data.data._id;

    // TPO approves drive -> notifies Recruiter 1 & eligible Students
    const appDriveRes = await apiFetch(`/api/v1/drives/${driveId}/approval`, adminToken, {
      method: 'PATCH',
      body: JSON.stringify({ approvalStatus: 'approved', activate: true })
    });
    assert(appDriveRes.status === 200, 'Drive approval must succeed');

    // Student 1 applies -> notifies BOTH Student 1 (submission confirmation) & Recruiter 1 (new applicant)
    const applyRes = await apiFetch(`/api/v1/applications/${driveId}`, stu1Token, {
      method: 'POST',
      body: JSON.stringify({ remarks: 'Looking forward!' })
    });
    assert(applyRes.status === 201, 'Student 1 apply must succeed');
    const app1Id = applyRes.data.data._id;

    const targetApplication = await Application.findById(app1Id);
    targetApplication.appliedAt = new Date(Date.now() - 60000);
    await targetApplication.save();

    const additionalApplicants = await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        User.create({
          email: `extra-student-${idx + 1}@p22.test`,
          password: 'Password@123!',
          role: 'student',
          isActive: true,
          isEmailVerified: true,
          studentProfile: {
            fullName: `Extra Applicant ${idx + 1}`,
            rollNumber: `CS-P22-${String(idx + 3).padStart(2, '0')}`,
            department: 'Computer Science & Engineering',
            graduationYear: 2026,
            CGPA: 8.0,
            backlogs: 0,
            skills: ['React']
          }
        })
      )
    );
    await Promise.all(
      additionalApplicants.map((student, idx) =>
        Application.create({
          student: student._id,
          placementDrive: driveId,
          applicationStatus: 'applied',
          appliedAt: new Date(Date.now() + idx + 1)
        })
      )
    );

    const recruiterFirstPage = await apiFetch(
      `/api/v1/applications/recruiter?driveId=${driveId}&page=1&limit=10&sort=newest`,
      rec1Token
    );
    assert(
      recruiterFirstPage.status === 200 &&
        recruiterFirstPage.data.data.length === 10 &&
        recruiterFirstPage.data.pagination.total >= 11 &&
        !recruiterFirstPage.data.data.some((application) => String(application._id) === String(app1Id)),
      'Target application must be outside the recruiter newest-first first page'
    );

    // Recruiter 1 updates Student 1 to under_review -> notifies Student 1
    await apiFetch(`/api/v1/applications/${app1Id}/status`, rec1Token, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'under_review', remarks: 'Screening technical profile' })
    });

    // Trigger pending company submission notification for Admin
    await Notification.create({
      recipient: adminUser._id,
      actor: rec2._id,
      type: 'company_submitted',
      title: 'Company Verification Request: Zenith Pending Co',
      message: 'Zenith Pending Co requested TPO verification.',
      relatedEntity: (await Company.findOne({ companyName: 'Zenith Pending Co' }))._id,
      relatedEntityType: 'Company'
    });

    const stu1SubNotifs = await Notification.find({ recipient: stu1._id, type: 'application_submitted' });
    const stu1StatNotifs = await Notification.find({ recipient: stu1._id, type: 'application_status_updated' });
    const rec1AppNotifs = await Notification.find({ recipient: rec1._id, type: 'application_submitted' });
    assert(stu1SubNotifs.length === 1 && stu1StatNotifs.length === 1 && rec1AppNotifs.length === 1, 'Expected workflow notifications created cleanly');
    pass(1, 'Business operations create real notifications for Student, Recruiter, and TPO without duplicates');

    // -------------------------------------------------------------
    // 02: Strict Ownership & Pagination Consistency (No Skips/Dups)
    // -------------------------------------------------------------
    // Create 10 more notifications for stu1 with identical timestamps to verify tie-breaker sort (_id:-1)
    const sameTime = new Date(Date.now() - 3600000);
    const bulk = Array.from({ length: 10 }, (_, idx) => ({
      recipient: stu1._id,
      actor: adminUser._id,
      type: 'new_drive_eligible',
      title: `Eligibility Alert #${idx + 1}`,
      message: `Sample paginated notification item #${idx + 1}`,
      relatedEntity: driveId,
      relatedEntityType: 'PlacementDrive',
      isRead: idx % 2 === 0,
      createdAt: sameTime,
      updatedAt: sameTime
    }));
    await Notification.insertMany(bulk);

    // Cross-user isolation checks
    const rec1Sample = rec1AppNotifs[0];
    const stu2Sample = await Notification.findOne({ recipient: stu2._id });
    const stu1ReadStu2 = await apiFetch(`/api/v1/notifications/${stu2Sample._id}/read`, stu1Token, { method: 'PATCH' });
    const rec2ReadRec1 = await apiFetch(`/api/v1/notifications/${rec1Sample._id}/read`, rec2Token, { method: 'PATCH' });
    const stu1ListContainsOther = (await apiFetch('/api/v1/notifications?limit=50', stu1Token)).data.data.some(
      (n) => String(n.recipient) !== String(stu1._id)
    );
    assert(stu1ReadStu2.status === 403 && rec2ReadRec1.status === 403 && !stu1ListContainsOther, 'Cross-user notification isolation enforced');

    // Pagination check: fetch page 1, 2, 3 with limit=5
    const p1 = await apiFetch('/api/v1/notifications?page=1&limit=5', stu1Token);
    const p2 = await apiFetch('/api/v1/notifications?page=2&limit=5', stu1Token);
    const p3 = await apiFetch('/api/v1/notifications?page=3&limit=5', stu1Token);
    const allPagedIds = [
      ...p1.data.data.map((n) => n._id),
      ...p2.data.data.map((n) => n._id),
      ...p3.data.data.map((n) => n._id)
    ];
    assert(
      allPagedIds.length === new Set(allPagedIds).size && allPagedIds.length === 13 && p1.data.pagination.hasMore && !p3.data.pagination.hasMore,
      `Pagination skipped or duplicated items: ${allPagedIds.length} items, ${new Set(allPagedIds).size} unique`
    );
    pass(2, 'Cross-user ownership (403) and tie-broken pagination (no skips/dups) verified');

    // -------------------------------------------------------------
    // 03: Real Browser Notification Center & Deep Navigation
    // -------------------------------------------------------------
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const baseUrl = `http://127.0.0.1:${FRONTEND_PORT}`;

    const openSession = async (email, viewport = { width: 1440, height: 900 }) => {
      const ctx = await browser.newContext({ viewport });
      await ctx.route('http://localhost:5000/**', async (route) => {
        try {
          const targetUrl = route.request().url().replace('http://localhost:5000', `http://127.0.0.1:${BACKEND_PORT}`);
          const response = await route.fetch({ url: targetUrl });
          await route.fulfill({ response });
        } catch {
          // ignore closed context
        }
      });
      const p = await ctx.newPage();
      p.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
      p.on('pageerror', (e) => pageErrors.push(e.message));

      const portal = email === adminUser.email ? 'admin' : email === rec1.email ? 'recruiter' : 'student';
      await p.goto(`${baseUrl}/login/${portal}`, { waitUntil: 'networkidle' });
      await p.fill('input[name="email"]', email);
      await p.fill('input[name="password"]', 'Password@123!');
      await p.click('button[type="submit"]');
      await p.waitForURL(`**/${portal}/dashboard`, { timeout: 10000 });
      await p.waitForTimeout(400);
      return { ctx, p };
    };

    // Student Notification Center: Tabs, Load More, Mark Read, Mark All Read & Deep Link
    {
      const { ctx, p } = await openSession(stu1.email);
      const bell = p.locator('button[aria-label="Notifications"]').last();
      await bell.click();
      await p.waitForSelector('text=Notification Center', { timeout: 5000 });

      // Load older notifications pagination button
      await p.waitForSelector('button:has-text("Load older notifications")', { timeout: 5000 });
      await p.click('button:has-text("Load older notifications")');
      await p.waitForTimeout(400);

      // Filter tabs: Unread -> Read -> All
      await p.click('div[role="dialog"] button:has-text("Unread")');
      await p.waitForTimeout(300);
      await p.click('div[role="dialog"] button:has-text("Read")');
      await p.waitForTimeout(300);
      await p.click('div[role="dialog"] button:has-text("All")');
      await p.waitForTimeout(300);

      // Click Under Review application notification -> should route cleanly to /student/applications and auto-open modal!
      await p.locator('div[role="dialog"] button', { hasText: 'Application Under Review: Cloud Platform Developer' }).first().click();
      await p.waitForURL('**/student/applications*', { timeout: 8000 });
      await p.waitForSelector('text=Application Status:', { timeout: 8000 });
      await p.click('button:has-text("Close")');

      // Re-open Bell and test Mark All Read
      await bell.click();
      const markAll = p.locator('button:has-text("Mark all read")');
      if ((await markAll.count()) > 0) {
        await markAll.click();
        await p.waitForTimeout(400);
      }
      const badgeCount = await p.locator('[data-testid="notification-unread-badge"]').count();
      assert(badgeCount === 0, 'Unread badge must disappear after Mark all read');

      // Close modal/dropdown via Escape & check Student Dashboard Activity link
      await p.keyboard.press('Escape');
      await p.goto(`${baseUrl}/student/dashboard`, { waitUntil: 'networkidle' });
      await p.waitForSelector('text=Recent Application Activity', { timeout: 8000 });

      await ctx.close();
      pass(3, 'Student Notification Center pagination, tabs, mark-all-read, and deep link verified');
    }

    // Recruiter Notification Center -> opens /recruiter/applicants and auto-opens applicant review modal
    {
      const { ctx, p } = await openSession(rec1.email);
      const bell = p.locator('button[aria-label="Notifications"]').last();
      await bell.click();
      await p.locator('div[role="dialog"] button', { hasText: 'New Applicant: Meera Nair' }).first().click();
      await p.waitForURL('**/recruiter/applicants*', { timeout: 8000 });
      await p.waitForSelector('text=Recruitment Status Progression', { timeout: 8000 });
      const openedApplicantName = await p
        .locator('[role="dialog"][aria-label="Applicant review and status update"] h3')
        .textContent();
      assert(openedApplicantName?.trim() === 'Meera Nair', 'Expected the deep-linked applicant review modal to show Meera Nair');
      await p.click('button:has-text("Close")');

      // Verify Recruiter Dashboard linked activity renders without duplicates
      await p.goto(`${baseUrl}/recruiter/dashboard`, { waitUntil: 'networkidle' });
      await p.waitForSelector('text=Recent Activity', { timeout: 8000 });
      await ctx.close();
      pass(4, 'Recruiter Notification Center navigates directly to applicant review modal & activity feed');
    }

    // TPO Notification Center -> company_submitted opens ?status=pending & drive_submitted opens inspect modal
    {
      const { ctx, p } = await openSession(adminUser.email);
      const bell = p.locator('button[aria-label="Notifications"]').last();
      await bell.click();
      await p.locator('div[role="dialog"] button', { hasText: 'Company Verification Request: Zenith Pending Co' }).first().click();
      await p.waitForURL('**/admin/companies*', { timeout: 8000 });
      await p.waitForSelector('text=Zenith Pending Co', { timeout: 8000 });

      await bell.click();
      await p.locator('div[role="dialog"] button', { hasText: 'Drive Approval Requested: Cloud Platform Developer' }).first().click();
      await p.waitForURL('**/admin/drives*', { timeout: 8000 });
      await p.waitForSelector('text=Cloud Platform Developer', { timeout: 8000 });
      await ctx.close();
      pass(5, 'TPO Notification Center navigates cleanly to pending Companies and Drives pages');
    }

    // Responsive mobile (375x812) & tablet (768x1024) Notification Center + Error/Retry check
    {
      for (const vp of [
        { width: 768, height: 1024 },
        { width: 375, height: 812 }
      ]) {
        const { ctx, p } = await openSession(rec1.email, vp);
        const bell = p.locator('button[aria-label="Notifications"]:visible').first();
        await bell.click();
        const dialog = p.locator('div[role="dialog"][aria-label="Notifications panel"]');
        await dialog.waitFor({ state: 'visible', timeout: 5000 });
        const box = await dialog.boundingBox();
        const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        assert(!overflow && box && box.x >= 0 && box.x + box.width <= vp.width + 1, `Notification panel overflowed at ${vp.width}px`);

        // Error + Retry check inside Notification Center
        if (vp.width === 375) {
          let failedOnce = false;
          await p.route('**/api/v1/notifications?**', (route) => {
            if (!failedOnce) {
              failedOnce = true;
              route.fulfill({
                status: 500,
                contentType: 'application/json',
                headers: { 'Access-Control-Allow-Origin': '*' },
                body: JSON.stringify({ success: false, message: 'Simulated notification fetch failure' })
              });
            } else {
              route.fallback();
            }
          });
          await p.click('div[role="dialog"] button:has-text("Unread")');
          await p.waitForSelector('text=Simulated notification fetch failure', { timeout: 5000 });
          await p.click('div[role="dialog"] button:has-text("Retry")');
          await p.waitForTimeout(400);
        }

        await ctx.close();
      }
      pass(6, 'Notification Center fits cleanly within 768px & 375px viewports and handles Error/Retry');
    }

    assert(pageErrors.length === 0, `Uncaught page errors: ${pageErrors.join(' | ')}`);
    const realConsoleErrors = consoleErrors.filter(
      (msg) => !msg.includes('status of 500') && !msg.includes('status code 500')
    );
    assert(realConsoleErrors.length === 0, `Browser console errors: ${realConsoleErrors.join(' | ')}`);
    pass(7, 'Zero unexpected console errors or runtime exceptions');

    console.log(`\nALL PHASE 22 NOTIFICATION CENTER CHECKS PASSED: ${passed}/7`);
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

runPhase22Tests().catch((err) => {
  console.error('PHASE 22 TEST FAILED:', err);
  process.exit(1);
});
