# PlaceTrack – Showcase Demonstration Guide

Welcome to **PlaceTrack**, a full-stack Institutional Campus Placement & Recruitment Management System built on the MERN stack (MongoDB, Express, React, Node.js) with Tailwind CSS.

> **Simulation Disclaimer:** All company names (**E Clerks**, **Tata Consultancy Services (TCS)**, **Infosys**, **Accenture**, **Capgemini**, **Wipro**), recruiter profiles, placement drives, salary packages, student academic records, applications, and notifications seeded into `placetrack_demo` are **strictly simulated demo records** created for local educational and portfolio demonstration only. No real corporate partnerships, authorizations, or live job postings are implied.

---

## 1. Project Overview & Architecture

PlaceTrack unites the three core stakeholders of campus recruitment into a secure, workflow-driven platform:

```mermaid
graph LR
    A["Students"] -->|"Eligibility check & apply"| P["PlaceTrack Platform"]
    B["Recruiters"] -->|"Submit drives & evaluate pipeline"| P
    C["TPO / Admin"] -->|"Approve drives, verify companies & monitor metrics"| P
```

- **Frontend:** React 19, Vite, Tailwind CSS v4, Lucide Icons, React Router v7.
- **Backend:** Node.js (`>= 20.19.0`, native `--watch`), Express 4, Mongoose `9.13.6` (MongoDB Driver `7.9.1`), JWT Authentication, Bcrypt.
- **Database Isolation:** MongoDB with strict separation — `placetrack` (primary/standard database) and `placetrack_demo` (isolated demonstration database).

---

## 2. Prerequisites

- **Node.js:** v20.19.0 or higher (tested on Node v24.19.0)
- **npm:** v10.0.0 or higher
- **MongoDB:** Local MongoDB instance running on `mongodb://127.0.0.1:27017`

---

## 3. Quick Start & Demo Seeding Instructions

### Step 1: Install Dependencies
```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

### Step 2: Seed the Isolated Demo Database (`placetrack_demo`) and Candidate PDFs
Run the explicit, idempotent demo seeder from the repository root:
```powershell
npm run seed:demo
```
> **Database Safety Guarantee:** `seedDemoData.js` connects **exclusively to `placetrack_demo`**, generates 10 separate candidate ATS PDFs in `backend/storage/resumes/placetrack_demo/`, and aborts automatically if executed against `placetrack` or when `NODE_ENV=production`. Running `npm run seed:demo` multiple times updates existing demo records idempotently without creating duplicates or altering the primary `placetrack` database.

### Step 3: Start the Backend in Demo Mode
```bash
npm run dev:demo
```
*Runs `node --watch scripts/startDemo.js` on `http://localhost:5000` targeting `placetrack_demo`.*

*(For standard non-demo development against `placetrack`, use `npm run dev:backend`).*

### Step 4: Start the Frontend Development Server
In a separate terminal window:
```bash
npm run dev:frontend
```
*Access the app at `http://localhost:5173` (local demo quick-fill helpers appear only when `import.meta.env.DEV` is true and `VITE_ENABLE_DEMO=true` in `frontend/.env.development.local`).*

---

## 4. Demo Accounts & Login Credentials

### Primary Quick-Fill Demo Identities

| Portal | Display Name | Record / Company Mapping | Email Address | Password |
| :--- | :--- | :--- | :--- | :--- |
| **Student** | **Vasu Ghadi** | Student #1: `Vasudha Ghadi` (`CS-2022-042`, CSE, CGPA `8.85`, `0` backlogs) | `student.demo@placetrack.edu` | `DemoStudent123!` |
| **Recruiter** | **E Clerks** | Recruiter Account for **E Clerks** *(Independent Simulated Demo Company #6)* | `recruiter.demo@techcorp.com` | `DemoRecruiter123!` |
| **TPO / Admin** | **Adhiraj Jadhav** | Institutional Training & Placement Officer | `admin.demo@placetrack.edu` | `DemoAdmin123!` |

> **Recruiter-to-Company Mapping Note:** Because the PlaceTrack data model assigns one `Company` document per recruiter account, **all six companies have dedicated independent recruiter accounts**: the preserved quick-fill recruiter credential (`recruiter.demo@techcorp.com` / **E Clerks**) owns **E Clerks** (*Software Quality Engineer* [Approved Active] and *Associate UI Engineer* [Pending TPO Review]), while five separate simulated recruiter accounts own **Tata Consultancy Services (TCS)**, **Infosys**, **Accenture**, **Capgemini**, and **Wipro**.

### Additional Seeded Demo Roster (Local Demo DB Only)

- **Students (All Password: `DemoStudent123!`):**
  1. **Vasudha Ghadi** (`student.demo@placetrack.edu`) — CSE, `8.85` CGPA, `0` backlogs
  2. **Renuka Kene** (`renuka.kene@demo.placetrack.edu`) — IT, `9.15` CGPA, `0` backlogs
  3. **Ayush Khatode** (`ayush.khatode@demo.placetrack.edu`) — CSE, `8.40` CGPA, `0` backlogs
  4. **Rohit Verma** (`rohit.verma@placetrack.edu`) — ECE, `7.65` CGPA, `0` backlogs
  5. **Ashwini Jagtap** (`ashwini.jagtap@demo.placetrack.edu`) — IT, `8.90` CGPA, `0` backlogs
  6. **Kashish Sharma** (`kashish.sharma@demo.placetrack.edu`) — CSE, `7.95` CGPA, `0` backlogs
  7. **Shravani Desai** (`shravani.desai@demo.placetrack.edu`) — ECE, `8.25` CGPA, `0` backlogs
  8. **Rasika Jadhav** (`rasika.jadhav@demo.placetrack.edu`) — EE, `7.10` CGPA, `1` backlog
  9. **Bhumi Patil** (`bhumi.patil@demo.placetrack.edu`) — ME, `6.65` CGPA, `1` backlog
  10. **Kartiki Jagtap** (`kartiki.jagtap@demo.placetrack.edu`) — IT, `7.45` CGPA, `0` backlogs

- **Simulated Company Recruiters (All Password: `DemoRecruiter123!`):**
  - `recruiter.demo@techcorp.com` — **E Clerks** (`E Clerks` — *Software Quality Engineer*, *Associate UI Engineer* [Pending TPO Review])
  - `recruiter.tcs@demo.placetrack.edu` — **Tata Consultancy Services (TCS)** (`Siddharth Nair` — *Frontend Developer*, *Full Stack Developer*)
  - `recruiter.infosys@demo.placetrack.edu` — **Infosys** (`Meera Deshmukh` — *SAP Consultant*, *Cloud Engineer*)
  - `recruiter.accenture@demo.placetrack.edu` — **Accenture** (`Vikramaditya Joshi` — *DevOps Engineer* [TPO Rejected], *Application Engineer*)
  - `recruiter.capgemini@demo.placetrack.edu` — **Capgemini** (`Neha Kulkarni` — *Graduate Engineer Trainee*, *SDE Assistant*)
  - `recruiter.wipro@demo.placetrack.edu` — **Wipro** (`Arjun Menon` — *Data Analyst*, *Business Analyst*)

---

## 5. Dataset Overview & Workflow Highlights

### Placement Drives (12 Drives: 10 Approved Active + 1 Pending TPO Review + 1 TPO Rejected)
- **E Clerks:** *Software Quality Engineer* (`6.8 LPA`) — Approved & Active; *Associate UI Engineer* (`7.2 LPA`) — **Pending TPO Approval** (ready for live TPO review in `/admin/drives`)
- **TCS:** *Frontend Developer* (`7.5 LPA`), *Full Stack Developer* (`9.2 LPA`) — Approved & Active
- **Infosys:** *SAP Consultant* (`6.8 LPA`), *Cloud Engineer* (`10.5 LPA`) — Approved & Active
- **Accenture:** *DevOps Engineer* (`11.0 LPA`) — **Rejected by TPO** (with documented feedback reason; hidden from student opportunities and blocked from accepting applications), *Application Engineer* (`8.4 LPA`) — Approved & Active
- **Capgemini:** *Graduate Engineer Trainee* (`5.5 LPA`), *SDE Assistant* (`6.5 LPA`) — Approved & Active
- **Wipro:** *Data Analyst* (`7.0 LPA`), *Business Analyst* (`6.2 LPA`) — Approved & Active

### Applications (28 Verified-Eligible Applications Across All 5 Stages)
Every seeded application satisfies `evaluateEligibility(student, drive)` (`applied`, `under_review`, `shortlisted`, `selected`, `rejected`). Six distinct students hold confirmed `selected` offers (60% campus placement rate in `placetrack_demo`), including 5 eligible applications spanning all 5 pipeline stages on **E Clerks'** *Software Quality Engineer* drive.

### Persisted Notifications
Demo notifications exist in MongoDB across all three portals (TPO approval requests, recruiter verification & application alerts, and student offer/shortlist/eligibility alerts) and appear live in the header Notification Bell.

---

## 6. Suggested 5-Minute Presentation Sequence

1. **Minute 1 — Landing Page (`/`):** Highlight the Professional Blue light theme, role cards, and live backend health status indicator.
2. **Minute 2 — Student Portal (`Vasu Ghadi` / `Vasudha Ghadi`):**
   - Open `/login/student`, click **"Fill Demo Credentials"**, sign in.
   - Check the **Notification Bell** (`Offer Selected: Frontend Developer at TCS`, `Shortlisted: Full Stack Developer`).
   - Open `/student/opportunities`: notice **Eligible Only** filtering shows approved drives Vasudha qualifies for and automatically excludes Accenture's TPO-rejected *DevOps Engineer* drive.
   - Open `/student/applications` to inspect multi-stage pipeline tracking.
3. **Minute 3 — Recruiter Portal (`E Clerks` + Dedicated `TCS`):**
   - Sign in at `/login/recruiter` via quick-fill (`recruiter.demo@techcorp.com`) to inspect **E Clerks** independently (its own company profile, *Software Quality Engineer* [Approved] and *Associate UI Engineer* [Pending Approval] drives, and 5-stage candidate pipeline).
   - Optionally sign in with `recruiter.tcs@demo.placetrack.edu` to confirm TCS remains isolated on its own recruiter account.
4. **Minute 4 — TPO Governance Portal (`Adhiraj Jadhav`):**
   - Sign in at `/login/admin` via quick-fill (`admin.demo@placetrack.edu`).
   - Show live dashboard KPIs (10 students, 6 verified companies, 10 active drives, 28 applications, 60% placement rate) and 5-stage application breakdown chart.
   - Open `/admin/drives` to inspect **E Clerks'** submitted *Associate UI Engineer* drive in the Pending Approvals Queue alongside Accenture's **TPO Rejected** *DevOps Engineer* drive.
5. **Minute 5 — Architecture & Verification:** Run `node backend/tests/verify_demo_showcase.js` to demonstrate automated DB isolation, eligibility enforcement, RBAC, and zero contamination of the primary `placetrack` database.

---

## 7. Known Limitations & Local Demo Warnings

- **Local Showcase Database:** All showcase data lives inside `placetrack_demo`. Re-running `npm run seed:demo` restores the baseline demo state cleanly without creating duplicate records. New Student/Recruiter registrations tested locally without external SMTP (`NODE_ENV=development`) remain verified via the in-page **"Verify Email Now (Local Dev)"** preview link and backend terminal `[DEV EMAIL PREVIEW]` output.
- **Generated ATS Resumes:** All 10 demo students have individual PDFKit ATS resumes generated strictly from their database profile fields, stored privately under `backend/storage/resumes/placetrack_demo/`, and accessed via authenticated `GET /api/v1/resumes/student/:studentId` View/Download endpoints (direct student binary PDF upload is not currently implemented).
- **Production Safety:** Demo quick-fill helpers are stripped from production builds (`vite build`), and `seedDemoData.js` refuses execution if `NODE_ENV=production` or against non-`_demo` databases. See [docs/SECURITY.md](docs/SECURITY.md) for current dependency advisory status.
