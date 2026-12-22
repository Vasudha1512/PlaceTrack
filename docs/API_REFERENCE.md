# PlaceTrack — REST API Reference

Base URL (local development): `http://localhost:5000`
Protected APIs require header `Authorization: Bearer <jwt>` (tokens in query strings are not accepted).

---

## 1. Health Probes

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/health`, `/api/health`, `/api/v1/health` | Public | Server & MongoDB connectivity health check |

---

## 2. Authentication & Account Recovery (`/api/v1/auth`)

| Method | Endpoint | Auth | Role | Purpose |
|---|---|---|---|---|
| `POST` | `/api/v1/auth/register` | Public (Rate limited) | `student` \| `recruiter` | Register account (rejects `admin` role) & sends verification email |
| `POST` | `/api/v1/auth/verify-email` | Public (Rate limited) | All | Verify email using raw single-use verification token |
| `POST` | `/api/v1/auth/resend-verification` | Public (Rate limited) | All | Resend verification link (generic non-enumerating 200 response) |
| `POST` | `/api/v1/auth/login` | Public (Rate limited) | All | Authenticate user & issue HS256 JWT (requires verified email & active account) |
| `POST` | `/api/v1/auth/forgot-password` | Public (Rate limited) | All | Send single-use password reset link (generic non-enumerating 200 response) |
| `POST` | `/api/v1/auth/reset-password` | Public (Rate limited) | All | Validate reset token, enforce password policy, increment `tokenVersion` |
| `POST` | `/api/v1/auth/logout` | Public | All | Acknowledge client session clear |
| `GET` | `/api/v1/auth/me` | Protected (Rate limited) | Authenticated | Retrieve current authenticated user profile |

---

## 3. Students (`/api/v1/students`)

| Method | Endpoint | Auth | Role | Purpose |
|---|---|---|---|---|
| `GET` | `/api/v1/students/me` | Protected | `student` | Retrieve logged-in student's profile |
| `PUT` | `/api/v1/students/me` | Protected | `student` | Update profile fields (CGPA, skills, backlogs, etc.) & refresh generated ATS PDF |
| `PATCH` | `/api/v1/students/me/resume` | Protected | `student` | Save external `http(s)` or own `/api/v1/resumes/student/:ownId` resume URL |
| `POST` | `/api/v1/students/me/resume/generate` | Protected | `student` | Generate ATS PDF from own profile & update `studentProfile.resumeUrl` |
| `GET` | `/api/v1/students/me/eligibility/:driveId` | Protected | `student` | Evaluate eligibility criteria against a placement drive |
| `GET` | `/api/v1/students/me/analytics` | Protected | `student` | Retrieve student dashboard KPIs, pipeline summary & recommended drives |
| `GET` | `/api/v1/students` | Protected | `admin` | Paginated, searchable, filterable institutional student directory |
| `GET` | `/api/v1/students/:id` | Protected | `admin` | Inspect individual student details |
| `GET` | `/api/v1/students/:id/applications` | Protected | `admin` | Inspect a student's application history |

---

## 4. Companies & Recruiter Analytics (`/api/v1/companies`)

| Method | Endpoint | Auth | Role | Purpose |
|---|---|---|---|---|
| `GET` | `/api/v1/companies/me` | Protected | `recruiter` | Fetch authenticated recruiter's company (or `null` when not yet submitted) |
| `GET` | `/api/v1/companies/me/analytics` | Protected | `recruiter` | Retrieve company-scoped drive & applicant pipeline analytics |
| `POST` | `/api/v1/companies` | Protected | `recruiter` | Register recruiter's company profile (`verificationStatus: 'pending'`) |
| `GET` | `/api/v1/companies` | Optional Auth | Public / Scoped | List companies (Admin sees all/pending/rejected queues; others see verified) |
| `GET` | `/api/v1/companies/:id` | Optional Auth | Scoped | Get company details (respecting ownership & verification access rules) |
| `PUT` | `/api/v1/companies/:id` | Protected | `recruiter` (owner) \| `admin` | Update company profile details |
| `PATCH` | `/api/v1/companies/:id/verification` | Protected | `admin` | Approve (`verified`) or reject (`rejected` + reason) company verification |

---

## 5. Placement Drives (`/api/v1/drives`)

| Method | Endpoint | Auth | Role | Purpose |
|---|---|---|---|---|
| `GET` | `/api/v1/drives` | Optional Auth | Public / Scoped | Filtered & paginated drives (`myDrives=true` scoped strictly to own company; students receive only verified-company, approved, active drives) |
| `GET` | `/api/v1/drives/:id` | Optional Auth | Scoped | Get single drive details |
| `POST` | `/api/v1/drives` | Protected | `recruiter` (verified co.) \| `admin` | Create drive (starts `approvalStatus: 'pending'` unless created/approved by admin) |
| `PUT` | `/api/v1/drives/:id` | Protected | `recruiter` (owner) \| `admin` | Update drive fields and eligibility criteria |
| `PATCH` | `/api/v1/drives/:id/submit` | Protected | `recruiter` (owner) | Submit/resubmit draft or rejected drive for TPO approval |
| `PATCH` | `/api/v1/drives/:id/approval` | Protected | `admin` | TPO approve (`approved`, optional activation) or reject (`rejected` + required reason) |
| `PATCH` | `/api/v1/drives/:id/status` | Protected | `recruiter` (owner + verified + approved) \| `admin` | Transition operational status (`draft` \| `active` \| `closed` \| `completed`) |
| `DELETE` | `/api/v1/drives/:id` | Protected | `recruiter` (owner) \| `admin` | Delete drive (blocked if applications already exist) |
| `GET` | `/api/v1/drives/:driveId/applications` | Protected | `recruiter` (owner) \| `admin` | List applicants for a specific drive with search/filters |

---

## 6. Applications (`/api/v1/applications`)

| Method | Endpoint | Auth | Role | Purpose |
|---|---|---|---|---|
| `POST` | `/api/v1/applications/:driveId` | Protected | `student` | Submit eligibility-verified application & snapshot `resumeUrl` (`409` on duplicate) |
| `GET` | `/api/v1/applications/me` | Protected | `student` | Paginated list of student's own applications with search/status filters; populated placement-drive details include optional `driveDate` (`null`/missing when not scheduled) |
| `GET` | `/api/v1/applications/recruiter` | Protected | `recruiter` | Paginated applicants across drives owned by the authenticated recruiter's company |
| `GET` | `/api/v1/applications/:id` | Protected | Student owner \| Owning Recruiter \| Admin | Get single application details |
| `PATCH` | `/api/v1/applications/:id/status` | Protected | `recruiter` (owner) \| `admin` | Advance application (`applied` -> `under_review` -> `shortlisted` -> `selected` / `rejected`) |

---

## 7. Protected Candidate Resumes (`/api/v1/resumes`)

| Method | Endpoint | Auth | Role | Purpose |
|---|---|---|---|---|
| `GET` | `/api/v1/resumes/student/:studentId` | Protected | `student` (own) \| `recruiter` (verified co. w/ applicant) \| `admin` | Stream candidate ATS PDF (`inline` default, or `?download=true` attachment) with `Cache-Control: private, no-store` |

---

## 8. Notifications (`/api/v1/notifications`)

| Method | Endpoint | Auth | Role | Purpose |
|---|---|---|---|---|
| `GET` | `/api/v1/notifications` | Protected | Authenticated | Paginated notifications for `req.user._id` (`unreadOnly`, `isRead`) |
| `GET` | `/api/v1/notifications/unread-count` | Protected | Authenticated | Unread notification counter for `req.user._id` |
| `PATCH` | `/api/v1/notifications/:id/read` | Protected | Recipient owner | Mark single notification read |
| `PATCH` | `/api/v1/notifications/read-all` | Protected | Authenticated | Mark all notifications read for `req.user._id` |

---

## 9. TPO / Admin Endpoints (`/api/v1/admin`)

All endpoints require valid JWT and `role === 'admin'`.

| Method | Endpoint | Auth | Role | Purpose |
|---|---|---|---|---|
| `GET` | `/api/v1/admin/dashboard` | Protected | `admin` | Institution-wide counts, charts, placement rate, and pending queues |
| `GET` | `/api/v1/admin/reports` | Protected | `admin` | Department, company, drive, and batch-year placement analytics |
| `GET` | `/api/v1/admin/applications` | Protected | `admin` | Filtered, paginated institution-wide application monitoring |
| `PATCH` | `/api/v1/admin/users/:id/status` | Protected | `admin` | Activate or deactivate student accounts (blocks self/admin deactivation) |
