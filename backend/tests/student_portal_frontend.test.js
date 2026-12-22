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
import studentRoutes from '../routes/student.routes.js';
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

// Mount the exact API paths the frontend services use
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/students', studentRoutes);
app.use('/api/v1/drives', driveRoutes);
app.use('/api/v1/applications', applicationRoutes);

const TEST_IDENTIFIER = 'prompt7_e2e';
const studentEmail = `student.${TEST_IDENTIFIER}@placetrack.test`;
const recruiterEmail = `recruiter.${TEST_IDENTIFIER}@placetrack.test`;
const studentPassword = 'Password123!';

async function runPrompt7IntegrationTests() {
  console.log('====================================================');
  console.log('   PROMPT 7: COMPLETE STUDENT PORTAL INTEGRATION    ');
  console.log('====================================================\n');

  await connectDB();

  // Clean any previous artifacts
  await User.deleteMany({ email: { $in: [studentEmail, recruiterEmail] } });
  await Company.deleteMany({ companyName: new RegExp(TEST_IDENTIFIER, 'i') });
  await PlacementDrive.deleteMany({ jobTitle: new RegExp(TEST_IDENTIFIER, 'i') });

  // 1. Setup Recruiter and Company with Drives
  const recruiter = await User.create({
    email: recruiterEmail,
    password: 'Password123!',
    role: 'recruiter',
    isActive: true,
    isEmailVerified: true
  });

  const company = await Company.create({
    companyName: `Innovatech ${TEST_IDENTIFIER}`,
    recruiter: recruiter._id,
    verificationStatus: 'verified',
    industry: 'Software Engineering'
  });

  const activeDrive = await PlacementDrive.create({
    company: company._id,
    jobTitle: `Frontend Engineer - ${TEST_IDENTIFIER}`,
    jobDescription: 'React and Vite development position',
    eligibleDepartments: ['Computer Science & Engineering', 'Information Technology'],
    minimumCGPA: 7.5,
    maximumBacklogs: 0,
    requiredSkills: ['React', 'JavaScript'],
    package: '14 LPA',
    jobLocation: 'Pune',
    applicationDeadline: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
    status: 'active',
    approvalStatus: 'approved',
    createdBy: recruiter._id
  });

  const ineligibleDrive = await PlacementDrive.create({
    company: company._id,
    jobTitle: `Mechanical Designer - ${TEST_IDENTIFIER}`,
    jobDescription: 'CAD position',
    eligibleDepartments: ['Mechanical Engineering'],
    minimumCGPA: 8.0,
    maximumBacklogs: 0,
    requiredSkills: ['SolidWorks'],
    package: '7 LPA',
    jobLocation: 'Chennai',
    applicationDeadline: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
    status: 'active',
    approvalStatus: 'approved',
    createdBy: recruiter._id
  });

  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const results = [];
  const record = (num, name, passed, details = '') => {
    results.push({ num, name, passed, details });
    const mark = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${mark} [Scenario ${num.toString().padStart(2, '0')}] ${name}${details ? ' - ' + details : ''}`);
  };

  let studentToken = '';
  let studentId = '';
  let createdAppId = '';

  try {
    // -------------------------------------------------------------
    // SCENARIO 1: Student can log in
    // -------------------------------------------------------------
    // First register student
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: studentEmail,
        password: studentPassword,
        role: 'student',
        fullName: 'Prompt 7 Student',
        rollNumber: `CS-${TEST_IDENTIFIER}`,
        department: 'Computer Science & Engineering',
        graduationYear: 2026,
        CGPA: 8.4,
        backlogs: 0,
        skills: ['React', 'JavaScript', 'Tailwind']
      })
    });
    const regData = await regRes.json();

    const verifyToken = extractToken(studentEmail);
    await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: verifyToken })
    });

    // Now test student login
    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: studentEmail,
        password: studentPassword
      })
    });
    const loginData = await loginRes.json();
    studentToken = loginData.token;
    studentId = loginData.user?._id;

    const pass1 = loginRes.status === 200 && Boolean(studentToken) && loginData.user?.role === 'student';
    record(1, 'Student can log in', pass1, `HTTP ${loginRes.status}, Token received`);

    // -------------------------------------------------------------
    // SCENARIO 2: Dashboard displays actual backend data
    // -------------------------------------------------------------
    // Fetch drives for dashboard count
    const dashDrivesRes = await fetch(`${baseUrl}/api/v1/drives`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const dashDrivesData = await dashDrivesRes.json();

    // Fetch applications for dashboard stats
    const dashAppsRes = await fetch(`${baseUrl}/api/v1/applications/me`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const dashAppsData = await dashAppsRes.json();

    const pass2 = dashDrivesRes.status === 200 && 
                  dashAppsRes.status === 200 && 
                  Array.isArray(dashDrivesData.data) &&
                  Array.isArray(dashAppsData.data);
    record(2, 'Dashboard displays actual backend data', pass2, `Drives: ${dashDrivesData.data.length}, Apps: ${dashAppsData.data.length}`);

    // -------------------------------------------------------------
    // SCENARIO 3: Student can view their profile
    // -------------------------------------------------------------
    const profileRes = await fetch(`${baseUrl}/api/v1/students/me`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const profileData = await profileRes.json();
    const pass3 = profileRes.status === 200 &&
                  profileData.data?.email === studentEmail &&
                  profileData.data?.studentProfile?.department === 'Computer Science & Engineering' &&
                  profileData.data?.password === undefined;
    record(3, 'Student can view their profile', pass3, `HTTP ${profileRes.status}, CGPA=${profileData.data?.studentProfile?.CGPA}`);

    // -------------------------------------------------------------
    // SCENARIO 4: Student can update supported profile fields
    // -------------------------------------------------------------
    const updateRes = await fetch(`${baseUrl}/api/v1/students/me`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${studentToken}`
      },
      body: JSON.stringify({
        fullName: 'Prompt 7 Student Updated',
        phoneNumber: '+91 9988776655',
        CGPA: 8.9,
        skills: ['React', 'JavaScript', 'Tailwind', 'Node.js']
      })
    });
    const updateData = await updateRes.json();
    const pass4 = updateRes.status === 200 &&
                  updateData.data?.studentProfile?.fullName === 'Prompt 7 Student Updated' &&
                  updateData.data?.studentProfile?.CGPA === 8.9 &&
                  updateData.data?.studentProfile?.skills.includes('Node.js');
    record(4, 'Student can update supported profile fields', pass4, `HTTP ${updateRes.status}, CGPA=${updateData.data?.studentProfile?.CGPA}`);

    // -------------------------------------------------------------
    // SCENARIO 5: Student can browse placement drives
    // -------------------------------------------------------------
    const drivesListRes = await fetch(`${baseUrl}/api/v1/drives?search=${TEST_IDENTIFIER}`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const drivesListData = await drivesListRes.json();
    const pass5 = drivesListRes.status === 200 && drivesListData.data.length >= 2;
    record(5, 'Student can browse placement drives', pass5, `HTTP ${drivesListRes.status}, Count=${drivesListData.data?.length}`);

    // -------------------------------------------------------------
    // SCENARIO 6: Student can view drive details
    // -------------------------------------------------------------
    const driveDetailRes = await fetch(`${baseUrl}/api/v1/drives/${activeDrive._id}`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const driveDetailData = await driveDetailRes.json();
    const pass6 = driveDetailRes.status === 200 &&
                  driveDetailData.data?._id === String(activeDrive._id) &&
                  driveDetailData.data?.jobTitle === activeDrive.jobTitle;
    record(6, 'Student can view drive details', pass6, `HTTP ${driveDetailRes.status}, Package=${driveDetailData.data?.package}`);

    // -------------------------------------------------------------
    // SCENARIO 7: Student can check eligibility
    // -------------------------------------------------------------
    const eligRes = await fetch(`${baseUrl}/api/v1/students/me/eligibility/${activeDrive._id}`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const eligData = await eligRes.json();
    const pass7 = eligRes.status === 200 &&
                  eligData.data?.eligible === true &&
                  eligData.data?.matchedSkills?.includes('React');
    record(7, 'Student can check eligibility', pass7, `Eligible=${eligData.data?.eligible}`);

    // -------------------------------------------------------------
    // SCENARIO 8: Eligible student can apply
    // -------------------------------------------------------------
    const applyRes = await fetch(`${baseUrl}/api/v1/applications/${activeDrive._id}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${studentToken}`
      },
      body: JSON.stringify({
        remarks: 'Confirmed application via frontend dialog'
      })
    });
    const applyData = await applyRes.json();
    createdAppId = applyData.data?._id;
    const pass8 = applyRes.status === 201 &&
                  applyData.data?.applicationStatus === 'applied' &&
                  Boolean(createdAppId);
    record(8, 'Eligible student can apply', pass8, `HTTP ${applyRes.status}, AppID=${createdAppId}`);

    // -------------------------------------------------------------
    // SCENARIO 9: Duplicate application is prevented
    // -------------------------------------------------------------
    const dupRes = await fetch(`${baseUrl}/api/v1/applications/${activeDrive._id}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${studentToken}`
      }
    });
    const pass9 = dupRes.status === 409;
    record(9, 'Duplicate application is prevented', pass9, `HTTP ${dupRes.status}`);

    // -------------------------------------------------------------
    // SCENARIO 10: Student can view application status
    // -------------------------------------------------------------
    const myAppsRes = await fetch(`${baseUrl}/api/v1/applications/me`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const myAppsData = await myAppsRes.json();
    const appDetailRes = await fetch(`${baseUrl}/api/v1/applications/${createdAppId}`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const appDetailData = await appDetailRes.json();

    const pass10 = myAppsRes.status === 200 &&
                   myAppsData.data.some(a => a._id === createdAppId) &&
                   appDetailRes.status === 200 &&
                   appDetailData.data?.applicationStatus === 'applied';
    record(10, 'Student can view application status', pass10, `Status=${appDetailData.data?.applicationStatus}`);

    // -------------------------------------------------------------
    // SCENARIO 11: Student can save and update resume URL
    // -------------------------------------------------------------
    const resumeRes = await fetch(`${baseUrl}/api/v1/students/me/resume`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${studentToken}`
      },
      body: JSON.stringify({
        resumeUrl: 'https://drive.google.com/file/d/prompt7_verified_resume/view'
      })
    });
    const resumeData = await resumeRes.json();
    const pass11 = resumeRes.status === 200 &&
                   resumeData.data?.resumeUrl === 'https://drive.google.com/file/d/prompt7_verified_resume/view';
    record(11, 'Student can save and update resume URL', pass11, `HTTP ${resumeRes.status}, URL Saved`);

    // -------------------------------------------------------------
    // SCENARIO 12: Logout works correctly
    // -------------------------------------------------------------
    const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const pass12 = logoutRes.status === 200;
    record(12, 'Logout works correctly', pass12, `HTTP ${logoutRes.status}`);

    // -------------------------------------------------------------
    // SCENARIO 13: Protected pages cannot be accessed without authentication
    // -------------------------------------------------------------
    const unauthRes = await fetch(`${baseUrl}/api/v1/students/me`);
    const pass13 = unauthRes.status === 401;
    record(13, 'Protected pages cannot be accessed without authentication', pass13, `HTTP ${unauthRes.status}`);

    // -------------------------------------------------------------
    // SCENARIO 14: Empty states and API errors are handled correctly
    // -------------------------------------------------------------
    // Trying to apply to an ineligible drive (Mechanical only)
    const ineligApplyRes = await fetch(`${baseUrl}/api/v1/applications/${ineligibleDrive._id}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${studentToken}`
      }
    });
    const ineligApplyData = await ineligApplyRes.json();
    const pass14 = ineligApplyRes.status === 400 &&
                   ineligApplyData.success === false &&
                   Array.isArray(ineligApplyData.errors);
    record(14, 'Empty states and API errors are handled correctly', pass14, `Ineligible Apply: HTTP ${ineligApplyRes.status}`);

    console.log('\n====================================================');
    const totalPassed = results.filter(r => r.passed).length;
    console.log(`TOTAL RESULT: ${totalPassed} / ${results.length} INTEGRATION SCENARIOS PASSED`);
    console.log('====================================================\n');

    if (totalPassed !== results.length) {
      process.exitCode = 1;
    }
  } finally {
    setTestMailTransport(null);
    console.log('Cleaning up all test records from database...');
    const delApps = await Application.deleteMany({
      placementDrive: { $in: [activeDrive._id, ineligibleDrive._id] }
    });
    const delDrives = await PlacementDrive.deleteMany({ jobTitle: new RegExp(TEST_IDENTIFIER, 'i') });
    const delCompanies = await Company.deleteMany({ companyName: new RegExp(TEST_IDENTIFIER, 'i') });
    const delUsersList = await User.find({ email: { $in: [studentEmail, recruiterEmail] } }).select('_id');
    const delIds = delUsersList.map(u => u._id);
    await Notification.deleteMany({ $or: [{ recipient: { $in: delIds } }, { actor: { $in: delIds } }] });
    const delUsers = await User.deleteMany({ email: { $in: [studentEmail, recruiterEmail] } });

    console.log(`Cleaned up: ${delApps.deletedCount} applications, ${delDrives.deletedCount} drives, ${delCompanies.deletedCount} companies, ${delUsers.deletedCount} users.`);

    server.close();
    process.exit(process.exitCode || 0);
  }
}

runPrompt7IntegrationTests().catch(err => {
  console.error('Integration test encountered fatal error:', err);
  process.exit(1);
});
