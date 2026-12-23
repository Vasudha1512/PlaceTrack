# PlaceTrack — CodeZero Assessment

## 1. Project Overview

PlaceTrack is a full-stack campus placement and recruitment management system for students, corporate recruiters, and Training & Placement Officers (TPO / Admin).

The project uses:

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 6, Tailwind CSS v4, React Router, Axios |
| Backend | Node.js, Express.js |
| Database | MongoDB with Mongoose |
| Authentication | JSON Web Tokens and role-based access control |
| Testing | Node.js assertion and HTTP integration scripts, Playwright |

Repository: https://github.com/Vasudha1512/PlaceTrack

## 2. Purpose of the Assessment

This document records the actual use of CodeZero across five development activities. It distinguishes CodeZero-assisted analysis and implementation from decisions, approvals, review of reported test/build outputs, and personal feature-view inspections performed by the project owner.

CodeZero was used as a development aid for analysis, implementation proposals, and reported local test/build execution. The project owner reviewed proposed work, approved implementation where required, reviewed the reported test/build results, and personally inspected the affected feature views.

## 3. Activity 1 — Codebase Analysis

CodeZero was used to explore the complete PlaceTrack repository and analyse:

- Frontend, backend, database, and project structure
- The MERN-stack integration points
- Authentication and role-based access
- Student, recruiter, and TPO workflows
- Existing documentation and testing organization

This activity produced repository understanding for later feature exploration and implementation work. Five sequenced screenshots from this session are saved in `docs/screenshots/codezero/` (`activity1-01-prompt.png` through `activity1-05-portal-workflows.png`):

1. **Read-Only Repository Analysis Prompt:**
   Demonstrates the initial read-only CodeZero prompt requesting an explanation of PlaceTrack's MERN architecture, models, RBAC, and portal workflows.

   ![CodeZero Activity 1 - Repository Analysis Prompt](docs/screenshots/codezero/activity1-01-prompt.png)
2. **Frontend Architecture Analysis (React & Vite):**
   Shows the analyzed React 19, Vite, Tailwind CSS v4, React Router v7, Axios, and role-based layout structure (`StudentLayout`, `RecruiterLayout`, `AdminLayout`).

   ![CodeZero Activity 1 - Frontend Architecture](docs/screenshots/codezero/activity1-02-frontend-architecture.png)
3. **Backend Architecture Analysis (Node.js & Express):**
   Shows the Express 4 entry point (`server.js`), MongoDB connector, routes, controllers, models, middleware, and security startup configuration.

   ![CodeZero Activity 1 - Backend Architecture](docs/screenshots/codezero/activity1-03-backend-architecture.png)
4. **MongoDB Database Structure & Mongoose Models:**
   Shows the mapped table of PlaceTrack's five Mongoose models (`User`, `Company`, `PlacementDrive`, `Application`, `Notification`) and schema relationships.

   ![CodeZero Activity 1 - MongoDB Models](docs/screenshots/codezero/activity1-04-mongodb-models.png)
5. **Student, Recruiter & TPO Portal Workflows:**
   Shows the portal workflow breakdown covering student navigation, service/route integration, and eligibility service checkpoints.

   ![CodeZero Activity 1 - Portal Workflows](docs/screenshots/codezero/activity1-05-portal-workflows.png)

## 4. Activity 2 — Feature Exploration

CodeZero was used to trace the student placement application workflow from drive discovery through recruiter and TPO-related status handling. The exploration covered:

- Drive fetching
- Eligibility evaluation
- Application submission
- Backend validation
- MongoDB application storage
- Recruiter applicant review
- Application status updates

Seven sequenced screenshots from this session are saved in `docs/screenshots/codezero/` (`activity2-01-prompt.jpg` and `activity2-02-drives-discovery-fetch.png` through `activity2-07-recruiter-review.png`):

1. **Feature Exploration Prompt (Student Placement Application Workflow):**
   Shows the read-only Activity 2 prompt asking CodeZero to trace drive viewing, eligibility, submission, MongoDB persistence, recruiter review, and notifications.

   ![CodeZero Activity 2 - Feature Exploration Prompt](docs/screenshots/codezero/activity2-01-prompt.jpg)
2. **Drive Discovery & Frontend Fetching (`Opportunities.jsx`):**
   Shows how the Student Opportunities page filters/paginates approved drives, fetches existing applications, and handles notification `?driveId=` parameters.

   ![CodeZero Activity 2 - Drive Discovery and Fetch](docs/screenshots/codezero/activity2-02-drives-discovery-fetch.png)
3. **Eligibility Evaluation Engine (`eligibility.service.js`):**
   Shows how `evaluateEligibility(student, drive)` evaluates drive status, approval, deadline, `User.studentProfile`, and `PlacementDrive` criteria.

   ![CodeZero Activity 2 - Eligibility Calculation](docs/screenshots/codezero/activity2-03-eligibility-calculation.png)
4. **Student Application Submission Handler (`handleConfirmApply`):**
   Shows the frontend confirmation handler calling `POST /api/v1/applications/:driveId` behind `protect` and `authorize('student')`.

   ![CodeZero Activity 2 - Student Submission](docs/screenshots/codezero/activity2-04-student-submission.png)
5. **Backend Validation & Duplicate Prevention (`applyToDrive`):**
   Shows the 11-step backend controller validation order checking company verification, deadline, duplicate submission, eligibility, and resume snapshot.

   ![CodeZero Activity 2 - Backend Validation](docs/screenshots/codezero/activity2-05-backend-validation.png)
6. **MongoDB Application Schema & Pipeline Storage:**
   Shows stored `Application` document references, timestamps, and the multi-stage recruitment pipeline (`applied -> under_review -> shortlisted -> selected`).

   ![CodeZero Activity 2 - MongoDB Application Storage](docs/screenshots/codezero/activity2-06-mongodb-storage.png)
7. **Recruiter Applicant Loading & Status Access (`Applicants.jsx`):**
   Shows how the Recruiter Applicants page loads company metadata, scoped drives, and `GET /api/v1/applications/recruiter`.

   ![CodeZero Activity 2 - Recruiter Applicant Review](docs/screenshots/codezero/activity2-07-recruiter-review.png)

## 5. Activity 3 — Bug Investigation and Fixing

CodeZero helped investigate a recruiter notification deep-link defect affecting applicants outside the first page.

The targeted fix involved:

- `frontend/src/pages/recruiter/Applicants.jsx`
- `backend/tests/notification_center.test.js` *(recorded at the time of Activity 3 as `phase22_notification_center.test.js`, subsequently renamed)*

The implementation was approved and completed as a targeted change. CodeZero reported the targeted notification suite (`7/7` checks) and frontend production build as passing during Activity 3, and the project owner reviewed those reported results.

**Verification *(reported during Activity 3 and reviewed by the project owner)*:**

- Targeted notification suite (`notification_center.test.js`, formerly `phase22_notification_center.test.js`): **7/7 checks reported as passed**
- Frontend production build: **reported as passed**

Three sequenced screenshots from this activity are saved in `docs/screenshots/codezero/` (`activity3-01-bug-investigation.jpg`, `activity3-02-fix-execution.png`, and `activity3-03-verification-summary.jpg`):

1. **Bug Investigation & Pagination Root Cause:**
   Demonstrates the trace showing why clicking recruiter `"New Applicant"` notifications failed to open the modal for applications outside the newest 10 on page 1.

   ![CodeZero Activity 3 - Bug Investigation](docs/screenshots/codezero/activity3-01-bug-investigation.jpg)
2. **Targeted Fix Implementation & Suite Execution:**
   Shows the historical execution trace editing `Applicants.jsx` and `phase22_notification_center.test.js` (subsequently renamed to `notification_center.test.js`), running `npm --prefix frontend run build`, and executing the notification test suite.

   ![CodeZero Activity 3 - Fix Execution](docs/screenshots/codezero/activity3-02-fix-execution.png)
3. **Verification Summary (`7/7` Phase 22 Checks & Build Pass):**
   Shows the final verification summary confirming the regression test (`>10` applications), modal deep-link fallback, frontend build, and `7/7` Phase 22 pass.

   ![CodeZero Activity 3 - Verification Summary](docs/screenshots/codezero/activity3-03-verification-summary.jpg)

## 6. Activity 4 — Feature Development

CodeZero helped investigate and implement scheduled placement-drive date visibility in the Student My Applications experience.

The feature involved:

- `backend/controllers/application.controller.js`
- `frontend/src/utils/formatters.js`
- `frontend/src/pages/student/Applications.jsx`
- `backend/tests/search_filtering.test.js` *(recorded at the time of Activity 4 as `phase23_search_filtering.test.js`, subsequently renamed)*
- `docs/API_REFERENCE.md`

The scheduled date was designed to appear in the desktop table, mobile cards, and application details view while preserving existing application workflows. CodeZero reported the automated build and suite outputs as passing during Activity 4, and the project owner reviewed those reported outputs and personally inspected the desktop table, mobile cards, and application details views.

**Verification *(reported during Activity 4 and reviewed by the project owner; UI behavior personally inspected by the owner)*:**

- Frontend production build: **reported as passed**
- Student application suite (`student_application.test.js`): **30/30 checks reported as passed**
- Search and filtering suite (`search_filtering.test.js`, formerly `phase23_search_filtering.test.js`): **12/12 checks reported as passed on the final run using an isolated test database**

The search/filtering (`Phase 23`) result was an earlier feature-development result reported in Activity 4. It is not a result of Activity 5.

Two screenshots from this activity are saved in `docs/screenshots/codezero/` (`activity4-01-implementation-verification.jpg` and `activity4-02-my-applications-ui.png`):

1. **Implementation & Verification Summary (5 Approved Files & Suite Results):**
   Shows the exact five modified files, UTC `formatScheduledDriveDate()` `"Not scheduled"` handling, `Vite 6.4.6 / 2,203 modules` build pass, `30/30` student application pass, and `12/12` Phase 23 pass.

   ![CodeZero Activity 4 - Implementation and Verification](docs/screenshots/codezero/activity4-01-implementation-verification.jpg)
2. **Student My Applications Live View (`SCHEDULED DRIVE DATE` Column):**
   Shows the live Student My Applications desktop table displaying the new `SCHEDULED DRIVE DATE` column (`Not scheduled`) alongside `APPLIED DATE`.

   ![CodeZero Activity 4 - My Applications Scheduled Drive Date UI](docs/screenshots/codezero/activity4-02-my-applications-ui.png)

## 7. Activity 5 — Code Review and Testing

CodeZero was used for a read-only code quality, security, workflow, and test-coverage review.

The review identified:

- Student application notification deep-link pagination issue in `frontend/src/pages/student/Applications.jsx` (where `?applicationId=...` only searches applications loaded on the current page before clearing the query parameter)
- Student drive notification deep-link pagination issue in `frontend/src/pages/student/Opportunities.jsx` (where `?driveId=...` only searches placement drives loaded on the current page before clearing the query parameter)
- Additional scalability observations
- Additional security observations

No fixes were implemented during this activity. The review was read-only, and no tests were executed as part of Activity 5.

The targeted notification suite passed in Activity 3 and the student/Phase 23 suites passed in Activity 4 must not be attributed to Activity 5.

Four sequenced screenshots from this read-only review are saved in `docs/screenshots/codezero/` (`activity5-01-overall-summary-positive.png`, `activity5-02-student-deep-link-findings.png`, `activity5-03-security-and-code-review.png`, and `activity5-04-test-coverage-recommendations.jpg`):

1. **Overall Code Review Summary & Positive Findings (Sections 1–2):**
   Shows the overall architectural evaluation and verified security/RBAC positives from the read-only review.

   ![CodeZero Activity 5 - Overall Summary and Positive Findings](docs/screenshots/codezero/activity5-01-overall-summary-positive.png)
2. **Student Notification Deep-Link Findings (`Applications.jsx` & `Opportunities.jsx`, Section 3):**
   Shows the two distinct confirmed student deep-link pagination defects (`?applicationId=...` and `?driveId=...`) documented in the review.

   ![CodeZero Activity 5 - Student Notification Deep-Link Findings](docs/screenshots/codezero/activity5-02-student-deep-link-findings.png)
3. **Security Findings & Additional Code-Review Findings Tables (Sections 4–5):**
   Shows the documented security observations (`localStorage` JWT risk, stateless logout lifetime) and controller sorting/query scalability findings.

   ![CodeZero Activity 5 - Security and Code Review Findings](docs/screenshots/codezero/activity5-03-security-and-code-review.png)
4. **Test Coverage Observations & Recommended Improvements (Sections 6–7):**
   Shows test coverage observations (citing an earlier Phase 23 `12/12` run without executing tests in Activity 5) and six recommended follow-up improvements.

   ![CodeZero Activity 5 - Test Coverage and Recommendations](docs/screenshots/codezero/activity5-04-test-coverage-recommendations.jpg)

## 8. Review, Inspection, and Attribution

CodeZero assisted with repository exploration, workflow tracing, defect investigation, implementation proposals, code review, and test or build-context analysis, and executed the automated test suites and frontend production builds reported during Activities 3 and 4.

The project owner (developer):

- Reviewed and approved the targeted implementation work
- Reviewed the reported Activity 3 and Activity 4 test-suite (`7/7`, `30/30`, `12/12`) and frontend build outputs rather than independently re-running them here
- Personally inspected desktop, mobile, and details views for the scheduled-drive-date feature
- Ensured existing project changes and repository metadata remained preserved

Available evidence in `docs/screenshots/codezero/` establishes the prompts, root-cause traces, CodeZero-reported Activity 3 and Activity 4 summaries, the live Student My Applications `SCHEDULED DRIVE DATE` table view, and the read-only Activity 5 findings; those historical suite counts (`7/7`, `30/30`, `12/12`) reflect outputs reported in the original activities rather than results independently re-executed in this document. External SMTP verification was not part of these historical local checks.

## 9. Evidence Status

Sequenced screenshots for Activities 1–5 have been exported to `docs/screenshots/codezero/` (with duplicate captures excluded and activity boundaries preserved):

- **Activity 1:** `activity1-01-prompt.png` through `activity1-05-portal-workflows.png`
- **Activity 2:** `activity2-01-prompt.jpg` through `activity2-07-recruiter-review.png`
- **Activity 3:** `activity3-01-bug-investigation.jpg`, `activity3-02-fix-execution.png`, `activity3-03-verification-summary.jpg`
- **Activity 4:** `activity4-01-implementation-verification.jpg`, `activity4-02-my-applications-ui.png`
- **Activity 5:** `activity5-01-overall-summary-positive.png`, `activity5-02-student-deep-link-findings.png`, `activity5-03-security-and-code-review.png`, `activity5-04-test-coverage-recommendations.jpg`

All exported evidence is embedded directly in both `README.md` and this assessment document (`docs/screenshots/codezero/`).

## 10. Limitations

- CodeZero assistance was scoped to repository analysis, implementation guidance, testing context, and read-only review.
- CodeZero did not make approval decisions; for reported automated checks, the project owner reviewed the reported test/build outputs and personally inspected feature behavior rather than independently executing the suites.
- Activity 5 findings were not implemented and are not represented as fixes or test successes.
- The repository's existing dirty working tree and pending changes were preserved.
- At the time of these five CodeZero activities, the assessment was limited to local and repository-level verification. Production deployment and subsequent live-site validation were completed separately after these activities.

## 11. Final Assessment Outcome

Across five activities, CodeZero supported full-repository analysis, placement workflow exploration, targeted recruiter notification repair, scheduled-drive-date feature development, and read-only quality and security review.

The targeted fixes were verified against the stated suites and frontend build, while Activity 5 remained read-only and documented as an investigation rather than an implementation or test run.
