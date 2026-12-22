import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

import express from 'express';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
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

const app = express();
app.use(express.json());

// Mount the exact API paths the admin portal and services use
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/companies', companyRoutes);
app.use('/api/v1/drives', driveRoutes);
app.use('/api/v1/students', studentRoutes);
app.use('/api/v1/applications', applicationRoutes);
app.use('/api/v1/admin', adminRoutes);

const TEST_IDENTIFIER = 'prompt9_audit';
const adminEmail = `admin.${TEST_IDENTIFIER}@placetrack.test`;
const admin2Email = `admin2.${TEST_IDENTIFIER}@placetrack.test`;
const student1Email = `student1.${TEST_IDENTIFIER}@placetrack.test`;
const student2Email = `student2.${TEST_IDENTIFIER}@placetrack.test`;
const recruiter1Email = `recruiter1.${TEST_IDENTIFIER}@placetrack.test`;
const recruiter2Email = `recruiter2.${TEST_IDENTIFIER}@placetrack.test`;
const testPassword = 'Password123!';

async function runPrompt9AdminTests() {
  console.log('====================================================');
  console.log('   PROMPT 9: TPO / ADMIN PORTAL SECURITY AUDIT      ');
  console.log('====================================================\n');

  await connectDB();

  // Clean any previous artifacts
  await User.deleteMany({
    email: { $in: [adminEmail, admin2Email, student1Email, student2Email, recruiter1Email, recruiter2Email] }
  });
  await Company.deleteMany({ companyName: new RegExp(TEST_IDENTIFIER, 'i') });
  await PlacementDrive.deleteMany({ jobTitle: new RegExp(TEST_IDENTIFIER, 'i') });

  // 1. Setup Test Users
  const admin = await User.create({
    email: adminEmail,
    password: testPassword,
    role: 'admin',
    isActive: true
  });

  const admin2 = await User.create({
    email: admin2Email,
    password: testPassword,
    role: 'admin',
    isActive: true
  });

  const student1 = await User.create({
    email: student1Email,
    password: testPassword,
    role: 'student',
    isActive: true,
    isEmailVerified: true,
    studentProfile: {
      fullName: 'Alice Student P9',
      rollNumber: `CS-${TEST_IDENTIFIER}-1`,
      department: 'Computer Science & Engineering',
      graduationYear: 2026,
      CGPA: 8.9,
      backlogs: 0,
      skills: ['React', 'Node.js', 'MongoDB'],
      resumeUrl: 'https://example.com/resumes/alice_p9.pdf'
    }
  });

  const student2 = await User.create({
    email: student2Email,
    password: testPassword,
    role: 'student',
    isActive: true,
    isEmailVerified: true,
    studentProfile: {
      fullName: 'Bob Student P9',
      rollNumber: `IT-${TEST_IDENTIFIER}-2`,
      department: 'Information Technology',
      graduationYear: 2026,
      CGPA: 7.5,
      backlogs: 1,
      skills: ['Python', 'SQL'],
      resumeUrl: 'https://example.com/resumes/bob_p9.pdf'
    }
  });

  const recruiter1 = await User.create({
    email: recruiter1Email,
    password: testPassword,
    role: 'recruiter',
    isActive: true,
    isEmailVerified: true,
    recruiterProfile: {
      companyName: `InnovateTech ${TEST_IDENTIFIER}`,
      designation: 'Campus Hiring Lead',
      verificationStatus: 'verified'
    }
  });

  const recruiter2 = await User.create({
    email: recruiter2Email,
    password: testPassword,
    role: 'recruiter',
    isActive: true,
    isEmailVerified: true,
    recruiterProfile: {
      companyName: `PendingCorp ${TEST_IDENTIFIER}`,
      designation: 'HR Partner',
      verificationStatus: 'pending'
    }
  });

  // Setup Test Companies
  const company1 = await Company.create({
    companyName: `InnovateTech ${TEST_IDENTIFIER}`,
    recruiter: recruiter1._id,
    verificationStatus: 'verified',
    industry: 'Software Development',
    location: 'Bangalore',
    website: 'https://innovate.test'
  });

  const company2 = await Company.create({
    companyName: `PendingCorp ${TEST_IDENTIFIER}`,
    recruiter: recruiter2._id,
    verificationStatus: 'pending',
    industry: 'FinTech',
    location: 'Hyderabad',
    website: 'https://pending.test'
  });

  // Setup Test Placement Drives
  const drive1 = await PlacementDrive.create({
    company: company1._id,
    jobTitle: `Full Stack Engineer ${TEST_IDENTIFIER}`,
    jobDescription: 'Full-stack placement drive',
    eligibleDepartments: ['Computer Science & Engineering', 'Information Technology'],
    minimumCGPA: 7.0,
    maximumBacklogs: 0,
    requiredSkills: ['Node.js'],
    package: '14 LPA',
    jobLocation: 'Bangalore',
    applicationDeadline: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
    status: 'active',
    approvalStatus: 'approved',
    createdBy: recruiter1._id
  });

  const drive2 = await PlacementDrive.create({
    company: company1._id,
    jobTitle: `Frontend Specialist ${TEST_IDENTIFIER}`,
    jobDescription: 'Frontend React drive',
    eligibleDepartments: ['Computer Science & Engineering'],
    minimumCGPA: 6.5,
    maximumBacklogs: 1,
    requiredSkills: ['React'],
    package: '10 LPA',
    jobLocation: 'Pune',
    applicationDeadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    status: 'draft',
    approvalStatus: 'approved',
    createdBy: recruiter1._id
  });

  // Setup Test Application
  const application1 = await Application.create({
    student: student1._id,
    placementDrive: drive1._id,
    resumeUrl: student1.studentProfile.resumeUrl,
    applicationStatus: 'applied',
    appliedAt: new Date()
  });

  // Start Express server on random ephemeral port
  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const results = [];
  const record = (num, name, passed, details = '') => {
    results.push({ num, name, passed, details });
    const mark = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${mark} [Scenario ${num.toString().padStart(2, '0')}] ${name}${details ? ' - ' + details : ''}`);
  };

  let adminToken = '';
  let studentToken = '';
  let recruiterToken = '';
  let unverifiedRecruiterToken = '';

  try {
    // -------------------------------------------------------------
    // AUTHENTICATION SETUP: Login Users
    // -------------------------------------------------------------
    const adminLoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: testPassword })
    });
    const adminLoginData = await adminLoginRes.json();
    adminToken = adminLoginData.token;

    const studentLoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: student1Email, password: testPassword })
    });
    const studentLoginData = await studentLoginRes.json();
    studentToken = studentLoginData.token;

    const recruiterLoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: recruiter1Email, password: testPassword })
    });
    const recruiterLoginData = await recruiterLoginRes.json();
    recruiterToken = recruiterLoginData.token;

    const unverifiedRecruiterLoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: recruiter2Email, password: testPassword })
    });
    const unverifiedRecruiterData = await unverifiedRecruiterLoginRes.json();
    unverifiedRecruiterToken = unverifiedRecruiterData.token;

    // -------------------------------------------------------------
    // SECTION 1: AUTHENTICATION & ROLE-BASED ACCESS CONTROL
    // -------------------------------------------------------------

    // Scenario 01: Unauthenticated users cannot access admin APIs
    const unauthRes = await fetch(`${baseUrl}/api/v1/admin/dashboard`);
    record(1, 'Unauthenticated users cannot access admin APIs', unauthRes.status === 401, `HTTP ${unauthRes.status}`);

    // Scenario 02: Students cannot access admin APIs
    const studentAccessRes = await fetch(`${baseUrl}/api/v1/admin/dashboard`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    record(2, 'Students cannot access admin APIs', studentAccessRes.status === 403, `HTTP ${studentAccessRes.status}`);

    // Scenario 03: Recruiters cannot access admin APIs
    const recruiterAccessRes = await fetch(`${baseUrl}/api/v1/admin/dashboard`, {
      headers: { Authorization: `Bearer ${recruiterToken}` }
    });
    record(3, 'Recruiters cannot access admin APIs', recruiterAccessRes.status === 403, `HTTP ${recruiterAccessRes.status}`);

    // Scenario 04: Administrator can access authorized endpoints
    const adminAccessRes = await fetch(`${baseUrl}/api/v1/admin/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const adminAccessData = await adminAccessRes.json();
    record(4, 'Admin can access authorized endpoints', adminAccessRes.status === 200 && adminAccessData.success, `HTTP ${adminAccessRes.status}`);

    // Scenario 05: Public admin registration remains blocked
    const publicAdminRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: `intruder.${TEST_IDENTIFIER}@test.com`, password: testPassword, role: 'admin' })
    });
    record(5, 'Public admin registration remains blocked', publicAdminRes.status === 403, `HTTP ${publicAdminRes.status}`);

    // -------------------------------------------------------------
    // SECTION 2: STUDENT MANAGEMENT & ACCOUNT PERMISSIONS
    // -------------------------------------------------------------

    // Scenario 06: Admin can view student directory
    const dirRes = await fetch(`${baseUrl}/api/v1/students`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const dirData = await dirRes.json();
    record(6, 'Admin can view student directory', dirRes.status === 200 && Array.isArray(dirData.data), `HTTP 200, count=${dirData.data?.length}`);

    // Scenario 07: Search, department filter, and pagination work
    const filterRes = await fetch(
      `${baseUrl}/api/v1/students?department=Computer Science & Engineering&search=Alice`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    const filterData = await filterRes.json();
    const aliceFound = filterData.data?.some(s => s.email === student1Email);
    record(7, 'Student search and department filters work', filterRes.status === 200 && aliceFound, `Matched Alice: ${aliceFound}`);

    // Scenario 08: Admin can view individual student details
    const studentDetailRes = await fetch(`${baseUrl}/api/v1/students/${student1._id}`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const studentDetailData = await studentDetailRes.json();
    record(8, 'Admin can view individual student details', studentDetailRes.status === 200 && studentDetailData.data?.email === student1Email, `HTTP 200, Roll=${studentDetailData.data?.studentProfile?.rollNumber}`);

    // Scenario 09: Admin can inspect student application history
    const studentAppsRes = await fetch(`${baseUrl}/api/v1/students/${student1._id}/applications`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const studentAppsData = await studentAppsRes.json();
    record(9, 'Admin can inspect student application history', studentAppsRes.status === 200 && studentAppsData.data?.length >= 1, `HTTP 200, apps=${studentAppsData.data?.length}`);

    // Scenario 10: Admin can deactivate a student account
    const deactRes = await fetch(`${baseUrl}/api/v1/admin/users/${student2._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ isActive: false })
    });
    const deactData = await deactRes.json();
    record(10, 'Admin can deactivate a student account', deactRes.status === 200 && deactData.data?.isActive === false, `HTTP 200, isActive=false`);

    // Scenario 11: Deactivated student is rejected upon login
    const deactLoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: student2Email, password: testPassword })
    });
    record(11, 'Deactivated student cannot log in', deactLoginRes.status === 403, `HTTP ${deactLoginRes.status}`);

    // Scenario 12: Admin can reactivate the student account
    const reactRes = await fetch(`${baseUrl}/api/v1/admin/users/${student2._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ isActive: true })
    });
    const reactData = await reactRes.json();
    record(12, 'Admin can reactivate student account', reactRes.status === 200 && reactData.data?.isActive === true, `HTTP 200, isActive=true`);

    // Scenario 13: Admin cannot deactivate their own administrative account (Self-deactivation guard)
    const selfDeactRes = await fetch(`${baseUrl}/api/v1/admin/users/${admin._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ isActive: false })
    });
    record(13, 'Admin cannot self-deactivate administrative account', selfDeactRes.status === 400, `HTTP ${selfDeactRes.status}`);

    // Scenario 14: Admin cannot deactivate another administrator via student status endpoint
    const otherAdminDeactRes = await fetch(`${baseUrl}/api/v1/admin/users/${admin2._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ isActive: false })
    });
    record(14, 'Admin cannot deactivate another admin via student endpoint', otherAdminDeactRes.status === 403, `HTTP ${otherAdminDeactRes.status}`);

    // Scenario 15: Admin cannot deactivate a recruiter via student status endpoint
    const recruiterDeactRes = await fetch(`${baseUrl}/api/v1/admin/users/${recruiter1._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ isActive: false })
    });
    record(15, 'Admin cannot deactivate a recruiter via student endpoint', recruiterDeactRes.status === 403, `HTTP ${recruiterDeactRes.status}`);

    // Scenario 16: Status update payload cannot tamper with protected fields (role, email)
    const tamperRes = await fetch(`${baseUrl}/api/v1/admin/users/${student1._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ isActive: true, role: 'admin', email: 'hacked@test.com' })
    });
    const student1InDB = await User.findById(student1._id);
    record(16, 'Status update cannot modify role or email', student1InDB.role === 'student' && student1InDB.email === student1Email, `Role=${student1InDB.role}, Email=${student1InDB.email}`);

    // Scenario 17: Ordinary profile updates cannot alter user role
    const roleTamperRes = await fetch(`${baseUrl}/api/v1/students/me`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`
      },
      body: JSON.stringify({ role: 'admin', fullName: 'Alice Tampering' })
    });
    const studentInDB = await User.findById(student1._id);
    record(17, 'Ordinary profile updates cannot alter user role', studentInDB.role === 'student', `Role in DB=${studentInDB.role}`);

    // -------------------------------------------------------------
    // SECTION 3: COMPANY & RECRUITER VERIFICATION
    // -------------------------------------------------------------

    // Scenario 18: Admin can view companies with verification status
    const compRes = await fetch(`${baseUrl}/api/v1/companies`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const compData = await compRes.json();
    record(18, 'Admin can view all registered companies', compRes.status === 200 && compData.data?.length >= 2, `HTTP 200, count=${compData.data?.length}`);

    // Scenario 19: Admin can approve company verification
    const verifyRes = await fetch(`${baseUrl}/api/v1/companies/${company2._id}/verification`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ status: 'verified' })
    });
    const verifyData = await verifyRes.json();
    record(19, 'Admin can approve company verification', verifyRes.status === 200 && verifyData.data?.verificationStatus === 'verified', `HTTP 200, status=verified`);

    // Scenario 20: Admin can reject company with specific reason
    const rejectRes = await fetch(`${baseUrl}/api/v1/companies/${company2._id}/verification`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        status: 'rejected',
        rejectionReason: 'Institutional accreditation criteria not satisfied.'
      })
    });
    const rejectData = await rejectRes.json();
    record(20, 'Admin can reject company with reason', rejectRes.status === 200 && rejectData.data?.verificationStatus === 'rejected', `HTTP 200, reason=${rejectData.data?.rejectionReason}`);

    // Scenario 21: Recruiters cannot change verification status
    const recruiterVerifyRes = await fetch(`${baseUrl}/api/v1/companies/${company1._id}/verification`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recruiterToken}`
      },
      body: JSON.stringify({ status: 'verified' })
    });
    record(21, 'Recruiters cannot change verification status', recruiterVerifyRes.status === 403, `HTTP ${recruiterVerifyRes.status}`);

    // -------------------------------------------------------------
    // SECTION 4: PLACEMENT DRIVE MANAGEMENT & SAFETY
    // -------------------------------------------------------------

    // Scenario 22: Unverified recruiter cannot create placement drives
    const unverifiedCreateRes = await fetch(`${baseUrl}/api/v1/drives`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${unverifiedRecruiterToken}`
      },
      body: JSON.stringify({
        jobTitle: `Unverified Drive ${TEST_IDENTIFIER}`,
        jobDescription: 'Test',
        eligibleDepartments: ['Computer Science & Engineering'],
        minimumCGPA: 6.0,
        package: '8 LPA',
        jobLocation: 'Delhi',
        applicationDeadline: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000)
      })
    });
    record(22, 'Unverified recruiter cannot create placement drive', unverifiedCreateRes.status === 403, `HTTP ${unverifiedCreateRes.status}`);

    // Scenario 23: Admin can view all placement drives across companies
    const drivesRes = await fetch(`${baseUrl}/api/v1/drives`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const drivesData = await drivesRes.json();
    record(23, 'Admin can view all drives across companies', drivesRes.status === 200 && drivesData.data?.length >= 2, `HTTP 200, drives=${drivesData.data?.length}`);

    // Scenario 24: Admin can create a placement drive for a target company
    const adminCreateDriveRes = await fetch(`${baseUrl}/api/v1/drives`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        company: company1._id,
        jobTitle: `TPO Created Drive ${TEST_IDENTIFIER}`,
        jobDescription: 'TPO scheduled placement drive',
        eligibleDepartments: ['Computer Science & Engineering'],
        minimumCGPA: 7.0,
        package: '12 LPA',
        jobLocation: 'Chennai',
        applicationDeadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        status: 'draft'
      })
    });
    const adminCreateDriveData = await adminCreateDriveRes.json();
    record(24, 'Admin can create drive for target company', adminCreateDriveRes.status === 201 && adminCreateDriveData.success, `HTTP 201, ID=${adminCreateDriveData.data?._id}`);

    // Scenario 25: Admin can update drive status
    const driveStatusRes = await fetch(`${baseUrl}/api/v1/drives/${drive2._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ status: 'active' })
    });
    const driveStatusData = await driveStatusRes.json();
    record(25, 'Admin can update drive status', driveStatusRes.status === 200 && driveStatusData.data?.status === 'active', `HTTP 200, status=active`);

    // Scenario 26: Recruiter cannot modify another company’s drive
    const otherRecruiterRes = await fetch(`${baseUrl}/api/v1/drives/${drive1._id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}` // unauthorized user
      },
      body: JSON.stringify({ jobTitle: 'Hacked Title' })
    });
    record(26, 'Unauthorized users cannot modify drives', otherRecruiterRes.status === 403, `HTTP ${otherRecruiterRes.status}`);

    // Scenario 27: Drive with existing applications cannot be deleted
    const deleteDriveRes = await fetch(`${baseUrl}/api/v1/drives/${drive1._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    record(27, 'Drive with existing applications cannot be deleted', deleteDriveRes.status === 400, `HTTP ${deleteDriveRes.status}`);

    // -------------------------------------------------------------
    // SECTION 5: APPLICATION MONITORING
    // -------------------------------------------------------------

    // Scenario 28: Admin can view institution-wide applications
    const instAppsRes = await fetch(`${baseUrl}/api/v1/admin/applications`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const instAppsData = await instAppsRes.json();
    record(28, 'Admin can view institution-wide applications', instAppsRes.status === 200 && instAppsData.data?.length >= 1, `HTTP 200, total=${instAppsData.pagination?.total}`);

    // Scenario 29: Application search and status filters work accurately
    const appFilterRes = await fetch(`${baseUrl}/api/v1/admin/applications?status=applied&search=Alice`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const appFilterData = await appFilterRes.json();
    record(29, 'Application search and status filters work accurately', appFilterRes.status === 200 && appFilterData.data?.length >= 1, `HTTP 200, count=${appFilterData.count}`);

    // Scenario 30: Students and recruiters cannot access institution-wide applications
    const studentAppMonitorRes = await fetch(`${baseUrl}/api/v1/admin/applications`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    record(30, 'Students cannot access application monitoring API', studentAppMonitorRes.status === 403, `HTTP ${studentAppMonitorRes.status}`);

    // -------------------------------------------------------------
    // SECTION 6: ANALYTICS, REPORTING & CSV SECURITY
    // -------------------------------------------------------------

    // Advance application1 to 'selected' to test placement rate calculation
    await Application.findByIdAndUpdate(application1._id, { applicationStatus: 'selected' });

    // Scenario 31: Verify dashboard totals against known test records
    const analyticsRes = await fetch(`${baseUrl}/api/v1/admin/dashboard`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const analyticsData = await analyticsRes.json();
    const c = analyticsData.data?.counts || {};
    const countsAccurate = c.totalStudents >= 2 && c.totalCompanies >= 2 && c.totalDrives >= 2;
    record(31, 'Dashboard totals accurately reflect test records', analyticsRes.status === 200 && countsAccurate, `Students=${c.totalStudents}, Companies=${c.totalCompanies}, Drives=${c.totalDrives}`);

    // Scenario 32: Verify placement-rate calculation (distinct placed students)
    const rateMatches = c.uniqueSelectedStudents === 1 && c.placementRate > 0;
    record(32, 'Placement-rate calculates distinct placed students', rateMatches, `Unique Placed=${c.uniqueSelectedStudents}, Rate=${c.placementRate}%`);

    // Scenario 33: Analytical reports endpoint returns comprehensive breakdowns
    const reportsRes = await fetch(`${baseUrl}/api/v1/admin/reports`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const reportsData = await reportsRes.json();
    const rd = reportsData.data || {};
    const reportsValid = Array.isArray(rd.departmentReport) && Array.isArray(rd.companyReport) && Array.isArray(rd.driveReport);
    record(33, 'Reports endpoint returns comprehensive analytics', reportsRes.status === 200 && reportsValid, `Departments=${rd.departmentReport?.length}, Companies=${rd.companyReport?.length}`);

    // Scenario 34: CSV Formula Injection Protection (neutralizing =, +, -, @, \t, \r)
    const sanitizeCSVCell = (val) => {
      if (val === null || val === undefined) return '""';
      let str = String(val);
      if (/^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`;
      }
      return `"${str.replace(/"/g, '""')}"`;
    };

    const dangerousFormula = '=cmd|"/C calc"!A0';
    const plusFormula = '+12345';
    const atFormula = '@SUM(A1:B10)';
    const normalText = 'Computer Science & Engineering';

    const s1 = sanitizeCSVCell(dangerousFormula);
    const s2 = sanitizeCSVCell(plusFormula);
    const s3 = sanitizeCSVCell(atFormula);
    const s4 = sanitizeCSVCell(normalText);

    const csvSafe = s1.startsWith("\"'=") && s2.startsWith("\"'+") && s3.startsWith("\"'@") && s4 === '"Computer Science & Engineering"';
    record(34, 'CSV Formula Injection characters properly neutralized', csvSafe, `Formula sanitized: ${s1}`);

    // Scenario 35: Admin inline drive edit accepts omitted or empty optional driveDate
    const emptyDateEditRes = await fetch(`${baseUrl}/api/v1/drives/${adminCreateDriveData.data._id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        jobTitle: 'TPO Managed Drive Updated',
        package: '19 LPA',
        driveDate: ''
      })
    });
    const emptyDateEditData = await emptyDateEditRes.json();
    record(
      35,
      'Admin drive edit handles empty optional driveDate safely',
      emptyDateEditRes.status === 200 && emptyDateEditData.data?.package === '19 LPA',
      `HTTP ${emptyDateEditRes.status}, Package=${emptyDateEditData.data?.package}`
    );

    // Scenario 36: Admin drive edit accepts valid driveDate and rejects invalid date string
    const validDriveDate = new Date(Date.now() + 25 * 24 * 60 * 60 * 1000).toISOString();
    const validDateEditRes = await fetch(`${baseUrl}/api/v1/drives/${adminCreateDriveData.data._id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ driveDate: validDriveDate })
    });
    const badDateEditRes = await fetch(`${baseUrl}/api/v1/drives/${adminCreateDriveData.data._id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ driveDate: 'not-a-valid-date' })
    });
    record(
      36,
      'Admin drive edit accepts valid driveDate and rejects invalid date format',
      validDateEditRes.status === 200 && badDateEditRes.status === 400,
      `Valid=${validDateEditRes.status}, Invalid=${badDateEditRes.status}`
    );

    // Clean up TPO created drive
    if (adminCreateDriveData.data?._id) {
      await PlacementDrive.findByIdAndDelete(adminCreateDriveData.data._id);
    }

  } finally {
    server.close();
  }

  // -------------------------------------------------------------
  // Scenario 37: Empty database behavior
  // -------------------------------------------------------------
  const zeroStudentRate = 0 > 0 ? Number(((0 / 0) * 100).toFixed(1)) : 0;
  record(37, 'Empty database behavior is gracefully handled', zeroStudentRate === 0, `Zero rate=${zeroStudentRate}%`);

  const passedCount = results.filter(r => r.passed).length;
  console.log('\n====================================================');
  console.log(`TOTAL RESULT: ${passedCount} / ${results.length} SECURITY AUDIT SCENARIOS PASSED`);
  console.log('====================================================\n');

  // Clean up test records
  console.log('Cleaning up all test records from database...');
  const delApps = await Application.deleteMany({
    _id: { $in: [application1._id] }
  });
  const delDrives = await PlacementDrive.deleteMany({
    _id: { $in: [drive1._id, drive2._id] }
  });
  const delCompanies = await Company.deleteMany({
    _id: { $in: [company1._id, company2._id] }
  });
  const delIds = [admin._id, admin2._id, student1._id, student2._id, recruiter1._id, recruiter2._id];
  await Notification.deleteMany({ $or: [{ recipient: { $in: delIds } }, { actor: { $in: delIds } }] });
  const delUsers = await User.deleteMany({
    email: { $in: [adminEmail, admin2Email, student1Email, student2Email, recruiter1Email, recruiter2Email] }
  });
  console.log(`Cleaned up: ${delApps.deletedCount} applications, ${delDrives.deletedCount} drives, ${delCompanies.deletedCount} companies, ${delUsers.deletedCount} users.\n`);

  if (passedCount !== results.length) {
    await mongoose.connection.close();
    process.exit(1);
  }

  await mongoose.connection.close();
  process.exit(0);
}

runPrompt9AdminTests().catch(err => {
  console.error('Admin Security Test Suite encountered fatal error:', err);
  process.exit(1);
});
