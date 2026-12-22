/**
 * PlaceTrack — Student Opportunity Visibility & Eligibility Regression Suite (Checks A–M)
 * Runs strictly against isolated DB 'placetrack_eligibility_visibility_test' (dropped cleanly on exit).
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

import authRoutes from '../routes/auth.routes.js';
import companyRoutes from '../routes/company.routes.js';
import driveRoutes from '../routes/drive.routes.js';
import studentRoutes from '../routes/student.routes.js';
import applicationRoutes from '../routes/application.routes.js';
import adminRoutes from '../routes/admin.routes.js';
import notificationRoutes from '../routes/notification.routes.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { generateToken } from '../utils/jwt.js';
import { evaluateEligibility } from '../services/eligibility.service.js';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/placetrack_eligibility_visibility_test';

const tokenFor = (user) =>
  generateToken({
    id: user._id,
    role: user.role,
    tokenVersion: user.tokenVersion ?? 0
  });

let passed = 0;
function pass(label, title, details = '') {
  passed++;
  console.log(`PASS [${label}] ${title}${details ? ` — ${details}` : ''}`);
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function runTests() {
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

    // -------------------------------------------------------------
    // Seed Users, Verified & Unverified Companies, and Test Drives
    // -------------------------------------------------------------
    const recVerified = await User.create({
      email: 'rec.verified@elig.test',
      password: 'Password@123!',
      role: 'recruiter',
      isActive: true,
      isEmailVerified: true
    });
    const recPending = await User.create({
      email: 'rec.pending@elig.test',
      password: 'Password@123!',
      role: 'recruiter',
      isActive: true,
      isEmailVerified: true
    });

    const compVerified = await Company.create({
      recruiter: recVerified._id,
      companyName: 'Verified Horizon Corp',
      industry: 'Software',
      location: 'Pune',
      verificationStatus: 'verified'
    });
    const compPending = await Company.create({
      recruiter: recPending._id,
      companyName: 'Unverified Stealth Co',
      industry: 'AI',
      location: 'Bengaluru',
      verificationStatus: 'pending'
    });

    // Primary test student: CSE, 8.2 CGPA, 0 backlogs, ['React', '  node   js  ', 'JavaScript']
    const stuPrimary = await User.create({
      email: 'student.main@elig.test',
      password: 'Password@123!',
      role: 'student',
      isActive: true,
      isEmailVerified: true,
      studentProfile: {
        fullName: 'Anika Kulkarni',
        rollNumber: 'CS-2026-101',
        department: 'Computer Science & Engineering',
        graduationYear: 2026,
        CGPA: 8.2,
        backlogs: 0,
        skills: ['React', '  node   js  ', 'JavaScript'],
        resumeUrl: 'https://example.com/anika.pdf'
      }
    });

    const stuBacklog = await User.create({
      email: 'student.backlog@elig.test',
      password: 'Password@123!',
      role: 'student',
      isActive: true,
      isEmailVerified: true,
      studentProfile: {
        fullName: 'Rohan Joshi',
        rollNumber: 'CS-2026-102',
        department: 'Computer Science & Engineering',
        graduationYear: 2026,
        CGPA: 8.6,
        backlogs: 2,
        skills: ['React', 'Docker'],
        resumeUrl: 'https://example.com/rohan.pdf'
      }
    });

    const dayMs = 86400000;
    const futureDeadline = new Date(Date.now() + 14 * dayMs);
    const pastDeadline = new Date(Date.now() - 3 * dayMs);

    const makeDrive = (overrides) =>
      PlacementDrive.create({
        company: compVerified._id,
        createdBy: recVerified._id,
        jobDescription: 'Engineering role description',
        eligibleDepartments: ['Computer Science & Engineering'],
        minimumCGPA: 7.5,
        maximumBacklogs: 0,
        requiredSkills: ['React'],
        package: '12 LPA',
        jobLocation: 'Pune',
        jobType: 'full-time',
        applicationDeadline: futureDeadline,
        status: 'active',
        approvalStatus: 'approved',
        ...overrides
      });

    // Test drives covering A-L (distinct deadlines keep Page 1 deterministic)
    const dOneSkillMatch = await makeDrive({
      jobTitle: 'Cloud React Engineer',
      requiredSkills: ['React', 'Go', 'Kubernetes'],
      applicationDeadline: new Date(Date.now() + 5 * dayMs)
    });
    const dAllSkillsMatch = await makeDrive({
      jobTitle: 'Fullstack Web Developer',
      requiredSkills: ['React', 'JavaScript'],
      applicationDeadline: new Date(Date.now() + 6 * dayMs)
    });
    const dZeroSkillsMatch = await makeDrive({
      jobTitle: 'Rust Systems Programmer',
      requiredSkills: ['Rust', 'C++'],
      applicationDeadline: new Date(Date.now() + 7 * dayMs)
    });
    const dSkillOkFailCgpa = await makeDrive({
      jobTitle: 'Principal Architect Track',
      minimumCGPA: 9.0,
      requiredSkills: ['React'],
      applicationDeadline: new Date(Date.now() + 8 * dayMs)
    });
    const dSkillOkFailDept = await makeDrive({
      jobTitle: 'Mechanical CAD Lead',
      eligibleDepartments: ['Mechanical Engineering'],
      requiredSkills: ['React'],
      applicationDeadline: new Date(Date.now() + 9 * dayMs)
    });
    const dNormalizedSkill = await makeDrive({
      jobTitle: 'Backend Node Platform',
      requiredSkills: ['NODE   JS', 'Go'],
      applicationDeadline: new Date(Date.now() + 10 * dayMs)
    });
    const dJavaSubstring = await makeDrive({
      jobTitle: 'Core Java Backend',
      requiredSkills: ['Java']
    });
    const dEmptySkills = await makeDrive({
      jobTitle: 'Graduate Open Intake',
      requiredSkills: []
    });
    const dWhitespaceOnlySkills = await makeDrive({
      jobTitle: 'Analyst Blank Skills',
      requiredSkills: ['   ', '']
    });
    const dExpiredOpen = await makeDrive({
      jobTitle: 'Expired Frontend Intake',
      requiredSkills: ['React', 'Docker'],
      applicationDeadline: pastDeadline
    });
    // Hidden drives (pending, rejected, draft, unverified company)
    const dPendingApproval = await makeDrive({
      jobTitle: 'Hidden Pending Role',
      status: 'draft',
      approvalStatus: 'pending'
    });
    const dRejectedApproval = await makeDrive({
      jobTitle: 'Hidden Rejected Role',
      status: 'draft',
      approvalStatus: 'rejected',
      rejectionReason: 'Incomplete rubric'
    });
    const dUnverifiedCompany = await makeDrive({
      company: compPending._id,
      createdBy: recPending._id,
      jobTitle: 'Hidden Unverified Company Role'
    });

    const stuToken = tokenFor(stuPrimary);

    // -------------------------------------------------------------
    // Check A: Student matches ONE required skill out of multiple -> Eligible & can apply
    // -------------------------------------------------------------
    const evalA = evaluateEligibility(stuPrimary, dOneSkillMatch);
    const apiA = await apiFetch(`/api/v1/students/me/eligibility/${dOneSkillMatch._id}`, stuToken);
    const applyA = await apiFetch(`/api/v1/applications/${dOneSkillMatch._id}`, stuToken, {
      method: 'POST',
      body: JSON.stringify({ remarks: 'Applying with React skill match' })
    });
    assert(evalA.eligible === true && evalA.criteriaEligible === true, 'Unit check A must be eligible');
    assert(apiA.status === 200 && apiA.data.data.eligible === true, 'API check A must be eligible');
    assert(apiA.data.data.matchedSkills.includes('React'), 'Matched skills must include React');
    assert(applyA.status === 201, `Expected HTTP 201 applying with 1/3 skills, got ${applyA.status}`);
    pass('A', 'Matching ANY ONE required skill out of multiple satisfies eligibility and allows applying');

    // -------------------------------------------------------------
    // Check B: Student matches ALL required skills -> Eligible
    // -------------------------------------------------------------
    const apiB = await apiFetch(`/api/v1/students/me/eligibility/${dAllSkillsMatch._id}`, stuToken);
    assert(apiB.data.data.eligible === true && apiB.data.data.matchedSkills.length === 2, 'Check B all skills match failed');
    pass('B', 'Matching all required skills satisfies eligibility');

    // -------------------------------------------------------------
    // Check C: Student matches ZERO required skills -> Ineligible with clear reason
    // -------------------------------------------------------------
    const apiC = await apiFetch(`/api/v1/students/me/eligibility/${dZeroSkillsMatch._id}`, stuToken);
    assert(apiC.data.data.eligible === false && apiC.data.data.criteriaEligible === false, 'Check C should be ineligible');
    assert(apiC.data.data.matchedSkills.length === 0 && apiC.data.data.missingSkills.length === 2, 'Expected 0 matched, 2 missing');
    assert(apiC.data.data.reasons.some((r) => r.includes('at least one matching skill')), 'Expected clear any-one skill reason');
    pass('C', 'Zero matched required skills marks student ineligible with clear reason');

    // -------------------------------------------------------------
    // Check D: Student matches skills, fails CGPA -> Ineligible
    // -------------------------------------------------------------
    const apiD = await apiFetch(`/api/v1/students/me/eligibility/${dSkillOkFailCgpa._id}`, stuToken);
    assert(apiD.data.data.eligible === false && apiD.data.data.criteriaEligible === false, 'Check D CGPA gate failed');
    assert(apiD.data.data.matchedSkills.includes('React'), 'Matched skill should still be reported');
    assert(apiD.data.data.reasons.some((r) => r.toLowerCase().includes('cgpa')), 'Expected CGPA reason');
    pass('D', 'Matching skills does not override CGPA requirement');

    // -------------------------------------------------------------
    // Check E: Student matches skills, fails department or backlog limit -> Ineligible
    // -------------------------------------------------------------
    const apiDept = await apiFetch(`/api/v1/students/me/eligibility/${dSkillOkFailDept._id}`, stuToken);
    assert(apiDept.data.data.eligible === false && apiDept.data.data.reasons.some((r) => r.toLowerCase().includes('department')), 'Department gate failed');
    const evalBacklog = evaluateEligibility(stuBacklog, dOneSkillMatch);
    assert(evalBacklog.eligible === false && evalBacklog.reasons.some((r) => r.toLowerCase().includes('backlog')), 'Backlog gate failed');
    pass('E', 'Matching skills does not override department or backlog requirements');

    // -------------------------------------------------------------
    // Check F: Case-insensitive & whitespace-normalized matching
    // -------------------------------------------------------------
    const apiF = await apiFetch(`/api/v1/students/me/eligibility/${dNormalizedSkill._id}`, stuToken);
    assert(apiF.data.data.eligible === true && apiF.data.data.matchedSkills.includes('NODE JS'), `Normalized skill check failed: ${JSON.stringify(apiF.data.data)}`);
    pass('F', 'Case-insensitive and extra-whitespace skill normalization passes accurately');

    // -------------------------------------------------------------
    // Check G: "Java" requirement must NOT match student skill "JavaScript"
    // -------------------------------------------------------------
    const apiG = await apiFetch(`/api/v1/students/me/eligibility/${dJavaSubstring._id}`, stuToken);
    assert(apiG.data.data.eligible === false && apiG.data.data.criteriaEligible === false, 'Java vs JavaScript false match detected');
    assert(apiG.data.data.matchedSkills.length === 0 && apiG.data.data.missingSkills.includes('Java'), 'Expected Java to remain unmatched');
    pass('G', 'Substring false positive avoided ("Java" does not match "JavaScript")');

    // -------------------------------------------------------------
    // Check H: Empty or whitespace-only requiredSkills array -> non-restrictive
    // -------------------------------------------------------------
    const apiH1 = await apiFetch(`/api/v1/students/me/eligibility/${dEmptySkills._id}`, stuToken);
    const apiH2 = await apiFetch(`/api/v1/students/me/eligibility/${dWhitespaceOnlySkills._id}`, stuToken);
    assert(apiH1.data.data.eligible === true && apiH2.data.data.eligible === true, 'Empty/whitespace requiredSkills must pass skill check');
    pass('H', 'Empty and whitespace-only requiredSkills handled safely without blocking eligibility');

    // -------------------------------------------------------------
    // Check K (Backend) & L (Backend): Expired drive & hidden drives
    // -------------------------------------------------------------
    const apiExpElig = await apiFetch(`/api/v1/students/me/eligibility/${dExpiredOpen._id}`, stuToken);
    assert(apiExpElig.status === 200, 'Eligibility endpoint failed on expired drive');
    assert(apiExpElig.data.data.isDeadlinePassed === true && apiExpElig.data.data.applicationClosed === true, 'Expected deadline closed flags');
    assert(apiExpElig.data.data.criteriaEligible === true, 'Academic/skill criteriaEligible must remain true when only deadline passed');
    assert(apiExpElig.data.data.eligible === false, 'Overall actionable eligible must be false once expired');

    const applyExpired = await apiFetch(`/api/v1/applications/${dExpiredOpen._id}`, stuToken, { method: 'POST', body: JSON.stringify({}) });
    assert(applyExpired.status === 400, `Expired drive application must return 400, got ${applyExpired.status}`);

    const drivesListDefault = await apiFetch('/api/v1/drives?limit=50', stuToken);
    const visibleTitles = (drivesListDefault.data.data || []).map((d) => d.jobTitle);
    assert(visibleTitles.length === 10, `Expected 10 approved active verified-company drives, got ${visibleTitles.length}`);
    assert(
      !visibleTitles.includes(dPendingApproval.jobTitle) &&
      !visibleTitles.includes(dRejectedApproval.jobTitle) &&
      !visibleTitles.includes(dUnverifiedCompany.jobTitle),
      'Pending, rejected, or unverified-company drives must never appear in student API'
    );
    const analyticsRes = await apiFetch('/api/v1/students/me/analytics', stuToken);
    assert(analyticsRes.status === 200 && analyticsRes.data.data.eligibility.eligibleDrivesCount === 5,
      `Expected 5 open eligible drives in analytics (A, B, F, H1, H2), got ${analyticsRes.data?.data?.eligibility?.eligibleDrivesCount}`);
    pass('L', 'Pending, rejected, draft, and unverified-company drives stay hidden; dashboard analytics match eligibility counts');

    // -------------------------------------------------------------
    // Browser Playwright UI Checks (I, J, K, M)
    // -------------------------------------------------------------
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const baseUrl = `http://127.0.0.1:${FRONTEND_PORT}`;
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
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

    await p.goto(`${baseUrl}/login/student`, { waitUntil: 'networkidle' });
    await p.fill('input[name="email"]', stuPrimary.email);
    await p.fill('input[name="password"]', 'Password@123!');
    await p.click('button[type="submit"]');
    await p.waitForURL('**/student/dashboard', { timeout: 10000 });

    // Check I: Default /student/opportunities has Eligible Only OFF and shows all 10 approved drives (pagination=8 + page 2=2)
    await p.goto(`${baseUrl}/student/opportunities`, { waitUntil: 'networkidle' });
    await p.waitForSelector('text=10 Drives Available', { timeout: 8000 });
    await p.waitForSelector('text=Rust Systems Programmer', { timeout: 5000 });
    await p.waitForSelector('text=Cloud React Engineer', { timeout: 5000 });
    // Verify ineligible drive shows Ineligible badge while Cloud React Engineer is visible & Applied
    assert((await p.locator('text=Rust Systems Programmer').count()) >= 1, 'Ineligible approved drive must be visible by default');
    assert((await p.locator('text=Hidden Pending Role').count()) === 0, 'Pending drive must not appear in UI');
    assert((await p.locator('text=Hidden Unverified Company Role').count()) === 0, 'Unverified company drive must not appear in UI');
    pass('I', 'Opportunities page defaults to All Approved (Eligible Only OFF) showing eligible & ineligible approved drives');

    // Check J: Toggle Eligible Only ON + search & sort still work cleanly
    await p.click('button:has-text("Eligible Only")');
    await p.waitForSelector('text=5 Drives Available', { timeout: 5000 });
    assert((await p.locator('text=Rust Systems Programmer').count()) === 0, 'Eligible Only must hide ineligible drives');
    await p.fill('input[aria-label="Search placement drives"]', 'Node Platform');
    await p.waitForSelector('text=Backend Node Platform', { timeout: 5000 });
    await p.click('button:has-text("Reset All Filters")');
    await p.waitForSelector('text=10 Drives Available', { timeout: 5000 });
    pass('J', 'Eligible Only filter toggle works with search and filter reset');

    // Check K (UI): Expired deadline shows "Application Closed" without mislabeling qualified student as Ineligible
    await p.fill('input[aria-label="Search placement drives"]', 'Expired Frontend Intake');
    await p.waitForSelector('text=Expired Frontend Intake', { timeout: 5000 });
    const expiredCard = p.locator('div.grid div.bg-white.rounded-xl', { hasText: 'Expired Frontend Intake' }).first();
    await expiredCard.locator('text=Application Closed').waitFor({ timeout: 5000 });
    const cardBadgeText = await expiredCard.locator('span:has-text("Eligible")').first().textContent();
    assert(cardBadgeText?.trim() === 'Eligible', `Expired card for qualified student should show Eligible badge + Application Closed, got: ${cardBadgeText}`);

    await expiredCard.locator('button:has-text("View Details")').click();
    await p.waitForSelector('div[role="dialog"]', { timeout: 5000 });
    await p.locator('div[role="dialog"] button:has-text("Application Closed")').waitFor({ timeout: 5000 });
    const closedBtnDisabled = await p.locator('div[role="dialog"] button:has-text("Application Closed")').isDisabled();
    assert(closedBtnDisabled, 'Modal Application Closed button must be disabled');
    await p.click('button:has-text("Close")');
    await ctx.close();
    pass('K', 'Expired deadline renders clear Application Closed indicator separately from academic/skill eligibility');

    // Check M: Zero browser console/page errors
    assert(consoleErrors.length === 0, `Console errors: ${consoleErrors.join(' | ')}`);
    assert(pageErrors.length === 0, `Page errors: ${pageErrors.join(' | ')}`);
    pass('M', 'Zero browser console or uncaught page errors during UI verification');

    console.log('\n====================================================');
    console.log(`ELIGIBILITY & VISIBILITY SUITE: ${passed} / 13 CHECKS PASSED`);
    console.log('====================================================');
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (frontendServer) await new Promise((r) => frontendServer.close(r)).catch(() => {});
    if (backendServer) await new Promise((r) => backendServer.close(r)).catch(() => {});
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase().catch(() => {});
      await mongoose.disconnect().catch(() => {});
    }
  }
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('\nELIGIBILITY & VISIBILITY TEST FAILED:', err);
    process.exit(1);
  });
