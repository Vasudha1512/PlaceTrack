/**
 * PlaceTrack - Cross-Portal Business Workflow Integration Test Suite
 * Prompt 10: Complete End-to-End Business Scenario
 *
 * Verifies the complete 13-step lifecycle:
 *  1. Student registers
 *  2. Recruiter registers
 *  3. Recruiter creates a company profile (pending)
 *  4. Admin approves the company (verified)
 *  5. Recruiter creates an active placement drive
 *  6. Student completes their academic profile
 *  7. Student views the drive and checks eligibility
 *  8. Student applies to the drive
 *  9. Recruiter sees the applicant
 * 10. Recruiter shortlists the student
 * 11. Recruiter selects the student
 * 12. Student sees the updated selection status
 * 13. Admin dashboard reflects the updated placement statistics
 */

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
import { setTestMailTransport } from '../services/email.service.js';

const sentEmails = [];
setTestMailTransport((msg) => sentEmails.push(msg));
const extractToken = (emailAddr) => {
  const mail = [...sentEmails].reverse().find((m) => m.to === emailAddr);
  const match = mail?.text?.match(/token=([a-f0-9]+)/i);
  return match ? match[1] : '';
};
import authRoutes from '../routes/auth.routes.js';
import companyRoutes from '../routes/company.routes.js';
import driveRoutes from '../routes/drive.routes.js';
import studentRoutes from '../routes/student.routes.js';
import applicationRoutes from '../routes/application.routes.js';
import adminRoutes from '../routes/admin.routes.js';

const app = express();
app.use(express.json());

// Mount the exact API paths the portals and services use
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/companies', companyRoutes);
app.use('/api/v1/drives', driveRoutes);
app.use('/api/v1/students', studentRoutes);
app.use('/api/v1/applications', applicationRoutes);
app.use('/api/v1/admin', adminRoutes);

const PORT = 5003;
let serverInstance;
let baseUrl;

// Test identifiers
const TEST_TAG = `p10_e2e_${Date.now()}`;
const studentCreds = {
  name: 'Marcus Vance',
  email: `marcus.${TEST_TAG}@student.edu`,
  password: 'Password123!',
  role: 'student'
};

const recruiterCreds = {
  name: 'Elena Rostova',
  email: `elena.${TEST_TAG}@cloudscale.io`,
  password: 'Password123!',
  role: 'recruiter'
};

const adminCreds = {
  email: `admin.${TEST_TAG}@institution.edu`,
  password: 'AdminPassword123!',
  role: 'admin'
};

let studentToken;
let studentUserId;
let recruiterToken;
let recruiterUserId;
let adminToken;
let adminUserId;

let companyId;
let driveId;
let applicationId;

let passedSteps = 0;
const totalSteps = 13;

function pass(stepNum, description, details = '') {
  passedSteps++;
  console.log(`✅ PASS [Step ${String(stepNum).padStart(2, '0')}] ${description}${details ? ' - ' + details : ''}`);
}

function fail(stepNum, description, error) {
  console.error(`❌ FAIL [Step ${String(stepNum).padStart(2, '0')}] ${description}`);
  console.error('   Details:', error);
  process.exit(1);
}

async function request(urlPath, options = {}) {
  const url = `${baseUrl}${urlPath}`;
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, ok: res.ok, body: json };
}

async function runCrossPortalWorkflow() {
  console.log('====================================================');
  console.log('   PROMPT 10: CROSS-PORTAL INTEGRATION WORKFLOW     ');
  console.log('====================================================\n');

  try {
    await connectDB();

    await new Promise((resolve) => {
      serverInstance = app.listen(PORT, () => {
        baseUrl = `http://127.0.0.1:${PORT}`;
        console.log(`🚀 Test server listening at ${baseUrl}\n`);
        resolve();
      });
    });

    // Ensure Admin account exists for step 4 & step 13
    const adminUser = await User.create({
      email: adminCreds.email,
      password: adminCreds.password,
      role: 'admin',
      isActive: true
    });
    adminUserId = adminUser._id;

    // Login Admin
    const adminLoginRes = await request('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: adminCreds.email, password: adminCreds.password })
    });
    if (adminLoginRes.status !== 200 || !adminLoginRes.body.token) {
      throw new Error(`Admin login failed: ${JSON.stringify(adminLoginRes.body)}`);
    }
    adminToken = adminLoginRes.body.token;

    // ---------------------------------------------------------------
    // STEP 1: Student Registers & Verifies Email
    // ---------------------------------------------------------------
    const studentRegRes = await request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(studentCreds)
    });
    if (studentRegRes.status === 201 && studentRegRes.body.requiresEmailVerification) {
      const stuTok = extractToken(studentCreds.email);
      await request('/api/v1/auth/verify-email', { method: 'POST', body: JSON.stringify({ token: stuTok }) });
      const stuLoginRes = await request('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: studentCreds.email, password: studentCreds.password })
      });
      studentToken = stuLoginRes.body.token;
      studentUserId = studentRegRes.body.user._id;
      pass(1, 'Student registers, verifies email, and signs in', `HTTP 201, ID=${studentUserId}`);
    } else {
      fail(1, 'Student registration failed', studentRegRes.body);
    }

    // ---------------------------------------------------------------
    // STEP 2: Recruiter Registers & Verifies Email
    // ---------------------------------------------------------------
    const recruiterRegRes = await request('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(recruiterCreds)
    });
    if (recruiterRegRes.status === 201 && recruiterRegRes.body.requiresEmailVerification) {
      const recTok = extractToken(recruiterCreds.email);
      await request('/api/v1/auth/verify-email', { method: 'POST', body: JSON.stringify({ token: recTok }) });
      const recLoginRes = await request('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: recruiterCreds.email, password: recruiterCreds.password })
      });
      recruiterToken = recLoginRes.body.token;
      recruiterUserId = recruiterRegRes.body.user._id;
      pass(2, 'Recruiter registers, verifies email, and signs in', `HTTP 201, ID=${recruiterUserId}`);
    } else {
      fail(2, 'Recruiter registration failed', recruiterRegRes.body);
    }

    // ---------------------------------------------------------------
    // STEP 3: Recruiter Creates a Company Profile
    // ---------------------------------------------------------------
    const companyPayload = {
      companyName: `CloudScale Technologies ${TEST_TAG}`,
      website: 'https://cloudscale.io',
      industry: 'Cloud Computing',
      location: 'Seattle, WA',
      description: 'Distributed infrastructure and cloud reliability engineering.'
    };
    const createCompanyRes = await request('/api/v1/companies', {
      method: 'POST',
      headers: { Authorization: `Bearer ${recruiterToken}` },
      body: JSON.stringify(companyPayload)
    });
    if (createCompanyRes.status === 201 && createCompanyRes.body.data) {
      companyId = createCompanyRes.body.data._id;
      const status = createCompanyRes.body.data.verificationStatus;
      if (status === 'pending') {
        pass(3, 'Recruiter creates company profile (pending verification)', `ID=${companyId}, Status=${status}`);
      } else {
        fail(3, `Expected verificationStatus 'pending', got '${status}'`, createCompanyRes.body);
      }
    } else {
      fail(3, 'Company profile creation failed', createCompanyRes.body);
    }

    // ---------------------------------------------------------------
    // STEP 4: Admin Approves the Company
    // ---------------------------------------------------------------
    const approveRes = await request(`/api/v1/companies/${companyId}/verification`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'verified' })
    });
    if (approveRes.status === 200 && approveRes.body.data.verificationStatus === 'verified') {
      pass(4, 'Admin approves company profile', `HTTP 200, Status=${approveRes.body.data.verificationStatus}`);
    } else {
      fail(4, 'Admin company verification failed', approveRes.body);
    }

    // ---------------------------------------------------------------
    // STEP 5: Recruiter Submits Drive & TPO Approves It
    // ---------------------------------------------------------------
    const driveDeadline = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    const driveEvent = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString();
    const drivePayload = {
      jobTitle: 'Site Reliability Engineer',
      jobDescription: 'Build resilient Kubernetes clusters and telemetry pipelines.',
      eligibleDepartments: ['Computer Science & Engineering', 'Information Technology'],
      minimumCGPA: 8.0,
      maximumBacklogs: 0,
      requiredSkills: ['Linux', 'Docker', 'Go', 'Kubernetes'],
      package: '22 LPA',
      jobLocation: 'Seattle / Remote',
      applicationDeadline: driveDeadline,
      driveDate: driveEvent,
      jobType: 'full-time',
      status: 'draft'
    };
    const createDriveRes = await request('/api/v1/drives', {
      method: 'POST',
      headers: { Authorization: `Bearer ${recruiterToken}` },
      body: JSON.stringify(drivePayload)
    });
    if (createDriveRes.status === 201 && createDriveRes.body.data) {
      driveId = createDriveRes.body.data._id;
      const approveDriveRes = await request(`/api/v1/drives/${driveId}/approval`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ approvalStatus: 'approved' })
      });
      if (approveDriveRes.status === 200 && approveDriveRes.body.data?.status === 'active') {
        pass(5, 'Recruiter submits placement drive and TPO approves it', `DriveID=${driveId}, Status=${approveDriveRes.body.data.status}`);
      } else {
        fail(5, 'TPO drive approval failed', approveDriveRes.body);
      }
    } else {
      fail(5, 'Recruiter drive creation failed', createDriveRes.body);
    }

    // ---------------------------------------------------------------
    // STEP 6: Student Completes Academic Profile & Resume
    // ---------------------------------------------------------------
    const profilePayload = {
      fullName: 'Marcus Vance',
      rollNumber: `CS-${TEST_TAG}`,
      department: 'Computer Science & Engineering',
      graduationYear: 2026,
      CGPA: 8.8,
      backlogs: 0,
      skills: ['Linux', 'Docker', 'Go', 'Kubernetes', 'Python'],
      phoneNumber: '+1-555-0199'
    };
    const updateProfileRes = await request('/api/v1/students/me', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify(profilePayload)
    });
    const resumeRes = await request('/api/v1/students/me/resume', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ resumeUrl: 'https://storage.institution.edu/resumes/marcus_vance.pdf' })
    });
    if (updateProfileRes.status === 200 && resumeRes.status === 200) {
      pass(6, 'Student completes academic profile & resume', `CGPA=${updateProfileRes.body.data.studentProfile.CGPA}, Skills=${updateProfileRes.body.data.studentProfile.skills.length}`);
    } else {
      fail(6, 'Student profile completion failed', { profile: updateProfileRes.body, resume: resumeRes.body });
    }

    // ---------------------------------------------------------------
    // STEP 7: Student Views Drive & Checks Eligibility
    // ---------------------------------------------------------------
    const driveViewRes = await request(`/api/v1/drives/${driveId}`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const eligRes = await request(`/api/v1/students/me/eligibility/${driveId}`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    if (driveViewRes.status === 200 && eligRes.status === 200 && eligRes.body.data.eligible === true) {
      pass(7, 'Student views drive and checks eligibility', `eligible=${eligRes.body.data.eligible}`);
    } else {
      fail(7, 'Student eligibility evaluation failed', { drive: driveViewRes.body, elig: eligRes.body });
    }

    // ---------------------------------------------------------------
    // STEP 8: Student Applies to the Drive
    // ---------------------------------------------------------------
    const applyRes = await request(`/api/v1/applications/${driveId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ resumeUrl: 'https://storage.institution.edu/resumes/marcus_vance.pdf' })
    });
    if (applyRes.status === 201 && applyRes.body.data) {
      applicationId = applyRes.body.data._id;
      const status = applyRes.body.data.applicationStatus;
      pass(8, 'Student applies to eligible drive', `AppID=${applicationId}, Status=${status}`);
    } else {
      fail(8, 'Student application submission failed', applyRes.body);
    }

    // ---------------------------------------------------------------
    // STEP 9: Recruiter Sees the Applicant
    // ---------------------------------------------------------------
    const applicantsRes = await request(`/api/v1/drives/${driveId}/applications`, {
      headers: { Authorization: `Bearer ${recruiterToken}` }
    });
    if (applicantsRes.status === 200 && applicantsRes.body.data && applicantsRes.body.data.length > 0) {
      const foundApplicant = applicantsRes.body.data.find(a => String(a._id) === String(applicationId));
      if (foundApplicant) {
        pass(9, 'Recruiter views candidate applications for drive', `Found Applicant ID=${foundApplicant._id}`);
      } else {
        fail(9, 'Candidate application not found in recruiter listing', applicantsRes.body);
      }
    } else {
      fail(9, 'Recruiter applicants retrieval failed', applicantsRes.body);
    }

    // ---------------------------------------------------------------
    // STEP 10: Recruiter Shortlists the Student
    // ---------------------------------------------------------------
    const shortlistRes = await request(`/api/v1/applications/${applicationId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${recruiterToken}` },
      body: JSON.stringify({ status: 'shortlisted', remarks: 'Impressive Kubernetes and Linux projects.' })
    });
    if (shortlistRes.status === 200 && shortlistRes.body.data.applicationStatus === 'shortlisted') {
      pass(10, 'Recruiter shortlists the student', `Status=${shortlistRes.body.data.applicationStatus}`);
    } else {
      fail(10, 'Recruiter shortlisting failed', shortlistRes.body);
    }

    // ---------------------------------------------------------------
    // STEP 11: Recruiter Selects the Student
    // ---------------------------------------------------------------
    const selectRes = await request(`/api/v1/applications/${applicationId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${recruiterToken}` },
      body: JSON.stringify({ status: 'selected', remarks: 'Offered Site Reliability Engineer position (22 LPA).' })
    });
    if (selectRes.status === 200 && selectRes.body.data.applicationStatus === 'selected') {
      pass(11, 'Recruiter selects candidate for job offer', `Status=${selectRes.body.data.applicationStatus}`);
    } else {
      fail(11, 'Recruiter selection failed', selectRes.body);
    }

    // ---------------------------------------------------------------
    // STEP 12: Student Sees the Updated Selection Status
    // ---------------------------------------------------------------
    const studentAppsRes = await request('/api/v1/applications/me', {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    if (studentAppsRes.status === 200 && studentAppsRes.body.data) {
      const myApp = studentAppsRes.body.data.find(a => String(a._id) === String(applicationId));
      if (myApp && myApp.applicationStatus === 'selected') {
        pass(12, 'Student portal displays updated selection status', `Status=${myApp.applicationStatus}, Remarks=${myApp.remarks}`);
      } else {
        fail(12, `Student application status mismatch. Expected 'selected', got '${myApp?.applicationStatus}'`, studentAppsRes.body);
      }
    } else {
      fail(12, 'Student myApplications retrieval failed', studentAppsRes.body);
    }

    // ---------------------------------------------------------------
    // STEP 13: Admin Dashboard Reflects Updated Placement Statistics
    // ---------------------------------------------------------------
    const adminDashRes = await request('/api/v1/admin/dashboard', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    if (adminDashRes.status === 200 && adminDashRes.body.data) {
      const counts = adminDashRes.body.data.counts;
      if (counts && counts.uniqueSelectedStudents >= 1 && counts.totalSelected >= 1) {
        pass(13, 'Admin dashboard reflects placement metrics accurately', `PlacedStudents=${counts.uniqueSelectedStudents}, TotalApps=${counts.totalApplications}, Rate=${counts.placementRate}%`);
      } else {
        fail(13, 'Admin dashboard placement metrics not updated', counts);
      }
    } else {
      fail(13, 'Admin dashboard stats retrieval failed', adminDashRes.body);
    }

    console.log('\n====================================================');
    console.log(`TOTAL RESULT: ${passedSteps} / ${totalSteps} WORKFLOW STEPS PASSED`);
    console.log('====================================================\n');

  } catch (err) {
    console.error('Fatal error in cross-portal workflow:', err);
    process.exit(1);
  } finally {
    // Clean up created test data
    console.log('Cleaning up cross-portal test data from MongoDB...');
    try {
      const testUsers = await User.find({ email: { $regex: 'p10_e2e_' } });
      const testUserIds = testUsers.map(u => u._id);
      const testCompanies = await Company.find({ recruiter: { $in: testUserIds } });
      const testCompanyIds = testCompanies.map(c => c._id);
      const testDrives = await PlacementDrive.find({ company: { $in: testCompanyIds } });
      const testDriveIds = testDrives.map(d => d._id);

      await Application.deleteMany({
        $or: [
          { student: { $in: testUserIds } },
          { placementDrive: { $in: testDriveIds } }
        ]
      });
      await PlacementDrive.deleteMany({ _id: { $in: testDriveIds } });
      await Company.deleteMany({ _id: { $in: testCompanyIds } });
      await Notification.deleteMany({ $or: [{ recipient: { $in: testUserIds } }, { actor: { $in: testUserIds } }] });
      await User.deleteMany({ _id: { $in: testUserIds } });
      console.log('Cleanup complete.');
    } catch (cleanupErr) {
      console.warn('Cleanup warning:', cleanupErr.message);
    }

    if (serverInstance) {
      serverInstance.close();
    }
    await mongoose.connection.close();
    process.exit(0);
  }
}

runCrossPortalWorkflow();
