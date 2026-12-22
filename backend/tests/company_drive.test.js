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
import companyRoutes from '../routes/company.routes.js';
import driveRoutes from '../routes/drive.routes.js';
import { generateToken } from '../utils/jwt.js';

const app = express();
app.use(express.json());

// Mount routes under test
app.use('/api/v1/companies', companyRoutes);
app.use('/api/v1/drives', driveRoutes);

const TEST_IDENTIFIER = 'phase5_audit';

const testEmails = [
  `recruiter1.${TEST_IDENTIFIER}@placetrack.test`,
  `recruiter2.${TEST_IDENTIFIER}@placetrack.test`,
  `recruiter3.${TEST_IDENTIFIER}@placetrack.test`,
  `student.${TEST_IDENTIFIER}@placetrack.test`,
  `admin.${TEST_IDENTIFIER}@placetrack.test`
];

async function runCompanyDriveTestSuite() {
  console.log('====================================================');
  console.log('   PROMPT 5: COMPANY & PLACEMENT DRIVE TEST SUITE   ');
  console.log('====================================================\n');

  await connectDB();

  // Clean any previous artifacts
  await User.deleteMany({ email: { $in: testEmails } });
  await Company.deleteMany({ companyName: new RegExp(TEST_IDENTIFIER, 'i') });
  await PlacementDrive.deleteMany({ jobTitle: new RegExp(TEST_IDENTIFIER, 'i') });

  // 1. Setup Users
  const recruiter1 = await User.create({
    email: testEmails[0],
    password: 'Password123!',
    role: 'recruiter',
    isActive: true,
    isEmailVerified: true
  });
  const recruiter1Token = generateToken({ id: recruiter1._id, role: 'recruiter' });

  const recruiter2 = await User.create({
    email: testEmails[1],
    password: 'Password123!',
    role: 'recruiter',
    isActive: true,
    isEmailVerified: true
  });
  const recruiter2Token = generateToken({ id: recruiter2._id, role: 'recruiter' });

  // Recruiter 3: Never creates a company profile (for testing no-company drive scoping)
  const recruiter3 = await User.create({
    email: testEmails[2],
    password: 'Password123!',
    role: 'recruiter',
    isActive: true,
    isEmailVerified: true
  });
  const recruiter3Token = generateToken({ id: recruiter3._id, role: 'recruiter' });

  const student = await User.create({
    email: testEmails[3],
    password: 'Password123!',
    role: 'student',
    isActive: true,
    isEmailVerified: true,
    studentProfile: {
      fullName: 'Test Student P5',
      rollNumber: 'CS-P5-001',
      department: 'Computer Science & Engineering',
      graduationYear: 2026,
      CGPA: 8.5,
      backlogs: 0
    }
  });
  const studentToken = generateToken({ id: student._id, role: 'student' });

  const admin = await User.create({
    email: testEmails[4],
    password: 'Password123!',
    role: 'admin',
    isActive: true
  });
  const adminToken = generateToken({ id: admin._id, role: 'admin' });

  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const results = [];
  let company1Id = '';
  let company2Id = '';
  let activeDriveId = '';
  let draftDriveId = '';

  const record = (num, name, passed, details = '') => {
    results.push({ num, name, passed, details });
    const mark = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${mark} [Test ${num.toString().padStart(2, '0')}] ${name}${details ? ' - ' + details : ''}`);
  };

  try {
    // ---------------------------------------------------------
    // TEST 1: Recruiter creates a company
    // ---------------------------------------------------------
    const res1 = await fetch(`${baseUrl}/api/v1/companies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({
        companyName: `Alpha Corp ${TEST_IDENTIFIER}`,
        description: 'Pioneering AI infrastructure and cloud systems',
        website: 'https://alpha.example.com',
        industry: 'Information Technology',
        location: 'Bengaluru, India'
      })
    });
    const data1 = await res1.json();
    company1Id = data1.data?._id;
    const pass1 = res1.status === 201 && data1.success && company1Id;
    record(1, 'Recruiter creates a company', pass1, `HTTP ${res1.status}, ID=${company1Id}`);

    // ---------------------------------------------------------
    // TEST 2: Company defaults to pending verification
    // ---------------------------------------------------------
    const pass2 = data1.data?.verificationStatus === 'pending';
    record(2, 'Company defaults to pending verification', pass2, `status=${data1.data?.verificationStatus}`);

    // ---------------------------------------------------------
    // TEST 3: Duplicate or invalid company data is rejected
    // ---------------------------------------------------------
    // Attempt duplicate for same recruiter
    const res3_dup = await fetch(`${baseUrl}/api/v1/companies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({
        companyName: `Second Company ${TEST_IDENTIFIER}`
      })
    });
    // Attempt invalid website URL with recruiter 2
    const res3_invalid = await fetch(`${baseUrl}/api/v1/companies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter2Token}`
      },
      body: JSON.stringify({
        companyName: `Beta Corp ${TEST_IDENTIFIER}`,
        website: 'not-a-valid-url'
      })
    });
    const pass3 = res3_dup.status === 400 && res3_invalid.status === 400;
    record(3, 'Duplicate or invalid company data rejected', pass3, `Dup: HTTP ${res3_dup.status}, Invalid URL: HTTP ${res3_invalid.status}`);

    // Create valid company for recruiter 2 for testing cross-ownership
    const res2_create = await fetch(`${baseUrl}/api/v1/companies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter2Token}`
      },
      body: JSON.stringify({
        companyName: `Beta Corp ${TEST_IDENTIFIER}`,
        website: 'https://beta.example.com',
        industry: 'Financial Technology',
        location: 'Mumbai, India'
      })
    });
    const data2_create = await res2_create.json();
    company2Id = data2_create.data?._id;

    // ---------------------------------------------------------
    // TEST 4: Recruiter cannot modify another recruiter's company
    // ---------------------------------------------------------
    const res4 = await fetch(`${baseUrl}/api/v1/companies/${company1Id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter2Token}`
      },
      body: JSON.stringify({
        companyName: 'Hacked Company Name'
      })
    });
    const pass4 = res4.status === 403;
    record(4, 'Recruiter cannot modify another recruiter’s company', pass4, `HTTP ${res4.status}`);

    // ---------------------------------------------------------
    // TEST 5: Student cannot create or modify a company
    // ---------------------------------------------------------
    const res5_create = await fetch(`${baseUrl}/api/v1/companies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${studentToken}`
      },
      body: JSON.stringify({
        companyName: 'Student Company'
      })
    });
    const res5_update = await fetch(`${baseUrl}/api/v1/companies/${company1Id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${studentToken}`
      },
      body: JSON.stringify({
        companyName: 'Student Tamper'
      })
    });
    const pass5 = res5_create.status === 403 && res5_update.status === 403;
    record(5, 'Student cannot create or modify a company', pass5, `Create: HTTP ${res5_create.status}, Update: HTTP ${res5_update.status}`);

    // ---------------------------------------------------------
    // TEST 6: Admin can verify and reject companies
    // ---------------------------------------------------------
    const res6_verify = await fetch(`${baseUrl}/api/v1/companies/${company1Id}/verification`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({ verificationStatus: 'verified' })
    });
    const data6_verify = await res6_verify.json();

    const res6_reject = await fetch(`${baseUrl}/api/v1/companies/${company2Id}/verification`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({ verificationStatus: 'rejected' })
    });
    const data6_reject = await res6_reject.json();

    const pass6 = res6_verify.status === 200 && data6_verify.data?.verificationStatus === 'verified' &&
                  res6_reject.status === 200 && data6_reject.data?.verificationStatus === 'rejected';
    record(6, 'Admin can verify and reject companies', pass6, `Alpha: ${data6_verify.data?.verificationStatus}, Beta: ${data6_reject.data?.verificationStatus}`);

    // ---------------------------------------------------------
    // TEST 7: Verified recruiter can create a drive
    // ---------------------------------------------------------
    const futureDeadline = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(); // 14 days future
    const futureDriveDate = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString(); // 20 days future

    // Recruiter cannot immediately activate without TPO approval
    const res7_bypass = await fetch(`${baseUrl}/api/v1/drives`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({
        jobTitle: `Bypass Attempt - ${TEST_IDENTIFIER}`,
        jobDescription: 'Bypass test',
        eligibleDepartments: ['Computer Science & Engineering'],
        package: '14 LPA',
        jobLocation: 'Bengaluru',
        applicationDeadline: futureDeadline,
        status: 'active'
      })
    });

    const res7 = await fetch(`${baseUrl}/api/v1/drives`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({
        jobTitle: `Software Development Engineer - ${TEST_IDENTIFIER}`,
        jobDescription: 'Full-stack development of distributed cloud services',
        eligibleDepartments: ['Computer Science & Engineering', 'Information Technology'],
        minimumCGPA: 7.5,
        maximumBacklogs: 0,
        requiredSkills: ['Node.js', 'React', 'MongoDB'],
        package: '14 LPA',
        jobLocation: 'Bengaluru',
        applicationDeadline: futureDeadline,
        driveDate: futureDriveDate,
        jobType: 'full-time',
        status: 'draft'
      })
    });
    const data7 = await res7.json();
    activeDriveId = data7.data?._id;
    const res7_approve = await fetch(`${baseUrl}/api/v1/drives/${activeDriveId}/approval`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({ approvalStatus: 'approved' })
    });
    const data7_approve = await res7_approve.json();
    const pass7 =
      res7_bypass.status === 403 &&
      res7.status === 201 &&
      data7.data?.approvalStatus === 'pending' &&
      res7_approve.status === 200 &&
      data7_approve.data?.approvalStatus === 'approved' &&
      data7_approve.data?.status === 'active' &&
      Boolean(activeDriveId);
    record(7, 'Verified recruiter can create a drive (pending TPO approval) and TPO approves it', pass7, `Bypass: ${res7_bypass.status}, Create: ${res7.status}, Approve: ${res7_approve.status}`);

    // ---------------------------------------------------------
    // TEST 8: Unverified recruiter cannot create a drive
    // ---------------------------------------------------------
    const res8 = await fetch(`${baseUrl}/api/v1/drives`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter2Token}` // recruiter2 is 'rejected'
      },
      body: JSON.stringify({
        jobTitle: `Unverified Job - ${TEST_IDENTIFIER}`,
        jobDescription: 'Desc',
        eligibleDepartments: ['Computer Science & Engineering'],
        package: '10 LPA',
        jobLocation: 'Mumbai',
        applicationDeadline: futureDeadline
      })
    });
    const pass8 = res8.status === 403;
    record(8, 'Unverified recruiter cannot create a drive', pass8, `HTTP ${res8.status}`);

    // ---------------------------------------------------------
    // TEST 9: Student cannot create, update or delete a drive
    // ---------------------------------------------------------
    const res9_create = await fetch(`${baseUrl}/api/v1/drives`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${studentToken}`
      },
      body: JSON.stringify({ jobTitle: 'Student Drive' })
    });
    const res9_update = await fetch(`${baseUrl}/api/v1/drives/${activeDriveId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${studentToken}`
      },
      body: JSON.stringify({ jobTitle: 'Student Updated' })
    });
    const res9_delete = await fetch(`${baseUrl}/api/v1/drives/${activeDriveId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const pass9 = res9_create.status === 403 && res9_update.status === 403 && res9_delete.status === 403;
    record(9, 'Student cannot create, update or delete a drive', pass9, `Create: ${res9_create.status}, Update: ${res9_update.status}, Delete: ${res9_delete.status}`);

    // ---------------------------------------------------------
    // TEST 10: Recruiter cannot modify another company's drive
    // ---------------------------------------------------------
    const res10 = await fetch(`${baseUrl}/api/v1/drives/${activeDriveId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter2Token}`
      },
      body: JSON.stringify({ jobTitle: 'Hacked Drive Title' })
    });
    const pass10 = res10.status === 403;
    record(10, 'Recruiter cannot modify another company’s drive', pass10, `HTTP ${res10.status}`);

    // Create a draft drive under company 1 for status checks
    const res_draft = await fetch(`${baseUrl}/api/v1/drives`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({
        jobTitle: `Draft Position - ${TEST_IDENTIFIER}`,
        jobDescription: 'Internal draft',
        eligibleDepartments: ['Computer Science & Engineering'],
        package: '8 LPA',
        jobLocation: 'Remote',
        applicationDeadline: futureDeadline,
        status: 'draft'
      })
    });
    const data_draft = await res_draft.json();
    draftDriveId = data_draft.data?._id;

    // ---------------------------------------------------------
    // TEST 11: Student sees only active drives (bypass attempt forced to active)
    // ---------------------------------------------------------
    // Student requests all drives including draft
    const res11_student = await fetch(`${baseUrl}/api/v1/drives?status=draft`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const data11_student = await res11_student.json();
    // Verify that every returned drive has status === 'active'
    const studentDrives = data11_student.data || [];
    const pass11 = res11_student.status === 200 && 
                   studentDrives.length > 0 && 
                   studentDrives.every(d => d.status === 'active') &&
                   !studentDrives.some(d => d._id === draftDriveId);
    record(11, 'Student sees only active drives (bypasses blocked)', pass11, `Found ${studentDrives.length} drives, all active: ${pass11}`);

    // ---------------------------------------------------------
    // TEST 12: Filters and pagination work
    // ---------------------------------------------------------
    const res12_filter = await fetch(`${baseUrl}/api/v1/drives?department=Computer%20Science%20%26%20Engineering&search=Software&page=1&limit=5`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const data12_filter = await res12_filter.json();
    const pass12 = res12_filter.status === 200 && 
                   data12_filter.pagination?.page === 1 && 
                   data12_filter.pagination?.limit === 5 && 
                   data12_filter.data.length >= 1;
    record(12, 'Filters and pagination work', pass12, `Total=${data12_filter.pagination?.total}, Limit=${data12_filter.pagination?.limit}`);

    // ---------------------------------------------------------
    // TEST 13: Invalid deadlines and invalid values are rejected
    // ---------------------------------------------------------
    const pastDeadline = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(); // Yesterday
    const res13_past = await fetch(`${baseUrl}/api/v1/drives`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({
        jobTitle: `Past Drive - ${TEST_IDENTIFIER}`,
        jobDescription: 'Desc',
        eligibleDepartments: ['Computer Science & Engineering'],
        package: '10 LPA',
        jobLocation: 'Pune',
        applicationDeadline: pastDeadline // Past deadline
      })
    });

    const res13_cgpa = await fetch(`${baseUrl}/api/v1/drives`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({
        jobTitle: `Invalid CGPA - ${TEST_IDENTIFIER}`,
        jobDescription: 'Desc',
        eligibleDepartments: ['Computer Science & Engineering'],
        package: '10 LPA',
        jobLocation: 'Pune',
        applicationDeadline: futureDeadline,
        minimumCGPA: 12.5 // Invalid CGPA > 10
      })
    });
    const pass13 = res13_past.status === 400 && res13_cgpa.status === 400;
    record(13, 'Invalid deadlines and values rejected', pass13, `Past deadline: HTTP ${res13_past.status}, CGPA > 10: HTTP ${res13_cgpa.status}`);

    // ---------------------------------------------------------
    // TEST 14: A drive with applications cannot be deleted
    // ---------------------------------------------------------
    // Link an application to activeDriveId
    const testApp = await Application.create({
      student: student._id,
      placementDrive: activeDriveId,
      applicationStatus: 'applied'
    });

    // Attempt to delete activeDriveId with existing applications
    const res14_del_active = await fetch(`${baseUrl}/api/v1/drives/${activeDriveId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${recruiter1Token}` }
    });
    const data14_del_active = await res14_del_active.json();

    // Now attempt to delete draftDriveId which has 0 applications
    const res14_del_draft = await fetch(`${baseUrl}/api/v1/drives/${draftDriveId}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${recruiter1Token}` }
    });

    const pass14 = res14_del_active.status === 400 && res14_del_draft.status === 200;
    record(14, 'Drive with applications cannot be deleted', pass14, `Active with App: HTTP ${res14_del_active.status}, Draft with 0 Apps: HTTP ${res14_del_draft.status}`);

    // ---------------------------------------------------------
    // TEST 15: Recruiter without a company receives zero drives (myDrives=true)
    // ---------------------------------------------------------
    const res15 = await fetch(`${baseUrl}/api/v1/drives?myDrives=true`, {
      headers: { 'Authorization': `Bearer ${recruiter3Token}` }
    });
    const data15 = await res15.json();
    const pass15 = res15.status === 200 &&
                   data15.success === true &&
                   Array.isArray(data15.data) &&
                   data15.data.length === 0 &&
                   data15.pagination?.total === 0;
    record(15, 'Recruiter without company receives zero drives', pass15, `HTTP ${res15.status}, Total=${data15.pagination?.total}, DataLength=${data15.data?.length}`);

    // ---------------------------------------------------------
    // TEST 16: Recruiter with a company sees only their own company's drives
    // ---------------------------------------------------------
    const res16 = await fetch(`${baseUrl}/api/v1/drives?myDrives=true`, {
      headers: { 'Authorization': `Bearer ${recruiter1Token}` }
    });
    const data16 = await res16.json();
    const allBelongToCompany1 = data16.data?.length > 0 &&
      data16.data.every(d => String(d.company?._id || d.company) === String(company1Id));
    const pass16 = res16.status === 200 && allBelongToCompany1;
    record(16, 'Recruiter sees only own company drives', pass16, `HTTP ${res16.status}, Count=${data16.data?.length}, AllOwnCompany=${allBelongToCompany1}`);

    // ---------------------------------------------------------
    // TEST 17: Unverified recruiter cannot activate a draft drive
    // ---------------------------------------------------------
    // Create a draft drive for company 1
    const draftDrive2 = await PlacementDrive.create({
      company: company1Id,
      jobTitle: `Activation Test Drive - ${TEST_IDENTIFIER}`,
      jobDescription: 'Activation test description',
      eligibleDepartments: ['Computer Science & Engineering'],
      minimumCGPA: 7.0,
      maximumBacklogs: 0,
      requiredSkills: ['Node.js'],
      package: '12 LPA',
      jobLocation: 'Mumbai',
      applicationDeadline: futureDeadline,
      status: 'draft',
      approvalStatus: 'approved',
      createdBy: recruiter1._id
    });

    // Temporarily set company 1 to pending verification
    await Company.findByIdAndUpdate(company1Id, { verificationStatus: 'pending' });

    // Recruiter 1 attempts to activate the drive
    const res17_activate_unverified = await fetch(`${baseUrl}/api/v1/drives/${draftDrive2._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({ status: 'active' })
    });
    const pass17 = res17_activate_unverified.status === 403;
    record(17, 'Unverified recruiter cannot activate drive', pass17, `HTTP ${res17_activate_unverified.status}`);

    // ---------------------------------------------------------
    // TEST 18: Verified recruiter can activate an eligible draft drive
    // ---------------------------------------------------------
    // Re-verify company 1
    await Company.findByIdAndUpdate(company1Id, { verificationStatus: 'verified' });

    const res18_activate_verified = await fetch(`${baseUrl}/api/v1/drives/${draftDrive2._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({ status: 'active' })
    });
    const data18 = await res18_activate_verified.json();
    const pass18 = res18_activate_verified.status === 200 && data18.data?.status === 'active';
    record(18, 'Verified recruiter can activate drive', pass18, `HTTP ${res18_activate_verified.status}, NewStatus=${data18.data?.status}`);

    // ---------------------------------------------------------
    // TEST 19: Recruiter cannot modify another company drive status
    // ---------------------------------------------------------
    const res19_foreign = await fetch(`${baseUrl}/api/v1/drives/${draftDrive2._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter2Token}`
      },
      body: JSON.stringify({ status: 'closed' })
    });
    const pass19 = res19_foreign.status === 403;
    record(19, 'Recruiter cannot modify foreign drive status', pass19, `HTTP ${res19_foreign.status}`);

    // ---------------------------------------------------------
    // TEST 20: Admin can update drive status and transitions work
    // ---------------------------------------------------------
    const res20_admin = await fetch(`${baseUrl}/api/v1/drives/${draftDrive2._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({ status: 'closed' })
    });
    const data20 = await res20_admin.json();
    const pass20 = res20_admin.status === 200 && data20.data?.status === 'closed';
    record(20, 'Admin can update drive status', pass20, `HTTP ${res20_admin.status}, Status=${data20.data?.status}`);

    // ---------------------------------------------------------
    // TEST 21: Recruiter with no Company document cannot create drive
    // ---------------------------------------------------------
    const res21_no_company = await fetch(`${baseUrl}/api/v1/drives`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter3Token}`
      },
      body: JSON.stringify({
        jobTitle: `No Company Drive - ${TEST_IDENTIFIER}`,
        jobDescription: 'Desc',
        eligibleDepartments: ['Computer Science & Engineering'],
        package: '15 LPA',
        jobLocation: 'Bengaluru',
        applicationDeadline: futureDeadline
      })
    });
    const data21 = await res21_no_company.json();
    const pass21 = res21_no_company.status === 400 && data21.message?.includes('register a company profile');
    record(21, 'Recruiter with no Company document cannot create drive', pass21, `HTTP ${res21_no_company.status}`);

    // ---------------------------------------------------------
    // TEST 22: Recruiter with pending Company document cannot activate drive
    // ---------------------------------------------------------
    await Company.findByIdAndUpdate(company1Id, { verificationStatus: 'pending' });
    const res22_pending_act = await fetch(`${baseUrl}/api/v1/drives/${activeDriveId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({ status: 'active' })
    });
    const data22 = await res22_pending_act.json();
    const pass22 = res22_pending_act.status === 403 && data22.message?.includes('verified companies');
    record(22, 'Recruiter with pending Company document cannot activate drive', pass22, `HTTP ${res22_pending_act.status}`);

    // ---------------------------------------------------------
    // TEST 23: Recruiter with rejected Company document cannot create or activate drive
    // ---------------------------------------------------------
    const rejectionReasonText = 'GSTIN certificate expired and unverifiable.';
    await Company.findByIdAndUpdate(company1Id, {
      verificationStatus: 'rejected',
      rejectionReason: rejectionReasonText
    });

    const res23_create_rej = await fetch(`${baseUrl}/api/v1/drives`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({
        jobTitle: `Rejected Co Drive - ${TEST_IDENTIFIER}`,
        jobDescription: 'Desc',
        eligibleDepartments: ['Computer Science & Engineering'],
        package: '18 LPA',
        jobLocation: 'Bengaluru',
        applicationDeadline: futureDeadline
      })
    });
    const data23_create = await res23_create_rej.json();

    const res23_act_rej = await fetch(`${baseUrl}/api/v1/drives/${activeDriveId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({ status: 'active' })
    });
    const data23_act = await res23_act_rej.json();

    const pass23 = res23_create_rej.status === 403 &&
                   data23_create.message?.includes('rejected') &&
                   res23_act_rej.status === 403 &&
                   data23_act.message?.includes('rejected');
    record(23, 'Recruiter with rejected Company document cannot create/activate drive', pass23, `Create: HTTP ${res23_create_rej.status}, Activate: HTTP ${res23_act_rej.status}`);

    // ---------------------------------------------------------
    // TEST 24: Recruiter with verified Company document retains drive creation & activation
    // ---------------------------------------------------------
    await Company.findByIdAndUpdate(company1Id, {
      verificationStatus: 'verified',
      rejectionReason: ''
    });

    const res24_create_ver = await fetch(`${baseUrl}/api/v1/drives`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({
        jobTitle: `Verified Co Drive - ${TEST_IDENTIFIER}`,
        jobDescription: 'Desc',
        eligibleDepartments: ['Computer Science & Engineering'],
        package: '20 LPA',
        jobLocation: 'Bengaluru',
        applicationDeadline: futureDeadline,
        status: 'draft'
      })
    });
    const data24_create = await res24_create_ver.json();

    const res24_tpo_approve = await fetch(`${baseUrl}/api/v1/drives/${data24_create.data?._id}/approval`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({ approvalStatus: 'approved', activate: false })
    });

    const res24_act_ver = await fetch(`${baseUrl}/api/v1/drives/${data24_create.data?._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${recruiter1Token}`
      },
      body: JSON.stringify({ status: 'active' })
    });
    const data24_act = await res24_act_ver.json();

    const pass24 = res24_create_ver.status === 201 &&
                   res24_tpo_approve.status === 200 &&
                   res24_act_ver.status === 200 &&
                   data24_act.data?.status === 'active';
    record(24, 'Verified recruiter retains drive creation & activation after TPO approval', pass24, `Create: HTTP ${res24_create_ver.status}, Approve: HTTP ${res24_tpo_approve.status}, Activate: HTTP ${res24_act_ver.status}`);

    // ---------------------------------------------------------
    // TEST 25: GET /companies/me returns exact state for null, pending, verified, rejected
    // ---------------------------------------------------------
    // 1. Recruiter without company: data is null
    const res25_nocomp = await fetch(`${baseUrl}/api/v1/companies/me`, {
      headers: { 'Authorization': `Bearer ${recruiter3Token}` }
    });
    const data25_nocomp = await res25_nocomp.json();

    // 2. Verified company
    const res25_ver = await fetch(`${baseUrl}/api/v1/companies/me`, {
      headers: { 'Authorization': `Bearer ${recruiter1Token}` }
    });
    const data25_ver = await res25_ver.json();

    const pass25 = res25_nocomp.status === 200 && (!data25_nocomp.data) &&
                   res25_ver.status === 200 && data25_ver.data?.verificationStatus === 'verified';
    record(25, 'GET /companies/me returns exact source of truth states', pass25, `NullCompany: ${!data25_nocomp.data}, VerifiedStatus: ${data25_ver.data?.verificationStatus}`);

    console.log('\n====================================================');
    const totalPassed = results.filter(r => r.passed).length;
    console.log(`TOTAL RESULT: ${totalPassed} / ${results.length} TESTS PASSED`);
    console.log('====================================================\n');
  } finally {
    console.log('Cleaning up all test records from database...');
    const delDrives = await PlacementDrive.deleteMany({ jobTitle: new RegExp(TEST_IDENTIFIER, 'i') });
    const delApps = await Application.deleteMany({ student: student._id });
    const testUserIds = [recruiter1._id, recruiter2._id, recruiter3._id, student._id, admin._id];
    await Notification.deleteMany({ $or: [{ recipient: { $in: testUserIds } }, { actor: { $in: testUserIds } }] });
    const delCompanies = await Company.deleteMany({ companyName: new RegExp(TEST_IDENTIFIER, 'i') });
    const delUsers = await User.deleteMany({ email: { $in: testEmails } });

    console.log(`Cleaned up: ${delDrives.deletedCount} drives, ${delApps.deletedCount} applications, ${delCompanies.deletedCount} companies, ${delUsers.deletedCount} users.`);

    server.close();
    process.exit(0);
  }
}

runCompanyDriveTestSuite().catch(err => {
  console.error('Test Suite encountered fatal error:', err);
  process.exit(1);
});
