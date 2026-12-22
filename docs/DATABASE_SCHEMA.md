# PlaceTrack — Database Schema Design

PlaceTrack uses **MongoDB** with **Mongoose 9 ODM** (`mongoose@9.13.6`, `mongodb@7.9.1`, Node.js `>= 20.19.0`) across 5 collections (`users`, `companies`, `placementdrives`, `applications`, `notifications`) and enforces strict isolation between:
- **`placetrack`**: Primary application database (`MONGODB_URI`).
- **`placetrack_demo`**: Local showcase database (`DEMO_MODE=true` / `seedDemoData.js`). Refused in `NODE_ENV=production`.

---

## 1. Entity-Relationship Overview

```mermaid
erDiagram
    USER ||--o| COMPANY : "recruiter owns 0..1"
    COMPANY ||--o{ PLACEMENT_DRIVE : "publishes"
    USER ||--o{ PLACEMENT_DRIVE : "createdBy / reviewedBy"
    USER ||--o{ APPLICATION : "student submits"
    PLACEMENT_DRIVE ||--o{ APPLICATION : "receives"
    USER ||--o{ NOTIFICATION : "recipient / actor"
```

---

## 2. Collection Schemas

### `User` ([backend/models/User.js](../backend/models/User.js))
Stores students, recruiters, and TPO/admin accounts along with embedded role profiles and auth/recovery tokens.
- **Core fields:** `email` (unique, lowercase), `password` (`select: false`, bcrypt hashed), `role` (`'student' | 'recruiter' | 'admin'`, default `'student'`), `displayName`, `isActive` (default `true`), `isEmailVerified` (pre-save fail-closed `false` for public students/recruiters; `true` for admins), `tokenVersion` (incremented on password reset to revoke active JWTs), `passwordChangedAt`, hashed single-use token fields (`emailVerificationTokenHash`, `emailVerificationExpires`, `passwordResetTokenHash`, `passwordResetExpires`).
- **`studentProfile` subdocument:**
  - `fullName`, `rollNumber` (sparse indexed), `phoneNumber`
  - `department` (`'Computer Science & Engineering' | 'Information Technology' | 'Electronics & Communication' | 'Electrical Engineering' | 'Mechanical Engineering' | 'Civil Engineering' | 'Other'`)
  - `graduationYear` (`2000`–`2100`), `CGPA` (`0`–`10`), `backlogs` (`>= 0`), `skills` (`[String]`), `resumeUrl` (`http(s)://...` or `/api/v1/resumes/student/<id>`)
- **`recruiterProfile` subdocument:** `fullName`, `companyName`, `designation`, `companyWebsite`, `verificationStatus` (`'pending' | 'verified' | 'rejected'`).

### `Company` ([backend/models/Company.js](../backend/models/Company.js))
- **Fields:** `companyName`, `description`, `website`, `industry`, `location`, `logo`, `recruiter` (`ObjectId -> User`, required), `verificationStatus` (`'pending' | 'verified' | 'rejected'`), `rejectionReason`.
- **Indexes:** `{ recruiter: 1, verificationStatus: 1 }`, `{ verificationStatus: 1, createdAt: -1 }`, and text index on `{ companyName, description, industry }`.

### `PlacementDrive` ([backend/models/PlacementDrive.js](../backend/models/PlacementDrive.js))
- **Fields:** `company` (`ObjectId -> Company`), `createdBy` (`ObjectId -> User`), `jobTitle`, `jobDescription`, `eligibleDepartments` (`[String]` enum), `minimumCGPA` (`0`–`10`), `maximumBacklogs` (`>= 0`), `requiredSkills` (`[String]`), `package`, `jobLocation`, `applicationDeadline`, `driveDate`, `jobType` (`'full-time' | 'internship' | 'internship-plus-full-time'`), `status` (`'draft' | 'active' | 'closed' | 'completed'`), `approvalStatus` (`'pending' | 'approved' | 'rejected'`), `rejectionReason`, `reviewedBy` (`ObjectId -> User`), `reviewedAt`.
- **Visibility rule:** Students see drives only when `approvalStatus === 'approved'` AND `status === 'active'` from a `verified` company.

### `Application` ([backend/models/Application.js](../backend/models/Application.js))
- **Fields:** `student` (`ObjectId -> User`), `placementDrive` (`ObjectId -> PlacementDrive`), `resumeUrl` (snapshot captured at submission), `applicationStatus` (`'applied' | 'under_review' | 'shortlisted' | 'selected' | 'rejected'`, default `'applied'`), `appliedAt`, `remarks`.
- **Unique Constraint:** Compound unique index `{ student: 1, placementDrive: 1 }` prevents duplicate applications atomically.
- **Query Indexes:** `{ placementDrive: 1, applicationStatus: 1 }`, `{ placementDrive: 1, appliedAt: -1 }`, `{ applicationStatus: 1, appliedAt: -1 }`, `{ appliedAt: -1 }`, `{ student: 1, appliedAt: -1 }`.

### `Notification` ([backend/models/Notification.js](../backend/models/Notification.js))
- **Fields:** `recipient` (`ObjectId -> User`), `actor` (`ObjectId -> User`), `type` (`'company_submitted' | 'company_verified' | 'company_rejected' | 'drive_submitted' | 'drive_approved' | 'drive_rejected' | 'new_drive_eligible' | 'application_submitted' | 'application_status_updated'`), `title`, `message`, `relatedEntity` (`ObjectId`), `relatedEntityType` (`'Company' | 'PlacementDrive' | 'Application' | 'User' | null`), `dedupeKey`, `isRead` (default `false`), `readAt`.
- **Deduplication Index:** Unique partial index on `{ recipient: 1, dedupeKey: 1 }` where `dedupeKey` is a string and `isRead === false`.
