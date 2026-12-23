/**
 * PlaceTrack — Phase 29: Final Cross-Portal Integration, Resume Invalidation & 5-Viewport Responsive Suite
 *
 * Part 1: Strictly READ-ONLY 5-viewport (1440, 1280, 768, 375, 320) UI & Resume-control audit on placetrack_demo.
 * Part 2: Complete Cross-Portal Scenarios A (Company+Drive), B (Student Application+Pipeline+TPO+Notif),
 *         and C (Resume Generate -> Profile Update Invalidation -> View/Download + Strict RBAC)
 *         strictly on isolated DB placetrack_phase29_test.
 * Part 3: Confirms primary 'placetrack' and demo 'placetrack_demo' counts remain completely unmodified.
 */

import dotenv from 'dotenv';
import fs from 'fs';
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
import resumeRoutes from '../routes/resume.routes.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { generateToken } from '../utils/jwt.js';
import { getResumeStorageDir, resolveStudentResumePath } from '../services/resumeGenerator.service.js';

const DEMO_URI = 'mongodb://127.0.0.1:27017/placetrack_demo';
const ISOLATED_URI = 'mongodb://127.0.0.1:27017/placetrack_phase29_test';
const PRIMARY_URI = 'mongodb://127.0.0.1:27017/placetrack';

const VIEWPORTS = [
  { name: '1440px', width: 1440, height: 900 },
  { name: '1280px', width: 1280, height: 800 },
  { name: '768px', width: 768, height: 1024 },
  { name: '375px', width: 375, height: 812 },
  { name: '320px', width: 320, height: 700 }
];

let passed = 0;
function pass(num, title, detail = '') {
  passed++;
  console.log(`PASS [${String(num).padStart(2, '0')}] ${title}${detail ? ` — ${detail}` : ''}`);
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function extractPdfText(buf) {
  const src = buf.toString('latin1');
  const lines = [];
  for (const m of src.matchAll(/\[([\s\S]*?)\]\s*TJ/g)) {
    let line = '';
    for (const hex of m[1].matchAll(/<([0-9a-fA-F]+)>/g)) {
      line += Buffer.from(hex[1], 'hex').toString('latin1');
    }
    if (line) lines.push(line);
  }
  return lines.join('\n');
}

function buildBackendApp(readOnlyDemo = false) {
  const app = express();
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json());
  app.get('/api/health', (req, res) => {
    res.status(200).json({ success: true, status: 'healthy', database: 'connected' });
  });
  if (readOnlyDemo) {
    app.use('/api/v1', (req, res, next) => {
      if (req.method !== 'GET' && !req.originalUrl.includes('/auth/login')) {
        return res.status(403).json({ success: false, message: 'Blocked in read-only audit mode' });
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
  app.use('/api/v1/resumes', resumeRoutes);
  app.use(errorHandler);
  return app;
}

async function runPhase29Audit() {
  let backendServer;
  let frontendServer;
  let browser;
  const consoleErrors = [];
  const pageErrors = [];
  let primaryBaseline = null;
  let demoBaseline = null;

  try {
    // Capture initial read-only baseline for primary 'placetrack' before running audit
    await mongoose.connect(PRIMARY_URI);
    primaryBaseline = {
      users: await User.countDocuments(),
      companies: await Company.countDocuments(),
      drives: await PlacementDrive.countDocuments(),
      apps: await Application.countDocuments(),
      notifs: await Notification.countDocuments()
    };
    await mongoose.disconnect();

    // =========================================================================
    // PART 1: STRICT READ-ONLY 5-VIEWPORT RESPONSIVE AUDIT ON placetrack_demo
    // =========================================================================
    await mongoose.connect(DEMO_URI);
    demoBaseline = {
      users: await User.countDocuments(),
      companies: await Company.countDocuments(),
      drives: await PlacementDrive.countDocuments(),
      apps: await Application.countDocuments(),
      notifs: await Notification.countDocuments()
    };
    const demoApp = buildBackendApp(true);
    const DEMO_PORT = await new Promise((r) => { backendServer = demoApp.listen(0, '127.0.0.1', () => r(backendServer.address().port)); });

    const feApp = express();
    const distPath = path.resolve(__dirname, '../../frontend/dist');
    feApp.use(express.static(distPath));
    feApp.get('*', (req, res) => res.sendFile(path.join(distPath, 'index.html')));
    const FE_PORT = await new Promise((r) => { frontendServer = feApp.listen(0, '127.0.0.1', () => r(frontendServer.address().port)); });
    const baseUrl = `http://127.0.0.1:${FE_PORT}`;

    browser = await chromium.launch({ channel: 'chrome', headless: true });

    const loginAndCheckViewports = async (loginPath, email, password, targetUrl, pagesToCheck) => {
      const ctx = await browser.newContext({ viewport: VIEWPORTS[0] });
      await ctx.route(/https?:\/\/[^/]+:5000\/.*/, async (route) => {
        try {
          const url = route.request().url().replace(/https?:\/\/[^/]+:5000/, `http://127.0.0.1:${DEMO_PORT}`);
          const response = await route.fetch({ url });
          await route.fulfill({ response });
        } catch {}
      });
      const p = await ctx.newPage();
      p.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
      p.on('pageerror', (e) => pageErrors.push(e.message));

      await p.goto(`${baseUrl}${loginPath}`, { waitUntil: 'networkidle' });
      await p.fill('input[name="email"]', email);
      await p.fill('input[name="password"]', password);
      await p.click('button[type="submit"]');
      await p.waitForURL(`**${targetUrl}`, { timeout: 10000 });

      for (const vp of VIEWPORTS) {
        await p.setViewportSize({ width: vp.width, height: vp.height });
        for (const route of pagesToCheck) {
          await p.goto(`${baseUrl}${route}`, { waitUntil: 'networkidle' });
          await p.waitForTimeout(120);
          const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
          assert(!overflow, `Horizontal overflow on ${route} at ${vp.name}`);
        }
      }

      // Check mobile drawer on narrow 320px viewport
      await p.setViewportSize({ width: 320, height: 700 });
      await p.goto(`${baseUrl}${pagesToCheck[0]}`, { waitUntil: 'networkidle' });
      const menuBtn = p.locator('button[aria-label*="menu" i], button[aria-label*="navigation" i]').first();
      if (await menuBtn.isVisible().catch(() => false)) {
        await menuBtn.click();
        await p.waitForTimeout(150);
        await p.keyboard.press('Escape');
      }

      await ctx.close();
    };

    await loginAndCheckViewports(
      '/login/student',
      'student.demo@placetrack.edu',
      'DemoStudent123!',
      '/student/dashboard',
      ['/student/dashboard', '/student/opportunities', '/student/applications', '/student/resume', '/student/profile']
    );
    pass(1, 'Student Portal passes 5-viewport audit (1440..320px) with zero overflow');

    await loginAndCheckViewports(
      '/login/recruiter',
      'recruiter.demo@techcorp.com',
      'DemoRecruiter123!',
      '/recruiter/dashboard',
      ['/recruiter/dashboard', '/recruiter/company', '/recruiter/drives', '/recruiter/applicants']
    );
    pass(2, 'Recruiter Portal passes 5-viewport audit (1440..320px) with zero overflow');

    await loginAndCheckViewports(
      '/login/admin',
      'admin.demo@placetrack.edu',
      'DemoAdmin123!',
      '/admin/dashboard',
      ['/admin/dashboard', '/admin/students', '/admin/companies', '/admin/drives', '/admin/applications', '/admin/reports']
    );
    pass(3, 'TPO/Admin Portal passes 5-viewport audit (1440..320px) with zero overflow');

    await new Promise((r) => backendServer.close(r));
    backendServer = null;
    await mongoose.disconnect();

    // =========================================================================
    // PART 2: COMPLETE CROSS-PORTAL SCENARIOS A, B, C + RESUME INVALIDATION
    // =========================================================================
    await mongoose.connect(ISOLATED_URI);
    await mongoose.connection.db.dropDatabase();

    const isoApp = buildBackendApp(false);
    const ISO_PORT = await new Promise((r) => { backendServer = isoApp.listen(0, '127.0.0.1', () => r(backendServer.address().port)); });
    const apiBase = `http://127.0.0.1:${ISO_PORT}/api/v1`;

    // Seed verified users for Scenarios A, B, C cleanly
    const [admin, recOwner, recOther, stuEligible, stuOther] = await User.create([
      { email: 'tpo.p29@placetrack.test', password: 'Password123!', role: 'admin', isEmailVerified: true, displayName: 'TPO Officer' },
      { email: 'rec.p29@company.test', password: 'Password123!', role: 'recruiter', isEmailVerified: true, displayName: 'Recruiter A', recruiterProfile: { fullName: 'Recruiter A', companyName: 'Nimbus Tech' } },
      { email: 'rec2.p29@company.test', password: 'Password123!', role: 'recruiter', isEmailVerified: true, displayName: 'Recruiter B', recruiterProfile: { fullName: 'Recruiter B', companyName: 'Other Tech' } },
      {
        email: 'stu1.p29@student.test',
        password: 'Password123!',
        role: 'student',
        isEmailVerified: true,
        displayName: 'Priya Nair',
        studentProfile: {
          fullName: 'Priya Nair',
          rollNumber: 'CS-P29-001',
          department: 'Computer Science & Engineering',
          graduationYear: 2026,
          CGPA: 8.15,
          backlogs: 0,
          skills: ['JavaScript', 'React', 'Node.js'],
          phoneNumber: '+91 98000 00001'
        }
      },
      {
        email: 'stu2.p29@student.test',
        password: 'Password123!',
        role: 'student',
        isEmailVerified: true,
        displayName: 'Dev Patel',
        studentProfile: {
          fullName: 'Dev Patel',
          rollNumber: 'ME-P29-002',
          department: 'Mechanical Engineering',
          graduationYear: 2026,
          CGPA: 6.2,
          backlogs: 2,
          skills: ['AutoCAD']
        }
      }
    ]);

    const tokAdmin = generateToken({ id: admin._id, role: 'admin', tokenVersion: 0 });
    const tokRecA = generateToken({ id: recOwner._id, role: 'recruiter', tokenVersion: 0 });
    const tokRecB = generateToken({ id: recOther._id, role: 'recruiter', tokenVersion: 0 });
    const tokStu1 = generateToken({ id: stuEligible._id, role: 'student', tokenVersion: 0 });
    const tokStu2 = generateToken({ id: stuOther._id, role: 'student', tokenVersion: 0 });

    const reqJson = async (url, { method = 'GET', token, body } = {}) => {
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      const r = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
      const data = await r.json().catch(() => null);
      return { status: r.status, data };
    };

    // --- SCENARIO A: Company & Placement Drive ---
    const createCoRes = await reqJson(`${apiBase}/companies`, {
      method: 'POST',
      token: tokRecA,
      body: { companyName: 'Nimbus Tech', industry: 'Cloud Software', location: 'Pune', companyWebsite: 'https://nimbus.test' }
    });
    assert(createCoRes.status === 201 && createCoRes.data?.data?.verificationStatus === 'pending', 'Company creation failed');
    const coId = createCoRes.data.data._id;

    // Pending recruiter cannot create drive
    const unverifiedDriveAttempt = await reqJson(`${apiBase}/drives`, {
      method: 'POST',
      token: tokRecA,
      body: { jobTitle: 'Blocked Drive', jobDescription: 'Test', package: '10 LPA', jobLocation: 'Pune', applicationDeadline: new Date(Date.now() + 10 * 86400000) }
    });
    assert(unverifiedDriveAttempt.status === 403, `Expected 403 before company approval, got ${unverifiedDriveAttempt.status}`);

    // TPO verifies company
    const verifyCoRes = await reqJson(`${apiBase}/companies/${coId}/verification`, {
      method: 'PATCH',
      token: tokAdmin,
      body: { verificationStatus: 'verified' }
    });
    assert(verifyCoRes.status === 200 && verifyCoRes.data?.data?.verificationStatus === 'verified', 'TPO company verify failed');

    // Recruiter creates 2 drives (stay pending)
    const d1Res = await reqJson(`${apiBase}/drives`, {
      method: 'POST',
      token: tokRecA,
      body: {
        jobTitle: 'Backend Developer',
        jobDescription: 'Node & MongoDB APIs',
        package: '12 LPA',
        jobLocation: 'Pune',
        minimumCGPA: 7.5,
        maximumBacklogs: 0,
        eligibleDepartments: ['Computer Science & Engineering'],
        requiredSkills: ['Node.js'],
        applicationDeadline: new Date(Date.now() + 15 * 86400000)
      }
    });
    const d2Res = await reqJson(`${apiBase}/drives`, {
      method: 'POST',
      token: tokRecA,
      body: {
        jobTitle: 'Legacy System Maintainer',
        jobDescription: 'Older stack',
        package: '6 LPA',
        jobLocation: 'Mumbai',
        minimumCGPA: 6.0,
        maximumBacklogs: 0,
        eligibleDepartments: ['Computer Science & Engineering'],
        applicationDeadline: new Date(Date.now() + 15 * 86400000)
      }
    });
    assert(d1Res.status === 201 && d2Res.status === 201, 'Drive creation failed');
    const driveApprovedId = d1Res.data.data._id;
    const driveRejectedId = d2Res.data.data._id;

    // Unapproved drives hidden from student
    const hiddenBeforeRes = await reqJson(`${apiBase}/drives`, { token: tokStu1 });
    assert(hiddenBeforeRes.status === 200 && hiddenBeforeRes.data.data.length === 0, 'Unapproved drives leaked to student');

    // TPO approves Drive 1 and rejects Drive 2 with reason
    const approveD1 = await reqJson(`${apiBase}/drives/${driveApprovedId}/approval`, {
      method: 'PATCH',
      token: tokAdmin,
      body: { approvalStatus: 'approved', activate: true }
    });
    const rejectD2 = await reqJson(`${apiBase}/drives/${driveRejectedId}/approval`, {
      method: 'PATCH',
      token: tokAdmin,
      body: { approvalStatus: 'rejected', rejectionReason: 'Insufficient role clarity for campus intake.' }
    });
    assert(approveD1.status === 200 && rejectD2.status === 200, 'TPO drive approval/rejection failed');

    // Verify student visibility & unrelated recruiter drive scoping
    const stuDrivesRes = await reqJson(`${apiBase}/drives`, { token: tokStu1 });
    assert(stuDrivesRes.data.data.length === 1 && stuDrivesRes.data.data[0]._id === driveApprovedId, 'Expected only approved active drive');
    const recBDrivesRes = await reqJson(`${apiBase}/drives?myDrives=true`, { token: tokRecB });
    assert(recBDrivesRes.data.data.length === 0, 'Foreign recruiter saw another company drive');
    pass(4, 'Scenario A (Company Verification -> Drive Approval/Rejection -> Student Visibility & Scoping)');

    // --- SCENARIO C (Part 1: Resume Generation + Profile Update Invalidation) ---
    const genRes = await reqJson(`${apiBase}/students/me/resume/generate`, { method: 'POST', token: tokStu1 });
    assert(genRes.status === 200 && genRes.data?.data?.resumeUrl === `/api/v1/resumes/student/${stuEligible._id}`, 'Resume generation failed');

    // Verify initial PDF has CGPA 8.15
    const pdf1Fetch = await fetch(`${apiBase}/resumes/student/${stuEligible._id}`, { headers: { Authorization: `Bearer ${tokStu1}` } });
    assert(pdf1Fetch.status === 200, 'Student initial resume View failed');
    const pdf1Text = extractPdfText(Buffer.from(await pdf1Fetch.arrayBuffer()));
    assert(pdf1Text.includes('8.15') && pdf1Text.includes('Priya Nair'), 'Initial PDF missing CGPA 8.15');

    // Update Student CGPA (8.15 -> 9.42) & add GraphQL skill via PUT /students/me
    const updProfile = await reqJson(`${apiBase}/students/me`, {
      method: 'PUT',
      token: tokStu1,
      body: { CGPA: 9.42, skills: ['JavaScript', 'React', 'Node.js', 'GraphQL'], resumeUrl: `/api/v1/resumes/student/${stuEligible._id}` }
    });
    assert(updProfile.status === 200, `Profile update failed: ${JSON.stringify(updProfile.data)}`);

    // Immediately verify both on-disk PDF AND API response reflect 9.42 & GraphQL without stale caching!
    const isoDiskPath = resolveStudentResumePath(stuEligible._id, 'placetrack_phase29_test');
    const diskTextAfterUpdate = extractPdfText(fs.readFileSync(isoDiskPath));
    assert(diskTextAfterUpdate.includes('9.42') && diskTextAfterUpdate.includes('GraphQL'), 'On-disk PDF did not refresh after profile update');

    const pdf2Fetch = await fetch(`${apiBase}/resumes/student/${stuEligible._id}?download=true`, { headers: { Authorization: `Bearer ${tokStu1}` } });
    assert(pdf2Fetch.status === 200 && pdf2Fetch.headers.get('cache-control') === 'private, no-store', 'Updated resume headers mismatch');
    const pdf2Text = extractPdfText(Buffer.from(await pdf2Fetch.arrayBuffer()));
    assert(pdf2Text.includes('9.42') && pdf2Text.includes('GraphQL') && !pdf2Text.includes('8.15'), 'API PDF returned stale CGPA after profile update');
    pass(5, 'Scenario C1 (Profile update immediately refreshes generated PDF content and invalidates stale digest)');

    // --- SCENARIO B: Eligibility -> Application -> Status Progression -> Notifications -> TPO ---
    const eligOk = await reqJson(`${apiBase}/students/me/eligibility/${driveApprovedId}`, { token: tokStu1 });
    assert(eligOk.status === 200 && eligOk.data?.data?.eligible === true, 'Eligible student failed eligibility check');
    const eligFail = await reqJson(`${apiBase}/students/me/eligibility/${driveApprovedId}`, { token: tokStu2 });
    assert(eligFail.status === 200 && eligFail.data?.data?.eligible === false, 'Ineligible student passed eligibility unexpectedly');

    const applyOk = await reqJson(`${apiBase}/applications/${driveApprovedId}`, { method: 'POST', token: tokStu1, body: { remarks: 'Ready for interviews' } });
    assert(applyOk.status === 201, `Student apply failed: ${JSON.stringify(applyOk.data)}`);
    const appId = applyOk.data.data._id;

    // Duplicate prevention & ineligible block
    const dupApply = await reqJson(`${apiBase}/applications/${driveApprovedId}`, { method: 'POST', token: tokStu1, body: {} });
    assert(dupApply.status === 409, `Expected 409 duplicate, got ${dupApply.status}`);
    const ineligApply = await reqJson(`${apiBase}/applications/${driveApprovedId}`, { method: 'POST', token: tokStu2, body: {} });
    assert(ineligApply.status === 400, `Expected 400 ineligible apply, got ${ineligApply.status}`);

    // Recruiter sees applicant & advances status
    const recApps = await reqJson(`${apiBase}/applications/recruiter`, { token: tokRecA });
    assert(recApps.status === 200 && recApps.data.data.length === 1 && recApps.data.data[0]._id === appId, 'Recruiter missing applicant');

    for (const nextStatus of ['under_review', 'shortlisted', 'selected']) {
      const upd = await reqJson(`${apiBase}/applications/${appId}/status`, {
        method: 'PATCH',
        token: tokRecA,
        body: { status: nextStatus, remarks: `Progressed to ${nextStatus}` }
      });
      assert(upd.status === 200 && upd.data.data.applicationStatus === nextStatus, `Transition to ${nextStatus} failed`);
    }

    // Student sees Selected & notifications; TPO sees institution-wide stats & application
    const stuApps = await reqJson(`${apiBase}/applications/me`, { token: tokStu1 });
    assert(stuApps.data.data[0].applicationStatus === 'selected', 'Student did not see Selected status');

    const stuNotifs = await reqJson(`${apiBase}/notifications`, { token: tokStu1 });
    assert(stuNotifs.status === 200 && stuNotifs.data.data.length >= 2, 'Student notifications missing');

    const admDash = await reqJson(`${apiBase}/admin/dashboard`, { token: tokAdmin });
    assert(admDash.status === 200 && admDash.data.data.counts?.uniqueSelectedStudents === 1, 'Admin analytics did not reflect placed student');
    pass(6, 'Scenario B (Eligibility -> Apply -> 409/400 Guards -> Full Pipeline -> Notifications -> TPO Analytics)');

    // --- SCENARIO C (Part 2: Authorized vs Unauthorized Resume Access) ---
    const [recViewRes, admViewRes, stu2CrossRes, recBCrossRes] = await Promise.all([
      fetch(`${apiBase}/resumes/student/${stuEligible._id}`, { headers: { Authorization: `Bearer ${tokRecA}` } }),
      fetch(`${apiBase}/resumes/student/${stuEligible._id}`, { headers: { Authorization: `Bearer ${tokAdmin}` } }),
      fetch(`${apiBase}/resumes/student/${stuEligible._id}`, { headers: { Authorization: `Bearer ${tokStu2}` } }),
      fetch(`${apiBase}/resumes/student/${stuEligible._id}`, { headers: { Authorization: `Bearer ${tokRecB}` } })
    ]);
    assert(recViewRes.status === 200 && admViewRes.status === 200, `Authorized resume View failed: rec=${recViewRes.status}, adm=${admViewRes.status}`);
    assert(stu2CrossRes.status === 403 && recBCrossRes.status === 403, `Expected 403 unauthorized resume access: stu2=${stu2CrossRes.status}, recB=${recBCrossRes.status}`);

    // Confirm invalid ObjectIds & missing records return clean 400 / 404 across endpoints
    const badIdRes = await reqJson(`${apiBase}/drives/not-an-object-id`, { token: tokAdmin });
    assert(badIdRes.status === 400, `Expected 400 on invalid Drive ObjectId, got ${badIdRes.status}`);
    pass(7, 'Scenario C2 (Authorized Recruiter/TPO access, 403 isolation, and 400 invalid ObjectId handling)');

    // Clean up isolated DB & storage dir cleanly
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
    fs.rmSync(getResumeStorageDir('placetrack_phase29_test'), { recursive: true, force: true });

    // =========================================================================
    // PART 3: VERIFY PRIMARY & DEMO DB COUNTS REMAIN INTACT AGAINST BASELINE
    // =========================================================================
    await mongoose.connect(PRIMARY_URI);
    const primCounts = {
      users: await User.countDocuments(),
      companies: await Company.countDocuments(),
      drives: await PlacementDrive.countDocuments(),
      apps: await Application.countDocuments(),
      notifs: await Notification.countDocuments()
    };
    assert(
      primCounts.users === primaryBaseline.users &&
        primCounts.companies === primaryBaseline.companies &&
        primCounts.drives === primaryBaseline.drives &&
        primCounts.apps === primaryBaseline.apps &&
        primCounts.notifs === primaryBaseline.notifs,
      `Primary placetrack mutated: baseline=${JSON.stringify(primaryBaseline)} after=${JSON.stringify(primCounts)}`
    );
    await mongoose.disconnect();

    await mongoose.connect(DEMO_URI);
    const demoAfter = {
      users: await User.countDocuments(),
      companies: await Company.countDocuments(),
      drives: await PlacementDrive.countDocuments(),
      apps: await Application.countDocuments(),
      notifs: await Notification.countDocuments()
    };
    assert(
      demoAfter.users === demoBaseline.users &&
        demoAfter.companies === demoBaseline.companies &&
        demoAfter.drives === demoBaseline.drives &&
        demoAfter.apps === demoBaseline.apps &&
        demoAfter.notifs === demoBaseline.notifs,
      `Demo placetrack_demo mutated: baseline=${JSON.stringify(demoBaseline)} after=${JSON.stringify(demoAfter)}`
    );
    await mongoose.disconnect();

    assert(consoleErrors.length === 0, `Browser console errors: ${consoleErrors.join(' | ')}`);
    assert(pageErrors.length === 0, `Browser page errors: ${pageErrors.join(' | ')}`);
    pass(8, 'Zero browser console/page errors and primary & demo DBs strictly preserved');

    console.log(`\n====================================================`);
    console.log(`PHASE 29 INTEGRATION AUDIT RESULT: ${passed} / 8 CHECKS PASSED`);
    console.log(`====================================================`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (frontendServer) await new Promise((r) => frontendServer.close(r)).catch(() => {});
    if (backendServer) await new Promise((r) => backendServer.close(r)).catch(() => {});
    if (mongoose.connection.readyState === 1) await mongoose.disconnect().catch(() => {});
  }
}

runPhase29Audit()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ PHASE 29 AUDIT FAILED:', err);
    process.exit(1);
  });
