# PlaceTrack — Testing & Verification Guide

All commands below were verified directly against the current repository:
- **Regression Suites:** **24 suites / 364 automated checks passed, 0 failures**
- **Frontend Production Build (`npm run build:frontend`):** Passed (**Vite 6.4.6**, **2,203 modules**, exit code `0`)
- **Dependency Audit (`npm audit`):** **`0` vulnerabilities** reported across root, `backend/`, and `frontend/`
- **Static Repository Audit:** **`0` missing relative imports**, **`0` broken documentation links**, and **`0` missing npm script targets**

> **Verification Scope & Production Boundary:** All checks documented here reflect **automated local verification** (local MongoDB, compiled local `frontend/dist/` served in Express/Playwright, and in-memory test email transport where SMTP is simulated). They do **not** constitute live production testing: **external SMTP relay delivery and live cloud deployment have not yet been verified.** Do not treat local test passes alone as verification of a deployed cloud environment.

---

## 1. Prerequisites for Running Tests
- Node.js `>= 20.19.0` (verified on Node `v24.19.0`)
- Local MongoDB running on `mongodb://127.0.0.1:27017`
- Backend and frontend dependencies installed (`npm --prefix backend install`, `npm --prefix frontend install`)
- Google Chrome installed (used by Playwright browser E2E suites via `channel: 'chrome'`, or Chromium installed via Playwright)
- For frontend Playwright E2E/visual suites serving built assets, run `npm run build:frontend` (`npm --prefix frontend run build`) beforehand so `frontend/dist/` is current

> **Database Isolation & Safety:** Integration and E2E suites (`phase18*`–`phase34*`, `playwright_e2e.test.js`) connect to isolated disposable test databases (`placetrack_phase*_test` / `placetrack_e2e_test`) or inspect `placetrack_demo` strictly read-only (`verify_demo_showcase.js`, `verify_student_demo_personalization.test.js`), dropping temporary test databases/storage after execution. For `npm --prefix backend run test:all`, override `MONGODB_URI` to an isolated disposable database (for example `$env:MONGODB_URI = "mongodb://127.0.0.1:27017/placetrack_master_reg"` in PowerShell, and drop it afterwards) when preserving existing `placetrack` data. **Never** point automated tests at a live production database.

---

## 2. Verified 24-Suite Test Matrix (Run from Repository Root)

### Core Backend & Portal API Suites (`158` checks across `7` suites)
```powershell
npm --prefix backend run test:all
```
Executes:
1. `backend/tests/auth.test.js` (`16` checks) — Registration, login, JWT middleware, inactive user `403`, `/api/health`.
2. `backend/tests/company_drive.test.js` (`25` checks) — Company verification enforcement, recruiter ownership scoping, drive approval gates.
3. `backend/tests/student_application.test.js` (`30` checks) — Eligibility rules, company verification guards, duplicate guards, valid/invalid application stage transitions.
4. `backend/tests/student_portal_frontend.test.js` (`14` checks) — Student API protections, profile updates, empty/error states.
5. `backend/tests/recruiter_portal_frontend.test.js` (`23` checks) — Recruiter verification states, drive scoping (`myDrives=true`), applicant actions.
6. `backend/tests/admin_portal_frontend.test.js` (`37` checks) — TPO company/drive oversight, inline drive date validation, analytics & empty DB safety.
7. `backend/tests/cross_portal_workflow.test.js` (`13` checks) — End-to-end API flow across Recruiter, TPO, and Student roles.

### Security, Email Verification & Auth Reliability Suites (`36` checks across `3` suites)
```powershell
node backend/tests/email_verification_password_reset.test.js   # 17 checks — Verification/reset tokens, expiry, single-use & UI recovery flow
node backend/tests/security_auth_audit.test.js                 # 13 checks — RBAC, JWT hardening, production fail-closed & demo guards
node backend/tests/phase34_auth_reliability.test.js            # 6 checks  — Student/Recruiter/Admin auth, dev no-SMTP preview, SMTP 503 rollback & 5-viewport UI
```

### Workflow, Eligibility, Demo Showcase, Analytics, Filtering, Resume & Integration Suites (`114` checks across `10` suites)
```powershell
node backend/tests/eligibility_visibility.test.js             # 13 checks — Any-one required skill matching, normalization, default All Approved visibility & expired Application Closed handling (Playwright)
node backend/tests/phase18_workflow_foundation.test.js         # 16 checks — Drive approval workflow, 5-stage applications & notification APIs
node backend/tests/phase19_frontend_workflow.test.js           # 10 checks — Three-portal Playwright workflow integration & UI approvals
node backend/tests/verify_demo_showcase.js                     # 19 checks — placetrack_demo data consistency, analytics & primary DB preservation (requires seeded placetrack_demo)
node backend/tests/phase21_dashboard_analytics.test.js         # 8 checks  — Portal dashboard KPIs, charts & empty/error states (Playwright)
node backend/tests/phase22_notification_center.test.js         # 7 checks  — Notification bell, unread filter, mark-all-read & deep links (Playwright)
node backend/tests/phase23_search_filtering.test.js            # 12 checks — Backend-backed search, multi-criteria filters, sorting & pagination (Playwright)
node backend/tests/phase24_demo_readiness.test.js              # 10 checks — Cross-portal UI polish, dialog accessibility & 5-viewport layout
node backend/tests/phase28_candidate_resume.test.js            # 11 checks — PDFKit resume generation, ownership RBAC & view/download flow (Playwright)
node backend/tests/phase29_integration_audit.test.js           # 8 checks  — Cross-portal Scenarios A/B/C, negative paths & 5-viewport integration audit
```

### Cross-Portal Browser E2E, Visual Consistency & Demo Identity Suites (`56` checks across `4` suites)
```powershell
npm run test:e2e                                               # 14 checks — backend/tests/playwright_e2e.test.js full multi-role browser E2E, CSV export & mobile drawer
node backend/tests/verify_dashboard_visual_consistency.test.js # 27 checks — `#3268B2` medium-blue sidebar theme & contrast across Student/Recruiter/Admin portals
node backend/tests/verify_logo_border_fix.test.js              # 6 checks  — Brand logo click/focus-visible accessibility across all three portals
node backend/tests/verify_student_demo_personalization.test.js # 9 checks  — `Vasudha Ghadi` demo student display & persistence check against `placetrack_demo`
```

---

## 3. Build, Dependency & Static Checks

```powershell
# Frontend production bundle verification (Vite 6.4.6, 2,203 modules)
npm run build:frontend

# Dependency security audit (root, backend, frontend)
npm audit
npm --prefix backend audit
npm --prefix frontend audit
```

Visual helper suites (`verify_dashboard_visual_consistency.test.js`, `verify_logo_border_fix.test.js`, `verify_student_demo_personalization.test.js`) write any temporary screenshots only into `os.tmpdir()` rather than the repository working tree. Legacy Phase-11 UI redesign helper scripts and redundant audit stubs were retired prior to publication.
