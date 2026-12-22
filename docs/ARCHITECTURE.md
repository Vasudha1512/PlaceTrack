# PlaceTrack — System Architecture & Environment Guide

This document details the technical architecture, request lifecycle, resume PDF pipeline, notification system, and environment configuration of PlaceTrack.

---

## 1. High-Level Architecture

PlaceTrack is a decoupled three-portal MERN web application:
- **Frontend (`frontend/`):** React 19 + Vite 6 single-page application styled with Tailwind CSS v4, routing across Public/Auth pages, Student Portal (`/student/*`), Recruiter Portal (`/recruiter/*`), and TPO/Admin Portal (`/admin/*`).
- **Backend (`backend/`):** Node.js (`>= 20.19.0`, native `node --watch` dev watcher) + Express 4 REST API under `/api/v1` (plus `/health` & `/api/health`) enforcing JWT authentication (`HS256`), role-based access control, rate limiting, eligibility screening, PDF generation, and SMTP email delivery.
- **Database & Storage:** MongoDB via Mongoose `9.13.6` / MongoDB Driver `7.9.1` (`placetrack` primary database vs. isolated `placetrack_demo` database) paired with DB-namespaced local disk storage (`backend/storage/resumes/<db_namespace>/`).

```mermaid
flowchart LR
    subgraph Client["React + Vite Frontend (Port 5173)"]
        SP["Student Portal"]
        RP["Recruiter Portal"]
        AP["TPO / Admin Portal"]
        RA["Authenticated Axios Client\n(JWT + Blob Resume Helper)"]
        SP & RP & AP --> RA
    end

    subgraph Server["Express REST API (Port 5000)"]
        MW["CORS + Security Headers +\nRate Limiters"]
        AUTH["Auth & Role Middleware\n(HS256 JWT + tokenVersion + RBAC)"]
        CTRL["Domain Controllers\n(Auth, Student, Company, Drive,\nApplication, Admin, Resume, Notification)"]
        PDF["PDFKit Resume Service\n(Single-Column ATS Generator)"]
        MAIL["Nodemailer Service\n(Verify & Reset Tokens)"]
        NOTIF["Notification Service\n(Persisted Deduplicated Events)"]
        MW --> AUTH --> CTRL
        CTRL --> PDF
        CTRL --> MAIL
        CTRL --> NOTIF
    end

    subgraph Data["Persistence & Storage"]
        DB[("MongoDB\n(placetrack / placetrack_demo)")]
        FS[("Private Disk PDF Storage\nbackend/storage/resumes/<db>/")]
    end

    RA -->|"HTTPS / JSON + Bearer JWT"| MW
    CTRL --> DB
    PDF --> FS
```

---

## 2. Frontend Request & UI Architecture

- **Routing & Code Splitting:** Configured in [App.jsx](../frontend/src/App.jsx) using `React.lazy` + `Suspense` chunks behind `ProtectedRoute` (`allowedRoles`: `'student'`, `'recruiter'`, `'admin'`).
- **API Client ([api.js](../frontend/src/services/api.js)):** Uses `import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'`, attaches `Authorization: Bearer <token>` from `localStorage` (`placetrack_token`), and clears stale credentials automatically on protected `401` responses.
- **Shared Navigation Shell:** Consistent `#3268B2` medium-blue desktop sidebar + mobile drawer (`PortalLayout`, `PortalSidebar`, `PortalHeader`, `PortalMobileDrawer`, `NotificationBell`) shared across all three portals.
- **Dashboard Visualizations:** Uses existing React components and Recharts-based chart helpers (`frontend/src/components/analytics/`, `DrivePerformanceChart.jsx`) backed exclusively by live MongoDB aggregation endpoints.

---

## 3. Core Workflows

### A. Placement Drive Approval & Eligibility
1. Recruiters create a `Company` profile (`verificationStatus: 'pending'`). TPO/Admin approves or rejects with `rejectionReason`.
2. Verified company recruiters create `PlacementDrive` records (`approvalStatus: 'pending'`, `status: 'draft'`).
3. TPO reviews submitted drives (`PATCH /api/v1/drives/:id/approval`). Approved active drives become visible to students; pending/rejected drives are excluded server-side from student listings and blocked from application.
4. `backend/services/eligibility.service.js` evaluates CGPA, active backlogs, allowed departments, required skills, and application deadline dynamically per candidate.

### B. Candidate ATS Resume PDF Pipeline
- **Generation:** [resumeGenerator.service.js](../backend/services/resumeGenerator.service.js) builds an ATS-friendly single-column A4 PDF (`Helvetica` / `Helvetica-Bold`, selectable text, subtle PlaceTrack Navy `#142B4A` & Blue `#2563EB` accents) using **only** real MongoDB profile fields (name, contact, roll number, department, batch year, CGPA, active backlogs, technical skills). Missing fields are cleanly omitted and zero projects, internships, or certifications are fabricated.
- **Storage & Isolation:** Saved atomically into `backend/storage/resumes/<dbName>/<studentId>.pdf` (never served via `express.static`), with `<dbName>` separating `placetrack` and `placetrack_demo`. Both `.gitignore` and `backend/.gitignore` exclude generated PDFs.
- **Invalidation & On-Demand Regeneration:** A SHA-256 digest of resume-relevant profile fields is stored inside PDF Info `Keywords`. Profile edits (`PUT /api/v1/students/me`) trigger immediate refresh for internal PDFs, and `GET /api/v1/resumes/student/:studentId` regenerates any missing/stale file on demand.
- **Protected Access ([resumeAccess.js](../frontend/src/utils/resumeAccess.js)):** Internal PDF links (`/api/v1/resumes/student/:id`) are fetched with `responseType: 'blob'` via the Bearer-authenticated Axios client (never placing tokens in URL query strings). External `http://` / `https://` resume URLs remain fully supported.

### C. Notification Workflow
- **Creation ([notification.service.js](../backend/services/notification.service.js)):** Persists MongoDB `Notification` records with a partial unique index on `{ recipient, dedupeKey }` (`isRead: false`) to prevent duplicate unread alerts on retries for:
  - Company submitted (`company_submitted` -> TPO)
  - Company approved/rejected (`company_verified`, `company_rejected` -> Recruiter)
  - Drive submitted (`drive_submitted` -> TPO)
  - Drive approved (`drive_approved` -> Recruiter; `new_drive_eligible` -> eligible Students)
  - Drive rejected (`drive_rejected` -> Recruiter)
  - Application submitted (`application_submitted` -> Recruiter)
  - Application status updated (`application_status_updated` -> Student)
- **Header Notification Center ([NotificationBell.jsx](../frontend/src/components/navigation/NotificationBell.jsx)):** Polls unread counts every 30s (plus window event `notifications-updated`), supports `All` / `Unread` / `Read` tabs, pagination (`Load more`), mark-one-read, mark-all-read, relative + exact timestamps, and role-validated deep linking.

---

## 4. Environment Variable Reference

Templates live at [backend/.env.example](../backend/.env.example) and [frontend/.env.example](../frontend/.env.example). Real `.env` files are Git-ignored and must never be committed.

### Backend (`backend/.env`)

| Variable | Required | Purpose | Example Placeholder | Expose in Frontend? |
|---|---|---|---|---|
| `PORT` | Optional (default `5000`) | HTTP listen port | `5000` | No |
| `NODE_ENV` | Yes (`production` in prod) | Enables production security guards & minimal errors | `development` / `production` | No |
| `CLIENT_URL` | Required in `production` | Comma-separated CORS allowlist (no `*` in prod) | `http://localhost:5173` | No |
| `MONGODB_URI` | Required unless `DEMO_MODE=true` | Primary MongoDB connection URI (`placetrack`) | `mongodb://127.0.0.1:27017/placetrack` | No |
| `JWT_SECRET` | Yes (`>=32` chars in prod) | HS256 JWT signing secret | `replace_with_min_32_char_secret` | No |
| `JWT_EXPIRE` | Optional (default `7d`) | JWT lifetime string | `7d` | No |
| `ADMIN_EMAIL` | For `bootstrap:admin` | Initial TPO/Admin login email | `admin@institution.edu` | No |
| `ADMIN_PASSWORD` | For `bootstrap:admin` | Initial TPO/Admin password | `StrongAdminSecret123!` | No |
| `APP_URL` | Recommended in prod | Frontend base URL for verify/reset email links | `https://placetrack.example.com` | No |
| `SMTP_HOST` | Required for email flows | SMTP relay host (`nodemailer`) | `smtp.example.com` | No |
| `SMTP_PORT` | Optional (default `587`) | SMTP TCP port (`465` enables TLS) | `587` | No |
| `SMTP_SECURE` | Optional (`false`/`true`) | Force implicit TLS on SMTP connection | `false` | No |
| `SMTP_USER` | Required with SMTP | SMTP username | `replace_with_smtp_username` | No |
| `SMTP_PASS` | Required with SMTP | SMTP password / API token | `replace_with_smtp_password` | No |
| `SMTP_FROM` | Optional | Sender display address | `PlaceTrack <no-reply@example.com>` | No |
| `REQUIRE_SMTP` | Optional (default `false`; always enforced in `production`) | Enforces live SMTP even in local development (disables dev email preview) | `false` | No |
| `DEMO_MODE` | Local demo only | Set `'true'` by `startDemo.js` (blocked in `production`) | `false` | No |
| `DEMO_MONGODB_URI` | Optional (demo only) | Overrides isolated `placetrack_demo` URI | `mongodb://127.0.0.1:27017/placetrack_demo` | No |

### Frontend (`frontend/.env` / `frontend/.env.development.local`)

| Variable | Required | Purpose | Example Placeholder | Safe in Frontend? |
|---|---|---|---|---|
| `VITE_API_BASE_URL` | Recommended | Express `/api` base URL | `http://localhost:5000/api` | Yes (public URL) |
| `VITE_ENABLE_DEMO` | Optional (default `false`) | Shows local dev quick-fill buttons **only** when `import.meta.env.DEV` is true | `false` (`true` only in `.env.development.local`) | Dev only |
| `VITE_DEMO_STUDENT_EMAIL` | Dev-only optional | Quick-fill student email | *Keep unset in prod* | Dev only |
| `VITE_DEMO_STUDENT_PASSWORD` | Dev-only optional | Quick-fill student password | *Keep unset in prod* | Dev only |
| `VITE_DEMO_RECRUITER_EMAIL` | Dev-only optional | Quick-fill recruiter email | *Keep unset in prod* | Dev only |
| `VITE_DEMO_RECRUITER_PASSWORD` | Dev-only optional | Quick-fill recruiter password | *Keep unset in prod* | Dev only |
| `VITE_DEMO_ADMIN_EMAIL` | Dev-only optional | Quick-fill admin email | *Keep unset in prod* | Dev only |
| `VITE_DEMO_ADMIN_PASSWORD` | Dev-only optional | Quick-fill admin password | *Keep unset in prod* | Dev only |
