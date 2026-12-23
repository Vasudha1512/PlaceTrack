# PlaceTrack — Campus Placement & Recruitment Management System

PlaceTrack is a full-stack institutional **Campus Placement Management System** built on the MERN stack (`MongoDB`, `Express.js`, `React`, `Node.js`) with Tailwind CSS. It replaces scattered spreadsheets, manual eligibility screening, and unverified job postings with a single role-governed workflow uniting **Students**, **Corporate Recruiters**, and **Training & Placement Officers (TPO / Admin)**.

The application is deployed and publicly accessible online on **Vercel**, **Render**, and **MongoDB Atlas**.

---

## Live Deployment

| Component | Platform | Live URL | Notes |
|---|---|---|---|
| **Frontend Web App** | Vercel | [https://placetrack-fawn.vercel.app/](https://placetrack-fawn.vercel.app/) | React + Vite SPA with client-side routing via `frontend/vercel.json` |
| **Backend REST API** | Render | [https://placetrack-backend-x2hz.onrender.com](https://placetrack-backend-x2hz.onrender.com) | Health endpoint: `/api/health` |
| **Databases** | MongoDB Atlas | — | Primary `placetrack` (`MONGODB_URI`) & isolated demo `placetrack_demo` (`DEMO_MONGODB_URI`) |

- **Exploring Online (Demo Mode):** Visit [https://placetrack-fawn.vercel.app/](https://placetrack-fawn.vercel.app/), open any portal sign-in page (`/login/student`, `/login/recruiter`, or `/login/admin`), and click **Fill Demo Credentials** followed by **Sign In**. This authenticates passwordlessly against the isolated `placetrack_demo` showcase database without affecting live user records in `placetrack`.
- **Registering New Accounts:** Public registration (`/register/student` and `/register/recruiter`) writes exclusively to the primary database and signs new users in immediately with a JWT session.

---

## Key Features & Objectives

- **Three Dedicated Role Portals:** Strict backend RBAC (`protect` + `authorize`) separates `/student/*`, `/recruiter/*`, and `/admin/*` workflows and API routes.
- **TPO Governance First:** Newly registered companies start as `pending` and require TPO verification (`verified` / `rejected`), and placement drives require TPO approval (`approved` / `rejected`) before students can view or apply.
- **Automated Eligibility Screening:** Server-side evaluation ([eligibility.service.js](backend/services/eligibility.service.js)) validates minimum CGPA, maximum active backlogs, allowed departments, skill matching, and application deadlines.
- **Immediate Registration & Role-Isolated Auth:** Student and Recruiter registrations issue JWT sessions immediately without blocking sign-in on external email verification. Password reset remains supported via hashed single-use tokens and optional SMTP delivery.
- **ATS PDF Resume Generation & Protected Delivery:** Students can generate single-column ATS PDF resumes from saved MongoDB profile fields via `PDFKit` or attach external `http(s)` links. Generated PDFs are streamed privately behind JWT + ownership RBAC with View and Download controls.
- **Persisted Notification Center:** Database-backed workflow notifications ([NotificationBell.jsx](frontend/src/components/navigation/NotificationBell.jsx)) with deduplication, unread badges, filter tabs (`All` / `Unread` / `Read`), pagination, and role-safe navigation.
- **Live Institutional Analytics & CSV Export:** MongoDB aggregations power Student, Recruiter, and TPO dashboards, charts, and formula-sanitized (`CWE-1236`) CSV exports.
- **Primary vs. Demo Database Isolation:** Normal traffic uses `placetrack` (`MONGODB_URI`), while showcase evaluation runs strictly inside `placetrack_demo` (`DEMO_MONGODB_URI` in production or `DEMO_MODE=true` locally via `AsyncLocalStorage` request scoping).

---

## Technology Stack

| Layer | Technologies Used |
|---|---|
| **Frontend** | React 19, Vite 6 (`6.4.6`), Tailwind CSS v4, React Router v7, Axios, Lucide React |
| **Backend** | Node.js (`>= 20.19.0`, native `--watch`), Express 4, Mongoose 9 (`^9.13.6`), `jsonwebtoken` (`HS256`), `bcryptjs`, `express-rate-limit`, `cors`, `dotenv` |
| **PDF & Email** | `pdfkit` (server-side ATS PDF generation), `nodemailer` (SMTP password reset delivery) |
| **Database** | MongoDB (local MongoDB & MongoDB Atlas) |
| **Deployment** | Vercel (Frontend SPA), Render (Backend Web Service), MongoDB Atlas (Cloud DB) |
| **Testing** | Node.js built-in assertions & HTTP integration scripts, Playwright (`@playwright/test` with Google Chrome) |

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["React and Vite SPA"]
        SP["Student Portal (/student/*)"]
        RP["Recruiter Portal (/recruiter/*)"]
        AP["TPO Admin Portal (/admin/*)"]
        API["Axios API Client and Blob Resume Helper (frontend/src/services/api.js)"]
        SP & RP & AP --> API
    end

    subgraph Backend["Express 4 REST API"]
        SEC["CORS Allowlist, Security Headers, and Auth Rate Limiters"]
        SCOPE["Request DB Scope Middleware (dbScope.middleware.js + dbContext.js)"]
        RBAC["JWT Auth and Role RBAC Middleware (HS256, tokenVersion, authorize)"]
        ROUTES["REST Routes (/api/v1/auth, students, companies, drives, applications, admin, notifications, resumes)"]
        PDF["PDFKit Resume Generator (resumeGenerator.service.js)"]
        NOTIF["Notification Service (notification.service.js)"]
        MAIL["Nodemailer SMTP Service for Password Reset (email.service.js)"]
        SEC --> SCOPE --> RBAC --> ROUTES
        ROUTES --> PDF
        ROUTES --> NOTIF
        ROUTES --> MAIL
    end

    subgraph Persistence["Isolated Databases and Private Storage"]
        PDB["Primary MongoDB via MONGODB_URI (placetrack)"]
        DDB["Isolated Demo MongoDB via DEMO_MONGODB_URI (placetrack_demo)"]
        STORAGE["Private Local Disk PDFs (backend/storage/resumes/dbName/)"]
    end

    API -->|"REST JSON or PDF Blob + Bearer JWT"| SEC
    SCOPE -->|"Normal sessions"| PDB
    SCOPE -->|"Demo sessions (dbScope = demo)"| DDB
    PDF --> STORAGE
```

For request flows, lazy chunking, and detailed component notes, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Portal Functionality

### Student Portal
- Public registration (`/register/student`), immediate JWT sign-in, forgot/reset password (`/forgot-password`, `/reset-password`), and login (`/login/student`).
- Academic profile management (`fullName`, `rollNumber`, `department`, `graduationYear`, `CGPA`, `backlogs`, `skills`, `phoneNumber`, `resumeUrl`) with completion tracking.
- **Resume Management (`/student/resume`):** Generate ATS PDF from saved profile (`Generate Resume from Profile`), View/Download protected PDF, or attach external `http(s)` links.
- **Placement Opportunities (`/student/opportunities`):** Search by role/company, filter by skills, location, job type, eligibility status, and application stage; sort and paginate.
- **Eligibility & Applications:** Real-time eligibility breakdown per drive, application submission with resume snapshot, duplicate prevention (`HTTP 409`), scheduled drive date visibility, and 5-stage tracking (`applied`, `under_review`, `shortlisted`, `selected`, `rejected`).
- **Notifications & Settings:** Header Notification Bell with unread badge, filter tabs, deep links, profile settings, and sign-out.

### Recruiter Portal
- Public recruiter registration (`/register/recruiter`), immediate JWT sign-in, password recovery, and login (`/login/recruiter`).
- **Company Profile (`/recruiter/company`):** Manages company verification workflow (`Not Submitted`, `Pending Review`, `Verified`, and `Rejected` with TPO feedback).
- **Placement Drives (`/recruiter/drives`):** Create drives (verified company required), submit/resubmit for TPO approval, filter/search, and manage active status once approved (`myDrives=true`).
- **Applicants & Pipeline (`/recruiter/applicants`):** Search/filter applicants (status, drive, department, minimum CGPA), inspect candidate details, **View** and **Download** authorized candidate PDFs, and progress stages (`Applied -> Under Review -> Shortlisted -> Selected / Rejected`).
- **Dashboard & Notifications:** Company-scoped KPIs, pipeline charts, and alerts for new applications and TPO review decisions.

### TPO / Admin Portal
- Restricted login (`/login/admin`; public admin sign-up is rejected with `HTTP 403`; accounts are provisioned privately via `bootstrap:admin`).
- **Dashboard (`/admin/dashboard`):** Live MongoDB metrics (students, verified/pending companies, active/pending drives, applications, placed students, placement rate), department/pipeline charts, pending queues, and recent activity.
- **Student Directory (`/admin/students`):** Search/filter/sort students, inspect profiles and application histories, **View/Download** candidate resumes, and activate/deactivate accounts.
- **Company Verification (`/admin/companies`):** Filter pending, verified, and rejected companies; approve or reject with required feedback reason.
- **Drive Oversight (`/admin/drives`):** Pending approval queue, approve/reject with reason, and operational drive status control.
- **Applications & Reports (`/admin/applications`, `/admin/reports`):** Campus-wide monitoring, resume access, and formula-sanitized CSV exports (`CWE-1236`).

---

## Screenshots

Genuine screenshots captured from the seeded showcase environment (`placetrack_demo`):

### Student Dashboard
![PlaceTrack Student Dashboard](docs/screenshots/student-dashboard.png)

### Recruiter Dashboard
![PlaceTrack Recruiter Dashboard](docs/screenshots/recruiter-dashboard.png)

### TPO / Admin Dashboard
![PlaceTrack TPO Admin Dashboard](docs/screenshots/tpo-dashboard.png)

---

## Project Directory Structure

```text
PlaceTrack/
├── backend/
│   ├── config/                # db.js (primary + demo connections), dbContext.js (AsyncLocalStorage scope), cors.js
│   ├── controllers/           # auth, student, company, drive, application, admin, notification, resume, health
│   ├── middleware/            # auth.middleware.js, optionalAuth.middleware.js, role.middleware.js, dbScope.middleware.js, errorHandler.js
│   ├── models/                # Mongoose schemas: User, Company, PlacementDrive, Application, Notification
│   ├── routes/                # Express route modules mounted under /api/v1/* and /api/health
│   ├── scripts/               # bootstrapAdmin.js, seedDemoData.js, startDemo.js
│   ├── services/              # eligibility.service.js, email.service.js, notification.service.js, resumeGenerator.service.js
│   ├── storage/               # Private runtime PDF directory (storage/resumes/<dbName>/, git-ignored)
│   ├── tests/                 # Unit, API integration, security, workflow, demo isolation, and Playwright E2E suites
│   └── utils/                 # apiResponse.js, jwt.js, sanitize.js
├── frontend/
│   ├── src/
│   │   ├── components/        # Navigation shell, NotificationBell, AuthSplitLayout, Analytics charts, ActiveFilterBar
│   │   ├── context/           # AuthContext session management
│   │   ├── hooks/             # useAuth, useDebouncedValue, useEscapeKey
│   │   ├── layouts/           # MainLayout, StudentLayout, RecruiterLayout, AdminLayout
│   │   ├── pages/             # Home, Auth pages, Student/Recruiter/Admin portal pages, NotFound
│   │   ├── services/          # Axios client (api.js) and domain API wrappers
│   │   └── utils/             # formatters.js, resumeAccess.js (authenticated Blob PDF viewer/downloader)
│   └── vercel.json            # Vercel SPA rewrite rules preserving routes & query parameters
├── docs/                      # ARCHITECTURE.md, DATABASE_SCHEMA.md, API_REFERENCE.md, SECURITY.md, TESTING.md & screenshots/
├── CODEZERO_ASSESSMENT.md     # Full five-activity CodeZero engineering assessment report
├── DEMO_GUIDE.md              # Local demo showcase accounts, seeded roster & walkthrough guide
├── render.yaml                # Render backend web service deployment specification
└── package.json               # Root monorepo convenience scripts & Playwright test runner
```

---

## Installation & Local Setup (Windows PowerShell)

### Prerequisites
- **Node.js:** `>= 20.19.0` and **npm** `>= 10`
- **MongoDB:** Running locally on `mongodb://127.0.0.1:27017` (or a valid MongoDB Atlas cluster URI)
- **Google Chrome** (for Playwright E2E and browser test suites)

### 1. Install Dependencies
```powershell
git clone https://github.com/Vasudha1512/PlaceTrack.git
cd PlaceTrack

npm install
npm --prefix backend install
npm --prefix frontend install
```

### 2. Configure Environment Files
Copy the provided templates and populate values locally (never commit `.env` files):

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

#### Environment Variables Reference (Names Only)

Never commit `.env` values, database passwords, JWT secrets, or SMTP credentials.

**Backend (`backend/.env`):**
- **Required for normal startup:** `PORT`, `NODE_ENV`, `CLIENT_URL`, `MONGODB_URI`, `JWT_SECRET` (at least 32 random characters in production)
- **Required when running `bootstrap:admin`:** `ADMIN_EMAIL`, `ADMIN_PASSWORD`
- **Optional backend settings:**
  - `JWT_EXPIRE` (token TTL override)
  - `DEMO_MONGODB_URI` (isolated secondary URI targeting exclusively `placetrack_demo` for production `/api/v1/auth/demo-login`)
  - `DEMO_MODE` (local showcase mode flag used by `startDemo.js` / `seedDemoData.js`; prohibited when `NODE_ENV=production`)
  - `APP_URL` and `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `REQUIRE_SMTP` (used for password-reset email delivery via `POST /api/v1/auth/forgot-password`; registration works without SMTP)
  - `RENDER_GIT_COMMIT` (automatically injected by Render at runtime for startup deploy logging)

**Frontend (`frontend/.env` / `frontend/.env.development.local`):**
- **Required (`frontend/.env` or hosting env):** `VITE_API_BASE_URL` (e.g., `http://localhost:5000/api` locally, or the deployed `/api` URL in production)
- **Local-only demo quick-fill (`frontend/.env.development.local`, keep disabled in production builds):** `VITE_ENABLE_DEMO`, `VITE_DEMO_STUDENT_EMAIL`, `VITE_DEMO_STUDENT_PASSWORD`, `VITE_DEMO_RECRUITER_EMAIL`, `VITE_DEMO_RECRUITER_PASSWORD`, `VITE_DEMO_ADMIN_EMAIL`, `VITE_DEMO_ADMIN_PASSWORD`

Complete environment documentation: [docs/ARCHITECTURE.md — Environment Variable Reference](docs/ARCHITECTURE.md#4-environment-variable-reference).

### 3. Bootstrap an Initial Admin Account *(Normal Database)*
```powershell
npm --prefix backend run bootstrap:admin
```
*(Reads `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `backend/.env` to provision your institutional TPO/Admin user. Local demo seeding is **not** required for normal application usage.)*

### 4. Start Local Development Servers
Terminal 1 — Backend API (`http://localhost:5000`, using native Node.js `--watch`):
```powershell
npm run dev:backend
# Or inside backend/: npm run dev
```

Terminal 2 — Frontend SPA (`http://localhost:5173`):
```powershell
npm run dev:frontend
# Or inside frontend/: npm run dev
```

Verify local health:
- Open `http://localhost:5173` in Chrome or check `http://localhost:5000/api/health`.

---

## Normal vs. Demo Environments & Access Policy

### Production Demo Isolation Architecture

PlaceTrack strictly separates live institutional data from interactive demo exploration:

- **Primary Database (`MONGODB_URI` -> `placetrack`):** Serves all normal Student, Recruiter, and TPO accounts registered or provisioned in the application.
- **Isolated Demo Database (`DEMO_MONGODB_URI` -> `placetrack_demo`):** Optional secondary Mongoose connection initialized via `mongoose.createConnection()`.
- **Passwordless Demo Endpoint (`POST /api/v1/auth/demo-login`):** Accepts only `{ role }` (`student`, `recruiter`, or `admin`), rejects credential payloads, and is protected by a dedicated IP rate limiter.
- **Fill Demo Credentials Helper:** On the live Student, Recruiter, and TPO sign-in pages, clicking **Fill Demo Credentials** prepares a passwordless `demoLogin(role)` session without bundling account passwords into the frontend JavaScript bundle.
- **Strict Request Isolation:** Demo JWTs include `isDemoSession: true` and `dbScope: 'demo'`. `dbScope.middleware.js` and `auth.middleware.js` execute demo requests strictly inside an `AsyncLocalStorage` demo scope (`dbContext.js`), ensuring demo sessions never read or modify normal user data in `placetrack`, and normal user tokens cannot query `placetrack_demo`.

### Local Environment Modes

| Mode | Root Command | Backend Command (`cd backend`) | Target MongoDB Database | Intended Use |
|---|---|---|---|---|
| **Normal Dev** | `npm run dev:backend` | `npm run dev` | `placetrack` (`MONGODB_URI`) | Real sign-ups, custom workflows, clean institutional state |
| **Demo Showcase** | `npm run dev:demo` | `npm run dev:demo` | `placetrack_demo` (`DEMO_MODE=true`) | Local showcase evaluation against seeded demo data |
| **Demo Seeder** | `npm run seed:demo` | `npm run seed:demo` | `placetrack_demo` **only** | Idempotently populates demo students, companies, drives, apps, notifications & PDFs |

For local showcase instructions and seeded entity details, see [DEMO_GUIDE.md](DEMO_GUIDE.md).

### TPO / Admin Authentication & Access Policy

- **Restricted Institutional Access:** TPO/Admin access (`/login/admin` and `/admin/*`) is strictly restricted (`role === 'admin'`). Public registration (`POST /api/v1/auth/register`) only permits `student` or `recruiter` roles and rejects `admin` sign-ups (`HTTP 403`).
- **Administrator-Managed Provisioning:** Actual institutional TPO/Admin accounts are provisioned privately on the backend (`npm --prefix backend run bootstrap:admin` using `backend/.env`). Real administrator credentials are private and never shared publicly.
- **Role Isolation:** Signing in with a non-admin account at `/login/admin` terminates the session with an access-denied message, and admin routes enforce `authorize('admin')`.
- **Evaluator / Demo TPO Access:** Reviewers evaluating the live website should navigate to `/login/admin` on [https://placetrack-fawn.vercel.app/](https://placetrack-fawn.vercel.app/) and click **Fill Demo Credentials** -> **Sign In as TPO Admin**. Evaluators running locally in Demo Mode (`npm run seed:demo` + `npm run dev:demo`) can refer to [DEMO_GUIDE.md](DEMO_GUIDE.md).
- **Planned Future Enhancements *(Not Currently Implemented)*:** Self-service onboarding for new institutional TPOs, multi-college tenant isolation, and Super Admin approval workflows.

---

## Database & API Documentation

PlaceTrack persists data across five Mongoose models: **`User`**, **`Company`**, **`PlacementDrive`**, **`Application`**, and **`Notification`**.

```mermaid
erDiagram
    USER ||--o| COMPANY : "recruiter"
    COMPANY ||--o{ PLACEMENT_DRIVE : "company"
    USER ||--o{ PLACEMENT_DRIVE : "createdBy / reviewedBy"
    USER ||--o{ APPLICATION : "student"
    PLACEMENT_DRIVE ||--o{ APPLICATION : "placementDrive"
    USER ||--o{ NOTIFICATION : "recipient / actor"
```

- Schemas, indexes & enums: **[docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md)**
- REST API endpoints & role permissions: **[docs/API_REFERENCE.md](docs/API_REFERENCE.md)**

---

## Resume Generation & Protected Delivery

- **ATS PDF Generator:** [resumeGenerator.service.js](backend/services/resumeGenerator.service.js) generates selectable-text, single-column ATS PDFs via `PDFKit` strictly from stored MongoDB profile data (`fullName`, `email`, `phoneNumber`, `rollNumber`, `department`, `graduationYear`, `CGPA`, `backlogs`, `skills`).
- **DB-Isolated Private Storage:** Generated files write atomically to `backend/storage/resumes/<dbName>/<studentId>.pdf` (never exposed through `express.static`).
- **Authorized Streaming:** `GET /api/v1/resumes/student/:studentId` (`?download=true` for attachment) enforces `protect` + ownership/recruiter/admin RBAC with `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`. Frontend portals fetch protected PDFs via `responseType: 'blob'` in [resumeAccess.js](frontend/src/utils/resumeAccess.js).
- **Sync & External Links:** Profile updates (`PUT /api/v1/students/me`) refresh internal PDFs automatically, missing files regenerate on demand, and external `http(s)` links (`PATCH /api/v1/students/me/resume`) remain supported. Direct binary PDF file upload (`multipart/form-data`) is not implemented.

---

## Notifications

Workflow events (company verification requests/decisions, drive submissions/approvals, new eligible drives, application submissions, and application status updates) persist `Notification` documents with unread deduplication (`{ recipient, dedupeKey }`) and render inside [NotificationBell.jsx](frontend/src/components/navigation/NotificationBell.jsx) with unread badges, `All` / `Unread` / `Read` filters, pagination, and role-safe navigation. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#c-notification-workflow).

---

## Testing & Verification

Database-mutating test suites use isolated disposable local test databases rather than `placetrack` or `placetrack_demo`. See [docs/TESTING.md](docs/TESTING.md) for isolation rules and full suite details.

```powershell
# 1. Core backend & portal suites (auth, company/drive, application, portal & cross-portal)
npm --prefix backend run test:all
npm run test:workflow

# 2. Frontend production build & Playwright E2E suite
npm run build:frontend
npm run test:e2e
# Or run backend test:all + playwright_e2e together:
npm run test:all

# 3. Security, email diagnostics, CORS & authentication reliability suites
node backend/tests/email_failure_diagnostics.test.js
node backend/tests/cors_production_preflight.test.js
node backend/tests/email_verification_password_reset.test.js
node backend/tests/security_auth_audit.test.js
node backend/tests/auth_reliability.test.js

# 4. Eligibility, workflow, demo isolation, analytics, notification, filtering & resume suites
node backend/tests/eligibility_visibility.test.js
node backend/tests/workflow_foundation.test.js
node backend/tests/frontend_workflow.test.js
node backend/tests/dashboard_analytics.test.js
node backend/tests/notification_center.test.js
node backend/tests/search_filtering.test.js
node backend/tests/demo_readiness.test.js
node backend/tests/production_demo_isolation.test.js
node backend/tests/candidate_resume.test.js
node backend/tests/integration_audit.test.js
node backend/tests/verify_demo_showcase.js

# 5. Visual consistency & UI identity verification scripts
node backend/tests/verify_dashboard_visual_consistency.test.js
node backend/tests/verify_logo_border_fix.test.js
node backend/tests/verify_student_demo_personalization.test.js
```

---

## Security, Limitations & Future Improvements

### Implemented Security Controls
Detailed controls (`bcryptjs`, `HS256` JWT + `tokenVersion` revocation, RBAC, dedicated auth/login/demo rate limiters, production CORS origin normalization & strict startup guards, security HTTP headers, regex/CSV injection protection, and private resume storage) are documented in **[docs/SECURITY.md](docs/SECURITY.md)**.

### Current Limitations
- No direct student binary PDF upload (`multipart/form-data`); resumes use profile-derived PDFKit generation or external `http(s)` links.
- Generated PDFs reside on local server disk (`backend/storage/resumes/<dbName>/`), relying on on-demand MongoDB regeneration after ephemeral container restarts.
- Student notification deep links (`?applicationId=` on `Applications.jsx` and `?driveId=` on `Opportunities.jsx`) currently match only against the loaded/filtered result page (documented in [CODEZERO_ASSESSMENT.md](CODEZERO_ASSESSMENT.md) Activity 5).

### Proposed Future Improvements *(Not Yet Implemented)*
- Direct PDF upload with MIME/`%PDF-` verification backed by durable object storage (S3/R2).
- Fetching deep-linked student notification targets directly by ID when an item falls outside page 1.
- Optional student profile fields (`projects`, `internships`, `certifications`) to enrich generated ATS resumes.
- In-app interview scheduling / calendar integration and automated CI workflow checks.

---

## CodeZero Assessment

PlaceTrack includes a five-activity CodeZero development assessment covering: (1) Codebase Analysis, (2) Feature Exploration, (3) Recruiter Notification Deep-Link Bug Fix, (4) Scheduled Drive Date Feature in Student My Applications, and (5) Read-Only Code Review and Testing Analysis. The full assessment, including accurate attribution and verification scope, is documented in [CODEZERO_ASSESSMENT.md](CODEZERO_ASSESSMENT.md).

### What I Learned and How CodeZero Helped Me

Working through the five PlaceTrack activities with CodeZero strengthened how I approach and maintain an existing codebase rather than only writing new code from scratch:

- **Understanding a MERN Architecture Systematically:** During Activity 1, using CodeZero in read-only mode helped me map how React 19 + Vite, Express routes and middleware, Mongoose schemas, and JWT/RBAC rules fit together across the repository before modifying code.
- **Tracing Multi-Portal Workflows End-to-End:** In Activity 2, following the placement application flow across the Student, Recruiter, and TPO/Admin portals clarified how UI actions, eligibility checks, backend validation, and MongoDB persistence connect in practice.
- **Diagnosing Root Causes Before Fixing Bugs:** In Activity 3, CodeZero helped trace the recruiter notification deep-link failure back to paginated list lookups in `Applicants.jsx`, showing why falling back to the already-fetched record resolved the issue cleanly.
- **Coordinating Frontend, Backend, and Documentation in Feature Work:** While adding scheduled placement-drive dates in Activity 4, CodeZero helped keep the Mongoose projection (`application.controller.js`), UTC date formatting (`formatters.js`), desktop/mobile/modal UI (`Applications.jsx`), `docs/API_REFERENCE.md`, and regression tests aligned under owner review and personal UI inspection.
- **Code Review, Risk Awareness, and Testing Discipline:** Through Activity 5's read-only review, I saw how careful inspection uncovers subtle defects (such as the student deep-link pagination gaps in `Applications.jsx` and `Opportunities.jsx`), scalability considerations, and test coverage gaps before changes reach users.

### Visual Evidence

Sequenced screenshots for Activities 1–5 are stored under `docs/screenshots/codezero/`:

#### Activity 1 — Codebase Analysis
- **Evidence Summary:** Read-only repository analysis covering PlaceTrack's React/Vite frontend architecture, Node.js/Express backend architecture, five Mongoose models, and student, recruiter, and TPO portal workflows.

1. **Read-Only Repository Analysis Prompt:**
   ![CodeZero Activity 1 - Repository Analysis Prompt](docs/screenshots/codezero/activity1-01-prompt.png)
2. **Frontend Architecture Analysis (React & Vite):**
   ![CodeZero Activity 1 - Frontend Architecture](docs/screenshots/codezero/activity1-02-frontend-architecture.png)
3. **Backend Architecture Analysis (Node.js & Express):**
   ![CodeZero Activity 1 - Backend Architecture](docs/screenshots/codezero/activity1-03-backend-architecture.png)
4. **MongoDB Database Structure & Mongoose Models:**
   ![CodeZero Activity 1 - MongoDB Models](docs/screenshots/codezero/activity1-04-mongodb-models.png)
5. **Student, Recruiter & TPO Portal Workflows:**
   ![CodeZero Activity 1 - Portal Workflows](docs/screenshots/codezero/activity1-05-portal-workflows.png)

#### Activity 2 — Feature Exploration
- **Evidence Summary:** End-to-end read-only trace of the student placement application workflow covering drive discovery, eligibility evaluation, submission validation, duplicate prevention, MongoDB `Application` storage, and recruiter applicant review.

1. **Feature Exploration Prompt (Student Placement Workflow):**
   ![CodeZero Activity 2 - Feature Exploration Prompt](docs/screenshots/codezero/activity2-01-prompt.jpg)
2. **Drive Discovery & Frontend Fetching (`Opportunities.jsx`):**
   ![CodeZero Activity 2 - Drive Discovery and Fetch](docs/screenshots/codezero/activity2-02-drives-discovery-fetch.png)
3. **Eligibility Evaluation Engine (`eligibility.service.js`):**
   ![CodeZero Activity 2 - Eligibility Calculation](docs/screenshots/codezero/activity2-03-eligibility-calculation.png)
4. **Student Application Submission Handler (`handleConfirmApply`):**
   ![CodeZero Activity 2 - Student Submission](docs/screenshots/codezero/activity2-04-student-submission.png)
5. **Backend Validation & Duplicate Prevention (`applyToDrive`):**
   ![CodeZero Activity 2 - Backend Validation](docs/screenshots/codezero/activity2-05-backend-validation.png)
6. **MongoDB Application Schema & Pipeline Storage:**
   ![CodeZero Activity 2 - MongoDB Application Storage](docs/screenshots/codezero/activity2-06-mongodb-storage.png)
7. **Recruiter Applicant Loading & Status Access (`Applicants.jsx`):**
   ![CodeZero Activity 2 - Recruiter Applicant Review](docs/screenshots/codezero/activity2-07-recruiter-review.png)

#### Activity 3 — Bug Investigation and Fixing
- **Evidence Summary:** Root-cause trace, targeted fix, and `7/7` verification for the recruiter notification deep-link pagination defect affecting applicants outside page 1 (`frontend/src/pages/recruiter/Applicants.jsx` and `backend/tests/notification_center.test.js`).

1. **Bug Investigation & Pagination Root Cause:**
   ![CodeZero Activity 3 - Bug Investigation](docs/screenshots/codezero/activity3-01-bug-investigation.jpg)
2. **Targeted Fix Implementation & Suite Execution:**
   ![CodeZero Activity 3 - Fix Execution](docs/screenshots/codezero/activity3-02-fix-execution.png)
3. **Verification Summary (`7/7` Notification Center Checks & Build):**
   ![CodeZero Activity 3 - Verification Summary](docs/screenshots/codezero/activity3-03-verification-summary.jpg)

#### Activity 4 — Feature Development
- **Evidence Summary:** Implementation of scheduled placement-drive date visibility across the backend projection, UTC formatter, and Student My Applications UI (`frontend/src/pages/student/Applications.jsx`), alongside reported `30/30` student application, `12/12` search/filtering, and Vite build verification.

1. **Implementation & Verification Summary (5 Approved Files & Suite Results):**
   ![CodeZero Activity 4 - Implementation and Verification](docs/screenshots/codezero/activity4-01-implementation-verification.jpg)
2. **Student My Applications Live View (`SCHEDULED DRIVE DATE` Column):**
   ![CodeZero Activity 4 - My Applications Scheduled Drive Date UI](docs/screenshots/codezero/activity4-02-my-applications-ui.png)

#### Activity 5 — Code Review and Testing
- **Evidence Summary:** Read-only code quality, security, and workflow review covering overall findings, positive security controls, both distinct student deep-link pagination defects (`Applications.jsx` and `Opportunities.jsx`), security/scalability tables, test coverage observations, and recommended improvements (no tests executed during this activity).

1. **Overall Code Review Summary & Positive Findings (Sections 1–2):**
   ![CodeZero Activity 5 - Overall Summary and Positive Findings](docs/screenshots/codezero/activity5-01-overall-summary-positive.png)
2. **Student Notification Deep-Link Findings (`Applications.jsx` & `Opportunities.jsx`, Section 3):**
   ![CodeZero Activity 5 - Student Notification Deep-Link Findings](docs/screenshots/codezero/activity5-02-student-deep-link-findings.png)
3. **Security Findings & Additional Code-Review Findings Tables (Sections 4–5):**
   ![CodeZero Activity 5 - Security and Code Review Findings](docs/screenshots/codezero/activity5-03-security-and-code-review.png)
4. **Test Coverage Observations & Recommended Improvements (Sections 6–7):**
   ![CodeZero Activity 5 - Test Coverage and Recommendations](docs/screenshots/codezero/activity5-04-test-coverage-recommendations.jpg)
