import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import { connectDB } from '../config/db.js';
import User from '../models/User.js';
import authRoutes from '../routes/auth.routes.js';
import healthRoutes from '../routes/health.routes.js';
import { protect } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import { generateToken } from '../utils/jwt.js';
import { setTestMailTransport } from '../services/email.service.js';

const sentEmails = [];
setTestMailTransport((msg) => {
  sentEmails.push(msg);
});
const extractToken = (emailAddr) => {
  const mail = [...sentEmails].reverse().find((m) => m.to === emailAddr);
  const match = mail?.text?.match(/token=([a-f0-9]+)/i);
  return match ? match[1] : '';
};

const app = express();
app.use(express.json());

// Routes under test
app.use('/api/health', healthRoutes);
app.use('/api/v1/auth', authRoutes);

// Role authorization test routes
app.get('/test/student-only', protect, authorize('student'), (req, res) => {
  res.json({ success: true, message: 'Student access granted' });
});

app.get('/test/recruiter-only', protect, authorize('recruiter'), (req, res) => {
  res.json({ success: true, message: 'Recruiter access granted' });
});

app.get('/test/admin-only', protect, authorize('admin'), (req, res) => {
  res.json({ success: true, message: 'Admin access granted' });
});

const testEmails = [
  'test.student.phase3@placetrack.test',
  'test.recruiter.phase3@placetrack.test',
  'test.admin.phase3@placetrack.test',
  'test.inactive.phase3@placetrack.test'
];

async function runTestSuite() {
  console.log('====================================================');
  console.log('   PROMPT 3: AUTHENTICATION & AUTHORIZATION AUDIT   ');
  console.log('====================================================\n');

  await connectDB();

  // Clean any previous artifacts
  await User.deleteMany({ email: { $in: testEmails } });

  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const results = [];
  let studentToken = '';
  let recruiterToken = '';
  let adminToken = '';

  const record = (num, name, passed, details = '') => {
    results.push({ num, name, passed, details });
    const mark = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${mark} [Test ${num.toString().padStart(2, '0')}] ${name}${details ? ' - ' + details : ''}`);
  };

  try {
    // ---------------------------------------------------------
    // TEST 1: Student registration
    // ---------------------------------------------------------
    const res1 = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test.student.phase3@placetrack.test',
        password: 'Password123!',
        role: 'student',
        studentProfile: {
          fullName: 'Test Student',
          rollNumber: 'CS2026-001',
          department: 'Computer Science & Engineering',
          graduationYear: 2026,
          CGPA: 8.8,
          skills: ['React', 'Node.js', 'MongoDB']
        }
      })
    });
    const data1 = await res1.json();
    const stuVerifyToken = extractToken('test.student.phase3@placetrack.test');
    const ver1 = await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: stuVerifyToken })
    });
    const loginAfterReg1 = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test.student.phase3@placetrack.test', password: 'Password123!' })
    });
    const loginData1 = await loginAfterReg1.json();
    const pass1 =
      res1.status === 201 &&
      data1.success &&
      data1.requiresEmailVerification === true &&
      !data1.token &&
      ver1.status === 200 &&
      !!loginData1.token &&
      data1.user.role === 'student' &&
      data1.user.studentProfile.CGPA === 8.8;
    studentToken = loginData1.token;
    record(1, 'Student registration & email verification', pass1, `HTTP ${res1.status}, Verify HTTP ${ver1.status}`);

    // ---------------------------------------------------------
    // TEST 2: Recruiter registration
    // ---------------------------------------------------------
    const res2 = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test.recruiter.phase3@placetrack.test',
        password: 'Password123!',
        role: 'recruiter',
        recruiterProfile: {
          companyName: 'Acme Corp',
          designation: 'HR Lead',
          companyWebsite: 'https://acme.example.com'
        }
      })
    });
    const data2 = await res2.json();
    const recVerifyToken = extractToken('test.recruiter.phase3@placetrack.test');
    const ver2 = await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: recVerifyToken })
    });
    const loginAfterReg2 = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test.recruiter.phase3@placetrack.test', password: 'Password123!' })
    });
    const loginData2 = await loginAfterReg2.json();
    const pass2 =
      res2.status === 201 &&
      data2.success &&
      data2.requiresEmailVerification === true &&
      !data2.token &&
      ver2.status === 200 &&
      !!loginData2.token &&
      data2.user.role === 'recruiter' &&
      data2.user.recruiterProfile.verificationStatus === 'pending';
    recruiterToken = loginData2.token;
    record(2, 'Recruiter registration & email verification', pass2, `HTTP ${res2.status}, status=${data2.user?.recruiterProfile?.verificationStatus}`);

    // ---------------------------------------------------------
    // TEST 3: Duplicate email rejection
    // ---------------------------------------------------------
    const res3 = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test.student.phase3@placetrack.test',
        password: 'AnotherPassword123!',
        role: 'student'
      })
    });
    const data3 = await res3.json();
    const pass3 = res3.status === 400 && data3.success === false;
    record(3, 'Duplicate email rejection', pass3, `HTTP ${res3.status}`);

    // ---------------------------------------------------------
    // TEST 4: Successful login
    // ---------------------------------------------------------
    const res4 = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test.student.phase3@placetrack.test',
        password: 'Password123!'
      })
    });
    const data4 = await res4.json();
    const pass4 = res4.status === 200 && data4.success && !!data4.token && data4.user.email === 'test.student.phase3@placetrack.test';
    record(4, 'Successful login', pass4, `HTTP ${res4.status}`);

    // ---------------------------------------------------------
    // TEST 5: Incorrect password rejection
    // ---------------------------------------------------------
    const res5 = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test.student.phase3@placetrack.test',
        password: 'WrongPassword999!'
      })
    });
    const data5 = await res5.json();
    const pass5 = res5.status === 401 && data5.success === false;
    record(5, 'Incorrect password rejection', pass5, `HTTP ${res5.status}`);

    // ---------------------------------------------------------
    // TEST 6: Missing token rejection
    // ---------------------------------------------------------
    const res6 = await fetch(`${baseUrl}/api/v1/auth/me`);
    const data6 = await res6.json();
    const pass6 = res6.status === 401 && data6.success === false;
    record(6, 'Missing token rejection', pass6, `HTTP ${res6.status}`);

    // ---------------------------------------------------------
    // TEST 7: Invalid token rejection
    // ---------------------------------------------------------
    const res7 = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { 'Authorization': 'Bearer invalid.tampered.token' }
    });
    const data7 = await res7.json();
    const pass7 = res7.status === 401 && data7.success === false;
    record(7, 'Invalid token rejection', pass7, `HTTP ${res7.status}`);

    // ---------------------------------------------------------
    // TEST 8: Expired token handling
    // ---------------------------------------------------------
    // Generate token that expires in 1ms
    const expiredToken = generateToken({ id: data4.user._id, role: 'student' }, '1ms');
    await new Promise(r => setTimeout(r, 20)); // wait for expiration
    const res8 = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { 'Authorization': `Bearer ${expiredToken}` }
    });
    const data8 = await res8.json();
    const pass8 = res8.status === 401 && data8.message?.toLowerCase().includes('expired');
    record(8, 'Expired token handling', pass8, `HTTP ${res8.status}, msg="${data8.message}"`);

    // ---------------------------------------------------------
    // TEST 9: GET current user
    // ---------------------------------------------------------
    const res9 = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const data9 = await res9.json();
    const pass9 = res9.status === 200 && data9.success && data9.data.email === 'test.student.phase3@placetrack.test';
    record(9, 'GET current user', pass9, `HTTP ${res9.status}`);

    // ---------------------------------------------------------
    // TEST 10: Password never returned in API responses
    // ---------------------------------------------------------
    const pass10 = (
      data1.user.password === undefined &&
      data2.user.password === undefined &&
      data4.user.password === undefined &&
      data9.data.password === undefined
    );
    record(10, 'Password never returned in API response', pass10, 'Verified register, login, and getMe payloads');

    // ---------------------------------------------------------
    // TEST 11: Student role authorization
    // ---------------------------------------------------------
    const res11_student = await fetch(`${baseUrl}/test/student-only`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const res11_recruiter = await fetch(`${baseUrl}/test/student-only`, {
      headers: { 'Authorization': `Bearer ${recruiterToken}` }
    });
    const pass11 = res11_student.status === 200 && res11_recruiter.status === 403;
    record(11, 'Student role authorization', pass11, `Student: HTTP ${res11_student.status}, Recruiter: HTTP ${res11_recruiter.status}`);

    // ---------------------------------------------------------
    // TEST 12: Recruiter role authorization
    // ---------------------------------------------------------
    const res12_recruiter = await fetch(`${baseUrl}/test/recruiter-only`, {
      headers: { 'Authorization': `Bearer ${recruiterToken}` }
    });
    const res12_student = await fetch(`${baseUrl}/test/recruiter-only`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const pass12 = res12_recruiter.status === 200 && res12_student.status === 403;
    record(12, 'Recruiter role authorization', pass12, `Recruiter: HTTP ${res12_recruiter.status}, Student: HTTP ${res12_student.status}`);

    // ---------------------------------------------------------
    // TEST 13: Admin-only authorization
    // ---------------------------------------------------------
    // Create an admin through administrative creation (not public registration)
    const adminUser = await User.create({
      email: 'test.admin.phase3@placetrack.test',
      password: 'AdminPassword123!',
      role: 'admin',
      isActive: true
    });
    adminToken = generateToken({ id: adminUser._id, role: 'admin' });

    const res13_admin = await fetch(`${baseUrl}/test/admin-only`, {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    const res13_student = await fetch(`${baseUrl}/test/admin-only`, {
      headers: { 'Authorization': `Bearer ${studentToken}` }
    });
    const res13_recruiter = await fetch(`${baseUrl}/test/admin-only`, {
      headers: { 'Authorization': `Bearer ${recruiterToken}` }
    });
    const pass13 = res13_admin.status === 200 && res13_student.status === 403 && res13_recruiter.status === 403;
    record(13, 'Admin-only authorization', pass13, `Admin: HTTP ${res13_admin.status}, Student: HTTP ${res13_student.status}, Recruiter: HTTP ${res13_recruiter.status}`);

    // ---------------------------------------------------------
    // TEST 14: Public admin registration rejection
    // ---------------------------------------------------------
    const res14 = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'malicious.admin@placetrack.test',
        password: 'Password123!',
        role: 'admin'
      })
    });
    const data14 = await res14.json();
    const pass14 = res14.status === 403 && data14.success === false;
    record(14, 'Public admin registration rejection', pass14, `HTTP ${res14.status}, msg="${data14.message}"`);

    // ---------------------------------------------------------
    // TEST 15: Inactive account rejection
    // ---------------------------------------------------------
    // Create an inactive account
    const inactiveUser = await User.create({
      email: 'test.inactive.phase3@placetrack.test',
      password: 'Password123!',
      role: 'student',
      isActive: false,
      isEmailVerified: true
    });
    const inactiveToken = generateToken({ id: inactiveUser._id, role: 'student' });

    // Login attempt
    const res15_login = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test.inactive.phase3@placetrack.test',
        password: 'Password123!'
      })
    });
    // Protected route attempt
    const res15_protected = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { 'Authorization': `Bearer ${inactiveToken}` }
    });
    const pass15 = res15_login.status === 403 && res15_protected.status === 403;
    record(15, 'Inactive account rejection', pass15, `Login: HTTP ${res15_login.status}, Me: HTTP ${res15_protected.status}`);

    // ---------------------------------------------------------
    // TEST 16: Existing health endpoint
    // ---------------------------------------------------------
    const res16 = await fetch(`${baseUrl}/api/health`);
    const data16 = await res16.json();
    const pass16 = res16.status === 200 && data16.success === true && data16.data?.status === 'healthy';
    record(16, 'Existing health endpoint', pass16, `HTTP ${res16.status}, service="${data16.data?.service}"`);

    console.log('\n====================================================');
    const totalPassed = results.filter(r => r.passed).length;
    console.log(`TOTAL RESULT: ${totalPassed} / ${results.length} TESTS PASSED`);
    console.log('====================================================\n');
  } finally {
    // Clean up test records completely
    console.log('Cleaning up all test user records from database...');
    const delResult = await User.deleteMany({ email: { $in: [...testEmails, 'malicious.admin@placetrack.test'] } });
    console.log(`Cleaned up ${delResult.deletedCount} test user records.`);

    server.close();
    process.exit(0);
  }
}

runTestSuite().catch(err => {
  console.error('Test Suite encountered fatal error:', err);
  process.exit(1);
});
