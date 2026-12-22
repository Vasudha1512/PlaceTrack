import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

import express from 'express';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import Company from '../models/Company.js';
import PlacementDrive from '../models/PlacementDrive.js';
import Application from '../models/Application.js';
import Notification from '../models/Notification.js';
import authRoutes from '../routes/auth.routes.js';
import companyRoutes from '../routes/company.routes.js';
import driveRoutes from '../routes/drive.routes.js';
import applicationRoutes from '../routes/application.routes.js';
import { setTestMailTransport } from '../services/email.service.js';

const sentEmails = [];
setTestMailTransport(async (mail) => {
  sentEmails.push(mail);
});
const extractToken = (emailAddr) => {
  const mail = [...sentEmails].reverse().find((m) => m.to === emailAddr);
  const match = mail?.text?.match(/token=([a-f0-9]+)/i);
  return match ? match[1] : '';
};

const app = express();
app.use(express.json());

// Mount the exact API paths the recruiter portal services use
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/companies', companyRoutes);
app.use('/api/v1/drives', driveRoutes);
app.use('/api/v1/applications', applicationRoutes);

const TEST_IDENTIFIER = 'prompt8_audit';
const recruiter1Email = `recruiter1.${TEST_IDENTIFIER}@placetrack.test`;
const recruiter2Email = `recruiter2.${TEST_IDENTIFIER}@placetrack.test`;
const recruiter3Email = `recruiter3.${TEST_IDENTIFIER}@placetrack.test`;
const studentEmail = `student.${TEST_IDENTIFIER}@placetrack.test`;
const adminEmail = `admin.${TEST_IDENTIFIER}@placetrack.test`;
const testPassword = 'Password123!';

async function runPrompt8RecruiterTests() {
  console.log('====================================================');
  console.log('   PROMPT 8: RECRUITER PORTAL FRONTEND INTEGRATION  ');
  console.log('====================================================\n');

  await connectDB();

  // Clean any previous artifacts
  await User.deleteMany({ email: { $in: [recruiter1Email, recruiter2Email, recruiter3Email, studentEmail, adminEmail] } });
  await Company.deleteMany({ companyName: new RegExp(TEST_IDENTIFIER, 'i') });
  await PlacementDrive.deleteMany({ jobTitle: new RegExp(TEST_IDENTIFIER, 'i') });

  // 1. Setup Initial Test Users
  const student = await User.create({
    email: studentEmail,
    password: testPassword,
    role: 'student',
    isActive: true,
    isEmailVerified: true,
    studentProfile: {
      fullName: 'Prompt 8 Student',
      rollNumber: `CS-${TEST_IDENTIFIER}`,
      department: 'Computer Science & Engineering',
      graduationYear: 2026,
      CGPA: 8.8,
      backlogs: 0,
      skills: ['React', 'Node.js', 'PostgreSQL'],
      resumeUrl: 'https://example.com/resumes/prompt8_student.pdf'
    }
  });

  const admin = await User.create({
    email: adminEmail,
    password: testPassword,
    role: 'admin',
    isActive: true
  });

  // Recruiter 2 with pre-registered company for cross-recruiter isolation tests
  const recruiter2 = await User.create({
    email: recruiter2Email,
    password: testPassword,
    role: 'recruiter',
    isActive: true,
    isEmailVerified: true
  });

  const company2 = await Company.create({
    companyName: `Competitor Corp ${TEST_IDENTIFIER}`,
    recruiter: recruiter2._id,
    verificationStatus: 'verified',
    industry: 'Cloud Infrastructure'
  });

  const drive2 = await PlacementDrive.create({
    company: company2._id,
    jobTitle: `DevOps Lead - ${TEST_IDENTIFIER}`,
    jobDescription: 'DevOps position',
    eligibleDepartments: ['Computer Science & Engineering'],
    minimumCGPA: 7.0,
    maximumBacklogs: 0,
    requiredSkills: ['Linux'],
    package: '16 LPA',
    jobLocation: 'Mumbai',
    applicationDeadline: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    status: 'active',
    approvalStatus: 'approved',
    createdBy: recruiter2._id
  });

  // Start Express server on random port
  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const results = [];
  const record = (num, name, passed, details = '') => {
    results.push({ num, name, passed, details });
    const mark = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${mark} [Scenario ${num.toString().padStart(2, '0')}] ${name}${details ? ' - ' + details : ''}`);
  };

  let recruiter1Token = '';
  let recruiter2Token = '';
  let recruiter3Token = '';
  let studentToken = '';
  let adminToken = '';
  let company1Id = '';
  let drive1Id = '';
  let applicationId = '';

  try {
    // -------------------------------------------------------------
    // SETUP: Register Recruiter 1 and Recruiter 3 (no company)
    // -------------------------------------------------------------
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: recruiter1Email,
        password: testPassword,
        role: 'recruiter',
        recruiterProfile: {
          companyName: `Apex Nexus ${TEST_IDENTIFIER}`,
          designation: 'Head of University Talent',
          companyWebsite: 'https://apex.example.com'
        }
      })
    });
    const regData = await regRes.json();
    await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: extractToken(recruiter1Email) })
    });

    const reg3Res = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: recruiter3Email,
        password: testPassword,
        role: 'recruiter',
        recruiterProfile: {
          companyName: `Unregistered Corp ${TEST_IDENTIFIER}`,
          designation: 'Talent Acquisition'
        }
      })
    });
    const reg3Data = await reg3Res.json();
    await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: extractToken(recruiter3Email) })
    });
    const r3LoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: recruiter3Email, password: testPassword })
    });
    recruiter3Token = (await r3LoginRes.json()).token;

    // SCENARIO 1: Recruiter can log in
    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: recruiter1Email,
        password: testPassword
      })
    });
    const loginData = await loginRes.json();
    recruiter1Token = loginData.token;

    // Login others for tokens
    const r2Login = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: recruiter2Email, password: testPassword })
    });
    recruiter2Token = (await r2Login.json()).token;

    const sLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: studentEmail, password: testPassword })
    });
    studentToken = (await sLogin.json()).token;

    const aLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminEmail, password: testPassword })
    });
    adminToken = (await aLogin.json()).token;

    const pass1 = loginRes.status === 200 && Boolean(recruiter1Token) && loginData.user?.role === 'recruiter';
    record(1, 'Recruiter can log in', pass1, `HTTP ${loginRes.status}, Role=${loginData.user?.role}`);

    // SCENARIO 2: Student cannot access recruiter routes
    const sCompanyRes = await fetch(`${baseUrl}/api/v1/companies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${studentToken}`
      },
      body: JSON.stringify({ companyName: 'Student Company' })
    });
    const sDriveRes = await fetch(`${baseUrl}/api/v1/drives`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${studentToken}`
      },
      body: JSON.stringify({ jobTitle: 'Student Drive' })
    });
    const pass2 = sCompanyRes.status === 403 && sDriveRes.status === 403;
    record(2, 'Student cannot access recruiter routes', pass2, `Company: HTTP ${sCompanyRes.status}, Drive: HTTP ${sDriveRes.status}`);

    // SCENARIO 3: Recruiter can register a company
    const compRes = await fetch(`${baseUrl}/api/v1/companies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({
        companyName: `Apex Nexus ${TEST_IDENTIFIER}`,
        website: 'https://apex.example.com',
        industry: 'Software & Cloud Services',
        location: 'Hyderabad, India',
        description: 'Next-generation cloud engineering platform'
      })
    });
    const compData = await compRes.json();
    company1Id = compData.data?._id;
    const pass3 = compRes.status === 201 && compData.data?.verificationStatus === 'pending';
    record(3, 'Recruiter can register a company', pass3, `HTTP ${compRes.status}, Status=${compData.data?.verificationStatus}`);

    // SCENARIO 4: Recruiter can view company information
    const myCompRes = await fetch(`${baseUrl}/api/v1/companies/me`, {
      headers: { 'Authorization': `Bearer ${recruiter1Token}` }
    });
    const myCompData = await myCompRes.json();
    const pass4 = myCompRes.status === 200 && myCompData.data?.companyName === `Apex Nexus ${TEST_IDENTIFIER}`;
    record(4, 'Recruiter can view company information', pass4, `HTTP ${myCompRes.status}, Company=${myCompData.data?.companyName}`);

    // SCENARIO 5: Recruiter can update their company profile
    const updateCompRes = await fetch(`${baseUrl}/api/v1/companies/${company1Id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({
        location: 'Hyderabad & Bangalore, India',
        description: 'Updated enterprise cloud engineering leader'
      })
    });
    const updateCompData = await updateCompRes.json();
    const pass5 = updateCompRes.status === 200 && updateCompData.data?.location === 'Hyderabad & Bangalore, India';
    record(5, 'Recruiter can update their company profile', pass5, `HTTP ${updateCompRes.status}`);

    // SCENARIO 6: Recruiter verification status is displayed correctly
    const pass6 = myCompData.data?.verificationStatus === 'pending';
    record(6, 'Recruiter verification status is displayed correctly', pass6, `Status=${myCompData.data?.verificationStatus}`);

    // SCENARIO 7: Unverified recruiters cannot create drives
    const unverifiedDriveRes = await fetch(`${baseUrl}/api/v1/drives`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({
        jobTitle: `Cloud Software Engineer - ${TEST_IDENTIFIER}`,
        jobDescription: 'Core platform engineering',
        package: '15 LPA',
        jobLocation: 'Hyderabad',
        eligibleDepartments: ['Computer Science & Engineering'],
        minimumCGPA: 7.5,
        maximumBacklogs: 0,
        requiredSkills: ['React', 'Node.js'],
        applicationDeadline: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString()
      })
    });
    const pass7 = unverifiedDriveRes.status === 403;
    record(7, 'Unverified recruiters cannot create drives', pass7, `HTTP ${unverifiedDriveRes.status}`);

    // SCENARIO 8: Verified recruiters can create drives
    // Admin verifies Company 1
    const verifyRes = await fetch(`${baseUrl}/api/v1/companies/${company1Id}/verification`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({ status: 'verified' })
    });

    // Now Recruiter 1 creates drive (draft pending TPO approval), then TPO approves
    const verifiedDriveRes = await fetch(`${baseUrl}/api/v1/drives`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({
        jobTitle: `Cloud Software Engineer - ${TEST_IDENTIFIER}`,
        jobDescription: 'Core platform engineering',
        package: '15 LPA',
        jobLocation: 'Hyderabad',
        eligibleDepartments: ['Computer Science & Engineering'],
        minimumCGPA: 7.5,
        maximumBacklogs: 0,
        requiredSkills: ['React', 'Node.js'],
        applicationDeadline: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
        status: 'draft'
      })
    });
    const verifiedDriveData = await verifiedDriveRes.json();
    drive1Id = verifiedDriveData.data?._id;
    const driveApprovalRes = await fetch(`${baseUrl}/api/v1/drives/${drive1Id}/approval`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({ approvalStatus: 'approved' })
    });
    const pass8 =
      verifyRes.status === 200 &&
      verifiedDriveRes.status === 201 &&
      driveApprovalRes.status === 200 &&
      Boolean(drive1Id);
    record(8, 'Verified recruiters can create drives and publish after TPO approval', pass8, `HTTP ${verifiedDriveRes.status}, DriveID=${drive1Id}`);

    // SCENARIO 9: Recruiter can view their placement drives
    const myDrivesRes = await fetch(`${baseUrl}/api/v1/drives?myDrives=true`, {
      headers: { 'Authorization': `Bearer ${recruiter1Token}` }
    });
    const myDrivesData = await myDrivesRes.json();
    const pass9 = myDrivesRes.status === 200 && myDrivesData.data.some(d => d._id === drive1Id);
    record(9, 'Recruiter can view their placement drives', pass9, `HTTP ${myDrivesRes.status}, Count=${myDrivesData.data?.length}`);

    // SCENARIO 10: Recruiter can edit their own drives
    const updateDriveRes = await fetch(`${baseUrl}/api/v1/drives/${drive1Id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({
        package: '18 LPA'
      })
    });
    const updateDriveData = await updateDriveRes.json();
    const pass10 = updateDriveRes.status === 200 && updateDriveData.data?.package === '18 LPA';
    record(10, 'Recruiter can edit their own drives', pass10, `HTTP ${updateDriveRes.status}, Package=${updateDriveData.data?.package}`);

    // SCENARIO 11: Recruiter cannot modify another recruiter's drives
    const crossDriveRes = await fetch(`${baseUrl}/api/v1/drives/${drive2._id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({ package: '99 LPA' })
    });
    const pass11 = crossDriveRes.status === 403;
    record(11, 'Recruiter cannot modify another recruiter’s drives', pass11, `HTTP ${crossDriveRes.status}`);

    // SCENARIO 12: Recruiter can view applicants for their own drives
    // Student applies to Drive 1
    const applyRes = await fetch(`${baseUrl}/api/v1/applications/${drive1Id}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${studentToken}`
      },
      body: JSON.stringify({ remarks: 'Passionate about cloud systems.' })
    });
    const applyData = await applyRes.json();
    applicationId = applyData.data?._id;

    // Recruiter 1 views applicants
    const applicantsRes = await fetch(`${baseUrl}/api/v1/drives/${drive1Id}/applications`, {
      headers: { 'Authorization': `Bearer ${recruiter1Token}` }
    });
    const applicantsData = await applicantsRes.json();
    const pass12 = applicantsRes.status === 200 && applicantsData.data.some(a => a._id === applicationId);
    record(12, 'Recruiter can view applicants for their own drives', pass12, `HTTP ${applicantsRes.status}, Applicants=${applicantsData.data?.length}`);

    // SCENARIO 13: Recruiter can inspect applicant details and resume links
    const targetApp = applicantsData.data.find(a => a._id === applicationId);
    const pass13 = Boolean(targetApp) &&
                   targetApp.student?.studentProfile?.fullName === 'Prompt 8 Student' &&
                   targetApp.resumeUrl === 'https://example.com/resumes/prompt8_student.pdf';
    record(13, 'Recruiter can inspect applicant details and resume links', pass13, `Resume=${targetApp?.resumeUrl}`);

    // SCENARIO 14: Recruiter can shortlist or reject applicants
    const shortlistRes = await fetch(`${baseUrl}/api/v1/applications/${applicationId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({
        status: 'shortlisted',
        remarks: 'Candidate shortlisted for interview round 1'
      })
    });
    const shortlistData = await shortlistRes.json();
    const pass14 = shortlistRes.status === 200 && shortlistData.data?.applicationStatus === 'shortlisted';
    record(14, 'Recruiter can shortlist or reject applicants', pass14, `HTTP ${shortlistRes.status}, Status=${shortlistData.data?.applicationStatus}`);

    // SCENARIO 15: Recruiter can select shortlisted applicants
    const selectRes = await fetch(`${baseUrl}/api/v1/applications/${applicationId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({
        status: 'selected',
        remarks: 'Campus offer released'
      })
    });
    const selectData = await selectRes.json();
    const pass15 = selectRes.status === 200 && selectData.data?.applicationStatus === 'selected';
    record(15, 'Recruiter can select shortlisted applicants', pass15, `HTTP ${selectRes.status}, Status=${selectData.data?.applicationStatus}`);

    // SCENARIO 16: Invalid application status transitions are rejected
    // Moving backwards from 'selected' (terminal) to 'applied' or 'shortlisted'
    const invalidTransRes = await fetch(`${baseUrl}/api/v1/applications/${applicationId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({ status: 'applied' })
    });
    const pass16 = invalidTransRes.status === 400;
    record(16, 'Invalid application status transitions are rejected', pass16, `HTTP ${invalidTransRes.status}`);

    // SCENARIO 17: Recruiter logout works correctly
    const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${recruiter1Token}` }
    });
    const pass17 = logoutRes.status === 200;
    record(17, 'Recruiter logout works correctly', pass17, `HTTP ${logoutRes.status}`);

    // SCENARIO 18: Error and empty states work correctly
    // 1. Delete drive with applications is rejected with HTTP 400
    const delDriveRes = await fetch(`${baseUrl}/api/v1/drives/${drive1Id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    // 2. Empty applicants for drive 2
    const emptyAppsRes = await fetch(`${baseUrl}/api/v1/drives/${drive2._id}/applications`, {
      headers: { 'Authorization': `Bearer ${recruiter2Token}` }
    });
    const emptyAppsData = await emptyAppsRes.json();

    const pass18 = delDriveRes.status === 400 &&
                   emptyAppsRes.status === 200 &&
                   emptyAppsData.data.length === 0;
    record(18, 'Error and empty states work correctly', pass18, `Delete with apps: HTTP ${delDriveRes.status}, Empty applicants: ${emptyAppsData.data?.length}`);

    // SCENARIO 19: Recruiter with no Company document receives data: null and cannot create drives
    const noCompRes = await fetch(`${baseUrl}/api/v1/companies/me`, {
      headers: { 'Authorization': `Bearer ${recruiter3Token}` }
    });
    const noCompData = await noCompRes.json();
    const noCompDriveRes = await fetch(`${baseUrl}/api/v1/drives`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter3Token}`
      },
      body: JSON.stringify({
        jobTitle: `Blocked Drive - ${TEST_IDENTIFIER}`,
        jobDescription: 'Desc',
        eligibleDepartments: ['Computer Science & Engineering'],
        package: '12 LPA',
        jobLocation: 'Pune',
        applicationDeadline: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString()
      })
    });
    const pass19 = noCompRes.status === 200 && (!noCompData.data) && noCompDriveRes.status === 400;
    record(19, 'Recruiter with no Company document returns null and cannot create drives', pass19, `GET company: ${!noCompData.data}, Create drive: HTTP ${noCompDriveRes.status}`);

    // SCENARIO 20: Recruiter with pending Company document cannot activate placement drives
    await Company.findByIdAndUpdate(company1Id, { verificationStatus: 'pending' });
    const pendingActRes = await fetch(`${baseUrl}/api/v1/drives/${drive1Id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({ status: 'active' })
    });
    const pass20 = pendingActRes.status === 403;
    record(20, 'Recruiter with pending Company document cannot activate placement drives', pass20, `HTTP ${pendingActRes.status}`);

    // SCENARIO 21: Recruiter with rejected Company document receives rejection reason & blocked
    const rejReason = 'Institutional partnership agreement unsigned.';
    await Company.findByIdAndUpdate(company1Id, {
      verificationStatus: 'rejected',
      rejectionReason: rejReason
    });
    const rejCompRes = await fetch(`${baseUrl}/api/v1/companies/me`, {
      headers: { 'Authorization': `Bearer ${recruiter1Token}` }
    });
    const rejCompData = await rejCompRes.json();
    const rejActRes = await fetch(`${baseUrl}/api/v1/drives/${drive1Id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({ status: 'active' })
    });
    const pass21 = rejCompRes.status === 200 &&
                   rejCompData.data?.verificationStatus === 'rejected' &&
                   rejCompData.data?.rejectionReason === rejReason &&
                   rejActRes.status === 403;
    record(21, 'Recruiter with rejected Company receives rejection reason and cannot activate drives', pass21, `Status=${rejCompData.data?.verificationStatus}, Reason="${rejCompData.data?.rejectionReason}", Act HTTP ${rejActRes.status}`);

    // SCENARIO 22: Recruiter with verified Company document retains full drive capabilities
    await Company.findByIdAndUpdate(company1Id, {
      verificationStatus: 'verified',
      rejectionReason: ''
    });
    const verCompRes = await fetch(`${baseUrl}/api/v1/companies/me`, {
      headers: { 'Authorization': `Bearer ${recruiter1Token}` }
    });
    const verCompData = await verCompRes.json();
    const verActRes = await fetch(`${baseUrl}/api/v1/drives/${drive1Id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({ status: 'active' })
    });
    const pass22 = verCompRes.status === 200 &&
                   verCompData.data?.verificationStatus === 'verified' &&
                   verActRes.status === 200;
    record(22, 'Recruiter with verified Company document retains drive functionality', pass22, `Status=${verCompData.data?.verificationStatus}, Act HTTP ${verActRes.status}`);

    // SCENARIO 23: Consistency of company verification status across recruiter portal services
    // Querying recruiter's own drives reflects correct company association
    const s23_myDrivesRes = await fetch(`${baseUrl}/api/v1/drives?myDrives=true`, {
      headers: { 'Authorization': `Bearer ${recruiter1Token}` }
    });
    const s23_myDrivesData = await s23_myDrivesRes.json();
    const r3DrivesRes = await fetch(`${baseUrl}/api/v1/drives?myDrives=true`, {
      headers: { 'Authorization': `Bearer ${recruiter3Token}` }
    });
    const r3DrivesData = await r3DrivesRes.json();
    const pass23 = s23_myDrivesRes.status === 200 &&
                   s23_myDrivesData.data.length > 0 &&
                   r3DrivesRes.status === 200 &&
                   r3DrivesData.data.length === 0;
    record(23, 'Consistency of company verification source of truth across recruiter portal', pass23, `Verified drives=${s23_myDrivesData.data.length}, No-company drives=${r3DrivesData.data.length}`);

    console.log('\n====================================================');
    const totalPassed = results.filter(r => r.passed).length;
    console.log(`TOTAL RESULT: ${totalPassed} / ${results.length} RECRUITER SCENARIOS PASSED`);
    console.log('====================================================\n');

    if (totalPassed !== results.length) {
      process.exitCode = 1;
    }
  } finally {
    setTestMailTransport(null);
    console.log('Cleaning up all test records from database...');
    const delApps = await Application.deleteMany({ placementDrive: { $in: [drive1Id, drive2._id] } });
    const delDrives = await PlacementDrive.deleteMany({ jobTitle: new RegExp(TEST_IDENTIFIER, 'i') });
    const delCompanies = await Company.deleteMany({ companyName: new RegExp(TEST_IDENTIFIER, 'i') });
    const delUsersList = await User.find({ email: { $in: [recruiter1Email, recruiter2Email, recruiter3Email, studentEmail, adminEmail] } }).select('_id');
    const delIds = delUsersList.map(u => u._id);
    await Notification.deleteMany({ $or: [{ recipient: { $in: delIds } }, { actor: { $in: delIds } }] });
    const delUsers = await User.deleteMany({ email: { $in: [recruiter1Email, recruiter2Email, recruiter3Email, studentEmail, adminEmail] } });

    console.log(`Cleaned up: ${delApps.deletedCount} applications, ${delDrives.deletedCount} drives, ${delCompanies.deletedCount} companies, ${delUsers.deletedCount} users.`);

    server.close();
    process.exit(process.exitCode || 0);
  }
}

runPrompt8RecruiterTests().catch(err => {
  console.error('Recruiter Test Suite encountered fatal error:', err);
  process.exit(1);
});

