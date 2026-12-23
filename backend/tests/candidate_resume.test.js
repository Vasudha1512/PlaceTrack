/**
 * PlaceTrack — Phase 28: Candidate Resume Generation, Access Control & Portal Integration Suite
 *
 * Part 1: Strictly READ-ONLY audit of all 10 demo candidate PDFs, MongoDB references, and
 *         application snapshots in placetrack_demo (with read-only Playwright View/Download E2E).
 * Part 2: Full API, PDFKit template edge cases, RBAC, on-demand regeneration, and Playwright UI
 *         tests strictly on an isolated database (placetrack_phase28_test) dropped cleanly on exit.
 * Part 3: Verifies primary 'placetrack' and demo 'placetrack_demo' counts remain completely intact.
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

import authRoutes from '../routes/auth.routes.js';
import companyRoutes from '../routes/company.routes.js';
import driveRoutes from '../routes/drive.routes.js';
import studentRoutes from '../routes/student.routes.js';
import applicationRoutes from '../routes/application.routes.js';
import adminRoutes from '../routes/admin.routes.js';
import notificationRoutes from '../routes/notification.routes.js';
import resumeRoutes from '../routes/resume.routes.js';
import { errorHandler } from '../middleware/errorHandler.js';
import {
  renderCandidateResumeBuffer,
  resolveStudentResumePath,
  getResumeStorageDir,
  buildDownloadResumeFilename
} from '../services/resumeGenerator.service.js';
import { generateToken } from '../utils/jwt.js';

const DEMO_URI = 'mongodb://127.0.0.1:27017/placetrack_demo';
const ISOLATED_URI = 'mongodb://127.0.0.1:27017/placetrack_phase28_test';
const PRIMARY_URI = 'mongodb://127.0.0.1:27017/placetrack';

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
  const tjMatches = src.matchAll(/\[([\s\S]*?)\]\s*TJ/g);
  for (const m of tjMatches) {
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
        return res.status(403).json({ success: false, message: 'Blocked in read-only demo test mode' });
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

async function runPhase28Tests() {
  let backendServer;
  let frontendServer;
  let browser;
  const consoleErrors = [];
  const pageErrors = [];
  let primaryBaseline = null;
  let demoBaseline = null;

  try {
    // Capture initial read-only baseline for primary 'placetrack' before running suite
    await mongoose.connect(PRIMARY_URI);
    primaryBaseline = {
      users: await User.countDocuments(),
      companies: await Company.countDocuments(),
      drives: await PlacementDrive.countDocuments(),
      apps: await Application.countDocuments(),
      notifs: await mongoose.connection.db.collection('notifications').countDocuments()
    };
    await mongoose.disconnect();

    // =========================================================================
    // PART 1: STRICT READ-ONLY VERIFICATION ON placetrack_demo + GENERATED PDFS
    // =========================================================================
    await mongoose.connect(DEMO_URI);
    assert(mongoose.connection.name === 'placetrack_demo', 'Must connect to placetrack_demo');
    demoBaseline = {
      users: await User.countDocuments(),
      companies: await Company.countDocuments(),
      drives: await PlacementDrive.countDocuments(),
      apps: await Application.countDocuments(),
      notifs: await mongoose.connection.db.collection('notifications').countDocuments()
    };

    const demoStudents = await User.find({ role: 'student' }).lean();
    assert(demoStudents.length === 10, `Expected 10 demo students, got ${demoStudents.length}`);

    const seenNames = [];
    for (const s of demoStudents) {
      const sp = s.studentProfile || {};
      const expectedPath = `/api/v1/resumes/student/${s._id}`;
      assert(sp.resumeUrl === expectedPath, `Expected ${expectedPath} for ${sp.fullName}, got ${sp.resumeUrl}`);
      assert(!sp.resumeUrl.includes('example.com') && !sp.resumeUrl.includes('aarav_sharma'), `Stale URL on ${sp.fullName}`);

      const pdfPath = resolveStudentResumePath(s._id, 'placetrack_demo');
      assert(fs.existsSync(pdfPath), `Missing PDF file for ${sp.fullName}: ${pdfPath}`);
      const buf = fs.readFileSync(pdfPath);
      assert(buf.subarray(0, 5).toString('ascii') === '%PDF-', `Invalid PDF header for ${sp.fullName}`);

      const rawText = extractPdfText(buf);
      assert(rawText.includes(sp.fullName), `PDF missing fullName ${sp.fullName}`);
      assert(rawText.includes(s.email), `PDF missing email ${s.email}`);
      assert(rawText.includes(sp.rollNumber), `PDF missing rollNumber ${sp.rollNumber}`);
      assert(rawText.includes(sp.department), `PDF missing department ${sp.department}`);
      assert(rawText.includes(sp.CGPA.toFixed(2)), `PDF missing CGPA ${sp.CGPA}`);
      for (const skill of sp.skills) {
        assert(rawText.includes(skill), `PDF missing skill '${skill}' for ${sp.fullName}`);
      }
      // Strict non-fabrication check
      assert(!rawText.includes('Projects') && !rawText.includes('Internship') && !rawText.includes('Certifications'),
        `Unexpected fabricated sections in PDF for ${sp.fullName}`);

      // Cross-contamination check against already checked student names
      for (const otherName of seenNames) {
        assert(!rawText.includes(otherName), `Cross-candidate leakage: ${otherName} found in ${sp.fullName}'s PDF`);
      }
      seenNames.push(sp.fullName);
    }
    pass(1, 'All 10 demo candidates have distinct, valid ATS PDFs matching exact MongoDB fields');

    // Verify application resume snapshots & preserved statuses in placetrack_demo
    const demoApps = await Application.find().lean();
    assert(demoApps.length === 28, `Expected 28 demo apps, got ${demoApps.length}`);
    for (const app of demoApps) {
      const expectedAppUrl = `/api/v1/resumes/student/${app.student}`;
      assert(app.resumeUrl === expectedAppUrl, `App ${app._id} snapshot mismatch: ${app.resumeUrl}`);
    }
    const statusMap = demoApps.reduce((acc, a) => {
      acc[a.applicationStatus] = (acc[a.applicationStatus] || 0) + 1;
      return acc;
    }, {});
    assert(
      statusMap.applied === 7 &&
      statusMap.under_review === 6 &&
      statusMap.shortlisted === 6 &&
      statusMap.selected === 6 &&
      statusMap.rejected === 3,
      `Unexpected demo app statuses: ${JSON.stringify(statusMap)}`
    );
    pass(2, 'All 28 demo application snapshots match their own candidate and preserve all 5 statuses');

    // Verify read-only Playwright View & Download actions across Student, Recruiter, Admin UIs on placetrack_demo
    const demoApp = buildBackendApp(true);
    const DEMO_PORT = await new Promise((r) => { backendServer = demoApp.listen(0, '127.0.0.1', () => r(backendServer.address().port)); });

    const feApp = express();
    const distPath = path.resolve(__dirname, '../../frontend/dist');
    feApp.use(express.static(distPath));
    feApp.get('*', (req, res) => res.sendFile(path.join(distPath, 'index.html')));
    const FE_PORT = await new Promise((r) => { frontendServer = feApp.listen(0, '127.0.0.1', () => r(frontendServer.address().port)); });
    const baseUrl = `http://127.0.0.1:${FE_PORT}`;

    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const openCtx = async (apiPort) => {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
      await ctx.route(/https?:\/\/[^/]+:5000\/.*/, async (route) => {
        try {
          const target = route.request().url().replace(/https?:\/\/[^/]+:5000/, `http://127.0.0.1:${apiPort}`);
          const response = await route.fetch({ url: target });
          await route.fulfill({ response });
        } catch {}
      });
      const p = await ctx.newPage();
      p.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
      p.on('pageerror', (e) => pageErrors.push(e.message));
      return { ctx, p };
    };

    // UI Check A: Student Portal (Vasudha Ghadi) — View & Download in Resume + Applications
    {
      const { ctx, p } = await openCtx(DEMO_PORT);
      await p.goto(`${baseUrl}/login/student`, { waitUntil: 'networkidle' });
      await p.fill('input[name="email"]', 'student.demo@placetrack.edu');
      await p.fill('input[name="password"]', 'DemoStudent123!');
      await p.click('button[type="submit"]');
      await p.waitForURL('**/student/dashboard', { timeout: 10000 });

      await p.goto(`${baseUrl}/student/resume`, { waitUntil: 'networkidle' });
      await p.waitForSelector('text=Generate Resume from Profile', { timeout: 6000 });
      await p.waitForSelector('text=View Resume PDF', { timeout: 6000 });

      const [dl] = await Promise.all([
        p.waitForEvent('download', { timeout: 8000 }),
        p.click('button:has-text("Download PDF")')
      ]);
      assert(dl.suggestedFilename() === 'Vasudha_Ghadi_Resume.pdf', `Unexpected filename: ${dl.suggestedFilename()}`);

      const viewResPromise = p.waitForResponse((res) => res.url().includes('/api/v1/resumes/student/') && res.status() === 200);
      await p.click('button:has-text("View Resume PDF")');
      const viewRes = await viewResPromise;
      assert(viewRes.headers()['content-type']?.includes('application/pdf'), 'Expected PDF content-type on Student View');
      await ctx.close();
    }
    pass(3, 'Student Portal View & Download deliver Vasudha_Ghadi_Resume.pdf with authenticated JWT blob');

    // UI Check B: Recruiter Portal (E Clerks) — View & Download in Applicants Modal
    {
      const { ctx, p } = await openCtx(DEMO_PORT);
      await p.goto(`${baseUrl}/login/recruiter`, { waitUntil: 'networkidle' });
      await p.fill('input[name="email"]', 'recruiter.demo@techcorp.com');
      await p.fill('input[name="password"]', 'DemoRecruiter123!');
      await p.click('button[type="submit"]');
      await p.waitForURL('**/recruiter/dashboard', { timeout: 10000 });
      await p.waitForSelector('text=E Clerks', { timeout: 8000 });

      await p.goto(`${baseUrl}/recruiter/applicants`, { waitUntil: 'networkidle' });
      await p.waitForSelector('table tbody tr', { timeout: 8000 });
      await p.locator('table tbody tr button:has-text("Review")').first().click();
      await p.waitForSelector('text=Student Resume Document', { timeout: 5000 });

      const recResPromise = p.waitForResponse((res) => res.url().includes('/api/v1/resumes/student/') && res.status() === 200);
      await p.locator('div[role="dialog"] button:has-text("View")').first().click();
      const recRes = await recResPromise;
      assert(recRes.headers()['content-type']?.includes('application/pdf'), 'Expected PDF on Recruiter View');

      const [recDl] = await Promise.all([
        p.waitForEvent('download', { timeout: 8000 }),
        p.locator('div[role="dialog"] button:has-text("Download")').first().click()
      ]);
      assert(recDl.suggestedFilename().endsWith('_Resume.pdf'), `Recruiter download filename: ${recDl.suggestedFilename()}`);
      await ctx.close();
    }
    pass(4, 'Recruiter Portal View & Download deliver authorized applicant PDF cleanly');

    // UI Check C: TPO/Admin Portal (Adhiraj Jadhav) — Students & Applications View + Download
    {
      const { ctx, p } = await openCtx(DEMO_PORT);
      await p.goto(`${baseUrl}/login/admin`, { waitUntil: 'networkidle' });
      await p.fill('input[name="email"]', 'admin.demo@placetrack.edu');
      await p.fill('input[name="password"]', 'DemoAdmin123!');
      await p.click('button[type="submit"]');
      await p.waitForURL('**/admin/dashboard', { timeout: 10000 });

      await p.goto(`${baseUrl}/admin/students`, { waitUntil: 'networkidle' });
      await p.waitForSelector('table tbody tr', { timeout: 8000 });
      await p.locator('table tbody tr').first().locator('button').first().click();
      await p.waitForSelector('text=Resume Document', { timeout: 5000 });
      const admResPromise = p.waitForResponse((res) => res.url().includes('/api/v1/resumes/student/') && res.status() === 200);
      await p.locator('.fixed button:has-text("View")').first().click();
      const admRes = await admResPromise;
      assert(admRes.headers()['content-type']?.includes('application/pdf'), 'Expected PDF on Admin Students View');

      await p.goto(`${baseUrl}/admin/applications`, { waitUntil: 'networkidle' });
      await p.waitForSelector('table tbody tr', { timeout: 8000 });
      const [admDl] = await Promise.all([
        p.waitForEvent('download', { timeout: 8000 }),
        p.locator('table tbody tr button[title="Download candidate resume"]').first().click()
      ]);
      assert(admDl.suggestedFilename().endsWith('_Resume.pdf'), `Admin Applications download filename: ${admDl.suggestedFilename()}`);
      await ctx.close();
    }
    pass(5, 'TPO/Admin Portal Students & Applications View/Download deliver candidate PDFs cleanly');

    await new Promise((r) => backendServer.close(r));
    backendServer = null;
    await mongoose.disconnect();

    // =========================================================================
    // PART 2: ISOLATED WRITE TESTS (PDF EDGE CASES, RBAC, GENERATION, REGEN)
    // =========================================================================
    await mongoose.connect(ISOLATED_URI);
    await mongoose.connection.db.dropDatabase();

    // Edge cases on PDFKit generator: missing optional fields + long skills multi-page overflow
    {
      const minimalStudent = {
        _id: new mongoose.Types.ObjectId(),
        email: 'minimal.test@placetrack.test',
        displayName: 'Minimal Student',
        studentProfile: {
          fullName: 'Minimal Student',
          department: 'Information Technology'
        }
      };
      const minRes = await renderCandidateResumeBuffer(minimalStudent);
      const minText = extractPdfText(minRes.buffer);
      assert(minRes.buffer.subarray(0, 5).toString('ascii') === '%PDF-', 'Minimal PDF invalid header');
      assert(minText.includes('Minimal Student') && !minText.includes('undefined') && !minText.includes('null'),
        'Minimal PDF contained undefined/null strings');

      const longSkillList = Array.from({ length: 48 }, (_, idx) => `Distributed Systems Competency ${idx + 1}`);
      const longSkillsStudent = {
        _id: new mongoose.Types.ObjectId(),
        email: 'longskills@placetrack.test',
        studentProfile: {
          fullName: 'Long Skills Candidate',
          rollNumber: 'CS-2026-999',
          department: 'Computer Science & Engineering',
          graduationYear: 2026,
          CGPA: 9.25,
          backlogs: 0,
          phoneNumber: '+91 90000 11111',
          skills: longSkillList
        }
      };
      const longRes = await renderCandidateResumeBuffer(longSkillsStudent);
      const longRaw = longRes.buffer.toString('latin1');
      const longText = extractPdfText(longRes.buffer);
      assert(longRes.buffer.subarray(0, 5).toString('ascii') === '%PDF-', 'Long-skills PDF invalid header');
      assert(longText.includes('Distributed Systems Competency 48'), 'Long skills truncated before final skill');
      const pageMarkers = (longRaw.match(/\/Type \/Page\b/g) || []).length;
      assert(pageMarkers >= 2, `Expected multi-page overflow (>=2 pages) for 48 skills, got ${pageMarkers}`);
    }
    pass(6, 'PDFKit cleanly omits missing optional fields and paginates long skills lists across multiple pages');

    // Create isolated test users, companies, drives, application
    const [stuA, stuB, recVerified, recUnrelated, recPending, adminUser] = await User.create([
      {
        email: 'stua.p28@placetrack.test',
        password: 'Password123!',
        role: 'student',
        isEmailVerified: true,
        studentProfile: {
          fullName: 'Ananya Kulkarni',
          rollNumber: 'CS-P28-001',
          department: 'Computer Science & Engineering',
          graduationYear: 2026,
          CGPA: 8.75,
          backlogs: 0,
          skills: ['TypeScript', 'Node.js', 'MongoDB'],
          phoneNumber: '+91 91111 22222'
        }
      },
      {
        email: 'stub.p28@placetrack.test',
        password: 'Password123!',
        role: 'student',
        isEmailVerified: true,
        studentProfile: {
          fullName: 'Rohan Mehta',
          rollNumber: 'IT-P28-002',
          department: 'Information Technology',
          graduationYear: 2026,
          CGPA: 8.1,
          backlogs: 0,
          skills: ['Java', 'SQL'],
          resumeUrl: 'https://storage.example.org/external_rohan.pdf'
        }
      },
      {
        email: 'recv.p28@company.test',
        password: 'Password123!',
        role: 'recruiter',
        isEmailVerified: true,
        recruiterProfile: { fullName: 'Verified Recruiter', companyName: 'Verified Co', verificationStatus: 'verified' }
      },
      {
        email: 'recu.p28@company.test',
        password: 'Password123!',
        role: 'recruiter',
        isEmailVerified: true,
        recruiterProfile: { fullName: 'Unrelated Verified Co', companyName: 'Other Verified Co', verificationStatus: 'verified' }
      },
      {
        email: 'recp.p28@company.test',
        password: 'Password123!',
        role: 'recruiter',
        isEmailVerified: true,
        recruiterProfile: { fullName: 'Pending Recruiter', companyName: 'Pending Co', verificationStatus: 'pending' }
      },
      {
        email: 'admin.p28@placetrack.test',
        password: 'Password123!',
        role: 'admin',
        isEmailVerified: true
      }
    ]);

    const [coVerified, coOther, coPending] = await Company.create([
      { recruiter: recVerified._id, companyName: 'Verified Co', industry: 'IT', location: 'Pune', verificationStatus: 'verified' },
      { recruiter: recUnrelated._id, companyName: 'Other Verified Co', industry: 'IT', location: 'Mumbai', verificationStatus: 'verified' },
      { recruiter: recPending._id, companyName: 'Pending Co', industry: 'IT', location: 'Delhi', verificationStatus: 'pending' }
    ]);

    const driveVerified = await PlacementDrive.create({
      company: coVerified._id,
      createdBy: recVerified._id,
      jobTitle: 'Software Engineer',
      jobDescription: 'Backend services',
      package: '10 LPA',
      jobLocation: 'Pune',
      eligibilityCriteria: { minCGPA: 7.0, maxBacklogs: 0, allowedDepartments: ['Computer Science & Engineering'] },
      applicationDeadline: new Date(Date.now() + 10 * 86400000),
      status: 'active',
      approvalStatus: 'approved'
    });

    await PlacementDrive.create({
      company: coOther._id,
      createdBy: recUnrelated._id,
      jobTitle: 'Cloud Engineer',
      jobDescription: 'Cloud ops',
      package: '11 LPA',
      jobLocation: 'Mumbai',
      eligibilityCriteria: { minCGPA: 7.0, maxBacklogs: 0, allowedDepartments: ['Computer Science & Engineering'] },
      applicationDeadline: new Date(Date.now() + 10 * 86400000),
      status: 'active',
      approvalStatus: 'approved'
    });

    const isoApp = buildBackendApp(false);
    const ISO_PORT = await new Promise((r) => { backendServer = isoApp.listen(0, '127.0.0.1', () => r(backendServer.address().port)); });
    const apiBase = `http://127.0.0.1:${ISO_PORT}/api/v1`;

    const tokStuA = generateToken({ id: stuA._id, role: 'student', tokenVersion: 0 });
    const tokStuB = generateToken({ id: stuB._id, role: 'student', tokenVersion: 0 });
    const tokRecV = generateToken({ id: recVerified._id, role: 'recruiter', tokenVersion: 0 });
    const tokRecU = generateToken({ id: recUnrelated._id, role: 'recruiter', tokenVersion: 0 });
    const tokRecP = generateToken({ id: recPending._id, role: 'recruiter', tokenVersion: 0 });
    const tokAdmin = generateToken({ id: adminUser._id, role: 'admin', tokenVersion: 0 });

    // Generate resume for Student A (attempting to pass another studentId in body must be ignored)
    const genRes = await fetch(`${apiBase}/students/me/resume/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokStuA}` },
      body: JSON.stringify({ studentId: String(stuB._id) })
    });
    const genJson = await genRes.json();
    assert(genRes.status === 200 && genJson.data?.resumeUrl === `/api/v1/resumes/student/${stuA._id}`, `Unexpected gen response: ${JSON.stringify(genJson)}`);

    // Spoofing another student's internal resume path must be blocked (400)
    const spoofRes = await fetch(`${apiBase}/students/me/resume`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokStuB}` },
      body: JSON.stringify({ resumeUrl: `/api/v1/resumes/student/${stuA._id}` })
    });
    assert(spoofRes.status === 400, `Expected 400 on internal path spoof, got ${spoofRes.status}`);

    // External URL continues working cleanly for Student B
    const extRes = await fetch(`${apiBase}/students/me/resume`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokStuB}` },
      body: JSON.stringify({ resumeUrl: 'https://storage.example.org/rohan_updated.pdf' })
    });
    assert(extRes.status === 200, `External resume URL PATCH failed: ${extRes.status}`);

    // Student A applies to Verified Co's drive
    const applyRes = await fetch(`${apiBase}/applications/${driveVerified._id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokStuA}` },
      body: JSON.stringify({})
    });
    assert(applyRes.status === 201, `Student A apply failed: ${applyRes.status}`);

    pass(7, 'Generate endpoint ignores foreign IDs, blocks cross-student path spoofing, and preserves external URLs');

    // Authorization & Header checks
    const unauthRes = await fetch(`${apiBase}/resumes/student/${stuA._id}?token=${tokStuA}`);
    assert(unauthRes.status === 401, `Expected 401 without Bearer header (no query token allowed), got ${unauthRes.status}`);

    const crossStuRes = await fetch(`${apiBase}/resumes/student/${stuA._id}`, {
      headers: { Authorization: `Bearer ${tokStuB}` }
    });
    assert(crossStuRes.status === 403, `Expected 403 for Student B -> Student A resume, got ${crossStuRes.status}`);

    const unrelatedRecRes = await fetch(`${apiBase}/resumes/student/${stuA._id}`, {
      headers: { Authorization: `Bearer ${tokRecU}` }
    });
    assert(unrelatedRecRes.status === 403, `Expected 403 for unrelated verified recruiter, got ${unrelatedRecRes.status}`);

    const pendingRecRes = await fetch(`${apiBase}/resumes/student/${stuA._id}`, {
      headers: { Authorization: `Bearer ${tokRecP}` }
    });
    assert(pendingRecRes.status === 403, `Expected 403 for pending recruiter, got ${pendingRecRes.status}`);

    const missingStuRes = await fetch(`${apiBase}/resumes/student/${new mongoose.Types.ObjectId()}`, {
      headers: { Authorization: `Bearer ${tokAdmin}` }
    });
    assert(missingStuRes.status === 404, `Expected 404 for nonexistent student, got ${missingStuRes.status}`);

    const traversalRes = await fetch(`${apiBase}/resumes/student/..%2F..%2Fetc%2Fpasswd`, {
      headers: { Authorization: `Bearer ${tokAdmin}` }
    });
    assert(traversalRes.status === 400 || traversalRes.status === 404, `Unexpected traversal status ${traversalRes.status}`);

    pass(8, 'RBAC strictly enforces 401/403/404 across unauthenticated, cross-student, unrelated/pending recruiters & traversal');

    // Authorized inline + download + headers + on-demand regeneration after file deletion
    const inlineRes = await fetch(`${apiBase}/resumes/student/${stuA._id}`, {
      headers: { Authorization: `Bearer ${tokRecV}` }
    });
    assert(inlineRes.status === 200, `Authorized verified recruiter View failed: ${inlineRes.status}`);
    assert(inlineRes.headers.get('content-type') === 'application/pdf', 'Missing application/pdf header');
    assert(inlineRes.headers.get('cache-control') === 'private, no-store', 'Missing private, no-store header');
    assert(inlineRes.headers.get('x-content-type-options') === 'nosniff', 'Missing nosniff header');
    assert(inlineRes.headers.get('content-disposition')?.startsWith('inline; filename="Ananya_Kulkarni_Resume.pdf"'),
      `Bad inline disposition: ${inlineRes.headers.get('content-disposition')}`);

    // Delete file on disk cleanly to simulate ephemeral filesystem reset, then hit download via Admin
    const isoPdfPath = resolveStudentResumePath(stuA._id, 'placetrack_phase28_test');
    fs.unlinkSync(isoPdfPath);
    assert(!fs.existsSync(isoPdfPath), 'Failed to unlink test PDF before regeneration test');

    const dlRes = await fetch(`${apiBase}/resumes/student/${stuA._id}?download=true`, {
      headers: { Authorization: `Bearer ${tokAdmin}` }
    });
    assert(dlRes.status === 200, `Download + on-demand regeneration failed: ${dlRes.status}`);
    assert(dlRes.headers.get('content-disposition') === 'attachment; filename="Ananya_Kulkarni_Resume.pdf"',
      `Bad download disposition: ${dlRes.headers.get('content-disposition')}`);
    const dlBuf = Buffer.from(await dlRes.arrayBuffer());
    assert(dlBuf.subarray(0, 5).toString('ascii') === '%PDF-', 'Regenerated PDF invalid header');
    assert(fs.existsSync(isoPdfPath), 'Regenerated PDF was not persisted to disk');

    pass(9, 'Inline/Download headers and on-demand regeneration after disk loss verified');

    // UI Check D: Student generates ATS resume from empty state in browser and sees View + Download appear
    const emptyStu = await User.create({
      email: 'genui.p28@placetrack.test',
      password: 'Password123!',
      role: 'student',
      isEmailVerified: true,
      displayName: 'Meera Joshi',
      studentProfile: {
        fullName: 'Meera Joshi',
        rollNumber: 'EC-P28-011',
        department: 'Electronics & Communication',
        graduationYear: 2026,
        CGPA: 8.6,
        backlogs: 0,
        skills: ['Embedded C', 'Verilog', 'Linux']
      }
    });

    {
      const { ctx, p } = await openCtx(ISO_PORT);
      await p.goto(`${baseUrl}/login/student`, { waitUntil: 'networkidle' });
      await p.fill('input[name="email"]', emptyStu.email);
      await p.fill('input[name="password"]', 'Password123!');
      await p.click('button[type="submit"]');
      await p.waitForURL('**/student/dashboard', { timeout: 10000 });

      await p.goto(`${baseUrl}/student/resume`, { waitUntil: 'networkidle' });
      await p.waitForSelector('text=No resume currently saved', { timeout: 5000 });
      await p.click('button:has-text("Generate Resume from Profile")');
      await p.waitForSelector('text=View Resume PDF', { timeout: 8000 });
      const [meeraDl] = await Promise.all([
        p.waitForEvent('download', { timeout: 8000 }),
        p.click('button:has-text("Download PDF")')
      ]);
      assert(meeraDl.suggestedFilename() === 'Meera_Joshi_Resume.pdf', `Bad UI generated download: ${meeraDl.suggestedFilename()}`);
      await ctx.close();
    }
    pass(10, 'Student UI "Generate Resume from Profile" creates ATS PDF and updates View/Download state live');

    assert(consoleErrors.length === 0, `Browser console errors: ${consoleErrors.join(' | ')}`);
    assert(pageErrors.length === 0, `Browser page errors: ${pageErrors.join(' | ')}`);

    // Clean up isolated DB & storage directory
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
    fs.rmSync(getResumeStorageDir('placetrack_phase28_test'), { recursive: true, force: true });

    // =========================================================================
    // PART 3: VERIFY PRIMARY & DEMO DB INTEGRITY UNTOUCHED AGAINST BASELINE
    // =========================================================================
    await mongoose.connect(PRIMARY_URI);
    const primCounts = {
      users: await User.countDocuments(),
      companies: await Company.countDocuments(),
      drives: await PlacementDrive.countDocuments(),
      apps: await Application.countDocuments(),
      notifs: await mongoose.connection.db.collection('notifications').countDocuments()
    };
    assert(
      primCounts.users === primaryBaseline.users &&
        primCounts.companies === primaryBaseline.companies &&
        primCounts.drives === primaryBaseline.drives &&
        primCounts.apps === primaryBaseline.apps &&
        primCounts.notifs === primaryBaseline.notifs,
      `Primary placetrack DB modified unexpectedly: baseline=${JSON.stringify(primaryBaseline)} after=${JSON.stringify(primCounts)}`
    );
    await mongoose.disconnect();

    await mongoose.connect(DEMO_URI);
    const demoAfter = {
      users: await User.countDocuments(),
      companies: await Company.countDocuments(),
      drives: await PlacementDrive.countDocuments(),
      apps: await Application.countDocuments(),
      notifs: await mongoose.connection.db.collection('notifications').countDocuments()
    };
    assert(
      demoAfter.users === demoBaseline.users &&
        demoAfter.companies === demoBaseline.companies &&
        demoAfter.drives === demoBaseline.drives &&
        demoAfter.apps === demoBaseline.apps &&
        demoAfter.notifs === demoBaseline.notifs,
      `Demo placetrack_demo DB modified unexpectedly: baseline=${JSON.stringify(demoBaseline)} after=${JSON.stringify(demoAfter)}`
    );
    await mongoose.disconnect();

    pass(11, 'Primary placetrack & demo DBs untouched against pre-test baseline with zero console/page errors');
    console.log(`\n====================================================`);
    console.log(`PHASE 28 RESUME TEST RESULT: ${passed} / 11 CHECKS PASSED`);
    console.log(`====================================================`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (frontendServer) await new Promise((r) => frontendServer.close(r)).catch(() => {});
    if (backendServer) await new Promise((r) => backendServer.close(r)).catch(() => {});
    if (mongoose.connection.readyState === 1) await mongoose.disconnect().catch(() => {});
  }
}

runPhase28Tests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ PHASE 28 TEST FAILED:', err);
    process.exit(1);
  });
