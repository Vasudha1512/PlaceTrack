/**
 * PlaceTrack - Production Authentication & Security Audit Test Suite (Prompt 14)
 * Executes against an isolated test database ('placetrack_security_test') so primary
 * and demo databases remain untouched.
 */

import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

import User from '../models/User.js';
import Company from '../models/Company.js';
import authRoutes, { createLoginRateLimiter } from '../routes/auth.routes.js';
import companyRoutes from '../routes/company.routes.js';
import driveRoutes from '../routes/drive.routes.js';
import studentRoutes from '../routes/student.routes.js';
import applicationRoutes from '../routes/application.routes.js';
import adminRoutes from '../routes/admin.routes.js';
import { login as loginController } from '../controllers/auth.controller.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { generateToken, validateProductionSecurityConfig } from '../utils/jwt.js';
import { setTestMailTransport } from '../services/email.service.js';

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/placetrack_security_test';

async function runSecurityAuditTests() {
  console.log('================================================================');
  console.log('   PROMPT 14 - PRODUCTION AUTHENTICATION & SECURITY AUDIT       ');
  console.log('================================================================\n');

  const results = [];
  const record = (category, name, passed, details = '') => {
    results.push({ category, name, passed, details });
    const mark = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${mark} [${category}] ${name}${details ? ' - ' + details : ''}`);
  };

  let server = null;
  const sentEmails = [];

  try {
    setTestMailTransport(async (mail) => {
      sentEmails.push(mail);
    });
    await mongoose.connect(TEST_DB_URI);
    await User.deleteMany({});
    await Company.deleteMany({});

    const app = express();
    app.use(express.json({ limit: '100kb' }));
    app.use('/api/v1/auth', authRoutes);
    app.use('/api/v1/companies', companyRoutes);
    app.use('/api/v1/drives', driveRoutes);
    app.use('/api/v1/students', studentRoutes);
    app.use('/api/v1/applications', applicationRoutes);
    app.use('/api/v1/admin', adminRoutes);

    // Dedicated strict brute-force endpoint mirror for testing HTTP 429 threshold deterministically
    app.post('/api/v1/test-bruteforce-login', createLoginRateLimiter(5), loginController);
    app.use(errorHandler);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', resolve);
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    const api = async (urlPath, options = {}) => {
      const res = await fetch(`${baseUrl}${urlPath}`, {
        ...options,
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
      });
      const data = await res.json().catch(() => ({}));
      return { status: res.status, data };
    };

    // ---------------------------------------------------------
    // 1. Weak Password Rejections
    // ---------------------------------------------------------
    const weakPasswords = ['123', 'short1A', 'alllowercase123', 'ALLUPPERCASE123', 'NoDigitsHere!', 'A'.repeat(75) + '1a'];
    let allWeakRejected = true;
    for (const pwd of weakPasswords) {
      const res = await api('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: 'weak@placetrack.test',
          password: pwd,
          role: 'student',
          studentProfile: { fullName: 'Weak Test' }
        })
      });
      if (res.status !== 400) allWeakRejected = false;
    }
    record('Validation', 'Rejects weak, non-complex, and oversized (>72 byte) passwords', allWeakRejected);

    // ---------------------------------------------------------
    // 2. Missing Required Profile Name Rejection
    // ---------------------------------------------------------
    const missingNameRes = await api('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: 'noname@placetrack.test',
        password: 'ValidPassword123!',
        role: 'student'
      })
    });
    record('Validation', 'Rejects student registration without fullName', missingNameRes.status === 400);

    // ---------------------------------------------------------
    // 3. Valid Student Registration & Bcrypt Verification
    // ---------------------------------------------------------
    const stuEmail = 'valid.student@placetrack.test';
    const stuRes = await api('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: stuEmail,
        password: 'ValidPassword123!',
        role: 'student',
        studentProfile: {
          fullName: 'Audit Student',
          rollNumber: 'AUDIT-001',
          department: 'Computer Science & Engineering',
          graduationYear: 2026,
          CGPA: 8.5
        }
      })
    });
    const dbStudent = await User.findOne({ email: stuEmail }).select('+password');
    const isBcryptHash = typeof dbStudent?.password === 'string' && dbStudent.password.startsWith('$2');
    const stuTokenMatch = sentEmails.find((m) => m.to === stuEmail)?.text?.match(/token=([a-f0-9]+)/i);
    const stuVerifyToken = stuTokenMatch ? stuTokenMatch[1] : null;
    record(
      'Student Auth',
      'Student registration hashes password with bcrypt, strips password, and withholds JWT until verified',
      stuRes.status === 201 &&
        isBcryptHash &&
        stuRes.data.user?.password === undefined &&
        !stuRes.data.token &&
        stuRes.data.requiresEmailVerification === true &&
        !!stuVerifyToken
    );

    await api('/api/v1/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token: stuVerifyToken })
    });
    const stuLoginRes = await api('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: stuEmail, password: 'ValidPassword123!' })
    });
    const studentToken = stuLoginRes.data.token;

    // ---------------------------------------------------------
    // 4. Duplicate Email Rejection (Case & Whitespace Normalized)
    // ---------------------------------------------------------
    const dupRes = await api('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: '  VALID.STUDENT@placetrack.test ',
        password: 'ValidPassword123!',
        role: 'student',
        studentProfile: { fullName: 'Duplicate Attempt' }
      })
    });
    record('Student Auth', 'Rejects duplicate email registration (case-insensitive)', dupRes.status === 400);

    // ---------------------------------------------------------
    // 5. Recruiter Registration & Forced Pending Verification
    // ---------------------------------------------------------
    const recEmail = 'valid.recruiter@placetrack.test';
    const recRes = await api('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: recEmail,
        password: 'ValidPassword123!',
        role: 'recruiter',
        recruiterProfile: {
          companyName: 'Audit Tech Ltd',
          designation: 'Talent Lead',
          verificationStatus: 'verified' // Attempt to spoof verified status
        }
      })
    });
    const recTokenMatch = sentEmails.find((m) => m.to === recEmail)?.text?.match(/token=([a-f0-9]+)/i);
    const recVerifyToken = recTokenMatch ? recTokenMatch[1] : null;
    record(
      'Recruiter Auth',
      'Recruiter registration ignores client verificationStatus spoofing, stays pending, and requires email verification',
      recRes.status === 201 &&
        recRes.data.user?.recruiterProfile?.verificationStatus === 'pending' &&
        !recRes.data.token &&
        recRes.data.requiresEmailVerification === true &&
        !!recVerifyToken
    );

    await api('/api/v1/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token: recVerifyToken })
    });
    const recLoginRes = await api('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: recEmail, password: 'ValidPassword123!' })
    });
    const recruiterToken = recLoginRes.data.token;

    // Create company as recruiter -> must also default to pending, blocking drive publish
    const compRes = await api('/api/v1/companies', {
      method: 'POST',
      headers: { Authorization: `Bearer ${recruiterToken}` },
      body: JSON.stringify({ companyName: 'Audit Tech Ltd', industry: 'Software' })
    });
    const unverifiedDriveRes = await api('/api/v1/drives', {
      method: 'POST',
      headers: { Authorization: `Bearer ${recruiterToken}` },
      body: JSON.stringify({
        jobTitle: 'Engineer',
        jobDescription: 'Desc',
        eligibleDepartments: ['Computer Science & Engineering'],
        package: '10 LPA',
        jobLocation: 'Remote',
        status: 'active'
      })
    });
    record(
      'Recruiter Auth',
      'New company remains pending TPO approval and cannot create/publish drives',
      compRes.status === 201 && compRes.data.data?.verificationStatus === 'pending' && unverifiedDriveRes.status === 403
    );

    // ---------------------------------------------------------
    // 6. Public Admin Registration & Role Tampering Rejection
    // ---------------------------------------------------------
    const adminRegRes = await api('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email: 'hacker.admin@placetrack.test', password: 'ValidPassword123!', role: 'admin' })
    });
    const operatorRoleRes = await api('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        email: 'hacker.obj@placetrack.test',
        password: 'ValidPassword123!',
        role: { $ne: 'student' }
      })
    });
    record(
      'Admin Security',
      'Public admin registration & non-string role injection blocked',
      adminRegRes.status === 403 && operatorRoleRes.status === 400
    );

    // ---------------------------------------------------------
    // 7. Invalid Credentials & NoSQL Injection on Login
    // ---------------------------------------------------------
    const badPwdRes = await api('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: stuEmail, password: 'WrongPassword123!' })
    });
    const unknownEmailRes = await api('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'nobody@placetrack.test', password: 'WrongPassword123!' })
    });
    const nosqlLoginRes = await api('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: { $ne: null }, password: { $ne: null } })
    });
    record(
      'Login Security',
      'Uniform 401 message prevents enumeration; NoSQL operator payload rejected with 400',
      badPwdRes.status === 401 &&
        unknownEmailRes.status === 401 &&
        badPwdRes.data.message === unknownEmailRes.data.message &&
        nosqlLoginRes.status === 400
    );

    // ---------------------------------------------------------
    // 8. Cross-Portal RBAC Enforcement
    // ---------------------------------------------------------
    const stuToAdminDash = await api('/api/v1/admin/dashboard', { headers: { Authorization: `Bearer ${studentToken}` } });
    const stuToVerifyComp = await api(`/api/v1/companies/${compRes.data.data?._id}/verification`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ status: 'verified' })
    });
    const recToAdminDash = await api('/api/v1/admin/dashboard', { headers: { Authorization: `Bearer ${recruiterToken}` } });
    const recToStudentsList = await api('/api/v1/students', { headers: { Authorization: `Bearer ${recruiterToken}` } });
    const recToStudentProfile = await api('/api/v1/students/me', { headers: { Authorization: `Bearer ${recruiterToken}` } });
    const stuToRecruiterCompany = await api('/api/v1/companies/me', { headers: { Authorization: `Bearer ${studentToken}` } });

    record(
      'RBAC',
      'Students and Recruiters strictly blocked (HTTP 403) from Admin & cross-portal routes',
      stuToAdminDash.status === 403 &&
        stuToVerifyComp.status === 403 &&
        recToAdminDash.status === 403 &&
        recToStudentsList.status === 403 &&
        recToStudentProfile.status === 403 &&
        stuToRecruiterCompany.status === 403
    );

    // ---------------------------------------------------------
    // 9. Expired, Tampered & Role-Mismatched JWT Rejection
    // ---------------------------------------------------------
    const expiredToken = generateToken({ id: stuRes.data.user._id, role: 'student' }, '1ms');
    const mismatchedRoleToken = generateToken({ id: stuRes.data.user._id, role: 'admin' }, '1h');
    await new Promise((r) => setTimeout(r, 25));

    const expRes = await api('/api/v1/auth/me', { headers: { Authorization: `Bearer ${expiredToken}` } });
    const badJwtRes = await api('/api/v1/auth/me', { headers: { Authorization: 'Bearer a.b.c' } });
    const roleMismatchRes = await api('/api/v1/admin/dashboard', {
      headers: { Authorization: `Bearer ${mismatchedRoleToken}` }
    });
    record(
      'JWT Security',
      'Rejects expired, invalid, and role-mismatched JWTs with HTTP 401',
      expRes.status === 401 && badJwtRes.status === 401 && roleMismatchRes.status === 401
    );

    // ---------------------------------------------------------
    // 10. Brute-Force Rate Limiting Verification (HTTP 429)
    // ---------------------------------------------------------
    let gotRateLimited = false;
    for (let i = 0; i < 6; i++) {
      const bfRes = await api('/api/v1/test-bruteforce-login', {
        method: 'POST',
        body: JSON.stringify({ email: stuEmail, password: 'WrongPassword123!' })
      });
      if (i === 5 && bfRes.status === 429) {
        gotRateLimited = true;
      }
    }
    record('Brute-Force', 'Blocks excessive failed login attempts with HTTP 429', gotRateLimited);

    // ---------------------------------------------------------
    // 11. Production Env Guard & Demo Admin Block
    // ---------------------------------------------------------
    const prevEnv = { ...process.env };
    let prodChecksPassed = true;
    try {
      process.env.NODE_ENV = 'production';
      process.env.DEMO_MODE = 'false';

      // Should throw with weak secret
      process.env.JWT_SECRET = 'short';
      process.env.CLIENT_URL = 'https://placetrack.example.com';
      process.env.MONGODB_URI = 'mongodb+srv://user:pass@cluster.mongodb.net/placetrack';
      try {
        validateProductionSecurityConfig();
        prodChecksPassed = false;
      } catch {
        // Expected failure
      }

      // Should throw with DEMO_MODE=true in production
      process.env.JWT_SECRET = 'a_very_strong_random_production_secret_key_over_32_chars';
      process.env.DEMO_MODE = 'true';
      try {
        validateProductionSecurityConfig();
        prodChecksPassed = false;
      } catch {
        // Expected failure
      }

      // Should throw with wildcard CORS in production
      process.env.DEMO_MODE = 'false';
      process.env.CLIENT_URL = '*';
      try {
        validateProductionSecurityConfig();
        prodChecksPassed = false;
      } catch {
        // Expected failure
      }

      // Should pass when properly configured
      process.env.CLIENT_URL = 'https://placetrack.example.com';
      validateProductionSecurityConfig();

      // All seeded demo account types (explicit + @demo.placetrack.edu) must be blocked in production
      const demoEmails = [
        'admin.demo@placetrack.edu',
        'student.demo@placetrack.edu',
        'rohit.verma@placetrack.edu',
        'recruiter.demo@techcorp.com',
        'renuka.kene@demo.placetrack.edu',
        'recruiter.infosys@demo.placetrack.edu'
      ];
      for (const demoEmail of demoEmails) {
        const loginBlock = await api('/api/v1/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: demoEmail, password: 'AnyPassword123!' })
        });
        const regBlock = await api('/api/v1/auth/register', {
          method: 'POST',
          body: JSON.stringify({ email: demoEmail, password: 'StrongPassword123!', role: 'student', fullName: 'Blocked Demo' })
        });
        if (loginBlock.status !== 403 || regBlock.status !== 403) {
          prodChecksPassed = false;
        }
      }

      // Legitimate non-demo user must NOT hit demo 403 block in production
      const nonDemoLogin = await api('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'legit.applicant@university.edu', password: 'WrongPassword123!' })
      });
      if (nonDemoLogin.status !== 401) prodChecksPassed = false;
    } finally {
      process.env = prevEnv;
    }
    record('Prod Isolation', 'Production guards block weak JWT, wildcard CORS, DEMO_MODE, and all demo accounts without blocking real users', prodChecksPassed);

    // ---------------------------------------------------------
    // 12. Production Frontend Bundle Credential Leak Check
    // ---------------------------------------------------------
    const distAssetsDir = path.join(__dirname, '../../frontend/dist/assets');
    let leakedDemoPwd = false;
    if (fs.existsSync(distAssetsDir)) {
      const files = fs.readdirSync(distAssetsDir).filter((f) => f.endsWith('.js'));
      for (const file of files) {
        const content = fs.readFileSync(path.join(distAssetsDir, file), 'utf8');
        if (
          content.includes('DemoAdmin123!') ||
          content.includes('DemoRecruiter123!') ||
          content.includes('DemoStudent123!')
        ) {
          leakedDemoPwd = true;
        }
      }
    }
    record('Prod Bundle', 'Zero demo passwords present in compiled frontend production bundle', !leakedDemoPwd);

    console.log('\n================================================================');
    const total = results.length;
    const passed = results.filter((r) => r.passed).length;
    console.log(`PROMPT 14 SECURITY AUDIT SUITE: ${passed} / ${total} CHECKS PASSED`);
    console.log('================================================================\n');

    if (passed !== total) {
      process.exitCode = 1;
    }
  } finally {
    setTestMailTransport(null);
    await User.deleteMany({});
    await Company.deleteMany({});
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.dropDatabase().catch(() => {});
      await mongoose.disconnect();
    }
    process.exit();
  }
}

runSecurityAuditTests();
