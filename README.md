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
