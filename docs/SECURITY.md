# PlaceTrack — Security Architecture & Known Risks

> **Audit Note:** PlaceTrack implements application-level authentication, RBAC, and validation controls and reports **`0` known npm audit vulnerabilities** across root, backend (`mongoose@9.13.6`, `mongodb@7.9.1`), and frontend (`vite@6.4.6`) as of Phase 31.2. Always verify deployment environment secrets, CORS allowlists, SMTP credentials, and database TLS before production launch.

---

## 1. Implemented Security Controls

### Authentication, Password Policy & Session Revocation
- **Password Hashing:** `bcryptjs` hashing on `User` pre-save hooks; `password` is excluded by default (`select: false`) and stripped via `toJSON()`.
- **Password Policy ([sanitize.js](../backend/utils/sanitize.js)):** Requires `8–72` UTF-8 bytes with at least one uppercase letter, one lowercase letter, and one digit.
- **Email Verification:** New `student` and `recruiter` registrations fail closed (`isEmailVerified: false`), hash 32-byte random verification tokens with SHA-256 (`crypto.randomBytes(32)`), and withhold login JWTs (`HTTP 403`) until verified. In `NODE_ENV=production` (or when `REQUIRE_SMTP=true`), valid `SMTP_*` and `APP_URL` environment variables are strictly mandatory (`HTTP 503` + orphan user rollback on failure, never exposing dev preview URLs); in local development without SMTP (`NODE_ENV !== 'production' && REQUIRE_SMTP !== 'true'`), email verification stays active via a non-production `📧 [DEV EMAIL PREVIEW]` link rather than silently bypassing verification.
- **Password Recovery & Session Invalidation:** `forgot-password` / `reset-password` return generic non-enumerating 200 responses, enforce single-use hashed expiring tokens, and increment `User.tokenVersion` so all previously issued JWTs fail `auth.middleware.js` verification (`HTTP 401`).
- **Admin Isolation:** Public registration of `admin` returns `HTTP 403`. Admins are provisioned strictly via `npm --prefix backend run bootstrap:admin` reading `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `backend/.env` (never CLI args).

### Authorization & Ownership Enforcement
- **JWT Pinning ([jwt.js](../backend/utils/jwt.js)):** Explicitly signs and verifies tokens using `HS256` (`algorithms: ['HS256']`). Production startup fails fast if `JWT_SECRET` is missing, `< 32` characters, or uses insecure placeholders.
- **Middleware Stack:** `protect` verifies token signature, expiry, `decoded.role === user.role`, `tokenVersion`, `isEmailVerified`, and `isActive`; `authorize(...roles)` enforces route-level RBAC server-side.
- **Resource Scoping:**
  - Recruiters with `myDrives=true` or `/applications/recruiter` are strictly scoped to their own verified `Company`; unverified companies cannot publish or activate drives.
  - Candidate PDFs (`GET /api/v1/resumes/student/:studentId`) allow only the student owner, a verified recruiter whose drive the student applied to, or an Admin/TPO. Cross-student internal path spoofing in `PATCH /me/resume`, `PUT /me`, or `POST /applications/:driveId` is rejected with `HTTP 400`.
  - Notification reads/updates check `notification.recipient === req.user._id` (`HTTP 403` otherwise).

### Transport, Input, CSV & Filesystem Protections
- **Security Headers & CORS ([server.js](../backend/server.js)):** Sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, production `Strict-Transport-Security`, disabled `x-powered-by`, `trust proxy: 1`, `100kb` payload caps, and origin allowlist CORS (forbids `*` in production).
- **Rate Limiting ([auth.routes.js](../backend/routes/auth.routes.js)):** Endpoint-specific rate limiters on login, registration, email verification, resend, forgot/reset password, and `/auth/me`.
- **Sanitization:** `escapeRegex()` guards regex queries against ReDoS/injection; [Reports.jsx](../frontend/src/pages/admin/Reports.jsx) neutralizes CSV formula injection (`=`, `+`, `-`, `@`, tab, CR) (`CWE-1236`).
- **Private PDF Storage:** Files reside outside static hosting (`backend/storage/resumes/<dbName>/`) keyed by validated 24-hex ObjectId (`path.resolve` containment check) and served with `Cache-Control: private, no-store`.

---

## 2. Primary vs. Demo Database Isolation
- Normal runtime uses `placetrack` (`MONGODB_URI`); `DEMO_MODE=true` is rejected in `NODE_ENV=production` ([db.js](../backend/config/db.js)).
- `seedDemoData.js` refuses execution in `NODE_ENV=production` or against any database not ending in `_demo`.
- In production, reserved demo accounts cannot log in or register. Frontend demo quick-fill helpers exist only when `import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO === 'true'` and are stripped from `vite build`.

---

## 3. Dependency Audit Status (Resolved in Phases 31.1 & 31.2)
Verified via `npm audit` across root, `backend/`, and `frontend/`:
- **Root:** `0` vulnerabilities (`@playwright/test@1.58.2`).
- **Frontend:** `0` vulnerabilities (`vite@6.4.6`).
- **Backend:** `0` vulnerabilities (`mongoose@9.13.6`, `mongodb@7.9.1`, `bson@7.4.0`):
  1. **Nodemon / Minimatch Removal (Phase 31.1):** Removed `nodemon@3.1.14` and transitive `minimatch@10.2.6` (`GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4`), replacing `dev` and `dev:demo` scripts with native `node --watch` (requires Node.js `>= 20.19.0`).
  2. **Mongoose 9 & MongoDB Driver 7 Upgrade (Phase 31.2):** Upgraded `mongoose` from `8.24.15` to `9.13.6` (resolving transitive `mongodb@6.20.0` to `7.9.1`), eliminating `GHSA-qmhq-mh7j-xr7c`, `GHSA-77w5-j825-v4qm`, and `GHSA-c5cf-gf4q-92vj`.
