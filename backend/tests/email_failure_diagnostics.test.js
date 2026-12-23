/**
 * PlaceTrack — Sanitized Email Failure Diagnostics Regression Suite
 * Covers:
 * - Sanitized server-side logging in register(), resendVerification(), and forgotPassword()
 * - Redaction of SMTP credentials, passwords, JWT/DB secrets, raw tokens, and email addresses
 * - Preservation of production HTTP 503 responses, user deletion rollback, and token rollback
 */

import assert from 'node:assert/strict';
import net from 'node:net';
import User from '../models/User.js';
import {
  register,
  resendVerification,
  forgotPassword,
  formatEmailFailureDiagnostic
} from '../controllers/auth.controller.js';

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

async function runDiagnosticsSuite() {
  console.log('================================================================');
  console.log('   EMAIL FAILURE DIAGNOSTICS & SANITIZATION TEST SUITE          ');
  console.log('================================================================\n');

  const prevEnv = { ...process.env };
  const origConsoleError = console.error;
  const origUserMethods = {
    findOne: User.findOne,
    create: User.create,
    deleteOne: User.deleteOne
  };

  let smtpServer = null;

  try {
    // 1. Unit tests for formatEmailFailureDiagnostic secret & token redaction
    process.env.SMTP_USER = 'smtp_secret_user_123';
    process.env.SMTP_PASS = 'smtp_super_secret_pass_999';
    process.env.JWT_SECRET = 'jwt_super_secret_key_for_redaction_test';
    process.env.MONGODB_URI = 'mongodb+srv://dbuser:dbpass@cluster.mongodb.net/placetrack';

    const syntheticError = Object.assign(
      new Error(
        `Invalid login: AUTH PLAIN c2VjcmV0 for smtp_secret_user_123 using smtp_super_secret_pass_999; url=https://placetrack-fawn.vercel.app/verify-email?token=rawtoken123456; db=mongodb+srv://dbuser:dbpass@cluster.mongodb.net/placetrack; recipient=alice.student@university.edu`
      ),
      {
        code: 'EAUTH',
        command: 'AUTH PLAIN',
        responseCode: 535,
        statusCode: 503
      }
    );

    const formatted = formatEmailFailureDiagnostic('register', syntheticError);
    assert.match(formatted, /\[Email Delivery Error\]/);
    assert.match(formatted, /operation=register/);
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
    pass('formatEmailFailureDiagnostic emits safe metadata while redacting secrets, tokens, and emails');

    // 2. Start local mock SMTP server that rejects auth with 535 (triggers real Nodemailer EAUTH in production mode)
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
          socket.write('535 Authentication credentials invalid\r\n');
        }
      });
    });
    await new Promise((resolve) => smtpServer.listen(0, '127.0.0.1', resolve));
    const smtpPort = smtpServer.address().port;

    process.env.NODE_ENV = 'production';
    process.env.DEMO_MODE = 'false';
    process.env.APP_URL = 'https://placetrack-fawn.vercel.app';
    process.env.CLIENT_URL = 'https://placetrack-fawn.vercel.app';
    process.env.SMTP_HOST = '127.0.0.1';
    process.env.SMTP_PORT = String(smtpPort);
    process.env.SMTP_SECURE = 'false';
    process.env.SMTP_USER = 'smtp_secret_user_123';
    process.env.SMTP_PASS = 'smtp_super_secret_pass_999';
    process.env.SMTP_FROM = 'no-reply@placetrack.example.com';

    const loggedErrors = [];
    console.error = (...args) => loggedErrors.push(args.join(' '));

    // Stub Mongoose User model operations cleanly for DB-free controller verification
    let deletedIds = [];
    User.findOne = () => ({
      select: async () => null
    });
    User.create = async (doc) => ({
      _id: '676000000000000000000001',
      ...doc
    });
    User.deleteOne = async (filter) => {
      deletedIds.push(filter._id);
      return { deletedCount: 1 };
    };

    // 3. Student & Recruiter register() in production preserve 503 response, delete user, and log safely
    for (const [role, extra] of [
      ['student', { studentProfile: { fullName: 'Test Student', rollNumber: 'CS-991' } }],
      ['recruiter', { recruiterProfile: { companyName: 'Test Corp', designation: 'HR Lead' } }]
    ]) {
      loggedErrors.length = 0;
      deletedIds = [];
      User.findOne = async () => null;
      const res = createMockRes();
      let nextErr = null;
      await register(
        {
          body: {
            email: `${role}.diag@university.edu`,
            password: 'ValidPassword123!',
            role,
            ...extra
          }
        },
        res,
        (err) => {
          nextErr = err;
        }
      );

      assert.equal(nextErr, null);
      assert.equal(res.statusCode, 503);
      assert.equal(res.body.success, false);
      assert.equal(res.body.message, 'Unable to send verification email right now. Please try again later.');
      assert.deepEqual(deletedIds, ['676000000000000000000001']);
      assert.equal(loggedErrors.length, 1);
      assert.match(loggedErrors[0], /\[Email Delivery Error\] operation=register code=EAUTH/);
      assert.match(loggedErrors[0], /responseCode=535/);
      assert.equal(loggedErrors[0].includes('smtp_secret_user_123'), false);
      assert.equal(loggedErrors[0].includes('smtp_super_secret_pass_999'), false);
      assert.equal(loggedErrors[0].includes('ValidPassword123!'), false);
      assert.equal(loggedErrors[0].includes(`${role}.diag@university.edu`), false);
    }
    pass('register() for student and recruiter logs safe EAUTH diagnostics, rolls back user, and preserves HTTP 503 message');

    // 4. resendVerification() preserves 503 response, rolls back token fields, and logs safely
    loggedErrors.length = 0;
    let resendSaveCalls = 0;
    const mockUnverifiedUser = {
      _id: '676000000000000000000002',
      email: 'unverified.user@university.edu',
      isActive: true,
      isEmailVerified: false,
      emailVerificationTokenHash: 'prev_verify_hash',
      emailVerificationExpires: new Date('2026-12-24T00:00:00.000Z'),
      studentProfile: { fullName: 'Unverified Student' },
      save: async () => {
        resendSaveCalls += 1;
      }
    };
    User.findOne = () => ({
      select: async () => mockUnverifiedUser
    });

    const resendRes = createMockRes();
    let resendNextErr = null;
    await resendVerification(
      { body: { email: 'unverified.user@university.edu' } },
      resendRes,
      (err) => {
        resendNextErr = err;
      }
    );

    assert.equal(resendNextErr, null);
    assert.equal(resendRes.statusCode, 503);
    assert.equal(resendRes.body.success, false);
    assert.equal(resendRes.body.message, 'Email delivery service is temporarily unavailable. Please try again later.');
    assert.equal(resendSaveCalls, 2);
    assert.equal(mockUnverifiedUser.emailVerificationTokenHash, 'prev_verify_hash');
    assert.equal(loggedErrors.length, 1);
    assert.match(loggedErrors[0], /\[Email Delivery Error\] operation=resendVerification code=EAUTH/);
    assert.equal(loggedErrors[0].includes('smtp_secret_user_123'), false);
    assert.equal(loggedErrors[0].includes('smtp_super_secret_pass_999'), false);
    assert.equal(loggedErrors[0].includes('unverified.user@university.edu'), false);
    pass('resendVerification() logs safe diagnostics, restores previous token hash, and preserves HTTP 503 message');

    // 5. forgotPassword() preserves 503 response, rolls back reset token fields, and logs safely
    loggedErrors.length = 0;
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
    User.findOne = () => ({
      select: async () => mockResetUser
    });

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
    assert.equal(forgotRes.body.success, false);
    assert.equal(forgotRes.body.message, 'Email delivery service is temporarily unavailable. Please try again later.');
    assert.equal(forgotSaveCalls, 2);
    assert.equal(mockResetUser.passwordResetTokenHash, 'prev_reset_hash');
    assert.equal(loggedErrors.length, 1);
    assert.match(loggedErrors[0], /\[Email Delivery Error\] operation=forgotPassword code=EAUTH/);
    assert.equal(loggedErrors[0].includes('smtp_secret_user_123'), false);
    assert.equal(loggedErrors[0].includes('smtp_super_secret_pass_999'), false);
    assert.equal(loggedErrors[0].includes('reset.user@university.edu'), false);
    pass('forgotPassword() logs safe diagnostics, restores previous reset hash, and preserves HTTP 503 message');

    console.log('\n================================================================');
    console.log(`EMAIL DIAGNOSTICS SUITE RESULT: ${passed}/${passed} CHECKS PASSED`);
    console.log('================================================================');
  } finally {
    console.error = origConsoleError;
    User.findOne = origUserMethods.findOne;
    User.create = origUserMethods.create;
    User.deleteOne = origUserMethods.deleteOne;
    process.env = prevEnv;
    if (smtpServer) {
      await new Promise((resolve) => smtpServer.close(resolve));
    }
  }
}

runDiagnosticsSuite().catch((err) => {
  console.error('EMAIL DIAGNOSTICS SUITE FAILED:', err);
  process.exit(1);
});
