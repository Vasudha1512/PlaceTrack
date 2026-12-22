/**
 * PlaceTrack - Dedicated Demo Showcase Seeder (Phase 20)
 *
 * Target Database: placetrack_demo ONLY
 * Safety Guard: Strictly refuses to run against the primary 'placetrack' database or NODE_ENV=production.
 * Idempotency: Upserts deterministic demo accounts, 5 simulated companies, 10 drives,
 * 23 eligibility-verified applications, and persisted workflow notifications cleanly without duplicates.
 *
 * Disclaimer: Company names (TCS, Infosys, Accenture, Capgemini, Wipro) and all placement data
 * seeded by this script are strictly simulated demo records for academic/portfolio demonstration only.
 */

import mongoose from 'mongoose';
import User from '../models/User.js';
import Company from '../models/Company.js';
import PlacementDrive from '../models/PlacementDrive.js';
import Application from '../models/Application.js';
import Notification from '../models/Notification.js';
import { evaluateEligibility } from '../services/eligibility.service.js';
import { ensureCandidateResumePdf } from '../services/resumeGenerator.service.js';
import { buildInternalResumePath } from '../utils/sanitize.js';

const DEMO_DB_NAME = 'placetrack_demo';
const DEMO_URI = process.env.DEMO_MONGODB_URI || `mongodb://127.0.0.1:27017/${DEMO_DB_NAME}`;

const FUTURE_DAYS = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);
const PAST_DAYS = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

async function seedDemoData() {
  console.log('================================================================');
  console.log('   PLACETRACK - ISOLATED DEMO SHOWCASE SEEDER (PHASE 20)        ');
  console.log('================================================================');
  console.log(`🎯 Target isolated demo database: ${DEMO_DB_NAME}`);

  if (process.env.NODE_ENV === 'production') {
    console.error('\n❌ [SAFETY ABORT] Demo seeding is strictly prohibited when NODE_ENV=production.\n');
    process.exit(1);
  }

  // Safety Assertion 1: URI must point explicitly to *_demo and never 'placetrack'
  const parsedUri = new URL(
    DEMO_URI.replace('mongodb://', 'http://').replace('mongodb+srv://', 'https://')
  );
  const targetDbName = parsedUri.pathname.replace(/^\//, '').split('?')[0];

  if (targetDbName === 'placetrack' || !targetDbName.endsWith('_demo')) {
    console.error(`\n❌ [SAFETY ABORT] Seeder cannot target non-demo database '${targetDbName}'.`);
    console.error(`   Demo seeding is strictly isolated to '${DEMO_DB_NAME}'. Execution terminated.\n`);
    process.exit(1);
  }

  await mongoose.connect(DEMO_URI);
  console.log(
    `✅ Connected to MongoDB: ${mongoose.connection.host}:${mongoose.connection.port} (Database: ${mongoose.connection.name})`
  );

  // Safety Assertion 2: Confirm active database name on live connection
  if (mongoose.connection.name !== DEMO_DB_NAME) {
    console.error(`\n❌ [SAFETY ABORT] Active connection is '${mongoose.connection.name}', not '${DEMO_DB_NAME}'.`);
    await mongoose.disconnect();
    process.exit(1);
  }

  console.log('🛡️  Safety verified: Primary database remains completely isolated and untouched.\n');

  try {
    const summary = {
      usersCreated: 0,
      usersUpdated: 0,
      usersPruned: 0,
      companiesCreated: 0,
      companiesUpdated: 0,
      companiesPruned: 0,
      drivesCreated: 0,
      drivesUpdated: 0,
      drivesPruned: 0,
      appsCreated: 0,
      appsUpdated: 0,
      appsPruned: 0,
      notifsCreated: 0,
      notifsUpdated: 0,
      notifsPruned: 0,
      resumesTotal: 0,
      resumesUpdated: 0
    };

    // -----------------------------------------------------------------
    // 1. SEED USERS (10 Students, 6 Recruiters, 1 TPO Admin)
    // -----------------------------------------------------------------
    console.log('📦 Seeding Demo User Accounts (10 Students, 6 Recruiters, 1 Admin)...');

    const userDefinitions = [
      // Student 1 — Preserved Main Demo Student (Vasudha Ghadi / Display: Vasu Ghadi)
      {
        email: 'student.demo@placetrack.edu',
        password: 'DemoStudent123!',
        role: 'student',
        displayName: 'Vasu Ghadi',
        isActive: true,
        studentProfile: {
          fullName: 'Vasudha Ghadi',
          rollNumber: 'CS-2022-042',
          department: 'Computer Science & Engineering',
          graduationYear: 2026,
          CGPA: 8.85,
          backlogs: 0,
          skills: ['React', 'Node.js', 'TypeScript', 'PostgreSQL', 'Docker', 'Tailwind CSS'],
          phoneNumber: '+91 98765 43210'
        }
      },
      // Student 2
      {
        email: 'renuka.kene@demo.placetrack.edu',
        password: 'DemoStudent123!',
        role: 'student',
        displayName: 'Renuka Kene',
        isActive: true,
        studentProfile: {
          fullName: 'Renuka Kene',
          rollNumber: 'IT-2022-014',
          department: 'Information Technology',
          graduationYear: 2026,
          CGPA: 9.15,
          backlogs: 0,
          skills: ['React', 'TypeScript', 'Tailwind CSS', 'Node.js', 'SQL', 'Python'],
          phoneNumber: '+91 98765 43211'
        }
      },
      // Student 3
      {
        email: 'ayush.khatode@demo.placetrack.edu',
        password: 'DemoStudent123!',
        role: 'student',
        displayName: 'Ayush Khatode',
        isActive: true,
        studentProfile: {
          fullName: 'Ayush Khatode',
          rollNumber: 'CS-2022-027',
          department: 'Computer Science & Engineering',
          graduationYear: 2026,
          CGPA: 8.40,
          backlogs: 0,
          skills: ['Java', 'Spring Boot', 'SQL', 'Node.js', 'Docker', 'AWS'],
          phoneNumber: '+91 98765 43212'
        }
      },
      // Student 4 — Preserved Rohit Verma Demo Account
      {
        email: 'rohit.verma@placetrack.edu',
        password: 'DemoStudent123!',
        role: 'student',
        displayName: 'Rohit Verma',
        isActive: true,
        studentProfile: {
          fullName: 'Rohit Verma',
          rollNumber: 'EC-2022-075',
          department: 'Electronics & Communication',
          graduationYear: 2026,
          CGPA: 7.65,
          backlogs: 0,
          skills: ['C++', 'Embedded Systems', 'IoT', 'Linux', 'RTOS', 'Java', 'SQL'],
          phoneNumber: '+91 98765 43213'
        }
      },
      // Student 5
      {
        email: 'ashwini.jagtap@demo.placetrack.edu',
        password: 'DemoStudent123!',
        role: 'student',
        displayName: 'Ashwini Jagtap',
        isActive: true,
        studentProfile: {
          fullName: 'Ashwini Jagtap',
          rollNumber: 'IT-2022-033',
          department: 'Information Technology',
          graduationYear: 2026,
          CGPA: 8.90,
          backlogs: 0,
          skills: ['Python', 'SQL', 'Power BI', 'Excel', 'AWS', 'Docker'],
          phoneNumber: '+91 98765 43214'
        }
      },
      // Student 6
      {
        email: 'kashish.sharma@demo.placetrack.edu',
        password: 'DemoStudent123!',
        role: 'student',
        displayName: 'Kashish Sharma',
        isActive: true,
        studentProfile: {
          fullName: 'Kashish Sharma',
          rollNumber: 'CS-2022-058',
          department: 'Computer Science & Engineering',
          graduationYear: 2026,
          CGPA: 7.95,
          backlogs: 0,
          skills: ['SAP ABAP', 'SQL', 'Excel', 'Communication', 'React', 'JavaScript'],
          phoneNumber: '+91 98765 43215'
        }
      },
      // Student 7
      {
        email: 'shravani.desai@demo.placetrack.edu',
        password: 'DemoStudent123!',
        role: 'student',
        displayName: 'Shravani Desai',
        isActive: true,
        studentProfile: {
          fullName: 'Shravani Desai',
          rollNumber: 'EC-2022-061',
          department: 'Electronics & Communication',
          graduationYear: 2026,
          CGPA: 8.25,
          backlogs: 0,
          skills: ['Python', 'SQL', 'Power BI', 'AWS', 'Linux', 'Docker'],
          phoneNumber: '+91 98765 43216'
        }
      },
      // Student 8 (1 Backlog — eligible only for backlog-tolerant roles)
      {
        email: 'rasika.jadhav@demo.placetrack.edu',
        password: 'DemoStudent123!',
        role: 'student',
        displayName: 'Rasika Jadhav',
        isActive: true,
        studentProfile: {
          fullName: 'Rasika Jadhav',
          rollNumber: 'EE-2022-019',
          department: 'Electrical Engineering',
          graduationYear: 2026,
          CGPA: 7.10,
          backlogs: 1,
          skills: ['Java', 'SQL', 'Excel', 'Communication', 'MATLAB'],
          phoneNumber: '+91 98765 43217'
        }
      },
      // Student 9 (Mechanical Engineering, 6.65 CGPA, 1 backlog)
      {
        email: 'bhumi.patil@demo.placetrack.edu',
        password: 'DemoStudent123!',
        role: 'student',
        displayName: 'Bhumi Patil',
        isActive: true,
        studentProfile: {
          fullName: 'Bhumi Patil',
          rollNumber: 'ME-2022-048',
          department: 'Mechanical Engineering',
          graduationYear: 2026,
          CGPA: 6.65,
          backlogs: 1,
          skills: ['Python', 'Excel', 'SQL', 'CAD', 'Communication'],
          phoneNumber: '+91 98765 43218'
        }
      },
      // Student 10
      {
        email: 'kartiki.jagtap@demo.placetrack.edu',
        password: 'DemoStudent123!',
        role: 'student',
        displayName: 'Kartiki Jagtap',
        isActive: true,
        studentProfile: {
          fullName: 'Kartiki Jagtap',
          rollNumber: 'IT-2022-088',
          department: 'Information Technology',
          graduationYear: 2026,
          CGPA: 7.45,
          backlogs: 0,
          skills: ['React', 'Tailwind CSS', 'Java', 'SQL', 'SAP ABAP'],
          phoneNumber: '+91 98765 43219'
        }
      },

      // Recruiter 1 — Preserved Quick-Fill Demo Recruiter Credentials -> Independent "E Clerks" Company
      {
        email: 'recruiter.demo@techcorp.com',
        password: 'DemoRecruiter123!',
        role: 'recruiter',
        displayName: 'E Clerks',
        isActive: true,
        recruiterProfile: {
          fullName: 'E Clerks',
          companyName: 'E Clerks',
          designation: 'Campus Recruitment Lead (Simulated Demo)',
          companyWebsite: 'https://eclerks.demo.example.com',
          verificationStatus: 'verified'
        }
      },
      // Recruiter 2 — Tata Consultancy Services (TCS) (Simulated, Independent Account)
      {
        email: 'recruiter.tcs@demo.placetrack.edu',
        password: 'DemoRecruiter123!',
        role: 'recruiter',
        displayName: 'Siddharth Nair',
        isActive: true,
        recruiterProfile: {
          fullName: 'Siddharth Nair',
          companyName: 'Tata Consultancy Services (TCS)',
          designation: 'Campus Recruitment Lead (Simulated Demo)',
          companyWebsite: 'https://tcs.demo.example.com',
          verificationStatus: 'verified'
        }
      },
      // Recruiter 2 — Infosys (Simulated)
      {
        email: 'recruiter.infosys@demo.placetrack.edu',
        password: 'DemoRecruiter123!',
        role: 'recruiter',
        displayName: 'Meera Deshmukh',
        isActive: true,
        recruiterProfile: {
          fullName: 'Meera Deshmukh',
          companyName: 'Infosys',
          designation: 'University Hiring Partner (Simulated Demo)',
          companyWebsite: 'https://infosys.demo.example.com',
          verificationStatus: 'verified'
        }
      },
      // Recruiter 3 — Accenture (Simulated)
      {
        email: 'recruiter.accenture@demo.placetrack.edu',
        password: 'DemoRecruiter123!',
        role: 'recruiter',
        displayName: 'Vikramaditya Joshi',
        isActive: true,
        recruiterProfile: {
          fullName: 'Vikramaditya Joshi',
          companyName: 'Accenture',
          designation: 'Campus Programs Manager (Simulated Demo)',
          companyWebsite: 'https://accenture.demo.example.com',
          verificationStatus: 'verified'
        }
      },
      // Recruiter 4 — Capgemini (Simulated)
      {
        email: 'recruiter.capgemini@demo.placetrack.edu',
        password: 'DemoRecruiter123!',
        role: 'recruiter',
        displayName: 'Neha Kulkarni',
        isActive: true,
        recruiterProfile: {
          fullName: 'Neha Kulkarni',
          companyName: 'Capgemini',
          designation: 'Early Careers Recruiter (Simulated Demo)',
          companyWebsite: 'https://capgemini.demo.example.com',
          verificationStatus: 'verified'
        }
      },
      // Recruiter 5 — Wipro (Simulated)
      {
        email: 'recruiter.wipro@demo.placetrack.edu',
        password: 'DemoRecruiter123!',
        role: 'recruiter',
        displayName: 'Arjun Menon',
        isActive: true,
        recruiterProfile: {
          fullName: 'Arjun Menon',
          companyName: 'Wipro',
          designation: 'Graduate Talent Specialist (Simulated Demo)',
          companyWebsite: 'https://wipro.demo.example.com',
          verificationStatus: 'verified'
        }
      },

      // Main Demo TPO / Admin — Preserved Credentials, Display Name "Adhiraj Jadhav"
      {
        email: 'admin.demo@placetrack.edu',
        password: 'DemoAdmin123!',
        role: 'admin',
        displayName: 'Adhiraj Jadhav',
        isActive: true
      }
    ];

    const userMap = {};
    const userDocMap = {};
    const allowedEmails = userDefinitions.map((u) => u.email.toLowerCase());

    for (const uDef of userDefinitions) {
      let user = await User.findOne({ email: uDef.email }).select('+password');
      if (!user) {
        user = await User.create({
          email: uDef.email,
          password: uDef.password,
          role: uDef.role,
          displayName: uDef.displayName,
          isActive: uDef.isActive,
          isEmailVerified: true,
          studentProfile: uDef.studentProfile || {},
          recruiterProfile: uDef.recruiterProfile || {}
        });
        summary.usersCreated++;
      } else {
        const passwordUnchanged = await user.matchPassword(uDef.password).catch(() => false);
        if (!passwordUnchanged) {
          user.password = uDef.password;
        }
        user.role = uDef.role;
        user.displayName = uDef.displayName;
        user.studentProfile = uDef.studentProfile
          ? { ...uDef.studentProfile, resumeUrl: user.studentProfile?.resumeUrl || '' }
          : user.studentProfile;
        user.recruiterProfile = uDef.recruiterProfile || user.recruiterProfile;
        user.isActive = uDef.isActive;
        user.isEmailVerified = true;
        await user.save();
        summary.usersUpdated++;
      }

      if (uDef.role === 'student') {
        const internalPath = buildInternalResumePath(user._id);
        if (user.studentProfile?.resumeUrl !== internalPath) {
          user.studentProfile.resumeUrl = internalPath;
          await user.save();
        }
        const pdfResult = await ensureCandidateResumePdf(user, { dbName: DEMO_DB_NAME });
        summary.resumesTotal++;
        if (pdfResult.regenerated) {
          summary.resumesUpdated++;
        }
      }

      userMap[uDef.email] = user._id;
      userDocMap[uDef.email] = user;
    }

    const prunedUsersRes = await User.deleteMany({ email: { $nin: allowedEmails } });
    summary.usersPruned = prunedUsersRes.deletedCount || 0;
    console.log(
      `   ✓ Users: ${summary.usersCreated} created, ${summary.usersUpdated} updated, ${summary.usersPruned} legacy removed (Total: ${Object.keys(userMap).length})`
    );
    console.log(
      `   ✓ Resumes: ${summary.resumesTotal} verified PDFs (${summary.resumesUpdated} generated/refreshed in isolated storage)`
    );

    const adminId = userMap['admin.demo@placetrack.edu'];

    // -----------------------------------------------------------------
    // 2. SEED 6 SIMULATED COMPANIES (1 per Recruiter Account)
    // -----------------------------------------------------------------
    console.log('🏢 Seeding 6 Simulated Demo Companies...');
    const companyDefinitions = [
      {
        companyName: 'Tata Consultancy Services (TCS)',
        recruiterEmail: 'recruiter.tcs@demo.placetrack.edu',
        verificationStatus: 'verified',
        industry: 'IT Services & Enterprise Consulting (Simulated Demo)',
        location: 'Mumbai, India',
        website: 'https://tcs.demo.example.com',
        description:
          '[Simulated Demo Record] Simulated corporate profile representing Tata Consultancy Services (TCS) for local PlaceTrack demonstration only. Managed independently by its dedicated demo recruiter account. No real partnership or affiliation implied.',
        rejectionReason: ''
      },
      {
        companyName: 'E Clerks',
        recruiterEmail: 'recruiter.demo@techcorp.com',
        verificationStatus: 'verified',
        industry: 'Software Engineering & Operations (Simulated Demo)',
        location: 'Mumbai, India',
        website: 'https://eclerks.demo.example.com',
        description:
          '[Simulated Demo Record] Simulated corporate profile representing E Clerks as an independent campus recruitment partner in local PlaceTrack demo mode. No real partnership or affiliation implied.',
        rejectionReason: ''
      },
      {
        companyName: 'Infosys',
        recruiterEmail: 'recruiter.infosys@demo.placetrack.edu',
        verificationStatus: 'verified',
        industry: 'Digital Transformation & Technology (Simulated Demo)',
        location: 'Bengaluru, India',
        website: 'https://infosys.demo.example.com',
        description:
          '[Simulated Demo Record] Simulated corporate profile representing Infosys for local PlaceTrack demonstration only. No real partnership or affiliation implied.',
        rejectionReason: ''
      },
      {
        companyName: 'Accenture',
        recruiterEmail: 'recruiter.accenture@demo.placetrack.edu',
        verificationStatus: 'verified',
        industry: 'Cloud, Strategy & Technology Services (Simulated Demo)',
        location: 'Pune, India',
        website: 'https://accenture.demo.example.com',
        description:
          '[Simulated Demo Record] Simulated corporate profile representing Accenture for local PlaceTrack demonstration only. No real partnership or affiliation implied.',
        rejectionReason: ''
      },
      {
        companyName: 'Capgemini',
        recruiterEmail: 'recruiter.capgemini@demo.placetrack.edu',
        verificationStatus: 'verified',
        industry: 'Engineering & Enterprise Applications (Simulated Demo)',
        location: 'Hyderabad, India',
        website: 'https://capgemini.demo.example.com',
        description:
          '[Simulated Demo Record] Simulated corporate profile representing Capgemini for local PlaceTrack demonstration only. No real partnership or affiliation implied.',
        rejectionReason: ''
      },
      {
        companyName: 'Wipro',
        recruiterEmail: 'recruiter.wipro@demo.placetrack.edu',
        verificationStatus: 'verified',
        industry: 'Software Systems & Digital Analytics (Simulated Demo)',
        location: 'Chennai, India',
        website: 'https://wipro.demo.example.com',
        description:
          '[Simulated Demo Record] Simulated corporate profile representing Wipro for local PlaceTrack demonstration only. No real partnership or affiliation implied.',
        rejectionReason: ''
      }
    ];

    const companyMap = {};
    const companyIds = [];

    for (const cDef of companyDefinitions) {
      const recruiterId = userMap[cDef.recruiterEmail];
      // Match strictly by stable companyName first so TCS retains its existing _id
      // when E Clerks is created as an independent company.
      let company = await Company.findOne({ companyName: cDef.companyName });

      if (!company) {
        company = await Company.create({
          companyName: cDef.companyName,
          recruiter: recruiterId,
          verificationStatus: cDef.verificationStatus,
          industry: cDef.industry,
          location: cDef.location,
          website: cDef.website,
          description: cDef.description,
          rejectionReason: cDef.rejectionReason
        });
        summary.companiesCreated++;
      } else {
        company.companyName = cDef.companyName;
        company.recruiter = recruiterId;
        company.verificationStatus = cDef.verificationStatus;
        company.industry = cDef.industry;
        company.location = cDef.location;
        company.website = cDef.website;
        company.description = cDef.description;
        company.rejectionReason = cDef.rejectionReason;
        await company.save();
        summary.companiesUpdated++;
      }
      companyMap[cDef.companyName] = company._id;
      companyIds.push(company._id);
    }

    const prunedCosRes = await Company.deleteMany({ _id: { $nin: companyIds } });
    summary.companiesPruned = prunedCosRes.deletedCount || 0;
    console.log(
      `   ✓ Companies: ${summary.companiesCreated} created, ${summary.companiesUpdated} updated, ${summary.companiesPruned} legacy removed (Total: ${companyIds.length})`
    );

    // -----------------------------------------------------------------
    // 3. SEED 12 PLACEMENT DRIVES (2 per Company: 10 Approved Active, 1 Pending TPO Review, 1 Rejected)
    // -----------------------------------------------------------------
    console.log('💼 Seeding 12 Placement Drives (10 Approved Active, 1 Pending TPO Review, 1 Rejected)...');
    const driveDefinitions = [
      // TCS (2 drives — Dedicated TCS Demo Recruiter: recruiter.tcs@demo.placetrack.edu)
      {
        key: 'tcs_frontend',
        companyName: 'Tata Consultancy Services (TCS)',
        recruiterEmail: 'recruiter.tcs@demo.placetrack.edu',
        jobTitle: 'Frontend Developer',
        jobDescription:
          '[Simulated Demo Drive] Build responsive campus and enterprise web interfaces using React, TypeScript, and Tailwind CSS with accessibility-first design patterns.',
        eligibleDepartments: ['Computer Science & Engineering', 'Information Technology'],
        minimumCGPA: 7.0,
        maximumBacklogs: 0,
        requiredSkills: ['React', 'Tailwind CSS'],
        package: '7.5 LPA',
        jobLocation: 'Mumbai (Hybrid)',
        applicationDeadline: FUTURE_DAYS(18),
        driveDate: FUTURE_DAYS(25),
        jobType: 'full-time',
        status: 'active',
        approvalStatus: 'approved',
        rejectionReason: '',
        reviewedAt: PAST_DAYS(12)
      },
      {
        key: 'tcs_fullstack',
        companyName: 'Tata Consultancy Services (TCS)',
        recruiterEmail: 'recruiter.tcs@demo.placetrack.edu',
        jobTitle: 'Full Stack Developer',
        jobDescription:
          '[Simulated Demo Drive] Architect scalable REST APIs and modern full-stack web services using React, Node.js, and TypeScript for digital enterprise products.',
        eligibleDepartments: ['Computer Science & Engineering', 'Information Technology'],
        minimumCGPA: 8.0,
        maximumBacklogs: 0,
        requiredSkills: ['React', 'Node.js', 'TypeScript'],
        package: '9.2 LPA',
        jobLocation: 'Mumbai / Pune',
        applicationDeadline: FUTURE_DAYS(22),
        driveDate: FUTURE_DAYS(30),
        jobType: 'full-time',
        status: 'active',
        approvalStatus: 'approved',
        rejectionReason: '',
        reviewedAt: PAST_DAYS(11)
      },
      // E Clerks (2 drives — Quick-Fill Recruiter Account: recruiter.demo@techcorp.com)
      {
        key: 'eclerks_sqa',
        companyName: 'E Clerks',
        recruiterEmail: 'recruiter.demo@techcorp.com',
        jobTitle: 'Software Quality Engineer',
        jobDescription:
          '[Simulated Demo Drive] Verify enterprise data pipelines, execute SQL integrity test suites, and collaborate on automated regression verification at E Clerks.',
        eligibleDepartments: [
          'Computer Science & Engineering',
          'Information Technology',
          'Electronics & Communication'
        ],
        minimumCGPA: 7.4,
        maximumBacklogs: 0,
        requiredSkills: ['SQL'],
        package: '6.8 LPA',
        jobLocation: 'Mumbai (Hybrid)',
        applicationDeadline: FUTURE_DAYS(20),
        driveDate: FUTURE_DAYS(28),
        jobType: 'full-time',
        status: 'active',
        approvalStatus: 'approved',
        rejectionReason: '',
        reviewedAt: PAST_DAYS(10)
      },
      {
        key: 'eclerks_ui_pending',
        companyName: 'E Clerks',
        recruiterEmail: 'recruiter.demo@techcorp.com',
        jobTitle: 'Associate UI Engineer',
        jobDescription:
          '[Simulated Demo Drive] Craft modular frontend interfaces with React and Tailwind CSS for E Clerks client portals (submitted awaiting TPO approval).',
        eligibleDepartments: ['Computer Science & Engineering', 'Information Technology'],
        minimumCGPA: 7.5,
        maximumBacklogs: 0,
        requiredSkills: ['React', 'Tailwind CSS'],
        package: '7.2 LPA',
        jobLocation: 'Pune / Mumbai',
        applicationDeadline: FUTURE_DAYS(24),
        driveDate: FUTURE_DAYS(32),
        jobType: 'full-time',
        status: 'draft',
        approvalStatus: 'pending',
        rejectionReason: '',
        reviewedBy: null,
        reviewedAt: null
      },
      // Infosys (2 drives)
      {
        key: 'infosys_sap',
        companyName: 'Infosys',
        recruiterEmail: 'recruiter.infosys@demo.placetrack.edu',
        jobTitle: 'SAP Consultant',
        jobDescription:
          '[Simulated Demo Drive] Configure and support enterprise ERP modules, ABAP workflows, and SQL reporting pipelines for global manufacturing and retail engagements.',
        eligibleDepartments: [
          'Computer Science & Engineering',
          'Information Technology',
          'Electronics & Communication'
        ],
        minimumCGPA: 7.0,
        maximumBacklogs: 0,
        requiredSkills: ['SAP ABAP', 'SQL'],
        package: '6.8 LPA',
        jobLocation: 'Pune',
        applicationDeadline: FUTURE_DAYS(20),
        driveDate: FUTURE_DAYS(28),
        jobType: 'full-time',
        status: 'active',
        approvalStatus: 'approved',
        rejectionReason: '',
        reviewedAt: PAST_DAYS(10)
      },
      {
        key: 'infosys_cloud',
        companyName: 'Infosys',
        recruiterEmail: 'recruiter.infosys@demo.placetrack.edu',
        jobTitle: 'Cloud Engineer',
        jobDescription:
          '[Simulated Demo Drive] Provision multi-region cloud environments, containerized microservices, and automated infrastructure workflows on AWS and Docker.',
        eligibleDepartments: [
          'Computer Science & Engineering',
          'Information Technology',
          'Electronics & Communication'
        ],
        minimumCGPA: 8.2,
        maximumBacklogs: 0,
        requiredSkills: ['AWS', 'Docker'],
        package: '10.5 LPA',
        jobLocation: 'Bengaluru',
        applicationDeadline: FUTURE_DAYS(24),
        driveDate: FUTURE_DAYS(32),
        jobType: 'full-time',
        status: 'active',
        approvalStatus: 'approved',
        rejectionReason: '',
        reviewedAt: PAST_DAYS(9)
      },
      // Accenture (2 drives: 1 TPO Rejected, 1 Approved Active)
      {
        key: 'accenture_devops_rejected',
        companyName: 'Accenture',
        recruiterEmail: 'recruiter.accenture@demo.placetrack.edu',
        jobTitle: 'DevOps Engineer',
        jobDescription:
          '[Simulated Demo Drive] Design CI/CD release automation pipelines, container orchestration tooling, and cloud reliability monitoring.',
        eligibleDepartments: ['Computer Science & Engineering', 'Information Technology'],
        minimumCGPA: 8.5,
        maximumBacklogs: 0,
        requiredSkills: ['Docker', 'Linux', 'AWS'],
        package: '11.0 LPA',
        jobLocation: 'Pune (Hybrid)',
        applicationDeadline: FUTURE_DAYS(26),
        driveDate: FUTURE_DAYS(35),
        jobType: 'full-time',
        status: 'draft',
        approvalStatus: 'rejected',
        rejectionReason:
          'Simulated TPO review note: Detailed CTC fixed-vs-variable breakup and service-bond terms must be clarified before campus student publication.',
        reviewedAt: PAST_DAYS(8)
      },
      {
        key: 'accenture_app_eng',
        companyName: 'Accenture',
        recruiterEmail: 'recruiter.accenture@demo.placetrack.edu',
        jobTitle: 'Application Engineer',
        jobDescription:
          '[Simulated Demo Drive] Develop and maintain resilient backend business applications, API gateways, and containerized deployment services.',
        eligibleDepartments: ['Computer Science & Engineering', 'Information Technology'],
        minimumCGPA: 7.5,
        maximumBacklogs: 0,
        requiredSkills: ['Node.js', 'Docker'],
        package: '8.4 LPA',
        jobLocation: 'Pune / Bengaluru',
        applicationDeadline: FUTURE_DAYS(27),
        driveDate: FUTURE_DAYS(34),
        jobType: 'full-time',
        status: 'active',
        approvalStatus: 'approved',
        rejectionReason: '',
        reviewedAt: PAST_DAYS(7)
      },
      // Capgemini (2 drives)
      {
        key: 'capgemini_get',
        companyName: 'Capgemini',
        recruiterEmail: 'recruiter.capgemini@demo.placetrack.edu',
        jobTitle: 'Graduate Engineer Trainee',
        jobDescription:
          '[Simulated Demo Drive] Cross-disciplinary graduate training track covering enterprise software delivery, SQL databases, testing, and agile operations.',
        eligibleDepartments: [
          'Computer Science & Engineering',
          'Information Technology',
          'Electronics & Communication',
          'Electrical Engineering',
          'Mechanical Engineering'
        ],
        minimumCGPA: 6.5,
        maximumBacklogs: 1,
        requiredSkills: ['SQL'],
        package: '5.5 LPA',
        jobLocation: 'Hyderabad',
        applicationDeadline: FUTURE_DAYS(15),
        driveDate: FUTURE_DAYS(23),
        jobType: 'full-time',
        status: 'active',
        approvalStatus: 'approved',
        rejectionReason: '',
        reviewedAt: PAST_DAYS(6)
      },
      {
        key: 'capgemini_sde_assistant',
        companyName: 'Capgemini',
        recruiterEmail: 'recruiter.capgemini@demo.placetrack.edu',
        jobTitle: 'SDE Assistant',
        jobDescription:
          '[Simulated Demo Drive] Assist senior engineering teams on Java service development, database indexing, unit testing, and sprint feature delivery.',
        eligibleDepartments: [
          'Computer Science & Engineering',
          'Information Technology',
          'Electronics & Communication'
        ],
        minimumCGPA: 7.2,
        maximumBacklogs: 0,
        requiredSkills: ['Java', 'SQL'],
        package: '6.5 LPA',
        jobLocation: 'Hyderabad (On-site)',
        applicationDeadline: FUTURE_DAYS(19),
        driveDate: FUTURE_DAYS(27),
        jobType: 'internship-plus-full-time',
        status: 'active',
        approvalStatus: 'approved',
        rejectionReason: '',
        reviewedAt: PAST_DAYS(5)
      },
      // Wipro (2 drives)
      {
        key: 'wipro_data_analyst',
        companyName: 'Wipro',
        recruiterEmail: 'recruiter.wipro@demo.placetrack.edu',
        jobTitle: 'Data Analyst',
        jobDescription:
          '[Simulated Demo Drive] Build analytical SQL data models, Python ETL notebooks, and interactive Power BI dashboards for enterprise operations teams.',
        eligibleDepartments: [
          'Computer Science & Engineering',
          'Information Technology',
          'Electronics & Communication'
        ],
        minimumCGPA: 7.8,
        maximumBacklogs: 0,
        requiredSkills: ['Python', 'SQL', 'Power BI'],
        package: '7.0 LPA',
        jobLocation: 'Chennai',
        applicationDeadline: FUTURE_DAYS(21),
        driveDate: FUTURE_DAYS(29),
        jobType: 'full-time',
        status: 'active',
        approvalStatus: 'approved',
        rejectionReason: '',
        reviewedAt: PAST_DAYS(4)
      },
      {
        key: 'wipro_business_analyst',
        companyName: 'Wipro',
        recruiterEmail: 'recruiter.wipro@demo.placetrack.edu',
        jobTitle: 'Business Analyst',
        jobDescription:
          '[Simulated Demo Drive] Partner with engineering and functional stakeholders to gather requirements, model KPI spreadsheets, and document acceptance criteria.',
        eligibleDepartments: [
          'Computer Science & Engineering',
          'Information Technology',
          'Electronics & Communication',
          'Electrical Engineering',
          'Mechanical Engineering'
        ],
        minimumCGPA: 6.5,
        maximumBacklogs: 1,
        requiredSkills: ['Excel', 'Communication'],
        package: '6.2 LPA',
        jobLocation: 'Chennai / Mumbai',
        applicationDeadline: FUTURE_DAYS(25),
        driveDate: FUTURE_DAYS(33),
        jobType: 'full-time',
        status: 'active',
        approvalStatus: 'approved',
        rejectionReason: '',
        reviewedAt: PAST_DAYS(3)
      }
    ];

    const driveMap = {};
    const driveDocMap = {};
    const driveIds = [];

    for (const dDef of driveDefinitions) {
      const companyId = companyMap[dDef.companyName];
      const createdById = userMap[dDef.recruiterEmail];

      let drive = await PlacementDrive.findOne({ company: companyId, jobTitle: dDef.jobTitle });
      const driveFields = {
        company: companyId,
        jobTitle: dDef.jobTitle,
        jobDescription: dDef.jobDescription,
        eligibleDepartments: dDef.eligibleDepartments,
        minimumCGPA: dDef.minimumCGPA,
        maximumBacklogs: dDef.maximumBacklogs,
        requiredSkills: dDef.requiredSkills,
        package: dDef.package,
        jobLocation: dDef.jobLocation,
        applicationDeadline: dDef.applicationDeadline,
        driveDate: dDef.driveDate,
        jobType: dDef.jobType,
        status: dDef.status,
        approvalStatus: dDef.approvalStatus,
        rejectionReason: dDef.rejectionReason,
        reviewedBy: dDef.approvalStatus === 'pending' ? null : (dDef.reviewedBy || adminId),
        reviewedAt: dDef.approvalStatus === 'pending' ? null : dDef.reviewedAt,
        createdBy: createdById
      };

      if (!drive) {
        drive = await PlacementDrive.create(driveFields);
        summary.drivesCreated++;
      } else {
        Object.assign(drive, driveFields);
        await drive.save();
        summary.drivesUpdated++;
      }
      driveMap[dDef.key] = drive._id;
      driveDocMap[dDef.key] = drive;
      driveIds.push(drive._id);
    }

    const prunedDrivesRes = await PlacementDrive.deleteMany({ _id: { $nin: driveIds } });
    summary.drivesPruned = prunedDrivesRes.deletedCount || 0;
    console.log(
      `   ✓ Drives: ${summary.drivesCreated} created, ${summary.drivesUpdated} updated, ${summary.drivesPruned} legacy removed (Total: ${driveIds.length})`
    );

    // -----------------------------------------------------------------
    // 4. SEED 23 ELIGIBILITY-VERIFIED APPLICATIONS ACROSS ALL 5 STAGES
    // -----------------------------------------------------------------
    console.log('📄 Seeding Demo Applications (All 5 Stages, Verified Eligibility)...');
    const applicationDefinitions = [
      {
        studentEmail: 'student.demo@placetrack.edu',
        driveKey: 'tcs_frontend',
        applicationStatus: 'selected',
        appliedAt: PAST_DAYS(8),
        remarks: 'Strong React architecture and UI accessibility walk-through. Simulated demo offer extended.'
      },
      {
        studentEmail: 'student.demo@placetrack.edu',
        driveKey: 'tcs_fullstack',
        applicationStatus: 'shortlisted',
        appliedAt: PAST_DAYS(6),
        remarks: 'Shortlisted for final system design panel round.'
      },
      {
        studentEmail: 'student.demo@placetrack.edu',
        driveKey: 'accenture_app_eng',
        applicationStatus: 'under_review',
        appliedAt: PAST_DAYS(3),
        remarks: 'Technical profile under review by Accenture panel.'
      },
      {
        studentEmail: 'renuka.kene@demo.placetrack.edu',
        driveKey: 'tcs_frontend',
        applicationStatus: 'shortlisted',
        appliedAt: PAST_DAYS(7),
        remarks: 'Cleared frontend live coding assessment.'
      },
      {
        studentEmail: 'renuka.kene@demo.placetrack.edu',
        driveKey: 'tcs_fullstack',
        applicationStatus: 'selected',
        appliedAt: PAST_DAYS(9),
        remarks: 'Top evaluation in full-stack microservices round. Offer issued.'
      },
      {
        studentEmail: 'renuka.kene@demo.placetrack.edu',
        driveKey: 'capgemini_get',
        applicationStatus: 'applied',
        appliedAt: PAST_DAYS(2),
        remarks: 'Initial application submitted for graduate intake.'
      },
      {
        studentEmail: 'ayush.khatode@demo.placetrack.edu',
        driveKey: 'infosys_cloud',
        applicationStatus: 'selected',
        appliedAt: PAST_DAYS(8),
        remarks: 'Demonstrated strong AWS and container architecture knowledge. Selected.'
      },
      {
        studentEmail: 'ayush.khatode@demo.placetrack.edu',
        driveKey: 'accenture_app_eng',
        applicationStatus: 'under_review',
        appliedAt: PAST_DAYS(4),
        remarks: 'Backend project portfolio under hiring review.'
      },
      {
        studentEmail: 'ayush.khatode@demo.placetrack.edu',
        driveKey: 'capgemini_sde_assistant',
        applicationStatus: 'applied',
        appliedAt: PAST_DAYS(1),
        remarks: 'Awaiting initial coding test slot.'
      },
      {
        studentEmail: 'rohit.verma@placetrack.edu',
        driveKey: 'capgemini_get',
        applicationStatus: 'shortlisted',
        appliedAt: PAST_DAYS(5),
        remarks: 'Cleared ECE foundational aptitude & SQL evaluation.'
      },
      {
        studentEmail: 'rohit.verma@placetrack.edu',
        driveKey: 'capgemini_sde_assistant',
        applicationStatus: 'under_review',
        appliedAt: PAST_DAYS(3),
        remarks: 'Java & systems coursework currently under evaluation.'
      },
      {
        studentEmail: 'ashwini.jagtap@demo.placetrack.edu',
        driveKey: 'infosys_cloud',
        applicationStatus: 'shortlisted',
        appliedAt: PAST_DAYS(6),
        remarks: 'Shortlisted for cloud deployment technical interview.'
      },
      {
        studentEmail: 'ashwini.jagtap@demo.placetrack.edu',
        driveKey: 'wipro_data_analyst',
        applicationStatus: 'selected',
        appliedAt: PAST_DAYS(7),
        remarks: 'Exceptional SQL and Power BI dashboard case study. Selected.'
      },
      {
        studentEmail: 'ashwini.jagtap@demo.placetrack.edu',
        driveKey: 'capgemini_get',
        applicationStatus: 'applied',
        appliedAt: PAST_DAYS(2),
        remarks: 'Application registered cleanly.'
      },
      {
        studentEmail: 'kashish.sharma@demo.placetrack.edu',
        driveKey: 'infosys_sap',
        applicationStatus: 'selected',
        appliedAt: PAST_DAYS(6),
        remarks: 'Strong SAP ABAP and ERP fundamentals. Offer confirmed.'
      },
      {
        studentEmail: 'kashish.sharma@demo.placetrack.edu',
        driveKey: 'wipro_business_analyst',
        applicationStatus: 'under_review',
        appliedAt: PAST_DAYS(3),
        remarks: 'Case-study submission currently under review.'
      },
      {
        studentEmail: 'shravani.desai@demo.placetrack.edu',
        driveKey: 'infosys_cloud',
        applicationStatus: 'applied',
        appliedAt: PAST_DAYS(2),
        remarks: 'Cloud skills verified; queued for screening.'
      },
      {
        studentEmail: 'shravani.desai@demo.placetrack.edu',
        driveKey: 'wipro_data_analyst',
        applicationStatus: 'shortlisted',
        appliedAt: PAST_DAYS(5),
        remarks: 'Shortlisted after Python & SQL analytics round.'
      },
      {
        studentEmail: 'rasika.jadhav@demo.placetrack.edu',
        driveKey: 'capgemini_get',
        applicationStatus: 'applied',
        appliedAt: PAST_DAYS(2),
        remarks: 'Meets backlog-tolerant GET criteria; submitted.'
      },
      {
        studentEmail: 'rasika.jadhav@demo.placetrack.edu',
        driveKey: 'wipro_business_analyst',
        applicationStatus: 'rejected',
        appliedAt: PAST_DAYS(7),
        remarks: 'Did not advance past communication & Excel case evaluation.'
      },
      {
        studentEmail: 'bhumi.patil@demo.placetrack.edu',
        driveKey: 'wipro_business_analyst',
        applicationStatus: 'under_review',
        appliedAt: PAST_DAYS(3),
        remarks: 'Operations & Excel analytical assessment under review.'
      },
      {
        studentEmail: 'kartiki.jagtap@demo.placetrack.edu',
        driveKey: 'infosys_sap',
        applicationStatus: 'rejected',
        appliedAt: PAST_DAYS(6),
        remarks: 'Cohort seats filled after final technical round.'
      },
      {
        studentEmail: 'kartiki.jagtap@demo.placetrack.edu',
        driveKey: 'capgemini_get',
        applicationStatus: 'applied',
        appliedAt: PAST_DAYS(1),
        remarks: 'Application submitted; reminder noted to attach resume link.'
      },
      // E Clerks — Software Quality Engineer (5 eligible candidates spanning all 5 pipeline stages)
      {
        studentEmail: 'kartiki.jagtap@demo.placetrack.edu',
        driveKey: 'eclerks_sqa',
        applicationStatus: 'applied',
        appliedAt: PAST_DAYS(1),
        remarks: 'Applied for Software Quality Engineer role with verified SQL profile.'
      },
      {
        studentEmail: 'renuka.kene@demo.placetrack.edu',
        driveKey: 'eclerks_sqa',
        applicationStatus: 'under_review',
        appliedAt: PAST_DAYS(2),
        remarks: 'SQL and IT coursework under review by E Clerks hiring panel.'
      },
      {
        studentEmail: 'rohit.verma@placetrack.edu',
        driveKey: 'eclerks_sqa',
        applicationStatus: 'shortlisted',
        appliedAt: PAST_DAYS(4),
        remarks: 'Shortlisted for E Clerks SQL debugging and QA automation interview round.'
      },
      {
        studentEmail: 'shravani.desai@demo.placetrack.edu',
        driveKey: 'eclerks_sqa',
        applicationStatus: 'selected',
        appliedAt: PAST_DAYS(5),
        remarks: 'Demonstrated strong SQL & QA verification methodology. Simulated demo offer issued by E Clerks.'
      },
      {
        studentEmail: 'kashish.sharma@demo.placetrack.edu',
        driveKey: 'eclerks_sqa',
        applicationStatus: 'rejected',
        appliedAt: PAST_DAYS(6),
        remarks: 'Did not advance beyond SQL edge-case scenario screening at E Clerks.'
      }
    ];

    const appIds = [];
    const appDocMap = {};

    for (const aDef of applicationDefinitions) {
      const studentDoc = userDocMap[aDef.studentEmail];
      const driveDoc = driveDocMap[aDef.driveKey];

      // Enforce backend eligibility consistency strictly during seeding
      const check = evaluateEligibility(studentDoc, driveDoc);
      if (!check.eligible) {
        throw new Error(
          `Seed eligibility mismatch for ${aDef.studentEmail} -> ${aDef.driveKey}: ${check.reasons.join(' ')}`
        );
      }

      let app = await Application.findOne({
        student: studentDoc._id,
        placementDrive: driveDoc._id
      });

      const appFields = {
        student: studentDoc._id,
        placementDrive: driveDoc._id,
        resumeUrl: studentDoc.studentProfile?.resumeUrl || buildInternalResumePath(studentDoc._id),
        applicationStatus: aDef.applicationStatus,
        appliedAt: aDef.appliedAt,
        remarks: aDef.remarks
      };

      if (!app) {
        app = await Application.create(appFields);
        summary.appsCreated++;
      } else {
        Object.assign(app, appFields);
        await app.save();
        summary.appsUpdated++;
      }
      appIds.push(app._id);
      appDocMap[`${aDef.studentEmail}::${aDef.driveKey}`] = app;
    }

    const prunedAppsRes = await Application.deleteMany({ _id: { $nin: appIds } });
    summary.appsPruned = prunedAppsRes.deletedCount || 0;
    console.log(
      `   ✓ Applications: ${summary.appsCreated} created, ${summary.appsUpdated} updated, ${summary.appsPruned} legacy removed (Total: ${appIds.length})`
    );

    // -----------------------------------------------------------------
    // 5. SEED PERSISTED DEMO NOTIFICATIONS
    // -----------------------------------------------------------------
    console.log('🔔 Seeding Persisted Demo Notifications...');
    const notificationDefinitions = [
      // Admin (Adhiraj Jadhav) notifications
      {
        recipient: adminId,
        actor: userMap['recruiter.tcs@demo.placetrack.edu'],
        type: 'drive_submitted',
        title: 'Drive Approval Requested: Frontend Developer',
        message: 'Tata Consultancy Services (TCS) submitted Frontend Developer (7.5 LPA) for TPO review.',
        relatedEntity: driveMap['tcs_frontend'],
        relatedEntityType: 'PlacementDrive',
        dedupeKey: `demo_notif:admin:drive_submitted:${driveMap['tcs_frontend']}`,
        isRead: true,
        readAt: PAST_DAYS(11)
      },
      {
        recipient: adminId,
        actor: userMap['recruiter.demo@techcorp.com'],
        type: 'drive_submitted',
        title: 'Drive Approval Requested: Associate UI Engineer',
        message: 'E Clerks submitted Associate UI Engineer (7.2 LPA) for TPO review.',
        relatedEntity: driveMap['eclerks_ui_pending'],
        relatedEntityType: 'PlacementDrive',
        dedupeKey: `demo_notif:admin:drive_submitted:${driveMap['eclerks_ui_pending']}`,
        isRead: false,
        readAt: null
      },
      {
        recipient: adminId,
        actor: userMap['recruiter.accenture@demo.placetrack.edu'],
        type: 'drive_submitted',
        title: 'Drive Approval Reviewed: DevOps Engineer',
        message: 'Accenture DevOps Engineer submission was reviewed and rejected pending CTC clarity.',
        relatedEntity: driveMap['accenture_devops_rejected'],
        relatedEntityType: 'PlacementDrive',
        dedupeKey: `demo_notif:admin:drive_submitted:${driveMap['accenture_devops_rejected']}`,
        isRead: false,
        readAt: null
      },
      // TCS Recruiter (Siddharth Nair) notifications
      {
        recipient: userMap['recruiter.tcs@demo.placetrack.edu'],
        actor: adminId,
        type: 'company_verified',
        title: 'Company Approved: Tata Consultancy Services (TCS)',
        message: 'Your simulated company profile has been verified by TPO Adhiraj Jadhav.',
        relatedEntity: companyMap['Tata Consultancy Services (TCS)'],
        relatedEntityType: 'Company',
        dedupeKey: `demo_notif:tcs:company_verified`,
        isRead: true,
        readAt: PAST_DAYS(12)
      },
      {
        recipient: userMap['recruiter.tcs@demo.placetrack.edu'],
        actor: adminId,
        type: 'drive_approved',
        title: 'Placement Drive Approved: Frontend Developer',
        message: 'Your Frontend Developer drive (7.5 LPA) was approved by the TPO and is now active.',
        relatedEntity: driveMap['tcs_frontend'],
        relatedEntityType: 'PlacementDrive',
        dedupeKey: `demo_notif:tcs:drive_approved:frontend`,
        isRead: true,
        readAt: PAST_DAYS(10)
      },
      {
        recipient: userMap['recruiter.tcs@demo.placetrack.edu'],
        actor: userMap['student.demo@placetrack.edu'],
        type: 'application_submitted',
        title: 'New Candidate Application: Vasudha Ghadi',
        message: 'Vasudha Ghadi (CSE, CGPA 8.85) applied for Full Stack Developer at TCS.',
        relatedEntity: appDocMap['student.demo@placetrack.edu::tcs_fullstack']._id,
        relatedEntityType: 'Application',
        dedupeKey: `demo_notif:tcs:app_vasudha_fullstack`,
        isRead: false,
        readAt: null
      },
      {
        recipient: userMap['recruiter.tcs@demo.placetrack.edu'],
        actor: userMap['renuka.kene@demo.placetrack.edu'],
        type: 'application_submitted',
        title: 'New Candidate Application: Renuka Kene',
        message: 'Renuka Kene (IT, CGPA 9.15) applied for Frontend Developer at TCS.',
        relatedEntity: appDocMap['renuka.kene@demo.placetrack.edu::tcs_frontend']._id,
        relatedEntityType: 'Application',
        dedupeKey: `demo_notif:tcs:app_renuka_frontend`,
        isRead: false,
        readAt: null
      },
      // E Clerks Recruiter (recruiter.demo@techcorp.com) notifications
      {
        recipient: userMap['recruiter.demo@techcorp.com'],
        actor: adminId,
        type: 'company_verified',
        title: 'Company Approved: E Clerks',
        message: 'Your E Clerks company profile has been verified by TPO Adhiraj Jadhav.',
        relatedEntity: companyMap['E Clerks'],
        relatedEntityType: 'Company',
        dedupeKey: `demo_notif:eclerks:company_verified`,
        isRead: true,
        readAt: PAST_DAYS(11)
      },
      {
        recipient: userMap['recruiter.demo@techcorp.com'],
        actor: adminId,
        type: 'drive_approved',
        title: 'Placement Drive Approved: Software Quality Engineer',
        message: 'Your Software Quality Engineer drive (6.8 LPA) at E Clerks was approved by the TPO and is now active.',
        relatedEntity: driveMap['eclerks_sqa'],
        relatedEntityType: 'PlacementDrive',
        dedupeKey: `demo_notif:eclerks:drive_approved:sqa`,
        isRead: true,
        readAt: PAST_DAYS(9)
      },
      {
        recipient: userMap['recruiter.demo@techcorp.com'],
        actor: userMap['kartiki.jagtap@demo.placetrack.edu'],
        type: 'application_submitted',
        title: 'New Candidate Application: Kartiki Jagtap',
        message: 'Kartiki Jagtap (IT, CGPA 7.45) applied for Software Quality Engineer at E Clerks.',
        relatedEntity: appDocMap['kartiki.jagtap@demo.placetrack.edu::eclerks_sqa']._id,
        relatedEntityType: 'Application',
        dedupeKey: `demo_notif:eclerks:app_kartiki_sqa`,
        isRead: false,
        readAt: null
      },
      {
        recipient: userMap['recruiter.demo@techcorp.com'],
        actor: userMap['renuka.kene@demo.placetrack.edu'],
        type: 'application_submitted',
        title: 'New Candidate Application: Renuka Kene',
        message: 'Renuka Kene (IT, CGPA 9.15) applied for Software Quality Engineer at E Clerks.',
        relatedEntity: appDocMap['renuka.kene@demo.placetrack.edu::eclerks_sqa']._id,
        relatedEntityType: 'Application',
        dedupeKey: `demo_notif:eclerks:app_renuka_sqa`,
        isRead: false,
        readAt: null
      },
      // Accenture Recruiter rejected drive notification
      {
        recipient: userMap['recruiter.accenture@demo.placetrack.edu'],
        actor: adminId,
        type: 'drive_rejected',
        title: 'Placement Drive Rejected: DevOps Engineer',
        message:
          'Accenture DevOps Engineer was rejected by the TPO. Reason: Detailed CTC fixed-vs-variable breakup and service-bond terms must be clarified.',
        relatedEntity: driveMap['accenture_devops_rejected'],
        relatedEntityType: 'PlacementDrive',
        dedupeKey: `demo_notif:accenture:drive_rejected`,
        isRead: false,
        readAt: null
      },
      // Main Student (Vasudha Ghadi / Vasu Ghadi) notifications
      {
        recipient: userMap['student.demo@placetrack.edu'],
        actor: adminId,
        type: 'new_drive_eligible',
        title: 'New Eligible Opening: Full Stack Developer',
        message: 'Tata Consultancy Services (TCS) is hiring for Full Stack Developer (9.2 LPA) and you meet all criteria.',
        relatedEntity: driveMap['tcs_fullstack'],
        relatedEntityType: 'PlacementDrive',
        dedupeKey: `demo_notif:vasu:eligible_tcs_fullstack`,
        isRead: true,
        readAt: PAST_DAYS(6)
      },
      {
        recipient: userMap['student.demo@placetrack.edu'],
        actor: userMap['recruiter.tcs@demo.placetrack.edu'],
        type: 'application_status_updated',
        title: 'Offer Selected: Frontend Developer at TCS',
        message: 'Congratulations! Your application for Frontend Developer at TCS has moved to Selected.',
        relatedEntity: appDocMap['student.demo@placetrack.edu::tcs_frontend']._id,
        relatedEntityType: 'Application',
        dedupeKey: `demo_notif:vasu:status_selected_tcs_frontend`,
        isRead: false,
        readAt: null
      },
      {
        recipient: userMap['student.demo@placetrack.edu'],
        actor: userMap['recruiter.tcs@demo.placetrack.edu'],
        type: 'application_status_updated',
        title: 'Shortlisted: Full Stack Developer at TCS',
        message: 'You have been shortlisted for the final system design round for Full Stack Developer.',
        relatedEntity: appDocMap['student.demo@placetrack.edu::tcs_fullstack']._id,
        relatedEntityType: 'Application',
        dedupeKey: `demo_notif:vasu:status_shortlisted_tcs_fullstack`,
        isRead: false,
        readAt: null
      },
      // Additional Student status update notifications (including E Clerks offer)
      {
        recipient: userMap['shravani.desai@demo.placetrack.edu'],
        actor: userMap['recruiter.demo@techcorp.com'],
        type: 'application_status_updated',
        title: 'Offer Selected: Software Quality Engineer at E Clerks',
        message: 'Congratulations! Your application for Software Quality Engineer at E Clerks has moved to Selected.',
        relatedEntity: appDocMap['shravani.desai@demo.placetrack.edu::eclerks_sqa']._id,
        relatedEntityType: 'Application',
        dedupeKey: `demo_notif:shravani:selected_eclerks_sqa`,
        isRead: false,
        readAt: null
      },
      {
        recipient: userMap['ayush.khatode@demo.placetrack.edu'],
        actor: userMap['recruiter.infosys@demo.placetrack.edu'],
        type: 'application_status_updated',
        title: 'Application Selected: Cloud Engineer at Infosys',
        message: 'Your application for Cloud Engineer (10.5 LPA) at Infosys has been marked Selected.',
        relatedEntity: appDocMap['ayush.khatode@demo.placetrack.edu::infosys_cloud']._id,
        relatedEntityType: 'Application',
        dedupeKey: `demo_notif:ayush:selected_infosys_cloud`,
        isRead: false,
        readAt: null
      },
      {
        recipient: userMap['rohit.verma@placetrack.edu'],
        actor: userMap['recruiter.capgemini@demo.placetrack.edu'],
        type: 'application_status_updated',
        title: 'Application Shortlisted: Graduate Engineer Trainee',
        message: 'Capgemini has shortlisted your application for Graduate Engineer Trainee.',
        relatedEntity: appDocMap['rohit.verma@placetrack.edu::capgemini_get']._id,
        relatedEntityType: 'Application',
        dedupeKey: `demo_notif:rohit:shortlisted_capgemini_get`,
        isRead: false,
        readAt: null
      }
    ];

    const notificationIds = [];
    for (const nDef of notificationDefinitions) {
      let notif = await Notification.findOne({
        recipient: nDef.recipient,
        dedupeKey: nDef.dedupeKey
      });

      if (!notif) {
        notif = await Notification.create(nDef);
        summary.notifsCreated++;
      } else {
        notif.actor = nDef.actor;
        notif.type = nDef.type;
        notif.title = nDef.title;
        notif.message = nDef.message;
        notif.relatedEntity = nDef.relatedEntity;
        notif.relatedEntityType = nDef.relatedEntityType;
        notif.isRead = nDef.isRead;
        notif.readAt = nDef.readAt;
        await notif.save();
        summary.notifsUpdated++;
      }
      notificationIds.push(notif._id);
    }

    const prunedNotifsRes = await Notification.deleteMany({ _id: { $nin: notificationIds } });
    summary.notifsPruned = prunedNotifsRes.deletedCount || 0;
    console.log(
      `   ✓ Notifications: ${summary.notifsCreated} created, ${summary.notifsUpdated} updated, ${summary.notifsPruned} legacy removed (Total: ${notificationIds.length})`
    );

    // -----------------------------------------------------------------
    // 6. FINAL SEED REPORT
    // -----------------------------------------------------------------
    const totalUsers = await User.countDocuments();
    const totalStudents = await User.countDocuments({ role: 'student' });
    const totalRecruiters = await User.countDocuments({ role: 'recruiter' });
    const totalAdmins = await User.countDocuments({ role: 'admin' });
    const totalCompanies = await Company.countDocuments();
    const totalDrives = await PlacementDrive.countDocuments();
    const approvedDrives = await PlacementDrive.countDocuments({ approvalStatus: 'approved', status: 'active' });
    const pendingDrives = await PlacementDrive.countDocuments({ approvalStatus: 'pending' });
    const rejectedDrives = await PlacementDrive.countDocuments({ approvalStatus: 'rejected' });
    const totalApps = await Application.countDocuments();
    const totalNotifs = await Notification.countDocuments();

    console.log('\n================================================================');
    console.log('   PHASE 20 DEMO DATASET SEEDING COMPLETE                       ');
    console.log('================================================================');
    console.log(`Database:          ${mongoose.connection.name}`);
    console.log(`Total Users:       ${totalUsers} (${totalStudents} Students, ${totalRecruiters} Recruiters, ${totalAdmins} Admin)`);
    console.log(`Total Companies:   ${totalCompanies} (6 Verified Simulated Companies)`);
    console.log(`Total Drives:      ${totalDrives} (${approvedDrives} Approved Active, ${pendingDrives} Pending TPO Review, ${rejectedDrives} Rejected)`);
    console.log(`Total Apps:        ${totalApps} (All 5 pipeline stages covered)`);
    console.log(`Notifications:     ${totalNotifs}`);
    console.log(`Resume PDFs:       ${summary.resumesTotal} stored in backend/storage/resumes/${DEMO_DB_NAME}/`);
    console.log('================================================================\n');
  } finally {
    await mongoose.disconnect();
    console.log('🔌 Disconnected cleanly from demo database.');
  }
}

seedDemoData()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ Demo seeding failed:', err);
    process.exit(1);
  });
