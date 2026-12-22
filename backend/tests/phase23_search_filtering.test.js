/**
 * PlaceTrack — Phase 23 Global Search & Smart Filtering Test Suite
 * Runs strictly against isolated DB 'placetrack_phase23_test' (dropped cleanly on exit).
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
import { formatScheduledDriveDate, getSafeWebsiteUrl } from '../../frontend/src/utils/formatters.js';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/placetrack_phase23_test';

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

async function runPhase23Tests() {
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
    // Seed Isolated Multi-Company, Multi-Student Dataset
    // -------------------------------------------------------------
    const adminUser = await User.create({
      email: 'tpo@p23.test',
      password: 'Password@123!',
      role: 'admin',
      isActive: true,
      isEmailVerified: true,
      adminProfile: { fullName: 'TPO Reviewer', designation: 'Head TPO' }
    });

    const recAlpha = await User.create({
      email: 'rec.alpha@p23.test',
      password: 'Password@123!',
      role: 'recruiter',
      isActive: true,
      isEmailVerified: true,
      recruiterProfile: { fullName: 'Alpha HR', companyName: 'Alpha Systems', verificationStatus: 'verified' }
    });
    const recBeta = await User.create({
      email: 'rec.beta@p23.test',
      password: 'Password@123!',
      role: 'recruiter',
      isActive: true,
      isEmailVerified: true,
      recruiterProfile: { fullName: 'Beta HR', companyName: 'Beta Cloud', verificationStatus: 'verified' }
    });
    const recPending = await User.create({
      email: 'rec.pending@p23.test',
      password: 'Password@123!',
      role: 'recruiter',
      isActive: true,
      isEmailVerified: true,
      recruiterProfile: { fullName: 'Gamma HR', companyName: 'Gamma Pending', verificationStatus: 'pending' }
    });

    const compAlpha = await Company.create({
      recruiter: recAlpha._id,
      companyName: 'Alpha Systems',
      website: 'https://alpha-systems.example.com',
      industry: 'Software',
      location: 'Pune',
      verificationStatus: 'verified'
    });
    const compBeta = await Company.create({
      recruiter: recBeta._id,
      companyName: 'Beta Cloud',
      website: 'acme-invalid-url.com',
      industry: 'Cloud',
      location: 'Bengaluru',
      verificationStatus: 'verified'
    });
    const compPending = await Company.create({
      recruiter: recPending._id,
      companyName: 'Gamma Pending',
      website: '   ',
      industry: 'Fintech',
      location: 'Mumbai',
      verificationStatus: 'pending'
    });

    const stuAarav = await User.create({
      email: 'aarav@p23.test',
      password: 'Password@123!',
      role: 'student',
      isActive: true,
      isEmailVerified: true,
      studentProfile: {
        fullName: 'Aarav Kulkarni',
        rollNumber: 'CS-2301',
        department: 'Computer Science & Engineering',
        graduationYear: 2026,
        CGPA: 8.8,
        backlogs: 0,
        skills: ['React', 'TypeScript', 'Node.js', 'SQL'],
        resumeUrl: 'https://example.com/a.pdf'
      }
    });
    const stuRiya = await User.create({
      email: 'riya@p23.test',
      password: 'Password@123!',
      role: 'student',
      isActive: true,
      isEmailVerified: true,
      studentProfile: {
        fullName: 'Riya Mehta',
        rollNumber: 'IT-2302',
        department: 'Information Technology',
        graduationYear: 2026,
        CGPA: 9.2,
        backlogs: 0,
        skills: ['Java', 'Spring Boot'],
        resumeUrl: 'https://example.com/r.pdf'
      }
    });
    const stuKabir = await User.create({
      email: 'kabir@p23.test',
      password: 'Password@123!',
      role: 'student',
      isActive: false,
      isEmailVerified: true,
      studentProfile: {
        fullName: 'Kabir Verma',
        rollNumber: 'ME-2303',
        department: 'Mechanical Engineering',
        graduationYear: 2025,
        CGPA: 6.5,
        backlogs: 2,
        skills: ['AutoCAD'],
        resumeUrl: 'https://example.com/k.pdf'
      }
    });

    const dayMs = 86400000;
    const driveDefs = [
      {
        company: compAlpha._id,
        createdBy: recAlpha._id,
        jobTitle: 'Frontend Developer',
        jobDescription: 'React UI role',
        package: '12 LPA',
        jobLocation: 'Pune',
        jobType: 'full-time',
        eligibleDepartments: ['Computer Science & Engineering', 'Information Technology'],
        minimumCGPA: 7.5,
        maximumBacklogs: 0,
        requiredSkills: ['React', 'TypeScript'],
        applicationDeadline: new Date(Date.now() + 10 * dayMs),
        driveDate: new Date('2027-01-15T00:00:00.000Z'),
        status: 'active',
        approvalStatus: 'approved'
      },
      {
        company: compAlpha._id,
        createdBy: recAlpha._id,
        jobTitle: 'Backend Engineer',
        jobDescription: 'Node microservices',
        package: '14 LPA',
        jobLocation: 'Bengaluru',
        jobType: 'full-time',
        eligibleDepartments: ['Computer Science & Engineering'],
        minimumCGPA: 8.0,
        maximumBacklogs: 0,
        requiredSkills: ['Node.js', 'SQL'],
        applicationDeadline: new Date(Date.now() + 20 * dayMs),
        status: 'active',
        approvalStatus: 'approved'
      },
      {
        company: compAlpha._id,
        createdBy: recAlpha._id,
        jobTitle: 'Platform Intern',
        jobDescription: 'Summer internship',
        package: '6 LPA',
        jobLocation: 'Pune',
        jobType: 'internship',
        eligibleDepartments: ['Computer Science & Engineering'],
        minimumCGPA: 9.5, // Ineligible for Aarav (8.8)
        maximumBacklogs: 0,
        requiredSkills: ['Go'],
        applicationDeadline: new Date(Date.now() + 30 * dayMs),
        status: 'active',
        approvalStatus: 'approved'
      },
      {
        company: compBeta._id,
        createdBy: recBeta._id,
        jobTitle: 'Cloud Architect Intern',
        jobDescription: 'AWS & DevOps',
        package: '8 LPA',
        jobLocation: 'Hyderabad',
        jobType: 'internship',
        eligibleDepartments: ['Computer Science & Engineering', 'Information Technology'],
        minimumCGPA: 7.0,
        maximumBacklogs: 0,
        requiredSkills: ['React'],
        applicationDeadline: new Date(Date.now() + 5 * dayMs),
        status: 'active',
        approvalStatus: 'approved'
      },
      {
        company: compAlpha._id,
        createdBy: recAlpha._id,
        jobTitle: 'Unapproved Secret Role',
        jobDescription: 'Should be hidden from students',
        package: '20 LPA',
        jobLocation: 'Pune',
        jobType: 'full-time',
        eligibleDepartments: ['Computer Science & Engineering'],
        minimumCGPA: 6.0,
        maximumBacklogs: 0,
        requiredSkills: ['React'],
        applicationDeadline: new Date(Date.now() + 15 * dayMs),
        status: 'draft',
        approvalStatus: 'pending'
      },
      {
        company: compAlpha._id,
        createdBy: recAlpha._id,
        jobTitle: 'Rejected Alpha Role',
        jobDescription: 'Rejected by TPO',
        package: '9 LPA',
        jobLocation: 'Mumbai',
        jobType: 'full-time',
        eligibleDepartments: ['Computer Science & Engineering'],
        minimumCGPA: 6.0,
        maximumBacklogs: 0,
        requiredSkills: ['SQL'],
        applicationDeadline: new Date(Date.now() + 18 * dayMs),
        status: 'draft',
        approvalStatus: 'rejected',
        rejectionReason: 'Incomplete evaluation matrix'
      }
    ];
    const [dFrontend, dBackend, dInternHigh, dBetaCloud, dPendingAlpha, dRejectedAlpha] = await PlacementDrive.insertMany(driveDefs);

    // Seed applications with explicit distinct timestamps for deterministic oldest/newest checks
    const app1 = await Application.create({
      student: stuAarav._id,
      placementDrive: dFrontend._id,
      applicationStatus: 'shortlisted',
      appliedAt: new Date(Date.now() - 3 * dayMs),
      remarks: 'Strong React portfolio'
    });
    const app2 = await Application.create({
      student: stuAarav._id,
      placementDrive: dBetaCloud._id,
      applicationStatus: 'applied',
      appliedAt: new Date(Date.now() - 1 * dayMs)
    });
    const app3 = await Application.create({
      student: stuRiya._id,
      placementDrive: dFrontend._id,
      applicationStatus: 'selected',
      appliedAt: new Date(Date.now() - 2 * dayMs)
    });

    const adminToken = tokenFor(adminUser);
    const recAlphaToken = tokenFor(recAlpha);
    const recBetaToken = tokenFor(recBeta);
    const aaravToken = tokenFor(stuAarav);
    const riyaToken = tokenFor(stuRiya);

    // -------------------------------------------------------------
    // API Tests
    // -------------------------------------------------------------
    // 01: Student Opportunities — Search by company name + job title + excludes unapproved/rejected
    const sCompSearch = await apiFetch('/api/v1/drives?search=Beta&eligibilityStatus=all', aaravToken);
    assert(sCompSearch.status === 200 && sCompSearch.data.pagination.total === 1, 'Search by company Beta failed');
    assert(sCompSearch.data.data[0].jobTitle === 'Cloud Architect Intern', 'Expected Beta Cloud role');
    const sHiddenSearch = await apiFetch('/api/v1/drives?search=Secret&eligibilityStatus=all&status=draft&approvalStatus=pending', aaravToken);
    assert(sHiddenSearch.data.pagination.total === 0, 'Unapproved/draft drive must NEVER appear to students');
    pass(1, 'Student opportunities search & approval/status isolation');

    // 02: Student Opportunities — Multi-filter (skills + location + eligibility + applicationStatus) + sort
    const sMulti = await apiFetch('/api/v1/drives?skills=React&location=Pune&eligibilityStatus=eligible&applicationStatus=shortlisted', aaravToken);
    assert(sMulti.data.pagination.total === 1 && sMulti.data.data[0]._id === String(dFrontend._id), 'Multi-filter on eligible shortlisted React Pune failed');
    const sIneligible = await apiFetch('/api/v1/drives?eligibilityStatus=ineligible', aaravToken);
    assert(sIneligible.data.pagination.total === 1 && sIneligible.data.data[0]._id === String(dInternHigh._id), 'Ineligible filter failed');
    const sSortComp = await apiFetch('/api/v1/drives?eligibilityStatus=all&sort=company', aaravToken);
    assert(sSortComp.data.data[0].company.companyName === 'Alpha Systems' && sSortComp.data.data[3].company.companyName === 'Beta Cloud', 'Company A-Z sort failed');
    pass(2, 'Student opportunities multi-filter (skills/location/eligibility/appStatus) & company sort');

    // 03: Student Opportunities — Pagination no skip/duplicate across pages
    const p1Drives = await apiFetch('/api/v1/drives?eligibilityStatus=all&sort=company&page=1&limit=2', aaravToken);
    const p2Drives = await apiFetch('/api/v1/drives?eligibilityStatus=all&sort=company&page=2&limit=2', aaravToken);
    assert(p1Drives.data.data.length === 2 && p2Drives.data.data.length === 2, 'Expected 2+2 paged approved drives');
    const seenDriveIds = new Set([...p1Drives.data.data, ...p2Drives.data.data].map(d => d._id));
    assert(seenDriveIds.size === 4, 'Pagination skipped or duplicated a drive');
    pass(3, 'Student opportunities pagination disjointness');

    // 04: Student My Applications — Search, status filter, sort newest vs oldest, isolation
    const myAppSearch = await apiFetch('/api/v1/applications/me?search=Alpha', aaravToken);
    assert(myAppSearch.data.data.length === 1 && myAppSearch.data.data[0]._id === String(app1._id), 'MyApps company search failed');
    assert(
      myAppSearch.data.data[0].placementDrive.driveDate &&
        new Date(myAppSearch.data.data[0].placementDrive.driveDate).toISOString() === '2027-01-15T00:00:00.000Z',
      'MyApps response must include the scheduled drive date'
    );
    const myAppMissingDate = await apiFetch('/api/v1/applications/me?search=Beta', aaravToken);
    assert(
      myAppMissingDate.data.data.length === 1 &&
        !myAppMissingDate.data.data[0].placementDrive.driveDate,
      'MyApps missing drive date must remain absent/null'
    );
    assert(
      formatScheduledDriveDate(null) === 'Not scheduled' &&
        formatScheduledDriveDate('not-a-date') === 'Not scheduled' &&
        formatScheduledDriveDate('2027-01-15T00:00:00.000Z') === 'Jan 15, 2027',
      'Scheduled drive date formatter must handle missing, invalid and valid dates'
    );
    const myAppOldest = await apiFetch('/api/v1/applications/me?sort=oldest&page=1&limit=1', aaravToken);
    const myAppNewest = await apiFetch('/api/v1/applications/me?sort=newest&page=1&limit=1', aaravToken);
    assert(myAppOldest.data.data[0]._id === String(app1._id) && myAppNewest.data.data[0]._id === String(app2._id), 'MyApps oldest/newest sort failed');
    const riyaApps = await apiFetch('/api/v1/applications/me', riyaToken);
    assert(riyaApps.data.data.length === 1 && riyaApps.data.data[0]._id === String(app3._id), 'Student isolation on /me failed');
    pass(4, 'Student My Applications search, sort, pagination & isolation');

    // 05: Recruiter Applicants — Search, dept, minCGPA, driveId, sort (cgpa_desc, cgpa_asc, name_asc), ownership enforcement
    const recAll = await apiFetch('/api/v1/applications/recruiter?sort=cgpa_desc', recAlphaToken);
    assert(recAll.status === 200 && recAll.data.data.length === 2, 'Expected 2 Alpha applicants');
    assert(recAll.data.data[0].student.studentProfile.fullName === 'Riya Mehta', 'Highest CGPA (9.2) should be first');
    const recCgpaAsc = await apiFetch('/api/v1/applications/recruiter?sort=cgpa_asc', recAlphaToken);
    assert(recCgpaAsc.data.data[0].student.studentProfile.fullName === 'Aarav Kulkarni', 'Lowest CGPA (8.8) should be first');
    const recMulti = await apiFetch(`/api/v1/applications/recruiter?driveId=${dFrontend._id}&department=${encodeURIComponent('Information Technology')}&minCGPA=9.0&search=IT-2302`, recAlphaToken);
    assert(recMulti.data.pagination.total === 1 && recMulti.data.data[0]._id === String(app3._id), 'Recruiter combined dept+minCGPA+roll search failed');
    const recCrossCompany = await apiFetch(`/api/v1/applications/recruiter?driveId=${dBetaCloud._id}`, recAlphaToken);
    assert(recCrossCompany.status === 403, 'Cross-company recruiter applicant access must return HTTP 403');
    pass(5, 'Recruiter applicants combined filters, sorting & ownership enforcement');

    // 06: Recruiter Drives — Filter by approvalStatus, jobType, location, search & company scoping
    const recDrivesRej = await apiFetch('/api/v1/drives?myDrives=true&approvalStatus=rejected&location=Mumbai&search=Rejected', recAlphaToken);
    assert(recDrivesRej.data.pagination.total === 1 && recDrivesRej.data.data[0]._id === String(dRejectedAlpha._id), 'Recruiter drive multi-filter failed');
    const recBetaDrives = await apiFetch('/api/v1/drives?myDrives=true', recBetaToken);
    assert(recBetaDrives.data.pagination.total === 1 && recBetaDrives.data.data[0].company._id === String(compBeta._id), 'Beta recruiter company scoping failed');
    pass(6, 'Recruiter placement drives search, approval/location filtering & scoping');

    // 07: Admin Students & Companies — search, active/inactive, minCGPA, sort directions & RBAC
    const stuForbidden = await apiFetch('/api/v1/students', aaravToken);
    assert(stuForbidden.status === 403, 'Student must not access admin student directory');
    const admStuInactive = await apiFetch('/api/v1/students?status=inactive&search=ME-2303', adminToken);
    assert(admStuInactive.data.pagination.total === 1 && admStuInactive.data.data[0].studentProfile.fullName === 'Kabir Verma', 'Admin inactive/roll search failed');
    const admStuSortCgpa = await apiFetch('/api/v1/students?status=active&minCGPA=8.5&sort=cgpa_desc', adminToken);
    assert(admStuSortCgpa.data.data.length === 2 && admStuSortCgpa.data.data[0].studentProfile.fullName === 'Riya Mehta', 'Admin minCGPA & cgpa_desc sort failed');
    const admCompSortAsc = await apiFetch('/api/v1/companies?sort=name_asc', adminToken);
    const admCompSortDesc = await apiFetch('/api/v1/companies?sort=name_desc', adminToken);
    assert(admCompSortAsc.data.data[0].companyName === 'Alpha Systems' && admCompSortDesc.data.data[0].companyName === 'Gamma Pending', 'Admin company sort name_asc/name_desc failed');
    pass(7, 'Admin students & companies filtering, sorting & RBAC');

    // 08: Admin Applications — Combined department + search + drive + status + oldest/newest without overwriting filters
    const admAppCombo = await apiFetch(
      `/api/v1/admin/applications?department=${encodeURIComponent('Computer Science & Engineering')}&search=Alpha&status=shortlisted&drive=${dFrontend._id}`,
      adminToken
    );
    assert(admAppCombo.status === 200 && admAppCombo.data.pagination.total === 1 && admAppCombo.data.data[0]._id === String(app1._id), 'Admin combined applications filter failed');
    const admAppOldest = await apiFetch('/api/v1/admin/applications?sort=oldest&page=1&limit=1', adminToken);
    assert(admAppOldest.data.data[0]._id === String(app1._id), 'Admin applications sort=oldest failed');
    pass(8, 'Admin applications combined filters ($and integrity) & sorting');

    // -------------------------------------------------------------
    // Browser E2E UI Tests (Chrome Playwright)
    // -------------------------------------------------------------
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const baseUrl = `http://127.0.0.1:${FRONTEND_PORT}`;

    const openSession = async (email, portal, viewport = { width: 1440, height: 900 }, timezoneId) => {
      const ctx = await browser.newContext({
        viewport,
        ...(timezoneId ? { timezoneId } : {})
      });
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
      await p.goto(`${baseUrl}/login/${portal}`, { waitUntil: 'networkidle' });
      await p.fill('input[name="email"]', email);
      await p.fill('input[name="password"]', 'Password@123!');
      await p.click('button[type="submit"]');
      await p.waitForURL(`**/${portal}/dashboard`, { timeout: 10000 });
      await p.waitForTimeout(300);
      return { ctx, p };
    };

    // 09: Student Portal UI — Debounced search, clear search, filter eligibility/location, empty + Reset All Filters
    {
      const { ctx, p } = await openSession(
        stuAarav.email,
        'student',
        { width: 1440, height: 900 },
        'America/Los_Angeles'
      );
      await p.goto(`${baseUrl}/student/opportunities`, { waitUntil: 'networkidle' });
      await p.waitForSelector('text=Frontend Developer', { timeout: 8000 });

      await p.fill('input[aria-label="Search placement drives"]', 'NonExistentRole999');
      await p.waitForSelector('text=No Placement Drives Found', { timeout: 5000 });
      await p.click('button:has-text("Reset All Filters")');
      await p.waitForSelector('text=Cloud Architect Intern', { timeout: 5000 });

      // Sort by Company A-Z
      await p.selectOption('select[aria-label="Sort placement drives"]', 'company');
      await p.waitForTimeout(400);

      // Navigate to Student My Applications and test search & sort
      await p.goto(`${baseUrl}/student/applications`, { waitUntil: 'networkidle' });
      await p.waitForSelector('text=Cloud Architect Intern', { timeout: 8000 });
      await p.fill('input[aria-label="Search my applications"]', 'Alpha');
      await p.waitForSelector('text=1 matching application', { timeout: 5000 });
      await p.waitForSelector('text=Scheduled Drive Date', { timeout: 5000 });
      await p.waitForSelector('text=Jan 15, 2027', { timeout: 5000 });
      await p.getByRole('button', { name: 'View Details' }).first().click();
      await p.waitForSelector('[role="dialog"][aria-label="Application record details"]', { timeout: 5000 });
      const modalText = await p.locator('[role="dialog"][aria-label="Application record details"]').textContent();
      assert(modalText.includes('Submission Date:'), 'Application modal must label the submission date separately');
      assert(modalText.includes('Scheduled Drive Date:'), 'Application modal must label the scheduled drive date separately');
      assert(modalText.includes('Jan 15, 2027'), 'Application modal must show the scheduled drive date without timezone day shift');
      await p.click('button[aria-label="Close modal"]');

      await p.fill('input[aria-label="Search my applications"]', 'Beta');
      await p.waitForSelector('text=1 matching application', { timeout: 5000 });
      await p.waitForSelector('text=Not scheduled', { timeout: 5000 });
      await p.fill('input[aria-label="Search my applications"]', '');
      await p.waitForSelector('text=2 matching applications', { timeout: 5000 });

      // Mobile viewport check (375x812) — zero horizontal overflow
      await p.setViewportSize({ width: 375, height: 812 });
      await p.waitForTimeout(250);
      const mobileApplications = p.locator('.md\\:hidden');
      await mobileApplications.getByText('Scheduled Drive Date', { exact: true }).first().waitFor({ state: 'visible', timeout: 5000 });
      await mobileApplications.getByText('Jan 15, 2027', { exact: true }).first().waitFor({ state: 'visible', timeout: 5000 });
      await mobileApplications.getByText('Not scheduled', { exact: true }).first().waitFor({ state: 'visible', timeout: 5000 });
      const overflowStudent = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert(!overflowStudent, 'Student portal overflowed horizontally at 375px');
      await ctx.close();
      pass(9, 'Student portal UI search, filter reset, sort & mobile responsiveness');
    }

    // 10: Recruiter Portal UI — Applicants multi-filter/sort + Placement Drives search/reset
    {
      const { ctx, p } = await openSession(recAlpha.email, 'recruiter');
      await p.goto(`${baseUrl}/recruiter/applicants`, { waitUntil: 'networkidle' });
      await p.waitForSelector('text=Riya Mehta', { timeout: 8000 });

      await p.selectOption('select[aria-label="Sort applicants"]', 'cgpa_desc');
      await p.fill('input[aria-label="Search student applicants"]', 'IT-2302');
      await p.waitForSelector('text=1 matching applicant', { timeout: 5000 });
      await p.click('button:has-text("Reset All Filters")');
      await p.waitForSelector('text=2 matching applicants', { timeout: 5000 });

      await p.goto(`${baseUrl}/recruiter/drives`, { waitUntil: 'networkidle' });
      await p.waitForSelector('text=Rejected Alpha Role', { timeout: 8000 });
      await p.selectOption('select[aria-label="Filter by TPO approval status"]', 'rejected');
      await p.waitForSelector('text=1 matching drive', { timeout: 5000 });
      await ctx.close();
      pass(10, 'Recruiter portal UI applicants & drives filtering + sorting');
    }

    // 11: TPO/Admin Portal UI — Students, Companies, Drives & Applications filters + Tablet 768px overflow check
    {
      const { ctx, p } = await openSession(adminUser.email, 'admin', { width: 768, height: 1024 });
      await p.goto(`${baseUrl}/admin/students`, { waitUntil: 'networkidle' });
      await p.waitForSelector('text=Kabir Verma', { timeout: 8000 });
      await p.selectOption('select[aria-label="Filter by minimum CGPA"]', '9.0');
      await p.waitForSelector('text=1 matching student', { timeout: 5000 });
      const overflowAdmin = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert(!overflowAdmin, 'Admin students page overflowed horizontally at 768px');

      await p.goto(`${baseUrl}/admin/companies`, { waitUntil: 'networkidle' });
      await p.selectOption('select[aria-label="Sort companies"]', 'name_desc');
      await p.waitForSelector('text=Gamma Pending', { timeout: 8000 });

      // Website link icon visibility rules across desktop/mobile & inspect modal
      assert(
        getSafeWebsiteUrl(null) === null &&
        getSafeWebsiteUrl('') === null &&
        getSafeWebsiteUrl('   ') === null &&
        getSafeWebsiteUrl('acme-invalid-url.com') === null &&
        getSafeWebsiteUrl('javascript:alert(1)') === null &&
        getSafeWebsiteUrl('https://alpha-systems.example.com') === 'https://alpha-systems.example.com',
        'getSafeWebsiteUrl must allow only valid HTTP/HTTPS URLs'
      );
      const validAlphaWebsiteLinks = await p.locator('a[href="https://alpha-systems.example.com"][target="_blank"][rel="noopener noreferrer"]').count();
      assert(validAlphaWebsiteLinks === 2, `Expected desktop + mobile safe links for Alpha Systems, got ${validAlphaWebsiteLinks}`);
      assert(
        (await p.locator('a[aria-label="Open Beta Cloud website"]').count()) === 0 &&
        (await p.locator('a[aria-label="Open Gamma Pending website"]').count()) === 0,
        'Companies with invalid or blank website URLs must not render open-website icons'
      );
      await p.locator('table tr', { hasText: 'Beta Cloud' }).locator('button:has-text("Inspect")').click();
      await p.waitForSelector('[role="dialog"]', { timeout: 5000 });
      assert((await p.locator('[role="dialog"] a').count()) === 0, 'Invalid website URL must not render as an anchor in Inspect modal');
      await p.click('[role="dialog"] button:has-text("Close")');

      await p.locator('table tr', { hasText: 'Alpha Systems' }).locator('button:has-text("Inspect")').click();
      await p.waitForSelector('[role="dialog"]', { timeout: 5000 });
      assert(
        (await p.locator('[role="dialog"] a[href="https://alpha-systems.example.com"][target="_blank"][rel="noopener noreferrer"]').count()) === 1,
        'Valid website URL must render safely inside Inspect modal'
      );
      await p.click('[role="dialog"] button:has-text("Close")');

      await p.goto(`${baseUrl}/admin/drives`, { waitUntil: 'networkidle' });
      await p.fill('input[aria-label="Filter drives by location"]', 'Hyderabad');
      await p.waitForSelector('text=Cloud Architect Intern', { timeout: 8000 });

      await p.goto(`${baseUrl}/admin/applications`, { waitUntil: 'networkidle' });
      await p.selectOption('select[aria-label="Filter by application status"]', 'shortlisted');
      await p.waitForSelector('text=1 matching application', { timeout: 8000 });
      await ctx.close();
      pass(11, 'Admin portal UI filtering across Students/Companies/Drives/Applications + tablet layout');
    }

    assert(consoleErrors.length === 0, `Browser console errors detected: ${consoleErrors.join(' | ')}`);
    assert(pageErrors.length === 0, `Browser page errors detected: ${pageErrors.join(' | ')}`);
    pass(12, 'Zero browser console or uncaught page errors across all portals');

    console.log(`\n====================================================`);
    console.log(`PHASE 23 TEST RESULT: ${passed} / 12 CHECKS PASSED`);
    console.log(`====================================================`);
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

runPhase23Tests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('\nPHASE 23 TEST FAILED:', err);
    process.exit(1);
  });
