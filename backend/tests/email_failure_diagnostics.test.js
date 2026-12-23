/**
 * PlaceTrack — Immediate Registration, Auth Preservation & Email Diagnostics Suite
 * Covers (without requiring a local mongod service):
 * - Student & Recruiter registration succeed in production even with missing SMTP and invalid APP_URL
 * - Newly registered users receive valid JWTs immediately without sending verification emails
 * - Existing unverified accounts (isEmailVerified: false) can log in and pass protect() middleware
 * - Retired /verify-email and /resend-verification routes return HTTP 404
 * - Invalid credentials, inactive accounts, and public admin signup remain strictly blocked
 * - Sanitized email-failure logging in forgotPassword() redacts secrets, tokens, and emails
 */

import assert from 'node:assert/strict';
import net from 'node:net';
import express from 'express';
import User from '../models/User.js';
import authRoutes from '../routes/auth.routes.js';
import {
  register,
  login,
  forgotPassword,
  formatEmailFailureDiagnostic
} from '../controllers/auth.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { errorHandler, notFound } from '../middleware/errorHandler.js';

let passed = 0;
function pass(title, detail = '') {
  passed += 1;
  console.log(`PASS [${String(passed).padStart(2, '0')}] ${title}${detail ? ` — ${detail}` : ''}`);
}

function createMockRes() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
}

async function runSuite() {
  console.log('================================================================');
  console.log('   NO-VERIFICATION AUTH, RBAC & EMAIL DIAGNOSTICS SUITE         ');
  console.log('================================================================\n');

  const prevEnv = { ...process.env };
  const origConsoleError = console.error;
  const origUserMethods = {
    findOne: User.findOne,
    findById: User.findById,
    create: User.create
  };

  let smtpServer = null;
  let httpServer = null;

  try {
    // 1. Unit tests for formatEmailFailureDiagnostic secret & token redaction
    process.env.SMTP_USER = 'smtp_secret_user_123';
    process.env.SMTP_PASS = 'smtp_super_secret_pass_999';
    process.env.JWT_SECRET = 'jwt_super_secret_key_for_redaction_test';
    process.env.MONGODB_URI = 'mongodb+srv://dbuser:dbpass@cluster.mongodb.net/placetrack';

    const syntheticError = Object.assign(
      new Error(
        'Invalid login: AUTH PLAIN c2VjcmV0 for smtp_secret_user_123 using smtp_super_secret_pass_999; url=https://placetrack-fawn.vercel.app/reset-password?token=rawtoken123456; db=mongodb+srv://dbuser:dbpass@cluster.mongodb.net/placetrack; recipient=alice.student@university.edu'
      ),
      {
        code: 'EAUTH',
        command: 'AUTH PLAIN',
        responseCode: 535,
        statusCode: 503
      }
    );

    const formatted = formatEmailFailureDiagnostic('forgotPassword', syntheticError);
    assert.match(formatted, /\[Email Delivery Error\]/);
    assert.match(formatted, /operation=forgotPassword/);
    assert.match(formatted, /code=EAUTH/);
    assert.match(formatted, /command=AUTH PLAIN/);
    assert.match(formatted, /responseCode=535/);
    assert.match(formatted, /statusCode=503/);
    for (const leaked of [
      'smtp_secret_user_123',
      'smtp_super_secret_pass_999',
      'c2VjcmV0',
      'rawtoken123456',
      'dbuser:dbpass',
      'alice.student@university.edu'
    ]) {
      assert.equal(formatted.includes(leaked), false, `Diagnostic line leaked sensitive value: ${leaked}`);
    }
    pass('formatEmailFailureDiagnostic redacts secrets, tokens, DB credentials, and emails');

    // 2. Production registration without SMTP and with invalid APP_URL succeeds immediately for Student & Recruiter
    process.env.NODE_ENV = 'production';
    process.env.DEMO_MODE = 'false';
    process.env.APP_URL = 'not-a-valid-url';
    process.env.CLIENT_URL = 'https://placetrack-fawn.vercel.app';
    process.env.JWT_SECRET = 'prod_no_verify_high_entropy_secret_key_over_32_characters';
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_PORT;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    const createdDocs = new Map();
    User.findOne = (query) => {
      const match = Array.from(createdDocs.values()).find((u) => u.email === query.email) || null;
      const result = match
        ? {
            ...match,
            matchPassword: async (pw) => pw === 'ValidPassword123!'
          }
        : null;
      return {
        select: async () => result,
        then: (resolve, reject) => Promise.resolve(result).then(resolve, reject)
      };
    };
    User.create = async (doc) => {
      const id = doc.role === 'student' ? '676000000000000000000011' : '676000000000000000000012';
      const saved = { _id: id, ...doc };
      createdDocs.set(id, saved);
      return saved;
    };
    User.findById = (id) => ({
      select: async () => createdDocs.get(String(id)) || null
    });

    for (const [role, extra] of [
      ['student', { studentProfile: { fullName: 'Immediate Student', rollNumber: 'CS-777' } }],
      ['recruiter', { recruiterProfile: { companyName: 'Immediate Corp', designation: 'HR Lead', verificationStatus: 'verified' } }]
    ]) {
      const email = `${role}.immediate@university.edu`;
      const regRes = createMockRes();
      let nextErr = null;
      await register(
        { body: { email, password: 'ValidPassword123!', role, ...extra } },
        regRes,
        (err) => {
          nextErr = err;
        }
      );

      assert.equal(nextErr, null);
      assert.equal(regRes.statusCode, 201);
      assert.equal(regRes.body.success, true);
      assert.equal(Boolean(regRes.body.token), true);
      assert.equal(regRes.body.requiresEmailVerification, undefined);
      assert.equal(regRes.body.user.isEmailVerified, true);
      if (role === 'recruiter') {
        assert.equal(regRes.body.user.recruiterProfile.verificationStatus, 'pending');
      }

      // Immediate login succeeds
      const loginRes = createMockRes();
      await login({ body: { email, password: 'ValidPassword123!' } }, loginRes, (err) => {
        nextErr = err;
      });
      assert.equal(nextErr, null);
      assert.equal(loginRes.statusCode, 200);
      assert.equal(Boolean(loginRes.body.token), true);

      // Wrong password still rejected with 401
      const badLoginRes = createMockRes();
      await login({ body: { email, password: 'WrongPassword999!' } }, badLoginRes, (err) => {
        nextErr = err;
      });
      assert.equal(nextErr, null);
      assert.equal(badLoginRes.statusCode, 401);
    }
    pass('Student & Recruiter register and sign in immediately in production without SMTP or APP_URL');

    // 3. Existing unverified account (isEmailVerified: false) can sign in and pass protect()
    const legacyId = '676000000000000000000013';
    createdDocs.set(legacyId, {
      _id: legacyId,
      email: 'legacy.unverified@university.edu',
      role: 'student',
      isActive: true,
      isEmailVerified: false,
      tokenVersion: 0,
      studentProfile: { fullName: 'Legacy Unverified' }
    });
    const legacyLoginRes = createMockRes();
    await login(
      { body: { email: 'legacy.unverified@university.edu', password: 'ValidPassword123!' } },
      legacyLoginRes,
      (err) => {
        throw err;
      }
    );
    assert.equal(legacyLoginRes.statusCode, 200);
    assert.equal(Boolean(legacyLoginRes.body.token), true);

    const protectReq = { headers: { authorization: `Bearer ${legacyLoginRes.body.token}` } };
    const protectRes = createMockRes();
    let protectPassed = false;
    await protect(protectReq, protectRes, () => {
      protectPassed = true;
    });
    assert.equal(protectPassed, true);
    assert.equal(protectReq.user.email, 'legacy.unverified@university.edu');
    pass('Existing unverified accounts (isEmailVerified=false) log in and pass protect() middleware');

    // 4. Retired verification endpoints return HTTP 404 & public admin signup stays 403
    const app = express();
    app.use(express.json());
    app.use('/api/v1/auth', authRoutes);
    app.use(notFound);
    app.use(errorHandler);
    await new Promise((resolve) => {
      httpServer = app.listen(0, '127.0.0.1', resolve);
    });
    const base = `http://127.0.0.1:${httpServer.address().port}`;
    const verifyRouteRes = await fetch(`${base}/api/v1/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'abc' })
    });
    const resendRouteRes = await fetch(`${base}/api/v1/auth/resend-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.com' })
    });
    const adminRegRes = await fetch(`${base}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'evil.admin@university.edu', password: 'ValidPassword123!', role: 'admin' })
    });
    assert.equal(verifyRouteRes.status, 404);
    assert.equal(resendRouteRes.status, 404);
    assert.equal(adminRegRes.status, 403);
    pass('Retired /verify-email & /resend-verification return 404 and public admin registration stays 403');

    // 5. forgotPassword() logs safe EAUTH diagnostics and rolls back reset token fields
    smtpServer = net.createServer((socket) => {
      socket.write('220 localhost SMTP Test Server\r\n');
      socket.on('data', (chunk) => {
        const line = chunk.toString('utf8').trim().toUpperCase();
        if (line.startsWith('EHLO') || line.startsWith('HELO')) {
          socket.write('250-localhost\r\n250 AUTH PLAIN LOGIN\r\n');
        } else if (line.startsWith('AUTH')) {
          socket.write('535 5.7.8 Authentication failed for smtp_secret_user_123\r\n');
        } else if (line.startsWith('QUIT')) {
          socket.write('221 Bye\r\n');
          socket.end();
        } else {
          socket.write('535 Invalid credentials\r\n');
        }
      });
    });
    await new Promise((resolve) => smtpServer.listen(0, '127.0.0.1', resolve));

    process.env.APP_URL = 'https://placetrack-fawn.vercel.app';
    process.env.SMTP_HOST = '127.0.0.1';
    process.env.SMTP_PORT = String(smtpServer.address().port);
    process.env.SMTP_SECURE = 'false';
    process.env.SMTP_USER = 'smtp_secret_user_123';
    process.env.SMTP_PASS = 'smtp_super_secret_pass_999';
    process.env.SMTP_FROM = 'no-reply@placetrack.example.com';

    const loggedErrors = [];
    console.error = (...args) => loggedErrors.push(args.join(' '));

    let forgotSaveCalls = 0;
    const mockResetUser = {
      _id: '676000000000000000000003',
      email: 'reset.user@university.edu',
      isActive: true,
      passwordResetTokenHash: 'prev_reset_hash',
      passwordResetExpires: new Date('2026-12-24T00:00:00.000Z'),
      studentProfile: { fullName: 'Reset Student' },
      save: async () => {
        forgotSaveCalls += 1;
      }
    };
    User.findOne = () => ({ select: async () => mockResetUser });

    const forgotRes = createMockRes();
    let forgotNextErr = null;
    await forgotPassword(
      { body: { email: 'reset.user@university.edu' } },
      forgotRes,
      (err) => {
        forgotNextErr = err;
      }
    );

    assert.equal(forgotNextErr, null);
    assert.equal(forgotRes.statusCode, 503);
    assert.equal(forgotRes.body.message, 'Email delivery service is temporarily unavailable. Please try again later.');
    assert.equal(forgotSaveCalls, 2);
    assert.equal(mockResetUser.passwordResetTokenHash, 'prev_reset_hash');
    assert.equal(loggedErrors.length, 1);
    assert.match(loggedErrors[0], /\[Email Delivery Error\] operation=forgotPassword code=EAUTH/);
    assert.equal(loggedErrors[0].includes('smtp_secret_user_123'), false);
    assert.equal(loggedErrors[0].includes('smtp_super_secret_pass_999'), false);
    assert.equal(loggedErrors[0].includes('reset.user@university.edu'), false);
    pass('forgotPassword() preserves 503 error, restores reset token hash, and logs sanitized diagnostics');

    console.log('\n================================================================');
    console.log(`NO-VERIFICATION AUTH & DIAGNOSTICS SUITE: ${passed}/${passed} CHECKS PASSED`);
    console.log('================================================================');
  } finally {
    console.error = origConsoleError;
    User.findOne = origUserMethods.findOne;
    User.findById = origUserMethods.findById;
    User.create = origUserMethods.create;
    process.env = prevEnv;
    if (httpServer) await new Promise((resolve) => httpServer.close(resolve));
    if (smtpServer) await new Promise((resolve) => smtpServer.close(resolve));
  }
}

runSuite().catch((err) => {
  console.error('TEST SUITE FAILED:', err);
  process.exit(1);
});
