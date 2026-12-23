/**
 * PlaceTrack — CORS Normalization & Production Preflight Regression Suite
 * Covers:
 * - Exact Vercel origin acceptance in production
 * - Whitespace, BOM, zero-width characters, NBSP, ordinary and smart quotes
 * - Accidental CLIENT_URL= prefix
 * - Comma-, semicolon-, and newline-separated entries
 * - URL casing, default HTTPS port (:443), and path/trailing-slash normalization
 * - Strict rejection of unknown, malformed, and wildcard origins in production
 * - Preservation of development-only localhost & wildcard behavior
 */

import assert from 'node:assert/strict';
import express from 'express';
import cors from 'cors';

import { normalizeOrigin, parseConfiguredOrigins, buildAllowedOrigins, createCorsOptions } from '../config/cors.js';
import { validateProductionSecurityConfig } from '../utils/jwt.js';
import { resolveRequestDbScopeMiddleware } from '../middleware/dbScope.middleware.js';
import authRoutes from '../routes/auth.routes.js';
import { errorHandler } from '../middleware/errorHandler.js';

let passed = 0;
function pass(title, detail = '') {
  passed++;
  console.log(`PASS [${String(passed).padStart(2, '0')}] ${title}${detail ? ` — ${detail}` : ''}`);
}

function listenServer(app) {
  return new Promise((resolve, reject) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve({ server: srv, port: srv.address().port }));
    srv.on('error', reject);
  });
}

async function runCorsSuite() {
  console.log('================================================================');
  console.log('   PRODUCTION CORS PREFLIGHT & ORIGIN NORMALIZATION SUITE       ');
  console.log('================================================================\n');

  const prevEnv = { ...process.env };
  let srv;

  try {
    // 1. Canonical URL normalization checks
    assert.equal(normalizeOrigin(' https://placetrack-fawn.vercel.app/ '), 'https://placetrack-fawn.vercel.app');
    assert.equal(normalizeOrigin('"https://placetrack-fawn.vercel.app/"'), 'https://placetrack-fawn.vercel.app');
    assert.equal(normalizeOrigin('\uFEFF\u200B\u00A0\u201Chttps://placetrack-fawn.vercel.app/\u201D\u200D'), 'https://placetrack-fawn.vercel.app');
    assert.equal(normalizeOrigin('CLIENT_URL="https://placetrack-fawn.vercel.app/"'), 'https://placetrack-fawn.vercel.app');
    assert.equal(normalizeOrigin('HTTPS://PlaceTrack-Fawn.vercel.app:443/login/student?next=/'), 'https://placetrack-fawn.vercel.app');
    assert.equal(normalizeOrigin('ftp://placetrack-fawn.vercel.app'), '');
    assert.equal(normalizeOrigin('not-a-valid-origin'), '');
    assert.equal(normalizeOrigin('https://user:pass@placetrack-fawn.vercel.app'), '');
    pass('normalizeOrigin handles BOM, zero-width, smart quotes, CLIENT_URL= prefix, casing, default ports, paths, and rejects malformed URLs');

    // 2. Comma-, semicolon-, and newline-separated entries
    assert.deepEqual(
      parseConfiguredOrigins(
        'CLIENT_URL=\u201Chttps://placetrack-fawn.vercel.app/\u201D;\nhttps://PREVIEW.example.com:443/app, invalid-entry\nhttp://localhost:5173/'
      ),
      ['https://placetrack-fawn.vercel.app', 'https://preview.example.com', 'http://localhost:5173']
    );
    assert.deepEqual(
      buildAllowedOrigins({ isProduction: true, clientUrl: ' \uFEFFCLIENT_URL=https://placetrack-fawn.vercel.app/ ' }),
      ['https://placetrack-fawn.vercel.app']
    );
    pass('parseConfiguredOrigins supports comma, semicolon, and newline delimiters cleanly');

    // 3. Development defaults and dev-only wildcard preserved
    const devOrigins = buildAllowedOrigins({ isProduction: false, clientUrl: '' });
    assert.ok(devOrigins.includes('http://localhost:5173'));
    assert.ok(devOrigins.includes('http://127.0.0.1:5173'));

    const devWildcardOpts = createCorsOptions({ isProduction: false, clientUrl: '*' });
    await new Promise((resolve, reject) => {
      devWildcardOpts.origin('https://any-dev-preview.example.com', (err, ok) => {
        if (err || !ok) return reject(err || new Error('Expected dev wildcard allow'));
        resolve();
      });
    });
    pass('Development default localhost origins and dev-only wildcard behavior preserved');

    // 4. Production guard continues blocking wildcard '*', empty, and invalid CLIENT_URL
    process.env.NODE_ENV = 'production';
    process.env.DEMO_MODE = 'false';
    process.env.JWT_SECRET = 'cors_suite_high_entropy_production_secret_key_over_32_chars';
    process.env.MONGODB_URI = 'mongodb+srv://u:p@cluster.mongodb.net/placetrack';
    process.env.DEMO_MONGODB_URI = 'mongodb+srv://u:p@cluster.mongodb.net/placetrack_demo';

    for (const badClientUrl of ['', '   ', '*', '"*"', '*/', 'https://placetrack-fawn.vercel.app, *', 'not-a-url']) {
      process.env.CLIENT_URL = badClientUrl;
      assert.throws(() => validateProductionSecurityConfig(), /CLIENT_URL/, `Expected throw for CLIENT_URL='${badClientUrl}'`);
    }
    process.env.CLIENT_URL = '\uFEFFCLIENT_URL=\u201Chttps://PlaceTrack-Fawn.vercel.app:443/login\u201D;\nhttps://other.example.com/';
    validateProductionSecurityConfig();
    pass('Production security guard rejects empty, malformed, and wildcard CLIENT_URL while accepting normalized Vercel origin');

    // 5. Production wildcard never allowed even if createCorsOptions is invoked directly with '*'
    const prodWildcardGuard = createCorsOptions({ isProduction: true, clientUrl: '*' });
    await new Promise((resolve, reject) => {
      prodWildcardGuard.origin('https://placetrack-fawn.vercel.app', (err) => {
        if (!err || !err.message.includes('CORS policy violation')) {
          return reject(new Error('Production must never allow arbitrary origins via *'));
        }
        resolve();
      });
    });
    pass('Production CORS option handler never permits wildcard * origins');

    // 6. Full Express middleware chain test (cors -> options -> json -> dbScope -> authRoutes -> errorHandler)
    const app = express();
    const corsOpts = createCorsOptions({
      isProduction: true,
      clientUrl: '\uFEFFCLIENT_URL=\u201Chttps://PlaceTrack-Fawn.vercel.app:443/\u201D\n; https://secondary.example.com/path'
    });
    const corsMw = cors(corsOpts);
    app.use(corsMw);
    app.options('*', corsMw);
    app.use(express.json({ limit: '100kb' }));
    app.use(resolveRequestDbScopeMiddleware);
    app.use('/api/v1/auth', authRoutes);
    app.use(errorHandler);

    srv = await listenServer(app);
    const base = `http://127.0.0.1:${srv.port}`;
    const allowedOrigin = 'https://placetrack-fawn.vercel.app';
    const disallowedOrigin = 'https://untrusted.example.com';

    // 6a. Preflight OPTIONS for /api/v1/auth/demo-login & /api/v1/auth/login succeed with 204
    for (const path of ['/api/v1/auth/demo-login', '/api/v1/auth/login']) {
      const preflight = await fetch(`${base}${path}`, {
        method: 'OPTIONS',
        headers: {
          Origin: allowedOrigin,
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'content-type,authorization'
        }
      });
      assert.equal(preflight.status, 204, `Preflight ${path} expected 204, got ${preflight.status}`);
      assert.equal(preflight.headers.get('access-control-allow-origin'), allowedOrigin);
      assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true');
      assert.ok(preflight.headers.get('access-control-allow-methods')?.includes('POST'));
      assert.ok(preflight.headers.get('access-control-allow-headers')?.toLowerCase().includes('content-type'));
    }
    pass('OPTIONS preflights for demo-login and login return 204 with full CORS headers under messy CLIENT_URL formatting');

    // 6b. Actual POST /api/v1/auth/demo-login from allowed origin exposes readable response with ACAO header
    const demoPost = await fetch(`${base}/api/v1/auth/demo-login`, {
      method: 'POST',
      headers: { Origin: allowedOrigin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'student' })
    });
    assert.equal(demoPost.status, 503);
    assert.equal(demoPost.headers.get('access-control-allow-origin'), allowedOrigin);
    const demoJson = await demoPost.json();
    assert.equal(demoJson.success, false);
    assert.ok(demoJson.message.includes('demo database'));
    pass('POST /api/v1/auth/demo-login exposes readable JSON response with Access-Control-Allow-Origin');

    // 6c. Disallowed origins remain strictly blocked with HTTP 403 and zero ACAO header
    const blockedPreflight = await fetch(`${base}/api/v1/auth/demo-login`, {
      method: 'OPTIONS',
      headers: { Origin: disallowedOrigin, 'Access-Control-Request-Method': 'POST' }
    });
    assert.equal(blockedPreflight.status, 403);
    assert.equal(blockedPreflight.headers.get('access-control-allow-origin'), null);

    const blockedPost = await fetch(`${base}/api/v1/auth/login`, {
      method: 'POST',
      headers: { Origin: disallowedOrigin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.com', password: 'x' })
    });
    assert.equal(blockedPost.status, 403);
    assert.equal(blockedPost.headers.get('access-control-allow-origin'), null);
    pass('Disallowed origin continues to be strictly blocked with HTTP 403 and zero ACAO header');

    console.log('\n================================================================');
    console.log(`CORS REGRESSION SUITE RESULT: ${passed}/${passed} CHECKS PASSED`);
    console.log('================================================================');
  } finally {
    process.env = prevEnv;
    if (srv) srv.server.close();
  }
}

runCorsSuite().catch((err) => {
  console.error('CORS REGRESSION SUITE FAILED:', err);
  process.exit(1);
});
