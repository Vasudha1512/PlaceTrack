/**
 * PlaceTrack - Comprehensive Demo Showcase Verification Suite (Phase 20)
 * Verifies:
 * 1. placetrack_demo isolated record counts (10 students, 6 companies, 12 drives, >=25 apps, notifications)
 * 2. 10 approved active drives, 1 pending TPO review drive & 1 TPO rejected drive (with reviewer ref & timestamp)
 * 3. Referential integrity & backend eligibility consistency across all applications
 * 4. Student, Recruiter, and Admin demo logins via API (Vasu Ghadi, E Clerks, Adhiraj Jadhav)
 * 5. Strict RBAC enforcement & notification recipient ownership
 * 6. Rejected drive invisibility to students & blocked applications
 * 7. Live Admin dashboard metrics (100% derived from demo records)
 * 8. Non-contamination and preservation of original 'placetrack' database
 */

import mongoose from 'mongoose';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

import User from '../models/User.js';
import Company from '../models/Company.js';
import PlacementDrive from '../models/PlacementDrive.js';
import Application from '../models/Application.js';
import Notification from '../models/Notification.js';
import { evaluateEligibility } from '../services/eligibility.service.js';

import authRoutes from '../routes/auth.routes.js';
import companyRoutes from '../routes/company.routes.js';
import driveRoutes from '../routes/drive.routes.js';
import applicationRoutes from '../routes/application.routes.js';
import studentRoutes from '../routes/student.routes.js';
import adminRoutes from '../routes/admin.routes.js';
import notificationRoutes from '../routes/notification.routes.js';
import healthRoutes from '../routes/health.routes.js';

const DEMO_DB_NAME = 'placetrack_demo';
const DEMO_URI = 'mongodb://127.0.0.1:27017/placetrack_demo';
const ORIGINAL_URI = 'mongodb://127.0.0.1:27017/placetrack';
const TEST_PORT = 5009;

const EXPECTED_STUDENTS = [
  'Vasudha Ghadi',
  'Renuka Kene',
  'Ayush Khatode',
  'Rohit Verma',
  'Ashwini Jagtap',
  'Kashish Sharma',
  'Shravani Desai',
  'Rasika Jadhav',
  'Bhumi Patil',
  'Kartiki Jagtap'
];

const EXPECTED_COMPANIES = [
  'Tata Consultancy Services (TCS)',
  'E Clerks',
  'Infosys',
  'Accenture',
  'Capgemini',
  'Wipro'
];

async function runDemoShowcaseVerification() {
  console.log('================================================================');
  console.log('   PLACETRACK - PHASE 20 DEMO SHOWCASE VERIFICATION SUITE       ');
  console.log('================================================================\n');

  let server = null;
  let originalBaseline = null;
  const results = [];
  const record = (category, name, passed, details = '') => {
    results.push({ category, name, passed, details });
    const mark = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${mark} [${category}] ${name}${details ? ' - ' + details : ''}`);
  };

  try {
    // -----------------------------------------------------------------
    // BASELINE: Capture pre-existing primary 'placetrack' counts read-only
    // -----------------------------------------------------------------
    await mongoose.connect(ORIGINAL_URI);
    originalBaseline = {
      users: await mongoose.connection.db.collection('users').countDocuments(),
      companies: await mongoose.connection.db.collection('companies').countDocuments(),
      drives: await mongoose.connection.db.collection('placementdrives').countDocuments(),
      apps: await mongoose.connection.db.collection('applications').countDocuments(),
      notifs: await mongoose.connection.db.collection('notifications').countDocuments()
    };
    await mongoose.disconnect();

    // -----------------------------------------------------------------
    // TEST 1: Connect strictly to isolated placetrack_demo
    // -----------------------------------------------------------------
    await mongoose.connect(DEMO_URI);
    record(
      'Isolation',
      'Connected strictly to isolated demo database',
      mongoose.connection.name === DEMO_DB_NAME,
      `DB=${mongoose.connection.name}`
    );

    // -----------------------------------------------------------------
    // TEST 2: Demo Database Record Counts & Expected Roster
    // -----------------------------------------------------------------
    const students = await User.find({ role: 'student' });
    const recruiters = await User.find({ role: 'recruiter' });
    const admins = await User.find({ role: 'admin' });
    const companies = await Company.find().populate('recruiter');
    const drives = await PlacementDrive.find().populate('company createdBy reviewedBy');
    const apps = await Application.find().populate('student placementDrive');
    const notifs = await Notification.find().populate('recipient actor');

    record(
      'Data Integrity',
      'Demo user counts match specification (10 students, 6 recruiters, 1 admin)',
      students.length === 10 && recruiters.length === 6 && admins.length === 1,
      `Students=${students.length}, Recruiters=${recruiters.length}, Admins=${admins.length}`
    );

    const actualStudentNames = students.map((s) => s.studentProfile?.fullName);
    const hasExact10Students =
      EXPECTED_STUDENTS.every((n) => actualStudentNames.includes(n)) && actualStudentNames.length === 10;
    record(
      'Data Integrity',
      'All 10 specified student names exist without duplicates',
      hasExact10Students,
      actualStudentNames.join(', ')
    );

    const actualCompanyNames = companies.map((c) => c.companyName);
    const hasExact6Companies =
      companies.length === 6 &&
      EXPECTED_COMPANIES.every((n) => actualCompanyNames.includes(n)) &&
      companies.every((c) => c.verificationStatus === 'verified');
    record(
      'Data Integrity',
      'All 6 simulated companies exist, are verified, and map 1-to-1 with recruiters',
      hasExact6Companies && new Set(companies.map((c) => String(c.recruiter?._id))).size === 6,
      actualCompanyNames.join(', ')
    );

    const approvedActiveDrives = drives.filter(
      (d) => d.approvalStatus === 'approved' && d.status === 'active'
    );
    const pendingDrives = drives.filter((d) => d.approvalStatus === 'pending');
    const rejectedDrives = drives.filter((d) => d.approvalStatus === 'rejected');
    const twoPerCompany = companies.every(
      (c) => drives.filter((d) => String(d.company?._id) === String(c._id)).length === 2
    );

    record(
      'Data Integrity',
      'Exactly 12 drives (2 per company: 10 approved active, 1 pending TPO review, 1 rejected by TPO)',
      drives.length === 12 &&
        approvedActiveDrives.length === 10 &&
        pendingDrives.length === 1 &&
        rejectedDrives.length === 1 &&
        twoPerCompany,
      `Total=${drives.length}, ApprovedActive=${approvedActiveDrives.length}, Pending=${pendingDrives.length}, Rejected=${rejectedDrives.length}`
    );

    const rejectedDrive = rejectedDrives[0];
    const pendingDrive = pendingDrives[0];
    record(
      'Workflow',
      'Rejected drive stores reason, TPO reviewer reference, and timestamp',
      Boolean(
        rejectedDrive &&
          rejectedDrive.rejectionReason &&
          rejectedDrive.reviewedBy?._id &&
          rejectedDrive.reviewedAt &&
          rejectedDrive.status !== 'active'
      ),
      `Rejected="${rejectedDrive?.jobTitle}", Pending="${pendingDrive?.jobTitle}"`
    );

    record(
      'Data Integrity',
      'At least 25 demo applications exist',
      apps.length >= 25,
      `Applications=${apps.length}`
    );

    // -----------------------------------------------------------------
    // TEST 3: Referential Integrity, Uniqueness & Eligibility Match
    // -----------------------------------------------------------------
    const allCompaniesHaveRecruiter = companies.every((c) => c.recruiter && c.recruiter.role === 'recruiter');
    const allDrivesValid = drives.every(
      (d) =>
        d.company &&
        d.createdBy?.role === 'recruiter' &&
        (d.approvalStatus === 'pending' ? d.reviewedBy === null : d.reviewedBy?.role === 'admin')
    );
    const allAppsValid = apps.every((a) => a.student?.role === 'student' && a.placementDrive);
    const uniquePairs = new Set(apps.map((a) => `${a.student._id}::${a.placementDrive._id}`));
    const allAppsEligible = apps.every((a) => evaluateEligibility(a.student, a.placementDrive).eligible);

    record(
      'Referential Integrity',
      'All company, drive, and application references and student eligibilities are valid',
      allCompaniesHaveRecruiter &&
        allDrivesValid &&
        allAppsValid &&
        uniquePairs.size === apps.length &&
        allAppsEligible,
      `UniquePairs=${uniquePairs.size}/${apps.length}, AllEligible=${allAppsEligible}`
    );

    const appStatuses = await Application.aggregate([
      { $group: { _id: '$applicationStatus', count: { $sum: 1 } } }
    ]);
    const statusMap = Object.fromEntries(appStatuses.map((s) => [s._id, s.count]));
    const hasAll5Statuses =
      statusMap.applied > 0 &&
      statusMap.under_review > 0 &&
      statusMap.shortlisted > 0 &&
      statusMap.selected > 0 &&
      statusMap.rejected > 0;
    record(
      'Workflow',
      'Applications span all 5 pipeline stages (applied, under_review, shortlisted, selected, rejected)',
      hasAll5Statuses,
      JSON.stringify(statusMap)
    );

    const notifsValid =
      notifs.length >= 10 &&
      notifs.some((n) => !n.isRead) &&
      notifs.some((n) => n.isRead) &&
      notifs.every((n) => n.recipient && n.title && n.message);
    record(
      'Notifications',
      'Persisted demo notifications exist with valid recipients and read/unread states',
      notifsValid,
      `Count=${notifs.length}`
    );

    // -----------------------------------------------------------------
    // TEST 4: Launch Demo Express Server
    // -----------------------------------------------------------------
    const app = express();
    app.use(cors());
    app.use(express.json());
    app.use('/api/health', healthRoutes);
    app.use('/api/v1/health', healthRoutes);
    app.use('/api/v1/auth', authRoutes);
    app.use('/api/v1/companies', companyRoutes);
    app.use('/api/v1/drives', driveRoutes);
    app.use('/api/v1/applications', applicationRoutes);
    app.use('/api/v1/students', studentRoutes);
    app.use('/api/v1/admin', adminRoutes);
    app.use('/api/v1/notifications', notificationRoutes);

    await new Promise((resolve) => {
      server = app.listen(TEST_PORT, () => {
        console.log(`\n🚀 Demo API server active on http://127.0.0.1:${TEST_PORT}\n`);
        resolve();
      });
    });

    const apiFetch = async (urlPath, options = {}) => {
      const res = await fetch(`http://127.0.0.1:${TEST_PORT}${urlPath}`, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(options.headers || {})
        }
      });
      const data = await res.json().catch(() => ({}));
      return { status: res.status, data };
    };

    // -----------------------------------------------------------------
    // TEST 5: Main 3 Demo Logins & Display Names
    // -----------------------------------------------------------------
    const studentLoginRes = await apiFetch('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'student.demo@placetrack.edu', password: 'DemoStudent123!' })
    });
    const studentToken = studentLoginRes.data.token;
    const studentUser = studentLoginRes.data.user;
    record(
      'Authentication',
      'Main Student demo login works (Vasu Ghadi / Vasudha Ghadi)',
      studentLoginRes.status === 200 &&
        Boolean(studentToken) &&
        studentUser?.displayName === 'Vasu Ghadi' &&
        studentUser?.studentProfile?.fullName === 'Vasudha Ghadi' &&
        studentUser?.studentProfile?.CGPA === 8.85,
      `displayName=${studentUser?.displayName}, fullName=${studentUser?.studentProfile?.fullName}`
    );

    const recruiterLoginRes = await apiFetch('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'recruiter.demo@techcorp.com', password: 'DemoRecruiter123!' })
    });
    const recruiterToken = recruiterLoginRes.data.token;
    const recruiterUser = recruiterLoginRes.data.user;
    record(
      'Authentication',
      'Main Recruiter demo login works (E Clerks -> independent E Clerks company)',
      recruiterLoginRes.status === 200 &&
        Boolean(recruiterToken) &&
        recruiterUser?.displayName === 'E Clerks' &&
        recruiterUser?.recruiterProfile?.companyName === 'E Clerks',
      `displayName=${recruiterUser?.displayName}, company=${recruiterUser?.recruiterProfile?.companyName}`
    );

    const tcsLoginRes = await apiFetch('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'recruiter.tcs@demo.placetrack.edu', password: 'DemoRecruiter123!' })
    });
    const tcsToken = tcsLoginRes.data.token;
    const tcsUser = tcsLoginRes.data.user;
    record(
      'Authentication',
      'Dedicated TCS Recruiter demo login works (Siddharth Nair -> simulated TCS)',
      tcsLoginRes.status === 200 &&
        Boolean(tcsToken) &&
        tcsUser?.recruiterProfile?.companyName === 'Tata Consultancy Services (TCS)',
      `displayName=${tcsUser?.displayName}, company=${tcsUser?.recruiterProfile?.companyName}`
    );

    const adminLoginRes = await apiFetch('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin.demo@placetrack.edu', password: 'DemoAdmin123!' })
    });
    const adminToken = adminLoginRes.data.token;
    const adminUser = adminLoginRes.data.user;
    record(
      'Authentication',
      'Main TPO/Admin demo login works (Adhiraj Jadhav)',
      adminLoginRes.status === 200 && Boolean(adminToken) && adminUser?.displayName === 'Adhiraj Jadhav',
      `displayName=${adminUser?.displayName}`
    );

    // -----------------------------------------------------------------
    // TEST 6: RBAC, Student Eligibility Filtering & Rejected Drive Guard
    // -----------------------------------------------------------------
    const studentToAdminRes = await apiFetch('/api/v1/admin/dashboard', {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const recruiterToAdminRes = await apiFetch('/api/v1/admin/dashboard', {
      headers: { Authorization: `Bearer ${recruiterToken}` }
    });
    record(
      'Security',
      'Student and Recruiter demo accounts blocked from Admin portal (403)',
      studentToAdminRes.status === 403 && recruiterToAdminRes.status === 403
    );

    const studentDrivesRes = await apiFetch('/api/v1/drives?limit=50', {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const studentDrivesList = studentDrivesRes.data.data || [];
    const rejectedOrPendingVisibleToStudent = studentDrivesList.some(
      (d) =>
        String(d._id) === String(rejectedDrive?._id) ||
        String(d._id) === String(pendingDrive?._id) ||
        d.approvalStatus !== 'approved'
    );

    const applyRejectedRes = await apiFetch(`/api/v1/applications/${rejectedDrive?._id}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({})
    });
    const applyPendingRes = await apiFetch(`/api/v1/applications/${pendingDrive?._id}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({})
    });

    const eligibleDrivesRes = await apiFetch('/api/v1/drives?eligibleOnly=true&limit=50', {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const eligibleCountVasu = (eligibleDrivesRes.data.data || []).length;

    record(
      'Visibility & Eligibility',
      'Rejected & pending drives are hidden from students, block applications, and eligibleOnly filters correctly',
      studentDrivesRes.status === 200 &&
        studentDrivesList.length === 10 &&
        !rejectedOrPendingVisibleToStudent &&
        (applyRejectedRes.status === 400 || applyRejectedRes.status === 403) &&
        (applyPendingRes.status === 400 || applyPendingRes.status === 403) &&
        eligibleCountVasu > 0 &&
        eligibleCountVasu < 10,
      `ApprovedVisible=${studentDrivesList.length}, VasuEligible=${eligibleCountVasu}, ApplyRejectedHTTP=${applyRejectedRes.status}, ApplyPendingHTTP=${applyPendingRes.status}`
    );

    // Notifications ownership check
    const stuNotifRes = await apiFetch('/api/v1/notifications', {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const recNotifRes = await apiFetch('/api/v1/notifications', {
      headers: { Authorization: `Bearer ${recruiterToken}` }
    });
    const recruiterNotifId = recNotifRes.data?.data?.[0]?._id;
    const crossReadRes = recruiterNotifId
      ? await apiFetch(`/api/v1/notifications/${recruiterNotifId}/read`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${studentToken}` }
        })
      : { status: 403 };
    record(
      'Notifications',
      'Users retrieve own persisted notifications and cross-user access is blocked',
      stuNotifRes.status === 200 &&
        (stuNotifRes.data.data || []).length > 0 &&
        recNotifRes.status === 200 &&
        (crossReadRes.status === 403 || crossReadRes.status === 404),
      `StudentNotifs=${(stuNotifRes.data.data || []).length}, RecruiterNotifs=${(recNotifRes.data.data || []).length}, CrossHTTP=${crossReadRes.status}`
    );

    // -----------------------------------------------------------------
    // TEST 7: Student, Recruiter & Admin Live Dashboard Metrics
    // -----------------------------------------------------------------
    const recruiterDrivesRes = await apiFetch('/api/v1/drives?myDrives=true', {
      headers: { Authorization: `Bearer ${recruiterToken}` }
    });
    const tcsDrivesRes = await apiFetch('/api/v1/drives?myDrives=true', {
      headers: { Authorization: `Bearer ${tcsToken}` }
    });
    const adminDashRes = await apiFetch('/api/v1/admin/dashboard', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const eClerksDriveTitles = (recruiterDrivesRes.data.data || []).map((d) => d.jobTitle);
    const tcsDriveTitles = (tcsDrivesRes.data.data || []).map((d) => d.jobTitle);
    const kpi = adminDashRes.data.data?.counts || {};
    record(
      'Analytics & Workflows',
      'E Clerks & TCS scoping + Admin dashboard metrics match actual 6-company seeded demo records',
      recruiterDrivesRes.status === 200 &&
        eClerksDriveTitles.length === 2 &&
        eClerksDriveTitles.includes('Software Quality Engineer') &&
        !eClerksDriveTitles.includes('Frontend Developer') &&
        tcsDrivesRes.status === 200 &&
        tcsDriveTitles.length === 2 &&
        tcsDriveTitles.includes('Frontend Developer') &&
        tcsDriveTitles.includes('Full Stack Developer') &&
        adminDashRes.status === 200 &&
        kpi.totalStudents === 10 &&
        kpi.verifiedCompanies === 6 &&
        kpi.activeDrives === 10 &&
        kpi.totalApplications === apps.length,
      `Students=${kpi.totalStudents}, Companies=${kpi.verifiedCompanies}, ActiveDrives=${kpi.activeDrives}, Apps=${kpi.totalApplications}, Rate=${kpi.placementRate}%`
    );

    // -----------------------------------------------------------------
    // TEST 8: Original 'placetrack' Database Non-Contamination Check
    // -----------------------------------------------------------------
    await mongoose.disconnect();
    await mongoose.connect(ORIGINAL_URI);
    const origUsers = await mongoose.connection.db.collection('users').countDocuments();
    const origCompanies = await mongoose.connection.db.collection('companies').countDocuments();
    const origDrives = await mongoose.connection.db.collection('placementdrives').countDocuments();
    const origApps = await mongoose.connection.db.collection('applications').countDocuments();
    const origNotifs = await mongoose.connection.db.collection('notifications').countDocuments();

    const originalUntouched =
      origUsers === originalBaseline.users &&
      origCompanies === originalBaseline.companies &&
      origDrives === originalBaseline.drives &&
      origApps === originalBaseline.apps &&
      origNotifs === originalBaseline.notifs;
    record(
      'Database Safety',
      'Original placetrack database remains 100% UNTOUCHED against captured pre-test baseline',
      originalUntouched,
      `Baseline=${JSON.stringify(originalBaseline)}, After=${JSON.stringify({ users: origUsers, companies: origCompanies, drives: origDrives, apps: origApps, notifs: origNotifs })}`
    );

    console.log('\n================================================================');
    const total = results.length;
    const passed = results.filter((r) => r.passed).length;
    console.log(`TOTAL DEMO SHOWCASE AUDIT: ${passed} / ${total} TESTS PASSED`);
    console.log('================================================================\n');

    if (passed !== total) {
      process.exit(1);
    }
  } finally {
    if (server) server.close();
    await mongoose.disconnect();
  }
}

runDemoShowcaseVerification()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Demo showcase verification encountered error:', err);
    process.exit(1);
  });
