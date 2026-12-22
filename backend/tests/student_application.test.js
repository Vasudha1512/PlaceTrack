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
import studentRoutes from '../routes/student.routes.js';
import applicationRoutes from '../routes/application.routes.js';
import driveRoutes from '../routes/drive.routes.js';
import companyRoutes from '../routes/company.routes.js';
import { generateToken } from '../utils/jwt.js';

const app = express();
app.use(express.json());

// Mount routes under test
app.use('/api/v1/students', studentRoutes);
app.use('/api/v1/applications', applicationRoutes);
app.use('/api/v1/drives', driveRoutes);
app.use('/api/v1/companies', companyRoutes);

const TEST_IDENTIFIER = 'phase6_audit';

const testEmails = [
  `student1.${TEST_IDENTIFIER}@placetrack.test`,
  `student2.${TEST_IDENTIFIER}@placetrack.test`,
  `student3_empty.${TEST_IDENTIFIER}@placetrack.test`,
  `recruiter1.${TEST_IDENTIFIER}@placetrack.test`,
  `recruiter2.${TEST_IDENTIFIER}@placetrack.test`,
  `admin.${TEST_IDENTIFIER}@placetrack.test`,
  `recruiter_pending.${TEST_IDENTIFIER}@placetrack.test`,
  `recruiter_rejected.${TEST_IDENTIFIER}@placetrack.test`,
  `student4_extra.${TEST_IDENTIFIER}@placetrack.test`
];

async function runStudentApplicationTestSuite() {
  console.log('====================================================');
  console.log('   PROMPT 6: STUDENT PROFILE, ELIGIBILITY & APP     ');
  console.log('====================================================\n');

  await connectDB();

  // Clean any previous artifacts
  await User.deleteMany({ email: { $in: testEmails } });
  await Company.deleteMany({ companyName: new RegExp(TEST_IDENTIFIER, 'i') });
  await PlacementDrive.deleteMany({ jobTitle: new RegExp(TEST_IDENTIFIER, 'i') });

  // 1. Setup Test Users
  const student1 = await User.create({
    email: testEmails[0],
    password: 'Password123!',
    role: 'student',
    isActive: true,
    isEmailVerified: true,
    studentProfile: {
      fullName: 'Student One',
      rollNumber: `ROLL-001-${TEST_IDENTIFIER}`,
      department: 'Information Technology',
      graduationYear: 2026,
      CGPA: 8.8,
      backlogs: 0,
      skills: ['React', 'Node.js', 'MongoDB'],
      resumeUrl: 'https://example.com/resumes/student1.pdf',
      phoneNumber: '9876543210'
    }
  });
  const student1Token = generateToken({ id: student1._id, role: 'student' });

  const student2 = await User.create({
    email: testEmails[1],
    password: 'Password123!',
    role: 'student',
    isActive: true,
    isEmailVerified: true,
    studentProfile: {
      fullName: 'Student Two',
      rollNumber: `ROLL-002-${TEST_IDENTIFIER}`,
      department: 'Computer Science & Engineering',
      graduationYear: 2026,
      CGPA: 7.0,
      backlogs: 1, // 1 backlog
      skills: ['Python'],
      resumeUrl: 'https://example.com/resumes/student2.pdf',
      phoneNumber: '9876543211'
    }
  });
  const student2Token = generateToken({ id: student2._id, role: 'student' });

  // Student 3 with completely empty profile fields
  const student3 = await User.create({
    email: testEmails[2],
    password: 'Password123!',
    role: 'student',
    isActive: true,
    isEmailVerified: true,
    studentProfile: {}
  });
  const student3Token = generateToken({ id: student3._id, role: 'student' });

  const recruiter1 = await User.create({
    email: testEmails[3],
    password: 'Password123!',
    role: 'recruiter',
    isActive: true,
    isEmailVerified: true
  });
  const recruiter1Token = generateToken({ id: recruiter1._id, role: 'recruiter' });

  const recruiter2 = await User.create({
    email: testEmails[4],
    password: 'Password123!',
    role: 'recruiter',
    isActive: true,
    isEmailVerified: true
  });
  const recruiter2Token = generateToken({ id: recruiter2._id, role: 'recruiter' });

  const admin = await User.create({
    email: testEmails[5],
    password: 'Password123!',
    role: 'admin',
    isActive: true
  });
  const adminToken = generateToken({ id: admin._id, role: 'admin' });

  const student4 = await User.create({
    email: testEmails[8],
    password: 'Password123!',
    role: 'student',
    isActive: true,
    isEmailVerified: true,
    studentProfile: {
      fullName: 'Student Four Eligible',
      rollNumber: `ROLL-004-${TEST_IDENTIFIER}`,
      department: 'Computer Science & Engineering',
      graduationYear: 2026,
      CGPA: 9.0,
      backlogs: 0,
      skills: ['React', 'Node.js']
    }
  });
  const student4Token = generateToken({ id: student4._id, role: 'student' });

  // 2. Setup Test Companies
  const company1 = await Company.create({
    companyName: `Apex Tech ${TEST_IDENTIFIER}`,
    recruiter: recruiter1._id,
    verificationStatus: 'verified',
    industry: 'Software'
  });

  const company2 = await Company.create({
    companyName: `Beta Labs ${TEST_IDENTIFIER}`,
    recruiter: recruiter2._id,
    verificationStatus: 'verified',
    industry: 'Analytics'
  });

  // 3. Setup Placement Drives
  const futureDeadline = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000); // 14 days future
  const pastDeadline = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000); // 2 days past

  // Standard active drive that Student 1 is eligible for
  const eligibleDrive = await PlacementDrive.create({
    company: company1._id,
    jobTitle: `Fullstack Developer - ${TEST_IDENTIFIER}`,
    jobDescription: 'Fullstack position requiring React and Node.js',
    eligibleDepartments: ['Information Technology', 'Computer Science & Engineering'],
    minimumCGPA: 7.5,
    maximumBacklogs: 0,
    requiredSkills: ['React', 'Node.js'],
    package: '12 LPA',
    jobLocation: 'Bangalore',
    applicationDeadline: futureDeadline,
    status: 'active',
    approvalStatus: 'approved',
    createdBy: recruiter1._id
  });

  // Mechanical-only drive (Department mismatch for student 1)
  const mechDrive = await PlacementDrive.create({
    company: company1._id,
    jobTitle: `Mechanical Engineer - ${TEST_IDENTIFIER}`,
    jobDescription: 'CAD / CAM position',
    eligibleDepartments: ['Mechanical Engineering'],
    minimumCGPA: 7.0,
    maximumBacklogs: 0,
    requiredSkills: ['AutoCAD'],
    package: '8 LPA',
    jobLocation: 'Pune',
    applicationDeadline: futureDeadline,
    status: 'active',
    approvalStatus: 'approved',
    createdBy: recruiter1._id
  });

  // High CGPA drive (CGPA mismatch for student 1)
  const highCgpaDrive = await PlacementDrive.create({
    company: company1._id,
    jobTitle: `AI Research Scientist - ${TEST_IDENTIFIER}`,
    jobDescription: 'R&D role requiring 9.5+ CGPA',
    eligibleDepartments: ['Information Technology', 'Computer Science & Engineering'],
    minimumCGPA: 9.5,
    maximumBacklogs: 0,
    requiredSkills: ['React'],
    package: '25 LPA',
    jobLocation: 'Hyderabad',
    applicationDeadline: futureDeadline,
    status: 'active',
    approvalStatus: 'approved',
    createdBy: recruiter1._id
  });

  // Drive with missing required skills for student 1
  const missingSkillsDrive = await PlacementDrive.create({
    company: company1._id,
    jobTitle: `Cloud Architect - ${TEST_IDENTIFIER}`,
    jobDescription: 'Go and Kubernetes required',
    eligibleDepartments: ['Information Technology'],
    minimumCGPA: 7.0,
    maximumBacklogs: 0,
    requiredSkills: ['React', 'Go', 'Kubernetes'],
    package: '18 LPA',
    jobLocation: 'Remote',
    applicationDeadline: futureDeadline,
    status: 'active',
    approvalStatus: 'approved',
    createdBy: recruiter1._id
  });

  // Inactive (draft) drive
  const draftDrive = await PlacementDrive.create({
    company: company1._id,
    jobTitle: `Draft Position - ${TEST_IDENTIFIER}`,
    jobDescription: 'Draft description',
    eligibleDepartments: ['Information Technology'],
    minimumCGPA: 6.0,
    maximumBacklogs: 2,
    package: '6 LPA',
    jobLocation: 'Delhi',
    applicationDeadline: futureDeadline,
    status: 'draft',
    approvalStatus: 'approved',
    createdBy: recruiter1._id
  });

  // Expired deadline drive
  const expiredDrive = await PlacementDrive.create({
    company: company1._id,
    jobTitle: `Expired Position - ${TEST_IDENTIFIER}`,
    jobDescription: 'Expired description',
    eligibleDepartments: ['Information Technology'],
    minimumCGPA: 6.0,
    maximumBacklogs: 2,
    package: '6 LPA',
    jobLocation: 'Delhi',
    applicationDeadline: pastDeadline,
    status: 'active',
    approvalStatus: 'approved',
    createdBy: recruiter1._id
  });

  // Closed drive
  const closedDrive = await PlacementDrive.create({
    company: company1._id,
    jobTitle: `Closed Position - ${TEST_IDENTIFIER}`,
    jobDescription: 'Closed description',
    eligibleDepartments: ['Information Technology'],
    minimumCGPA: 6.0,
    maximumBacklogs: 2,
    package: '6 LPA',
    jobLocation: 'Noida',
    applicationDeadline: futureDeadline,
    status: 'closed',
    approvalStatus: 'approved',
    createdBy: recruiter1._id
  });

  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const results = [];
  const record = (num, name, passed, details = '') => {
    results.push({ num, name, passed, details });
    const mark = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${mark} [Test ${num.toString().padStart(2, '0')}] ${name}${details ? ' - ' + details : ''}`);
  };

  let student1ApplicationId = '';

  try {
    // =========================================================
    // SECTION 1: STUDENT PROFILES (TESTS 1 - 8)
    // =========================================================

    // TEST 1: Student retrieves own profile
    const res1 = await fetch(`${baseUrl}/api/v1/students/me`, {
      headers: { 'Authorization': `Bearer ${student1Token}` }
    });
    const data1 = await res1.json();
    const pass1 = res1.status === 200 &&
                  data1.data?.email === testEmails[0] &&
                  data1.data?.role === 'student' &&
                  data1.data?.studentProfile?.fullName === 'Student One' &&
                  data1.data?.password === undefined;
    record(1, 'Student retrieves own profile', pass1, `HTTP ${res1.status}`);

    // TEST 2: Student updates valid profile
    const res2 = await fetch(`${baseUrl}/api/v1/students/me`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${student1Token}`
      },
      body: JSON.stringify({
        fullName: 'Student One Updated',
        phoneNumber: '9123456789',
        skills: ['React', 'Node.js', 'MongoDB', 'Docker'],
        CGPA: 9.1
      })
    });
    const data2 = await res2.json();
    const pass2 = res2.status === 200 &&
                  data2.data?.studentProfile?.fullName === 'Student One Updated' &&
                  data2.data?.studentProfile?.CGPA === 9.1 &&
                  data2.data?.studentProfile?.skills.includes('Docker');
    record(2, 'Student updates valid profile', pass2, `HTTP ${res2.status}, CGPA=${data2.data?.studentProfile?.CGPA}`);

    // TEST 3: Invalid CGPA is rejected
    const res3_high = await fetch(`${baseUrl}/api/v1/students/me`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${student1Token}`
      },
      body: JSON.stringify({ CGPA: 11.5 })
    });
    const res3_neg = await fetch(`${baseUrl}/api/v1/students/me`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${student1Token}`
      },
      body: JSON.stringify({ CGPA: -1.0 })
    });
    const pass3 = res3_high.status === 400 && res3_neg.status === 400;
    record(3, 'Invalid CGPA is rejected', pass3, `High: HTTP ${res3_high.status}, Neg: HTTP ${res3_neg.status}`);

    // TEST 4: Negative backlogs are rejected
    const res4 = await fetch(`${baseUrl}/api/v1/students/me`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${student1Token}`
      },
      body: JSON.stringify({ backlogs: -2 })
    });
    const pass4 = res4.status === 400;
    record(4, 'Negative backlogs are rejected', pass4, `HTTP ${res4.status}`);

    // TEST 5: Student cannot change role or account status
    const res5 = await fetch(`${baseUrl}/api/v1/students/me`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${student1Token}`
      },
      body: JSON.stringify({
        role: 'admin',
        isActive: false
      })
    });
    const data5 = await res5.json();
    const student1FromDb = await User.findById(student1._id);
    const pass5 = res5.status === 200 &&
                  data5.data?.role === 'student' &&
                  data5.data?.isActive === true &&
                  student1FromDb.role === 'student' &&
                  student1FromDb.isActive === true;
    record(5, 'Student cannot change role or account status', pass5, `Role in DB: ${student1FromDb.role}`);

    // TEST 6: Duplicate roll number is rejected
    // Student 2 tries to take Student 1's roll number
    const res6 = await fetch(`${baseUrl}/api/v1/students/me`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${student2Token}`
      },
      body: JSON.stringify({ rollNumber: `ROLL-001-${TEST_IDENTIFIER}` })
    });
    const pass6 = res6.status === 400;
    record(6, 'Duplicate roll number is rejected', pass6, `HTTP ${res6.status}`);

    // TEST 7: Student cannot access another student's private profile
    const res7 = await fetch(`${baseUrl}/api/v1/students/${student2._id}`, {
      headers: { 'Authorization': `Bearer ${student1Token}` }
    });
    const pass7 = res7.status === 403;
    record(7, 'Student cannot access another student’s private profile', pass7, `HTTP ${res7.status}`);

    // TEST 8: Admin can view the student directory
    const res8 = await fetch(`${baseUrl}/api/v1/students?search=${TEST_IDENTIFIER}&page=1&limit=10`, {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const data8 = await res8.json();
    const pass8 = res8.status === 200 &&
                  data8.pagination?.total >= 2 &&
                  Array.isArray(data8.data) &&
                  data8.data.every(s => s.role === 'student' && s.password === undefined);
    record(8, 'Admin can view the student directory', pass8, `HTTP ${res8.status}, total=${data8.pagination?.total}`);

    // =========================================================
    // SECTION 2: ELIGIBILITY ENGINE (TESTS 9 - 15)
    // =========================================================

    // TEST 9: Eligible student passes all checks
    const res9 = await fetch(`${baseUrl}/api/v1/students/me/eligibility/${eligibleDrive._id}`, {
      headers: { 'Authorization': `Bearer ${student1Token}` }
    });
    const data9 = await res9.json();
    const pass9 = res9.status === 200 &&
                  data9.data?.eligible === true &&
                  data9.data?.reasons.length === 0 &&
                  data9.data?.matchedSkills.length >= 2;
    record(9, 'Eligible student passes all checks', pass9, `Eligible=${data9.data?.eligible}`);

    // TEST 10: Incorrect department makes student ineligible
    const res10 = await fetch(`${baseUrl}/api/v1/students/me/eligibility/${mechDrive._id}`, {
      headers: { 'Authorization': `Bearer ${student1Token}` }
    });
    const data10 = await res10.json();
    const pass10 = res10.status === 200 &&
                   data10.data?.eligible === false &&
                   data10.data?.reasons.some(r => r.toLowerCase().includes('department'));
    record(10, 'Incorrect department makes student ineligible', pass10, `Eligible=${data10.data?.eligible}`);

    // TEST 11: Insufficient CGPA makes student ineligible
    const res11 = await fetch(`${baseUrl}/api/v1/students/me/eligibility/${highCgpaDrive._id}`, {
      headers: { 'Authorization': `Bearer ${student1Token}` }
    });
    const data11 = await res11.json();
    const pass11 = res11.status === 200 &&
                   data11.data?.eligible === false &&
                   data11.data?.reasons.some(r => r.toLowerCase().includes('cgpa'));
    record(11, 'Insufficient CGPA makes student ineligible', pass11, `Eligible=${data11.data?.eligible}`);

    // TEST 12: Excessive backlogs make student ineligible
    // Student 2 has 1 backlog, drive permits 0
    const res12 = await fetch(`${baseUrl}/api/v1/students/me/eligibility/${eligibleDrive._id}`, {
      headers: { 'Authorization': `Bearer ${student2Token}` }
    });
    const data12 = await res12.json();
    const pass12 = res12.status === 200 &&
                   data12.data?.eligible === false &&
                   data12.data?.reasons.some(r => r.toLowerCase().includes('backlog'));
    record(12, 'Excessive backlogs make student ineligible', pass12, `Eligible=${data12.data?.eligible}`);

    // TEST 13: Missing required skills are reported
    const res13 = await fetch(`${baseUrl}/api/v1/students/me/eligibility/${missingSkillsDrive._id}`, {
      headers: { 'Authorization': `Bearer ${student1Token}` }
    });
    const data13 = await res13.json();
    const pass13 = res13.status === 200 &&
                   data13.data?.eligible === false &&
                   data13.data?.missingSkills.includes('Go') &&
                   data13.data?.missingSkills.includes('Kubernetes');
    record(13, 'Missing required skills are reported', pass13, `Missing=${data13.data?.missingSkills?.join(', ')}`);

    // TEST 14: Inactive or expired drives are rejected
    const res14_draft = await fetch(`${baseUrl}/api/v1/students/me/eligibility/${draftDrive._id}`, {
      headers: { 'Authorization': `Bearer ${student1Token}` }
    });
    const data14_draft = await res14_draft.json();

    const res14_expired = await fetch(`${baseUrl}/api/v1/students/me/eligibility/${expiredDrive._id}`, {
      headers: { 'Authorization': `Bearer ${student1Token}` }
    });
    const data14_expired = await res14_expired.json();

    const pass14 = data14_draft.data?.eligible === false &&
                   data14_expired.data?.eligible === false;
    record(14, 'Inactive or expired drives are rejected', pass14, `Draft eligible=${data14_draft.data?.eligible}, Expired eligible=${data14_expired.data?.eligible}`);

    // TEST 15: Missing student profile fields are handled safely
    const res15 = await fetch(`${baseUrl}/api/v1/students/me/eligibility/${eligibleDrive._id}`, {
      headers: { 'Authorization': `Bearer ${student3Token}` }
    });
    const data15 = await res15.json();
    const pass15 = res15.status === 200 &&
                   data15.data?.eligible === false &&
                   data15.data?.reasons.length > 0;
    record(15, 'Missing student profile fields are handled safely', pass15, `Empty profile handled safely: HTTP ${res15.status}`);

    // =========================================================
    // SECTION 3: APPLICATION WORKFLOW (TESTS 16 - 27)
    // =========================================================

    // TEST 16: Eligible student can apply
    const res16 = await fetch(`${baseUrl}/api/v1/applications/${eligibleDrive._id}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${student1Token}`
      },
      body: JSON.stringify({ remarks: 'Eager to contribute.' })
    });
    const data16 = await res16.json();
    student1ApplicationId = data16.data?._id;
    const pass16 = res16.status === 201 &&
                   data16.data?.applicationStatus === 'applied' &&
                   data16.data?.resumeUrl === 'https://example.com/resumes/student1.pdf';
    record(16, 'Eligible student can apply', pass16, `HTTP ${res16.status}, AppID=${student1ApplicationId}`);

    // TEST 17: Ineligible student cannot apply
    const res17 = await fetch(`${baseUrl}/api/v1/applications/${eligibleDrive._id}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${student2Token}`
      }
    });
    const pass17 = res17.status === 400;
    record(17, 'Ineligible student cannot apply', pass17, `HTTP ${res17.status}`);

    // TEST 18: Student cannot apply twice to the same drive
    const res18 = await fetch(`${baseUrl}/api/v1/applications/${eligibleDrive._id}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${student1Token}`
      }
    });
    const pass18 = res18.status === 409;
    record(18, 'Student cannot apply twice to the same drive', pass18, `HTTP ${res18.status}`);

    // TEST 19: Student cannot apply after the deadline
    const res19 = await fetch(`${baseUrl}/api/v1/applications/${expiredDrive._id}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${student1Token}`
      }
    });
    const pass19 = res19.status === 400;
    record(19, 'Student cannot apply after the deadline', pass19, `HTTP ${res19.status}`);

    // TEST 20: Student cannot apply to a closed drive
    const res20 = await fetch(`${baseUrl}/api/v1/applications/${closedDrive._id}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${student1Token}`
      }
    });
    const pass20 = res20.status === 400;
    record(20, 'Student cannot apply to a closed drive', pass20, `HTTP ${res20.status}`);

    // TEST 21: Student can retrieve their own applications
    const res21 = await fetch(`${baseUrl}/api/v1/applications/me`, {
      headers: { 'Authorization': `Bearer ${student1Token}` }
    });
    const data21 = await res21.json();
    const pass21 = res21.status === 200 &&
                   Array.isArray(data21.data) &&
                   data21.data.some(app => app._id === student1ApplicationId);
    record(21, 'Student can retrieve their own applications', pass21, `HTTP ${res21.status}, Count=${data21.data?.length}`);

    // TEST 22: Student cannot view another student's application
    const res22 = await fetch(`${baseUrl}/api/v1/applications/${student1ApplicationId}`, {
      headers: { 'Authorization': `Bearer ${student2Token}` }
    });
    const pass22 = res22.status === 403;
    record(22, 'Student cannot view another student’s application', pass22, `HTTP ${res22.status}`);

    // TEST 23: Verified owning recruiter can view applicants
    const res23 = await fetch(`${baseUrl}/api/v1/drives/${eligibleDrive._id}/applications`, {
      headers: { 'Authorization': `Bearer ${recruiter1Token}` }
    });
    const data23 = await res23.json();
    const pass23 = res23.status === 200 &&
                   data23.data.some(app => app._id === student1ApplicationId);
    record(23, 'Verified owning recruiter can view applicants', pass23, `HTTP ${res23.status}, Applicants=${data23.data?.length}`);

    // TEST 24: Recruiter cannot view another company's applicants
    const res24 = await fetch(`${baseUrl}/api/v1/drives/${eligibleDrive._id}/applications`, {
      headers: { 'Authorization': `Bearer ${recruiter2Token}` }
    });
    const pass24 = res24.status === 403;
    record(24, 'Recruiter cannot view another company’s applicants', pass24, `HTTP ${res24.status}`);

    // TEST 25: Unauthorized users cannot update application status
    const res25_student = await fetch(`${baseUrl}/api/v1/applications/${student1ApplicationId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${student1Token}`
      },
      body: JSON.stringify({ status: 'shortlisted' })
    });
    const res25_recruiter2 = await fetch(`${baseUrl}/api/v1/applications/${student1ApplicationId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter2Token}`
      },
      body: JSON.stringify({ status: 'shortlisted' })
    });
    const pass25 = res25_student.status === 403 && res25_recruiter2.status === 403;
    record(25, 'Unauthorized users cannot update application status', pass25, `Student: HTTP ${res25_student.status}, Other Recruiter: HTTP ${res25_recruiter2.status}`);

    // TEST 26: Valid status updates work (applied -> under_review -> shortlisted -> selected)
    const res26_review = await fetch(`${baseUrl}/api/v1/applications/${student1ApplicationId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({ status: 'under_review', remarks: 'Screening profile' })
    });
    const data26_review = await res26_review.json();

    // Direct under_review -> selected must be rejected by backend
    const res26_invalidDirectSelect = await fetch(`${baseUrl}/api/v1/applications/${student1ApplicationId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({ status: 'selected', remarks: 'Attempt skip shortlist' })
    });

    const res26_shortlist = await fetch(`${baseUrl}/api/v1/applications/${student1ApplicationId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({ status: 'shortlisted', remarks: 'Strong portfolio' })
    });
    const data26_shortlist = await res26_shortlist.json();

    const res26_select = await fetch(`${baseUrl}/api/v1/applications/${student1ApplicationId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({ status: 'selected', remarks: 'Offer released' })
    });
    const data26_select = await res26_select.json();

    const pass26 = res26_review.status === 200 &&
                   data26_review.data?.applicationStatus === 'under_review' &&
                   res26_invalidDirectSelect.status === 400 &&
                   res26_shortlist.status === 200 &&
                   data26_shortlist.data?.applicationStatus === 'shortlisted' &&
                   res26_select.status === 200 &&
                   data26_select.data?.applicationStatus === 'selected';
    record(26, 'Valid status updates work (applied -> under_review -> shortlisted -> selected; direct under_review -> selected rejected)', pass26, `Review: HTTP ${res26_review.status}, InvalidDirectSelect: HTTP ${res26_invalidDirectSelect.status}, Shortlisted: HTTP ${res26_shortlist.status}, Selected: HTTP ${res26_select.status}`);

    // TEST 27: Invalid status transitions are rejected
    // 1. Transitioning backwards from 'selected' to 'applied' (selected is terminal)
    const res27_back = await fetch(`${baseUrl}/api/v1/applications/${student1ApplicationId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({ status: 'applied' })
    });

    // 2. Transitioning to the exact same status ('selected' -> 'selected')
    const res27_same = await fetch(`${baseUrl}/api/v1/applications/${student1ApplicationId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({ status: 'selected' })
    });

    const pass27 = res27_back.status === 400 && res27_same.status === 400;
    record(27, 'Invalid status transitions are rejected', pass27, `Terminal->Applied: HTTP ${res27_back.status}, Same Status: HTTP ${res27_same.status}`);

    // =========================================================
    // SECTION 4: COMPANY VERIFICATION GUARDS ON APPLICATIONS (TESTS 28 - 29)
    // =========================================================
    const pendingRecruiter = await User.create({
      email: testEmails[6],
      password: 'Password123!',
      role: 'recruiter',
      isActive: true,
      isEmailVerified: true
    });
    const rejectedRecruiter = await User.create({
      email: testEmails[7],
      password: 'Password123!',
      role: 'recruiter',
      isActive: true,
      isEmailVerified: true
    });
    const pendingCompany = await Company.create({
      companyName: `Pending Co ${TEST_IDENTIFIER}`,
      recruiter: pendingRecruiter._id,
      verificationStatus: 'pending',
      industry: 'Technology'
    });
    const rejectedCompany = await Company.create({
      companyName: `Rejected Co ${TEST_IDENTIFIER}`,
      recruiter: rejectedRecruiter._id,
      verificationStatus: 'rejected',
      rejectionReason: 'Incomplete verification',
      industry: 'Technology'
    });

    const pendingCoDrive = await PlacementDrive.create({
      company: pendingCompany._id,
      jobTitle: `Pending Co Drive - ${TEST_IDENTIFIER}`,
      jobDescription: 'Approved active drive on unverified pending company',
      eligibleDepartments: ['Information Technology', 'Computer Science & Engineering'],
      minimumCGPA: 7.0,
      maximumBacklogs: 0,
      requiredSkills: ['React'],
      package: '10 LPA',
      jobLocation: 'Pune',
      applicationDeadline: futureDeadline,
      status: 'active',
      approvalStatus: 'approved',
      createdBy: pendingRecruiter._id
    });
    const rejectedCoDrive = await PlacementDrive.create({
      company: rejectedCompany._id,
      jobTitle: `Rejected Co Drive - ${TEST_IDENTIFIER}`,
      jobDescription: 'Approved active drive on rejected company',
      eligibleDepartments: ['Information Technology', 'Computer Science & Engineering'],
      minimumCGPA: 7.0,
      maximumBacklogs: 0,
      requiredSkills: ['React'],
      package: '10 LPA',
      jobLocation: 'Pune',
      applicationDeadline: futureDeadline,
      status: 'active',
      approvalStatus: 'approved',
      createdBy: rejectedRecruiter._id
    });
    const orphanCoDrive = await PlacementDrive.create({
      company: new mongoose.Types.ObjectId(),
      jobTitle: `Orphan Co Drive - ${TEST_IDENTIFIER}`,
      jobDescription: 'Drive referencing missing company document',
      eligibleDepartments: ['Information Technology', 'Computer Science & Engineering'],
      minimumCGPA: 7.0,
      maximumBacklogs: 0,
      requiredSkills: ['React'],
      package: '10 LPA',
      jobLocation: 'Pune',
      applicationDeadline: futureDeadline,
      status: 'active',
      approvalStatus: 'approved',
      createdBy: recruiter1._id
    });

    // TEST 28: Pending, rejected, and missing company drives reject applications safely
    const res28_pending = await fetch(`${baseUrl}/api/v1/applications/${pendingCoDrive._id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${student1Token}` }
    });
    const res28_rejected = await fetch(`${baseUrl}/api/v1/applications/${rejectedCoDrive._id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${student1Token}` }
    });
    const res28_orphan = await fetch(`${baseUrl}/api/v1/applications/${orphanCoDrive._id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${student1Token}` }
    });
    const pass28 = res28_pending.status === 403 && res28_rejected.status === 403 && res28_orphan.status === 400;
    record(
      28,
      'Applications blocked for pending, rejected, and missing company associations',
      pass28,
      `Pending=${res28_pending.status}, Rejected=${res28_rejected.status}, Missing=${res28_orphan.status}`
    );

    // TEST 29: Revoking & re-verifying company toggles drive visibility/eligibility while preserving drives and apps
    // Reject previously verified company1 -> existing eligibleDrive remains approved/active & student1 app stays intact,
    // but drives API hides it and student4 cannot apply until re-verified
    const revokeRes = await fetch(`${baseUrl}/api/v1/companies/${company1._id}/verification`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken}` },
      body: JSON.stringify({ verificationStatus: 'rejected', rejectionReason: 'Audit review hold' })
    });
    const listWhileRevoked = await (await fetch(`${baseUrl}/api/v1/drives?limit=50`, {
      headers: { 'Authorization': `Bearer ${student4Token}` }
    })).json();
    const hiddenWhileRevoked = !(listWhileRevoked.data || []).some(d => String(d._id) === String(eligibleDrive._id));
    const applyWhileRevoked = await fetch(`${baseUrl}/api/v1/applications/${eligibleDrive._id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${student4Token}` }
    });
    const drivePreserved = await PlacementDrive.findById(eligibleDrive._id);
    const appPreserved = await Application.findById(student1ApplicationId);

    // Also test pending state blocks new apps & preserves drives
    await fetch(`${baseUrl}/api/v1/companies/${company1._id}/verification`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken}` },
      body: JSON.stringify({ verificationStatus: 'pending' })
    });
    const applyWhilePending = await fetch(`${baseUrl}/api/v1/applications/${eligibleDrive._id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${student4Token}` }
    });

    // Re-verify company1 -> previously approved active drive becomes visible and eligible again
    const reverifyRes = await fetch(`${baseUrl}/api/v1/companies/${company1._id}/verification`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken}` },
      body: JSON.stringify({ verificationStatus: 'verified' })
    });
    const listAfterReverify = await (await fetch(`${baseUrl}/api/v1/drives?limit=50`, {
      headers: { 'Authorization': `Bearer ${student4Token}` }
    })).json();
    const visibleAfterReverify = (listAfterReverify.data || []).some(d => String(d._id) === String(eligibleDrive._id));
    const applyAfterReverify = await fetch(`${baseUrl}/api/v1/applications/${eligibleDrive._id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${student4Token}` }
    });
    const dupAfterReverify = await fetch(`${baseUrl}/api/v1/applications/${eligibleDrive._id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${student1Token}` }
    });
    const ineligAfterReverify = await fetch(`${baseUrl}/api/v1/applications/${eligibleDrive._id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${student2Token}` }
    });

    const pass29 =
      revokeRes.status === 200 &&
      hiddenWhileRevoked &&
      applyWhileRevoked.status === 403 &&
      drivePreserved?.status === 'active' &&
      drivePreserved?.approvalStatus === 'approved' &&
      Boolean(appPreserved) &&
      applyWhilePending.status === 403 &&
      reverifyRes.status === 200 &&
      visibleAfterReverify &&
      applyAfterReverify.status === 201 &&
      dupAfterReverify.status === 409 &&
      ineligAfterReverify.status === 400;

    record(
      29,
      'Re-verifying company restores visibility & applications without altering preserved drives/apps',
      pass29,
      `RevokedApply=${applyWhileRevoked.status}, PendingApply=${applyWhilePending.status}, ReverifiedApply=${applyAfterReverify.status}, Dup=${dupAfterReverify.status}, Inelig=${ineligAfterReverify.status}`
    );

    // TEST 30: GET /students/me/eligibility/:driveId enforces company verification status consistently
    const eligPendingRes = await (await fetch(`${baseUrl}/api/v1/students/me/eligibility/${pendingCoDrive._id}`, {
      headers: { 'Authorization': `Bearer ${student1Token}` }
    })).json();
    const eligRejectedRes = await (await fetch(`${baseUrl}/api/v1/students/me/eligibility/${rejectedCoDrive._id}`, {
      headers: { 'Authorization': `Bearer ${student1Token}` }
    })).json();
    const eligOrphanRes = await (await fetch(`${baseUrl}/api/v1/students/me/eligibility/${orphanCoDrive._id}`, {
      headers: { 'Authorization': `Bearer ${student1Token}` }
    })).json();
    const eligVerifiedRes = await (await fetch(`${baseUrl}/api/v1/students/me/eligibility/${eligibleDrive._id}`, {
      headers: { 'Authorization': `Bearer ${student1Token}` }
    })).json();

    const pass30 =
      eligPendingRes.data?.eligible === false &&
      (eligPendingRes.data?.reasons || []).some(r => /pending/i.test(r)) &&
      eligRejectedRes.data?.eligible === false &&
      (eligRejectedRes.data?.reasons || []).some(r => /rejected/i.test(r)) &&
      eligOrphanRes.data?.eligible === false &&
      (eligOrphanRes.data?.reasons || []).some(r => /missing/i.test(r)) &&
      eligVerifiedRes.data?.eligible === true &&
      (eligVerifiedRes.data?.reasons || []).length === 0;

    record(
      30,
      'Eligibility endpoint rejects pending, rejected, and missing companies consistently',
      pass30,
      `Pending=${eligPendingRes.data?.eligible}, Rejected=${eligRejectedRes.data?.eligible}, Missing=${eligOrphanRes.data?.eligible}, Verified=${eligVerifiedRes.data?.eligible}`
    );

    console.log('\n====================================================');
    const totalPassed = results.filter(r => r.passed).length;
    console.log(`TOTAL RESULT: ${totalPassed} / ${results.length} TESTS PASSED`);
    console.log('====================================================\n');

    if (totalPassed !== results.length) {
      process.exitCode = 1;
    }
  } finally {
    console.log('Cleaning up all test records from database...');
    const createdDriveIds = await PlacementDrive.find({ jobTitle: new RegExp(TEST_IDENTIFIER, 'i') }).distinct('_id');
    const allTestUserDocs = await User.find({ email: { $in: testEmails } }).select('_id');
    const testUserIds = allTestUserDocs.map(u => u._id);

    const delApps = await Application.deleteMany({
      $or: [
        { placementDrive: { $in: createdDriveIds } },
        { student: { $in: testUserIds } }
      ]
    });
    const delDrives = await PlacementDrive.deleteMany({ _id: { $in: createdDriveIds } });
    const delCompanies = await Company.deleteMany({ companyName: new RegExp(TEST_IDENTIFIER, 'i') });
    await Notification.deleteMany({ $or: [{ recipient: { $in: testUserIds } }, { actor: { $in: testUserIds } }] });
    const delUsers = await User.deleteMany({ _id: { $in: testUserIds } });

    console.log(`Cleaned up: ${delApps.deletedCount} applications, ${delDrives.deletedCount} drives, ${delCompanies.deletedCount} companies, ${delUsers.deletedCount} users.`);

    server.close();
    process.exit(process.exitCode || 0);
  }
}

runStudentApplicationTestSuite().catch(err => {
  console.error('Test Suite encountered fatal error:', err);
  process.exit(1);
});
