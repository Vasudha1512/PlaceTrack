# PlaceTrack — Campus Placement & Recruitment Management System

PlaceTrack is a full-stack institutional **Campus Placement Management System** built on the MERN stack (`MongoDB`, `Express.js`, `React`, `Node.js`) with Tailwind CSS. It replaces scattered spreadsheets, manual eligibility checks, and unverified job postings with one role-governed workflow uniting **Students**, **Corporate Recruiters**, and **Training & Placement Officers (TPO / Admin)**.

---

## Key Features & Objectives

- **Three Dedicated Role Portals:** Strict backend RBAC separates `/student/*`, `/recruiter/*`, and `/admin/*` workflows.
- **TPO Governance First:** Newly registered companies require TPO verification (`pending` -> `verified`/`rejected`), and placement drives require explicit TPO approval (`pending` -> `approved`/`rejected`) before students can view or apply.
- **Automated Eligibility Screening:** Server-side evaluation verifies minimum CGPA, maximum active backlogs, allowed departments, required skills, and application deadlines (`backend/services/eligibility.service.js`).
- **ATS PDF Resume Generation & Protected Access:** Students generate clean, single-column ATS PDF resumes derived strictly from saved MongoDB profile fields (`PDFKit`) or link external `http(s)` cloud documents. Internal PDFs are streamed privately behind JWT + ownership RBAC with View and Download support.
- **Persisted Notification Center:** Database-backed, deduplicated workflow alerts (`Notification` model) with unread counters, tabs, pagination, and role-safe deep linking.
- **Live Institutional Analytics & CSV Export:** Real MongoDB aggregations power Student, Recruiter, and TPO dashboards, charts, and formula-sanitized (`CWE-1236`) CSV exports.
- **Strict Demo vs. Primary DB Isolation:** Normal development uses `placetrack`, while an explicit showcase environment uses `placetrack_demo` (`npm run seed:demo`, `npm run dev:demo`).

---

## Technology Stack

| Layer | Technologies Used |
|---|---|
| **Frontend** | React 19, Vite 6, Tailwind CSS v4, React Router v7, Axios, Lucide React |
| **Backend** | Node.js (`>= 20.19.0`, native `--watch`), Express 4, Mongoose 9 (`9.13.6`, MongoDB Driver `7.9.1`), JSON Web Tokens (`jsonwebtoken`, HS256), `bcryptjs`, `express-rate-limit`, `cors`, `dotenv` |
| **PDF & Email** | `pdfkit` (server-side ATS resume generation), `nodemailer` (SMTP verification & password reset emails) |
| **Database** | MongoDB |
| **Testing** | Node.js built-in assertions & HTTP integration scripts, Playwright (`@playwright/test` with Google Chrome) |

---

## CodeZero Assessment

PlaceTrack includes a five-activity CodeZero development assessment covering: (1) Codebase Analysis, (2) Feature Exploration, (3) Recruiter Notification Deep-Link Bug Fix, (4) Scheduled Drive Date Feature in Student My Applications, and (5) Read-Only Code Review and Testing Analysis. The full assessment, including accurate attribution and verification scope, is available in [CODEZERO_ASSESSMENT.md](CODEZERO_ASSESSMENT.md).

This assessment distinguishes CodeZero-assisted implementation and review work from project-owner approval, review of reported test/build results, and personal inspection of feature views. Sequenced screenshots for Activities 1–5 have been added under `docs/screenshots/codezero/`.

### What I Learned and How CodeZero Helped Me

Working through the five PlaceTrack activities with CodeZero strengthened how I approach and maintain an existing codebase rather than only writing new code from scratch:

- **Understanding a MERN Architecture Systematically:** During Activity 1, using CodeZero in read-only mode helped me map how React 19 + Vite, Express routes and middleware, Mongoose schemas, and JWT/RBAC rules fit together across the repository before touching any code.
- **Tracing Multi-Portal Workflows End-to-End:** In Activity 2, following the placement application flow across the Student, Recruiter, and TPO/Admin portals clarified how UI actions, eligibility checks, backend validation, and MongoDB persistence connect in practice.
- **Diagnosing Root Causes Before Fixing Bugs:** In Activity 3, instead of guessing at a UI patch, CodeZero helped trace the recruiter notification deep-link failure back to paginated list lookups in `Applicants.jsx`. Seeing the full request path made it clear why a minimal fallback using the already-fetched record resolved the issue safely.
- **Coordinating Frontend, Backend, and Documentation in Feature Work:** While adding scheduled placement-drive dates in Activity 4, CodeZero helped ensure consistency across the Mongoose projection (`application.controller.js`), UTC date formatting (`formatters.js`), desktop/mobile/modal UI (`Applications.jsx`), `docs/API_REFERENCE.md`, and test coverage—which I then approved, reviewed via reported test/build outputs, and personally inspected in the UI.
- **Code Review, Risk Awareness, and Testing Discipline:** Through Activity 5's read-only review, I saw how reviewing existing code uncovers subtle defects (such as the student deep-link pagination gaps in `Applications.jsx` and `Opportunities.jsx`), scalability bottlenecks, and gaps in test coverage before changes reach users.

Overall, CodeZero was most valuable as a structured pair-analysis aid—helping me read unfamiliar code paths faster, evaluate edge cases across layers, and make targeted, well-tested changes while keeping all architectural decisions, approvals, and inspections under my own review.

### Visual Evidence

Screenshots for Activities 1–5 were exported cleanly into repository image files (duplicate captures excluded and activity attribution preserved).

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
- **Evidence Summary:** Root-cause trace, targeted fix, and `7/7` verification for the recruiter notification deep-link pagination defect affecting applicants outside page 1 (`frontend/src/pages/recruiter/Applicants.jsx` and `backend/tests/phase22_notification_center.test.js`).

1. **Bug Investigation & Pagination Root Cause:**
   ![CodeZero Activity 3 - Bug Investigation](docs/screenshots/codezero/activity3-01-bug-investigation.jpg)
2. **Targeted Fix Implementation & Suite Execution:**
   ![CodeZero Activity 3 - Fix Execution](docs/screenshots/codezero/activity3-02-fix-execution.png)
3. **Verification Summary (`7/7` Phase 22 Checks & Build):**
   ![CodeZero Activity 3 - Verification Summary](docs/screenshots/codezero/activity3-03-verification-summary.jpg)

#### Activity 4 — Feature Development
- **Evidence Summary:** Implementation of scheduled placement-drive date visibility across the backend projection, UTC formatter, and Student My Applications UI (`frontend/src/pages/student/Applications.jsx`), alongside reported `30/30` student application, `12/12` Phase 23, and Vite build verification.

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

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["React + Vite SPA (localhost:5173)"]
        SP["Student Portal (/student/*)"]
        RP["Recruiter Portal (/recruiter/*)"]
        AP["TPO / Admin Portal (/admin/*)"]
        API["Axios Client + Blob Resume Helper\n(frontend/src/services/api.js)"]
        SP & RP & AP --> API
    end

    subgraph Backend["Express 4 REST API (localhost:5000)"]
        SEC["CORS Allowlist + Security Headers +\nAuth Rate Limiters"]
        RBAC["Auth & Role Middleware\n(HS256 JWT, tokenVersion, isEmailVerified, RBAC)"]
        ROUTES["REST Routes (/api/v1/*)\nauth, students, companies, drives,\napplications, admin, notifications, resumes"]
        PDF["PDFKit Resume Generator\n(resumeGenerator.service.js)"]
        NOTIF["Persisted Notification Service\n(notification.service.js)"]
        MAIL["Nodemailer SMTP Service\n(email.service.js)"]
        SEC --> RBAC --> ROUTES
        ROUTES --> PDF
        ROUTES --> NOTIF
        ROUTES --> MAIL
    end

    subgraph Persistence["Database & Private File Storage"]
        MDB[("MongoDB\nplacetrack | placetrack_demo")]
        STORAGE[("Local Disk PDFs (No Static Hosting)\nbackend/storage/resumes/<db>/")]
    end

    API -->|"REST JSON / PDF Blob + Bearer JWT"| SEC
    ROUTES --> MDB
    PDF --> STORAGE
```

For full request flows, frontend chunking, and environment variable specs, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Portal Functionality

### Student Portal
- Public registration (`/register/student`), email verification (`/verify-email`), resend verification, forgot/reset password, and login (`/login/student`).
- Academic profile management (`fullName`, `rollNumber`, `department`, `graduationYear`, `CGPA`, `backlogs`, `skills`, `phoneNumber`, `resumeUrl`) with profile-completion tracking.
- **Resume Management (`/student/resume`):** Generate ATS PDF from profile (`Generate Resume from Profile`), View/Download protected PDF, or save external `http(s)` links.
- **Placement Opportunities (`/student/opportunities`):** Search by role/company, filter by skills, location, job type, eligibility status, and application stage; sort and paginate.
- **Eligibility & Applications:** Real-time eligibility breakdown per drive, application submission with resume snapshot, duplicate prevention (`HTTP 409`), and 5-stage tracking (`applied`, `under_review`, `shortlisted`, `selected`, `rejected`).
- **Notifications & Settings:** Header Notification Bell with unread badge, deep links to eligible drives/applications, settings, and logout.

### Recruiter Portal
- Public recruiter registration (`/register/recruiter`), email verification, and login (`/login/recruiter`).
- **Company Profile (`/recruiter/company`):** Supports `Not Submitted`, `Pending Review`, `Verified`, and `Rejected` (displaying TPO rejection reason).
- **Drive Management (`/recruiter/drives`):** Create drives (verified company required), submit/resubmit for TPO approval, filter/search, and activate once TPO-approved. Strictly scoped to own company (`myDrives=true`).
- **Applicants & Pipeline (`/recruiter/applicants`):** Search/filter applicants (status, drive, department, min CGPA), inspect candidate details, **View** and **Download** authorized candidate PDFs, and transition candidates (`Applied -> Under Review -> Shortlisted -> Selected / Rejected`).
- **Dashboard & Notifications:** Company-scoped KPIs, pipeline charts, and alerts for new applications & TPO decisions.

### TPO / Admin Portal
- Private login (`/login/admin`; public admin signup is blocked; provisioned via `bootstrap:admin`).
- **Dashboard (`/admin/dashboard`):** Live MongoDB totals (students, verified/pending companies, active/pending drives, applications, unique placed students, placement rate), department/pipeline charts, pending queues, and recent activity.
- **Students Directory (`/admin/students`):** Search/filter/sort students, inspect profiles & application histories, **View/Download** candidate resumes, and activate/deactivate accounts.
- **Company Verification (`/admin/companies`):** Review pending, verified, and rejected companies; approve or reject with required feedback reason.
- **Drive Oversight (`/admin/drives`):** Pending approval queue, approve/reject with reason, operational status control.
- **Applications & Reports (`/admin/applications`, `/admin/reports`):** Campus-wide monitoring, resume View/Download, and formula-sanitized CSV exports.

---

## Screenshots

Genuine screenshots captured from the seeded local demonstration environment (`placetrack_demo`):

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
│   ├── config/          # Dual-database MongoDB connector (placetrack vs placetrack_demo)
│   ├── controllers/     # Auth, Student, Company, Drive, Application, Admin, Notification, Resume, Health
│   ├── middleware/      # protect (JWT + tokenVersion + verified check), authorize RBAC, errorHandler
│   ├── models/          # Mongoose schemas: User, Company, PlacementDrive, Application, Notification
│   ├── routes/          # Express route definitions under /api/v1/* and /api/health
│   ├── scripts/         # bootstrapAdmin.js, seedDemoData.js, startDemo.js
│   ├── services/        # eligibility.service.js, email.service.js, notification.service.js, resumeGenerator.service.js
│   ├── storage/         # Ignored DB-namespaced runtime PDF folder (storage/resumes/<db>/)
│   ├── tests/           # Backend unit/integration/security/demo/Playwright E2E test suites
│   └── utils/           # apiResponse.js, jwt.js, sanitize.js
├── frontend/
│   ├── src/
│   │   ├── components/  # Shared Navigation shell, NotificationBell, AuthSplitLayout, Analytics charts, ActiveFilterBar
│   │   ├── context/     # AuthContext session management
│   │   ├── hooks/       # useAuth, useDebouncedValue, useEscapeKey
│   │   ├── layouts/     # MainLayout, StudentLayout, RecruiterLayout, AdminLayout
│   │   ├── pages/       # Home, Auth pages, Student/Recruiter/Admin portal pages
│   │   ├── services/    # Axios API client & modular domain service wrappers
│   │   └── utils/       # formatters.js, resumeAccess.js (authenticated Blob PDF viewer/downloader)
├── docs/                # Detailed ARCHITECTURE, DATABASE_SCHEMA, API_REFERENCE, SECURITY, TESTING docs & screenshots
├── DEMO_GUIDE.md        # Complete local showcase credentials, 10-student roster & presentation flow
└── package.json         # Root monorepo convenience scripts & Playwright test runner
```

---

## Installation & Local Setup (Windows PowerShell)

### Prerequisites
- **Node.js:** `>= 20.19.0` (verified on Node `v24.19.0`) and **npm** `>= 10`
- **MongoDB:** Running locally on `mongodb://127.0.0.1:27017` (or a valid MongoDB Atlas URI)
- **Google Chrome** (for Playwright browser tests)

### 1. Install Dependencies
```powershell
git clone <repository-url>
cd PlaceTrack

npm install
npm --prefix backend install
npm --prefix frontend install
```

### 2. Configure Environment Files
Copy the provided templates and populate local values (never commit `.env` files):

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

Minimum variables in `backend/.env` for local normal development:
- `PORT=5000`
- `NODE_ENV=development`
- `CLIENT_URL=http://localhost:5173`
- `MONGODB_URI=mongodb://127.0.0.1:27017/placetrack`
- `JWT_SECRET=<random_string_at_least_32_characters>`
- `ADMIN_EMAIL` & `ADMIN_PASSWORD` (for `bootstrap:admin`)
- `APP_URL=http://localhost:5173` and `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (**strictly required in `NODE_ENV=production`** or when `REQUIRE_SMTP=true`). In local `NODE_ENV=development` without external SMTP credentials (`REQUIRE_SMTP` not `'true'`), email verification stays enabled via a safe **Local Development Verification Preview**: `POST /api/v1/auth/register` displays an in-page **"Verify Email Now (Local Dev)"** link on `StudentRegister` / `RecruiterRegister` and logs the `📧 [DEV EMAIL PREVIEW]` URL in the backend terminal (`resend-verification` and `forgot-password` log to the backend terminal without exposing enumeration in JSON).

Minimum variables in `frontend/.env`:
- `VITE_API_BASE_URL=http://localhost:5000/api`
- `VITE_ENABLE_DEMO=false` *(keep `false` in `.env`; only set `true` in `frontend/.env.development.local` for local demo quick-fill)*

Complete variable reference: [docs/ARCHITECTURE.md — Environment Variable Reference](docs/ARCHITECTURE.md#4-environment-variable-reference).

### 3. Bootstrap an Admin Account (Normal Database)
```powershell
npm --prefix backend run bootstrap:admin
```

### 4. Run the Application
Terminal 1 — Backend API (`http://localhost:5000`, using native Node.js `--watch` without Nodemon):
```powershell
npm run dev:backend
# Or from backend/: npm run dev  (runs: node --watch server.js)
```

Terminal 2 — Frontend UI (`http://localhost:5173`):
```powershell
npm run dev:frontend
# Or from frontend/: npm run dev
```

Verify API health:
- Open `http://localhost:5173` in Chrome (check the **Live API Connectivity** section) or probe `http://localhost:5000/api/health`.

---

## Normal vs. Demo Environments

PlaceTrack enforces strict database separation:

| Mode | Root Command | Backend Command (`cd backend`) | Active MongoDB Database | Intended Use |
|---|---|---|---|---|
| **Normal Dev** | `npm run dev:backend` | `npm run dev` | `placetrack` (`MONGODB_URI`) | Real registrations, custom testing, clean institutional state |
| **Demo Showcase** | `npm run dev:demo` | `npm run dev:demo` | `placetrack_demo` (`DEMO_MODE=true`) | Portfolio/college evaluation with seeded 10 students, 6 companies, 12 drives, 28 apps, 18 notifications |
| **Demo Seeder** | `npm run seed:demo` | `npm run seed:demo` | `placetrack_demo` **only** | Idempotently populates/refreshes demo records & 10 ATS PDFs |

- **Registration target note:** Any new student/recruiter sign-up writes to **whichever database (`placetrack` or `placetrack_demo`) the currently running backend connects to**.
- **Production rule:** Demo accounts and seeded companies (E Clerks, TCS, Infosys, Accenture, Capgemini, Wipro; student **Vasudha Ghadi / Vasu Ghadi**; TPO **Adhiraj Jadhav**) are **showcase-only**. Never connect a public production deployment to `placetrack_demo` (`db.js` and `seedDemoData.js` block `DEMO_MODE` in `NODE_ENV=production`).
- See [DEMO_GUIDE.md](DEMO_GUIDE.md) for demo credentials and walkthrough steps.

### TPO / Admin Authentication & Access Policy

- **Restricted Institutional Access:** TPO/Admin access (`/login/admin` and `/admin/*`) is strictly restricted (`role === 'admin'`). Public registration (`POST /api/v1/auth/register`) only permits `student` or `recruiter` roles and rejects `admin` sign-ups (`HTTP 403`).
- **Administrator-Managed Provisioning:** Real TPO/Admin accounts are provisioned privately by the platform administrator on the backend (`npm --prefix backend run bootstrap:admin` reading from the git-ignored `backend/.env`). Actual institutional administrator credentials are private and must never be shared publicly.
- **Role Isolation:** Students and recruiters cannot access the TPO dashboard using their own accounts—signing in with a non-admin role at `/login/admin` terminates the session with an access-denied message, and admin API endpoints enforce `authorize('admin')`.
- **Evaluator / Demo TPO Access:** Interviewers and evaluators exploring PlaceTrack locally in Demo Mode (`npm run seed:demo` followed by `npm run dev:demo` against `placetrack_demo`) should sign in at `/login/admin` with the designated demo TPO account (**Adhiraj Jadhav**):
  - **Email:** `admin.demo@placetrack.edu`
  - **Password:** `DemoAdmin123!`
  *(When `VITE_ENABLE_DEMO=true` in local development, `/login/admin` also provides a `Fill Demo Credentials` button.)* This demo account is strictly for local demonstration and evaluation—not real institutional administration.
- **Planned Future Enhancements *(Not Currently Implemented)*:** Self-service onboarding for new institutional TPOs, formal college verification workflows, Super Admin approval, and multi-college support are planned future enhancements and are not part of the current release.

---

## Database & API Documentation

PlaceTrack stores data across 5 Mongoose models: **`User`**, **`Company`**, **`PlacementDrive`**, **`Application`**, and **`Notification`**.

```mermaid
erDiagram
    USER ||--o| COMPANY : "recruiter"
    COMPANY ||--o{ PLACEMENT_DRIVE : "company"
    USER ||--o{ PLACEMENT_DRIVE : "createdBy / reviewedBy"
    USER ||--o{ APPLICATION : "student"
    PLACEMENT_DRIVE ||--o{ APPLICATION : "placementDrive"
    USER ||--o{ NOTIFICATION : "recipient / actor"
```

- Detailed schemas, enums & indexes: **[docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md)**
- Complete REST API routes & role permissions: **[docs/API_REFERENCE.md](docs/API_REFERENCE.md)**

---

## Resume Generation & Protected Delivery

- **Generator:** [resumeGenerator.service.js](backend/services/resumeGenerator.service.js) generates single-column, selectable-text ATS PDFs via `PDFKit` using only stored MongoDB profile data (`fullName`, `email`, `phoneNumber`, `rollNumber`, `department`, `graduationYear`, `CGPA`, `backlogs`, `skills`)—omitting missing fields without fabrication.
- **DB-Isolated Private Storage:** Files write atomically to `backend/storage/resumes/<dbName>/<studentId>.pdf` (never served via `express.static`).
- **Authorized View & Download:** `GET /api/v1/resumes/student/:studentId` (`?download=true` for attachment) enforces `protect` + RBAC (Student own, Verified Recruiter with an applicant to their drive, or Admin) and sets `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`. Frontend portals fetch protected PDFs via `responseType: 'blob'` in [resumeAccess.js](frontend/src/utils/resumeAccess.js).
- **On-Demand Regeneration & Sync:** Updating a student profile (`PUT /api/v1/students/me`) refreshes any active internal PDF immediately, and missing files regenerate transparently on demand. External `http://` / `https://` resume URLs (`PATCH /api/v1/students/me/resume`) remain supported.
- *Limitation:* Direct binary PDF file upload by students (`multipart/form-data`) is **not currently implemented**.

---

## Notifications

Business events (company submission/verification, drive submission/approval/rejection, new eligible drive alerts, application submission, and application status updates) persist `Notification` documents with partial-index deduplication (`{ recipient, dedupeKey }` while unread) and appear in [NotificationBell.jsx](frontend/src/components/navigation/NotificationBell.jsx) with unread badges, `All` / `Unread` / `Read` filters, pagination, and role-safe navigation. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#c-notification-workflow).

---

## Testing & Verification

Latest verified automated local results:

- **Regression Suites:** **24 suites / 364 checks passed, 0 failures** (executed against isolated disposable test databases with `placetrack` preserved and read-only `placetrack_demo` verification).
- **Frontend Production Build (`npm run build:frontend`):** Passed — **Vite 6.4.6**, **2,203 modules** transformed, exit code `0`.
- **Dependency Security Audit (`npm audit`):** **0 reported vulnerabilities** across root, `backend/`, and `frontend/`.
- **Static Repository Audit:** **0 missing relative imports**, **0 broken documentation links**, and **0 missing npm script targets**.

```powershell
# 1. Core backend & portal API suites (7 suites / 158 checks)
npm --prefix backend run test:all

# 2. Security, email verification & authentication reliability suites (3 suites)
node backend/tests/email_verification_password_reset.test.js
node backend/tests/security_auth_audit.test.js
node backend/tests/phase34_auth_reliability.test.js

# 3. Workflow, eligibility, demo showcase, analytics, notification, filtering, resume & integration suites (10 suites)
node backend/tests/eligibility_visibility.test.js
node backend/tests/phase18_workflow_foundation.test.js
node backend/tests/phase19_frontend_workflow.test.js
node backend/tests/verify_demo_showcase.js
node backend/tests/phase21_dashboard_analytics.test.js
node backend/tests/phase22_notification_center.test.js
node backend/tests/phase23_search_filtering.test.js
node backend/tests/phase24_demo_readiness.test.js
node backend/tests/phase28_candidate_resume.test.js
node backend/tests/phase29_integration_audit.test.js

# 4. Cross-portal Playwright E2E, visual theme consistency & demo identity suites (4 suites)
npm run test:e2e                                                # backend/tests/playwright_e2e.test.js
node backend/tests/verify_dashboard_visual_consistency.test.js
node backend/tests/verify_logo_border_fix.test.js
node backend/tests/verify_student_demo_personalization.test.js

# 5. Frontend production build
npm run build:frontend
```

> **Scope Note:** All suites above verify local builds, local MongoDB instances, and in-memory test mail transport behavior; external SMTP relay delivery and live cloud deployment have not yet been verified.

Complete testing matrix and database isolation notes: **[docs/TESTING.md](docs/TESTING.md)**.

---

## Security, Limitations & Future Improvements

### Security & Dependency Audit Status
Implemented controls (`bcryptjs`, `HS256` JWT + `tokenVersion` revocation, email verification, RBAC, rate limiters, CORS allowlist, headers, regex/CSV sanitization, private resume storage) are detailed in **[docs/SECURITY.md](docs/SECURITY.md)**.
- **Dependency & Verification Status (Latest Audit):** `npm audit` reports **`0` known vulnerabilities** across root, `backend/` (`mongoose@9.13.6`, `mongodb@7.9.1`, `nodemon`/`minimatch` removed and replaced with native `node --watch`), and `frontend/` (`vite@6.4.6`). Local automated verification passes **24 regression suites (`364` checks)** and clean `vite build` (`2,203` modules); external SMTP relay delivery and live cloud deployment remain unverified until staging/production configuration.

### Current Limitations
- No direct student custom PDF binary upload (`multipart/form-data`); resumes use profile-derived PDFKit generation or external `http(s)` links.
- Generated PDFs reside on local disk (`backend/storage/resumes/<db>/`), relying on on-demand MongoDB regeneration across ephemeral container restarts.

### Proposed Future Improvements *(Not Yet Implemented)*
- Direct PDF upload with MIME/`%PDF-` signature validation backed by durable object storage (S3/R2) for multi-instance cloud hosting.
- Optional student profile fields (`projects`, `internships`, `certifications`) to enrich generated ATS resumes.
- In-app interview scheduling / calendar reminders and automated CI workflow checks.
