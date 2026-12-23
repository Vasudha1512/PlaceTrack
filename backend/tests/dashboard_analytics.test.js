/**
 * PlaceTrack — Phase 21 Real Dashboard Analytics Test Suite (API + Real Browser Playwright)
 * Runs against isolated database 'placetrack_phase21_test' (dropped cleanly on exit).
 * Verifies:
 * 1. Student analytics endpoint & Dashboard UI isolation + exact 5-status & eligibility matching
 * 2. Recruiter analytics endpoint & Dashboard UI company isolation + zero-company state + approval/pipeline metrics
 * 3. TPO/Admin analytics endpoint & Dashboard UI institution-wide student/company/drive/application metrics
 * 4. Strict RBAC (401/403 cross-role access rejected)
 * 5. Division-by-zero safety on empty datasets & clean UI empty/error states
 * 6. Responsive rendering (1440x900, 768x1024, 375x812) with zero horizontal overflow or console errors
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

import authRoutes from '../routes/auth.routes.js';
import companyRoutes from '../routes/company.routes.js';
import driveRoutes from '../routes/drive.routes.js';
import studentRoutes from '../routes/student.routes.js';
import applicationRoutes from '../routes/application.routes.js';
import adminRoutes from '../routes/admin.routes.js';
import notificationRoutes from '../routes/notification.routes.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { generateToken } from '../utils/jwt.js';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/placetrack_phase21_test';

let passed = 0;
function pass(num, title, details = '') {
  passed++;
  console.log(`PASS [${String(num).padStart(2, '0')}] ${title}${details ? ` — ${details}` : ''}`);
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const tokenFor = (user) =>
  generateToken({
    id: user._id,
    role: user.role,
    tokenVersion: user.tokenVersion ?? 0
  });

async function runPhase21Tests() {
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

    const apiFetch = async (urlPath, token) => {
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`http://127.0.0.1:${BACKEND_PORT}${urlPath}`, { headers });
      const data = await res.json().catch(() => ({}));
      return { status: res.status, data };
    };

    // -------------------------------------------------------------
    // 01: Empty Database Division-by-Zero & Zero States
    // -------------------------------------------------------------
    const adminUser = await User.create({
      email: 'tpo@p21.test',
      password: 'Password@123!',
      role: 'admin',
      displayName: 'TPO Analytics Lead',
      isActive: true,
      isEmailVerified: true
    });
    const noCompanyRecruiter = await User.create({
      email: 'nocompany@p21.test',
      password: 'Password@123!',
      role: 'recruiter',
      isActive: true,
      isEmailVerified: true
    });
    const adminToken = tokenFor(adminUser);
    const noCoRecToken = tokenFor(noCompanyRecruiter);

    const emptyAdminRes = await apiFetch('/api/v1/admin/dashboard', adminToken);
    assert(emptyAdminRes.status === 200, 'Expected 200 for empty admin dashboard');
    assert(emptyAdminRes.data.data.counts.placementRate === 0, 'Empty placementRate must be 0');
    assert(emptyAdminRes.data.data.counts.totalApplications === 0, 'Empty totalApplications must be 0');

    const emptyRecRes = await apiFetch('/api/v1/companies/me/analytics', noCoRecToken);
    assert(emptyRecRes.status === 200 && emptyRecRes.data.data.hasCompany === false, 'Recruiter without company gets hasCompany=false');
    assert(emptyRecRes.data.data.pipelineCounts.selectionRate === 0, 'Zero selectionRate on empty company');
    pass(1, 'Empty database & zero-company analytics handle division-by-zero cleanly');

    // -------------------------------------------------------------
    // 02: Seed Isolated Multi-Company, Multi-Student Analytics Dataset
    // -------------------------------------------------------------
    const recA = await User.create({
      email: 'reca@p21.test',
      password: 'Password@123!',
      role: 'recruiter',
      displayName: 'Recruiter Alpha',
      isActive: true,
      isEmailVerified: true
    });
    const recB = await User.create({
      email: 'recb@p21.test',
      password: 'Password@123!',
      role: 'recruiter',
      displayName: 'Recruiter Beta',
      isActive: true,
      isEmailVerified: true
    });

    const compA = await Company.create({
      companyName: 'Alpha Systems P21',
      recruiter: recA._id,
      verificationStatus: 'verified',
      industry: 'Cloud',
      location: 'Pune'
    });
    const compB = await Company.create({
      companyName: 'Beta Analytics P21',
      recruiter: recB._id,
      verificationStatus: 'verified',
      industry: 'Data',
      location: 'Mumbai'
    });
    await Company.create({
      companyName: 'Pending Partner P21',
      recruiter: (await User.create({ email: 'pendingco@p21.test', password: 'Password@123!', role: 'recruiter', isActive: true, isEmailVerified: true }))._id,
      verificationStatus: 'pending',
      industry: 'FinTech'
    });

    const student1 = await User.create({
      email: 'stu1@p21.test',
      password: 'Password@123!',
      role: 'student',
      isActive: true,
      isEmailVerified: true,
      studentProfile: {
        fullName: 'Student One',
        rollNumber: 'CS-P21-01',
        department: 'Computer Science & Engineering',
        graduationYear: 2026,
        CGPA: 8.9,
        backlogs: 0,
        skills: ['React', 'Node.js', 'SQL'],
        resumeUrl: 'https://example.com/resumes/s1.pdf',
        phoneNumber: '+91 90000 00001'
      }
    });
    const student2 = await User.create({
      email: 'stu2@p21.test',
      password: 'Password@123!',
      role: 'student',
      isActive: false, // inactive student to verify active/inactive counts!
      isEmailVerified: true,
      studentProfile: {
        fullName: 'Student Two',
        rollNumber: 'IT-P21-02',
        department: 'Information Technology',
        graduationYear: 2026,
        CGPA: 8.1,
        backlogs: 0,
        skills: ['React', 'SQL'],
        resumeUrl: 'https://example.com/resumes/s2.pdf'
      }
    });

    const futureDate = new Date(Date.now() + 20 * 86400000);
    // Comp A: 1 approved active (applied), 1 approved active (recommended, not applied), 1 pending, 1 rejected
    const driveA1 = await PlacementDrive.create({
      company: compA._id,
      jobTitle: 'Alpha React Dev',
      jobDescription: 'Frontend engineering role.',
      eligibleDepartments: ['Computer Science & Engineering', 'Information Technology'],
      minimumCGPA: 7.0,
      maximumBacklogs: 0,
      requiredSkills: ['React'],
      package: '10 LPA',
      jobLocation: 'Pune',
      applicationDeadline: futureDate,
      status: 'active',
      approvalStatus: 'approved',
      reviewedBy: adminUser._id,
      reviewedAt: new Date(),
      createdBy: recA._id
    });
    const driveA2 = await PlacementDrive.create({
      company: compA._id,
      jobTitle: 'Alpha Node Dev',
      jobDescription: 'Backend engineering role.',
      eligibleDepartments: ['Computer Science & Engineering'],
      minimumCGPA: 7.5,
      maximumBacklogs: 0,
      requiredSkills: ['Node.js'],
      package: '12 LPA',
      jobLocation: 'Pune',
      applicationDeadline: futureDate,
      status: 'active',
      approvalStatus: 'approved',
      reviewedBy: adminUser._id,
      reviewedAt: new Date(),
      createdBy: recA._id
    });
    await PlacementDrive.create({
      company: compA._id,
      jobTitle: 'Alpha Pending Role',
      jobDescription: 'Pending approval.',
      eligibleDepartments: ['Computer Science & Engineering'],
      minimumCGPA: 7.0,
      maximumBacklogs: 0,
      requiredSkills: ['React'],
      package: '9 LPA',
      jobLocation: 'Pune',
      applicationDeadline: futureDate,
      status: 'draft',
      approvalStatus: 'pending',
      createdBy: recA._id
    });
    await PlacementDrive.create({
      company: compA._id,
      jobTitle: 'Alpha Rejected Role',
      jobDescription: 'Rejected by TPO.',
      eligibleDepartments: ['Computer Science & Engineering'],
      minimumCGPA: 7.0,
      maximumBacklogs: 0,
      requiredSkills: ['React'],
      package: '8 LPA',
      jobLocation: 'Pune',
      applicationDeadline: futureDate,
      status: 'draft',
      approvalStatus: 'rejected',
      rejectionReason: 'Clarify compensation structure.',
      reviewedBy: adminUser._id,
      reviewedAt: new Date(),
      createdBy: recA._id
    });

    // Comp B: 1 approved active (student1 applied + under_review), 1 ineligible high CGPA
    const driveB1 = await PlacementDrive.create({
      company: compB._id,
      jobTitle: 'Beta Data Analyst',
      jobDescription: 'SQL analytics role.',
      eligibleDepartments: ['Computer Science & Engineering', 'Information Technology'],
      minimumCGPA: 7.0,
      maximumBacklogs: 0,
      requiredSkills: ['SQL'],
      package: '8 LPA',
      jobLocation: 'Mumbai',
      applicationDeadline: futureDate,
      status: 'active',
      approvalStatus: 'approved',
      reviewedBy: adminUser._id,
      reviewedAt: new Date(),
      createdBy: recB._id
    });
    await PlacementDrive.create({
      company: compB._id,
      jobTitle: 'Beta Research Scientist',
      jobDescription: 'Requires 9.8 CGPA & Python.',
      eligibleDepartments: ['Computer Science & Engineering'],
      minimumCGPA: 9.8,
      maximumBacklogs: 0,
      requiredSkills: ['Python'],
      package: '20 LPA',
      jobLocation: 'Mumbai',
      applicationDeadline: futureDate,
      status: 'active',
      approvalStatus: 'approved',
      reviewedBy: adminUser._id,
      reviewedAt: new Date(),
      createdBy: recB._id
    });

    // Applications:
    // stu1 -> driveA1 (selected)
    // stu1 -> driveB1 (under_review)
    // stu2 -> driveA1 (shortlisted)
    // stu2 -> driveB1 (rejected)
    await Application.create({ student: student1._id, placementDrive: driveA1._id, resumeUrl: 'https://example.com/s1.pdf', applicationStatus: 'selected' });
    await Application.create({ student: student1._id, placementDrive: driveB1._id, resumeUrl: 'https://example.com/s1.pdf', applicationStatus: 'under_review' });
    await Application.create({ student: student2._id, placementDrive: driveA1._id, resumeUrl: 'https://example.com/s2.pdf', applicationStatus: 'shortlisted' });
    await Application.create({ student: student2._id, placementDrive: driveB1._id, resumeUrl: 'https://example.com/s2.pdf', applicationStatus: 'rejected' });

    const stu1Token = tokenFor(student1);
    const recAToken = tokenFor(recA);

    // -------------------------------------------------------------
    // 03: RBAC Cross-Role Isolation Checks
    // -------------------------------------------------------------
    const stuOnRec = await apiFetch('/api/v1/companies/me/analytics', stu1Token);
    const stuOnAdmin = await apiFetch('/api/v1/admin/dashboard', stu1Token);
    const recOnStu = await apiFetch('/api/v1/students/me/analytics', recAToken);
    const recOnAdmin = await apiFetch('/api/v1/admin/dashboard', recAToken);
    const unauthStu = await apiFetch('/api/v1/students/me/analytics');

    assert(stuOnRec.status === 403 && stuOnAdmin.status === 403, 'Student blocked from Recruiter & Admin analytics');
    assert(recOnStu.status === 403 && recOnAdmin.status === 403, 'Recruiter blocked from Student & Admin analytics');
    assert(unauthStu.status === 401, 'Unauthenticated request blocked with 401');
    pass(2, 'RBAC enforces strict role isolation across all analytics endpoints');

    // -------------------------------------------------------------
    // 04: Verify Student Analytics Accuracy & Isolation
    // -------------------------------------------------------------
    const stuAnalytics = await apiFetch('/api/v1/students/me/analytics', stu1Token);
    assert(stuAnalytics.status === 200, 'Student analytics returns 200');
    const sd = stuAnalytics.data.data;
    assert(sd.profileCompletion === 100, `Expected 100% profile completion, got ${sd.profileCompletion}`);
    assert(sd.eligibility.totalApprovedActiveDrives === 4, `Expected 4 approved active drives, got ${sd.eligibility.totalApprovedActiveDrives}`);
    assert(sd.eligibility.eligibleDrivesCount === 3, `Expected 3 eligible drives for stu1, got ${sd.eligibility.eligibleDrivesCount}`);
    assert(sd.applicationSummary.totalApplications === 2, 'stu1 has exactly 2 applications (isolated from stu2)');
    assert(sd.applicationSummary.selected === 1 && sd.applicationSummary.under_review === 1, 'stu1 status counts match DB');
    assert(sd.recommendedOpportunities.length === 1 && sd.recommendedOpportunities[0].jobTitle === 'Alpha Node Dev', 'stu1 gets recommended eligible unapplied drive');
    pass(3, 'Student analytics accurately reflects isolated eligibility, 5-stage counts, and recommendations');

    // -------------------------------------------------------------
    // 05: Verify Recruiter Analytics Accuracy & Company Isolation
    // -------------------------------------------------------------
    const recAnalytics = await apiFetch('/api/v1/companies/me/analytics', recAToken);
    assert(recAnalytics.status === 200, 'Recruiter analytics returns 200');
    const rd = recAnalytics.data.data;
    assert(rd.hasCompany === true && rd.company.companyName === 'Alpha Systems P21', 'Company matches recA');
    assert(rd.driveCounts.totalDrives === 4, `Expected 4 drives for Comp A, got ${rd.driveCounts.totalDrives}`);
    assert(rd.driveCounts.pendingApprovalDrives === 1, 'Comp A has 1 pending drive');
    assert(rd.driveCounts.approvedActiveDrives === 2, 'Comp A has 2 approved active drives');
    assert(rd.driveCounts.rejectedDrives === 1, 'Comp A has 1 rejected drive');
    // Comp A drives only received stu1->driveA1 (selected) and stu2->driveA1 (shortlisted) = 2 applicants total!
    assert(rd.pipelineCounts.totalApplicants === 2, `Recruiter A must only see 2 Comp A applicants, got ${rd.pipelineCounts.totalApplicants}`);
    assert(rd.pipelineCounts.selected === 1 && rd.pipelineCounts.shortlisted === 1 && rd.pipelineCounts.under_review === 0, 'Comp A pipeline isolated from Comp B');
    assert(rd.pipelineCounts.selectionRate === 50, `Comp A selectionRate expected 50%, got ${rd.pipelineCounts.selectionRate}`);
    pass(4, 'Recruiter analytics strictly scoped to Alpha Systems P21 with exact DB pipeline & approval counts');

    // -------------------------------------------------------------
    // 06: Verify TPO/Admin Analytics Accuracy
    // -------------------------------------------------------------
    const admAnalytics = await apiFetch('/api/v1/admin/dashboard', adminToken);
    assert(admAnalytics.status === 200, 'Admin dashboard returns 200');
    const ad = admAnalytics.data.data;
    assert(ad.counts.totalStudents === 2 && ad.counts.activeStudents === 1 && ad.counts.inactiveStudents === 1, 'Admin active/inactive student counts exact');
    assert(ad.counts.verifiedCompanies === 2 && ad.counts.pendingCompanies === 1, 'Admin company counts exact');
    assert(ad.counts.totalDrives === 6 && ad.counts.pendingApprovalDrives === 1 && ad.counts.approvedDrives === 4 && ad.counts.rejectedDrives === 1, 'Admin drive approval counts exact');
    assert(ad.counts.totalApplications === 4 && ad.counts.totalSelected === 1 && ad.counts.totalShortlisted === 1 && ad.counts.totalUnderReview === 1 && ad.counts.totalRejected === 1, 'Admin 5-stage counts exact');
    assert(ad.companyRecruitmentStats.length === 3 && ad.driveActivityStats.length === 6, 'Admin company & drive aggregations returned');
    pass(5, 'Admin analytics matches institution-wide MongoDB student, company, drive, and application totals');

    // -------------------------------------------------------------
    // 07: Real Browser UI + Responsive + Error State Verification
    // -------------------------------------------------------------
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const baseUrl = `http://127.0.0.1:${FRONTEND_PORT}`;

    const runBrowserSession = async (email, viewport) => {
      const ctx = await browser.newContext({ viewport });
      await ctx.route('http://localhost:5000/**', async (route) => {
        try {
          const targetUrl = route.request().url().replace('http://localhost:5000', `http://127.0.0.1:${BACKEND_PORT}`);
          const response = await route.fetch({ url: targetUrl });
          await route.fulfill({ response });
        } catch {
          // ignore closed context race
        }
      });
      const p = await ctx.newPage();
      p.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
      p.on('pageerror', (e) => pageErrors.push(e.message));
      const portal = email === adminUser.email ? 'admin' : email === recA.email ? 'recruiter' : 'student';
      await p.goto(`${baseUrl}/login/${portal}`, { waitUntil: 'networkidle' });
      await p.fill('input[name="email"]', email);
      await p.fill('input[name="password"]', 'Password@123!');
      await p.click('button[type="submit"]');
      await p.waitForURL(`**/${portal}/dashboard`, { timeout: 10000 });
      await p.waitForTimeout(500);
      return { ctx, p };
    };

    // Desktop checks across all 3 portals
    {
      const { ctx, p } = await runBrowserSession(student1.email, { width: 1440, height: 900 });
      await p.waitForSelector('text=Application Status Breakdown', { timeout: 8000 });
      await p.waitForSelector('text=Recommended Eligible Openings (1)', { timeout: 8000 });
      await p.waitForSelector('text=Alpha Node Dev', { timeout: 8000 });
      await ctx.close();
    }
    {
      const { ctx, p } = await runBrowserSession(recA.email, { width: 1440, height: 900 });
      await p.waitForSelector('text=Drive-wise Applicant Counts', { timeout: 8000 });
      await p.waitForSelector('text=Candidate Pipeline', { timeout: 8000 });
      await p.waitForSelector('text=Alpha Systems P21', { timeout: 8000 });
      await ctx.close();
    }
    {
      const { ctx, p } = await runBrowserSession(adminUser.email, { width: 1440, height: 900 });
      await p.waitForSelector('text=Drive Approval Overview', { timeout: 8000 });
      await p.waitForSelector('text=Company-wise Recruitment Activity', { timeout: 8000 });
      await p.waitForSelector('text=Recent Placement Activity', { timeout: 8000 });
      await ctx.close();
    }
    pass(6, 'All 3 upgraded dashboards render real analytics charts and sections cleanly in Chrome');

    // Error & Retry state check on Student dashboard + Mobile & Tablet responsive check across all 3 dashboards
    {
      const { ctx, p } = await runBrowserSession(student1.email, { width: 1440, height: 900 });
      let intercepted = false;
      await p.route('**/api/v1/students/me/analytics', (route) => {
        if (!intercepted) {
          intercepted = true;
          route.fulfill({
            status: 500,
            contentType: 'application/json',
            headers: { 'Access-Control-Allow-Origin': '*' },
            body: JSON.stringify({ success: false, message: 'Simulated analytics error' })
          });
        } else {
          route.fallback();
        }
      });
      await p.click('button[aria-label="Refresh analytics"]');
      await p.waitForSelector('text=Simulated analytics error', { timeout: 5000 });
      await p.click('button:has-text("Retry")');
      await p.waitForSelector('text=Recommended Eligible Openings (1)', { timeout: 5000 });
      await ctx.close();

      for (const vp of [
        { width: 768, height: 1024 },
        { width: 375, height: 812 }
      ]) {
        for (const email of [student1.email, recA.email, adminUser.email]) {
          const { ctx: rCtx, p: rp } = await runBrowserSession(email, vp);
          const overflow = await rp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
          assert(!overflow, `Horizontal overflow for ${email} at ${vp.width}x${vp.height}`);
          await rCtx.close();
        }
      }
      pass(7, 'Error/Retry recovery + zero horizontal overflow across tablet (768px) and mobile (375px)');
    }

    assert(pageErrors.length === 0, `Uncaught page errors: ${pageErrors.join(' | ')}`);
    const unexpectedConsoleErrors = consoleErrors.filter(
      (msg) => !msg.includes('status of 500') && !msg.includes('status code 500')
    );
    assert(unexpectedConsoleErrors.length === 0, `Browser console errors: ${unexpectedConsoleErrors.join(' | ')}`);
    pass(8, 'Zero unexpected browser console errors or runtime page exceptions');

    console.log(`\nALL PHASE 21 DASHBOARD ANALYTICS CHECKS PASSED: ${passed}/8`);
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

runPhase21Tests().catch((err) => {
  console.error('PHASE 21 TEST FAILED:', err);
  process.exit(1);
});
