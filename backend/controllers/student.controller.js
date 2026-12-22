import mongoose from 'mongoose';
import User from '../models/User.js';
import Company from '../models/Company.js';
import PlacementDrive from '../models/PlacementDrive.js';
import Application from '../models/Application.js';
import { evaluateEligibility } from '../services/eligibility.service.js';
import { successResponse, errorResponse } from '../utils/apiResponse.js';
import { escapeRegex, isValidResumeUrl, INTERNAL_RESUME_PATH_REGEX } from '../utils/sanitize.js';
import { ensureCandidateResumePdf } from '../services/resumeGenerator.service.js';
import { getActiveDatabaseName } from '../config/dbContext.js';

const STANDARD_DEPARTMENTS = [
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Other'
];

/**
 * @desc    Get logged-in student's profile
 * @route   GET /api/v1/students/me
 * @access  Private (Student only)
 */
export const getStudentProfile = async (req, res, next) => {
  try {
    const student = await User.findById(req.user._id).select('-password');
    if (!student) {
      return errorResponse(res, 404, 'Student profile not found.');
    }

    return successResponse(res, 200, 'Student profile retrieved successfully.', student);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update personal and academic profile
 * @route   PUT /api/v1/students/me
 * @access  Private (Student only)
 */
export const updateStudentProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return errorResponse(res, 404, 'User account not found.');
    }

    // Extract allowed profile fields
    const {
      fullName,
      phoneNumber,
      rollNumber,
      department,
      graduationYear,
      CGPA,
      backlogs,
      skills,
      resumeUrl
    } = req.body;

    // Initialize studentProfile subdocument if not present
    if (!user.studentProfile) {
      user.studentProfile = {};
    }

    // 1. Validate and update Full Name
    if (fullName !== undefined) {
      if (typeof fullName !== 'string') {
        return errorResponse(res, 400, 'Full name must be a string.');
      }
      if (fullName.trim().length > 100) {
        return errorResponse(res, 400, 'Full name cannot exceed 100 characters.');
      }
      user.studentProfile.fullName = fullName.trim();
    }

    // 2. Validate and update Phone Number
    if (phoneNumber !== undefined) {
      if (typeof phoneNumber !== 'string') {
        return errorResponse(res, 400, 'Phone number must be a string.');
      }
      user.studentProfile.phoneNumber = phoneNumber.trim();
    }

    // 3. Validate and update Roll Number (Uniqueness Check)
    if (rollNumber !== undefined) {
      if (typeof rollNumber !== 'string') {
        return errorResponse(res, 400, 'Roll number must be a string.');
      }
      const trimmedRoll = rollNumber.trim();
      if (trimmedRoll) {
        const existingRoll = await User.findOne({
          _id: { $ne: req.user._id },
          role: 'student',
          'studentProfile.rollNumber': new RegExp(`^${escapeRegex(trimmedRoll)}$`, 'i')
        });

        if (existingRoll) {
          return errorResponse(res, 400, 'Roll number is already registered by another student.');
        }
        user.studentProfile.rollNumber = trimmedRoll;
      }
    }

    // 4. Validate and update Department
    if (department !== undefined) {
      if (!STANDARD_DEPARTMENTS.includes(department)) {
        return errorResponse(
          res,
          400,
          `Invalid department. Must be one of: ${STANDARD_DEPARTMENTS.join(', ')}.`
        );
      }
      user.studentProfile.department = department;
    }

    // 5. Validate and update Graduation Year
    if (graduationYear !== undefined) {
      const year = Number(graduationYear);
      if (isNaN(year) || year < 2000 || year > 2100) {
        return errorResponse(res, 400, 'Graduation year must be a valid year between 2000 and 2100.');
      }
      user.studentProfile.graduationYear = year;
    }

    // 6. Validate and update CGPA (supports CGPA and lowercase cgpa)
    const rawCGPA = CGPA !== undefined ? CGPA : req.body.cgpa;
    if (rawCGPA !== undefined) {
      const numCGPA = Number(rawCGPA);
      if (isNaN(numCGPA) || numCGPA < 0 || numCGPA > 10) {
        return errorResponse(res, 400, 'CGPA must be a valid number between 0.0 and 10.0.');
      }
      user.studentProfile.CGPA = Math.round(numCGPA * 100) / 100;
    }

    // 7. Validate and update Backlogs
    if (backlogs !== undefined) {
      const numBacklogs = Number(backlogs);
      if (!Number.isInteger(numBacklogs) || numBacklogs < 0) {
        return errorResponse(res, 400, 'Backlogs must be a non-negative integer.');
      }
      user.studentProfile.backlogs = numBacklogs;
    }

    // 8. Validate and update Skills
    if (skills !== undefined) {
      if (!Array.isArray(skills)) {
        return errorResponse(res, 400, 'Skills must be an array of strings.');
      }
      user.studentProfile.skills = skills
        .filter((s) => typeof s === 'string' && s.trim())
        .map((s) => s.trim());
    }

    // 9. Validate and update Resume URL
    if (resumeUrl !== undefined) {
      if (typeof resumeUrl !== 'string') {
        return errorResponse(res, 400, 'Resume URL must be a string.');
      }
      const trimmedUrl = resumeUrl.trim();
      if (trimmedUrl && !isValidResumeUrl(trimmedUrl, req.user._id)) {
        return errorResponse(res, 400, 'Please provide a valid resume URL (must start with http:// or https://).');
      }
      user.studentProfile.resumeUrl = trimmedUrl;
    }

    // Explicitly protect security-critical fields from mass assignment
    // (email, role, isActive, password, recruiterProfile cannot be modified here)
    await user.save();

    // Keep cached generated ATS PDF synchronized with latest profile edits
    if (INTERNAL_RESUME_PATH_REGEX.test(String(user.studentProfile?.resumeUrl || '').trim())) {
      await ensureCandidateResumePdf(user, { dbName: getActiveDatabaseName() });
    }

    const safeUser = user.toJSON();
    return successResponse(res, 200, 'Student profile updated successfully.', safeUser);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update student's resume URL
 * @route   PATCH /api/v1/students/me/resume
 * @access  Private (Student only)
 */
export const updateResumeUrl = async (req, res, next) => {
  try {
    const { resumeUrl } = req.body;

    if (!resumeUrl || typeof resumeUrl !== 'string' || !resumeUrl.trim()) {
      return errorResponse(res, 400, 'Resume URL is required.');
    }

    const trimmedUrl = resumeUrl.trim();
    if (!isValidResumeUrl(trimmedUrl, req.user._id)) {
      return errorResponse(res, 400, 'Please provide a valid resume URL (must start with http:// or https://).');
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return errorResponse(res, 404, 'User account not found.');
    }

    if (!user.studentProfile) {
      user.studentProfile = {};
    }

    user.studentProfile.resumeUrl = trimmedUrl;
    await user.save();

    return successResponse(res, 200, 'Resume URL updated successfully.', {
      resumeUrl: user.studentProfile.resumeUrl
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Evaluate student eligibility for a specific placement drive
 * @route   GET /api/v1/students/me/eligibility/:driveId
 * @access  Private (Student only)
 */
export const getStudentEligibility = async (req, res, next) => {
  try {
    const { driveId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(driveId)) {
      return errorResponse(res, 400, 'Invalid placement drive ID format.');
    }

    const drive = await PlacementDrive.findById(driveId).populate(
      'company',
      'companyName logo location verificationStatus'
    );
    if (!drive) {
      return errorResponse(res, 404, 'Placement drive not found.');
    }

    // Always fetch fresh student profile from database
    const student = await User.findById(req.user._id).select('-password');
    const result = evaluateEligibility(student, drive);

    const companyId = drive.company?._id || drive.company;
    let companyDoc =
      drive.company &&
      typeof drive.company === 'object' &&
      drive.company.verificationStatus !== undefined
        ? drive.company
        : null;

    if (!companyDoc && companyId && mongoose.Types.ObjectId.isValid(companyId)) {
      companyDoc = await Company.findById(companyId).select('companyName logo location verificationStatus');
    }

    const reasons = [...result.reasons];
    const criteriaReasons = [...result.criteriaReasons];
    let companyVerified = true;
    if (!companyDoc) {
      companyVerified = false;
      const msg = 'Associated company record is missing or no longer valid.';
      reasons.unshift(msg);
      criteriaReasons.unshift(msg);
    } else if (companyDoc.verificationStatus !== 'verified') {
      companyVerified = false;
      const msg =
        companyDoc.verificationStatus === 'rejected'
          ? 'Associated company has been rejected by the TPO and cannot accept applications.'
          : 'Associated company is pending TPO verification and cannot accept applications yet.';
      reasons.unshift(msg);
      criteriaReasons.unshift(msg);
    }

    return successResponse(res, 200, 'Eligibility evaluated successfully.', {
      driveId: drive._id,
      jobTitle: drive.jobTitle,
      company: companyDoc,
      eligible: result.eligible && companyVerified,
      criteriaEligible: result.criteriaEligible && companyVerified,
      criteriaReasons,
      isDeadlinePassed: result.isDeadlinePassed,
      applicationClosed: result.applicationClosed || !companyVerified,
      reasons,
      matchedSkills: result.matchedSkills,
      missingSkills: result.missingSkills
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get paginated student directory
 * @route   GET /api/v1/students
 * @access  Private (Admin only)
 */
export const getStudentsDirectory = async (req, res, next) => {
  try {
    const { department, graduationYear, minCGPA, search, status, isActive } = req.query;

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const query = { role: 'student' };

    // Account status filter
    if (status === 'active' || isActive === 'true') {
      query.isActive = true;
    } else if (status === 'inactive' || isActive === 'false') {
      query.isActive = false;
    }

    if (department && STANDARD_DEPARTMENTS.includes(department)) {
      query['studentProfile.department'] = department;
    }

    if (graduationYear) {
      const year = Number(graduationYear);
      if (!isNaN(year)) {
        query['studentProfile.graduationYear'] = year;
      }
    }

    if (minCGPA) {
      const numCGPA = Number(minCGPA);
      if (!isNaN(numCGPA)) {
        query['studentProfile.CGPA'] = { $gte: numCGPA };
      }
    }

    if (search && typeof search === 'string' && search.trim()) {
      const searchRegex = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [
        { email: searchRegex },
        { 'studentProfile.fullName': searchRegex },
        { 'studentProfile.rollNumber': searchRegex }
      ];
    }

    const STUDENT_SORT_MAP = {
      rollNumber: { 'studentProfile.rollNumber': 1, createdAt: -1, _id: -1 },
      name_asc: { 'studentProfile.fullName': 1, 'studentProfile.rollNumber': 1, _id: -1 },
      name: { 'studentProfile.fullName': 1, 'studentProfile.rollNumber': 1, _id: -1 },
      name_desc: { 'studentProfile.fullName': -1, 'studentProfile.rollNumber': 1, _id: -1 },
      cgpa_desc: { 'studentProfile.CGPA': -1, 'studentProfile.rollNumber': 1, _id: -1 },
      cgpa: { 'studentProfile.CGPA': -1, 'studentProfile.rollNumber': 1, _id: -1 },
      cgpa_asc: { 'studentProfile.CGPA': 1, 'studentProfile.rollNumber': 1, _id: -1 },
      newest: { createdAt: -1, _id: -1 }
    };

    const sortKey = typeof req.query.sort === 'string' && STUDENT_SORT_MAP[req.query.sort]
      ? req.query.sort
      : 'rollNumber';
    const sortSpec = STUDENT_SORT_MAP[sortKey];

    let studentQuery = User.find(query)
      .select('-password')
      .sort(sortSpec)
      .skip(skip)
      .limit(limit);

    if (sortKey.startsWith('name')) {
      studentQuery = studentQuery.collation({ locale: 'en', strength: 2 });
    }

    const [students, total] = await Promise.all([
      studentQuery,
      User.countDocuments(query)
    ]);

    const pages = Math.ceil(total / limit) || 1;

    return res.status(200).json({
      success: true,
      message: 'Student directory retrieved successfully.',
      count: students.length,
      pagination: {
        total,
        page,
        limit,
        pages
      },
      data: students,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get student details by ID
 * @route   GET /api/v1/students/:id
 * @access  Private (Admin only)
 */
export const getStudentById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, 400, 'Invalid student ID format.');
    }

    const student = await User.findOne({ _id: id, role: 'student' }).select('-password');
    if (!student) {
      return errorResponse(res, 404, 'Student record not found.');
    }

    return successResponse(res, 200, 'Student details retrieved successfully.', student);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all applications submitted by a student
 * @route   GET /api/v1/students/:id/applications
 * @access  Private (Admin only)
 */
export const getStudentApplications = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, 400, 'Invalid student ID format.');
    }

    const applications = await Application.find({ student: id })
      .populate({
        path: 'placementDrive',
        select: 'jobTitle package jobLocation status company',
        populate: {
          path: 'company',
          select: 'companyName logo location'
        }
      })
      .sort({ appliedAt: -1 });

    return successResponse(res, 200, 'Student applications retrieved successfully.', applications);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Compute student-specific real dashboard analytics using MongoDB aggregations and eligibility engine
 * @route   GET /api/v1/students/me/analytics
 * @access  Private (Student only)
 */
export const getStudentDashboardAnalytics = async (req, res, next) => {
  try {
    const student = await User.findById(req.user._id).select('-password');
    if (!student) {
      return errorResponse(res, 404, 'Student profile not found.');
    }

    const sp = student.studentProfile || {};
    let profileCompletion = 0;
    if (sp.fullName && sp.fullName.trim()) profileCompletion += 15;
    if (sp.rollNumber && sp.rollNumber.trim()) profileCompletion += 15;
    if (sp.department && sp.department.trim()) profileCompletion += 10;
    if (sp.graduationYear) profileCompletion += 10;
    if (typeof sp.CGPA === 'number' && sp.CGPA > 0) profileCompletion += 15;
    if (Array.isArray(sp.skills) && sp.skills.length > 0) profileCompletion += 15;
    if (sp.resumeUrl && sp.resumeUrl.trim()) profileCompletion += 15;
    if (sp.phoneNumber && sp.phoneNumber.trim()) profileCompletion += 5;
    profileCompletion = Math.min(100, profileCompletion);

    const [verifiedCompanyIds, statusAgg, recentApplications, appliedDriveIds] = await Promise.all([
      Company.find({ verificationStatus: 'verified' }).distinct('_id'),
      Application.aggregate([
        { $match: { student: student._id } },
        { $group: { _id: '$applicationStatus', count: { $sum: 1 } } }
      ]),
      Application.find({ student: student._id })
        .populate({
          path: 'placementDrive',
          select: 'jobTitle package jobLocation jobType status approvalStatus applicationDeadline company',
          populate: { path: 'company', select: 'companyName logo location' }
        })
        .sort({ appliedAt: -1, createdAt: -1 })
        .limit(6),
      Application.find({ student: student._id }).distinct('placementDrive')
    ]);

    const approvedActiveDrives = await PlacementDrive.find({
      status: 'active',
      approvalStatus: 'approved',
      company: { $in: verifiedCompanyIds }
    })
      .populate('company', 'companyName location industry verificationStatus')
      .sort({ applicationDeadline: 1 });

    const statusCounts = {
      applied: 0,
      under_review: 0,
      shortlisted: 0,
      selected: 0,
      rejected: 0
    };
    statusAgg.forEach((row) => {
      if (Object.prototype.hasOwnProperty.call(statusCounts, row._id)) {
        statusCounts[row._id] = row.count;
      }
    });

    const totalApplications =
      statusCounts.applied +
      statusCounts.under_review +
      statusCounts.shortlisted +
      statusCounts.selected +
      statusCounts.rejected;
    const activePipelineCount =
      statusCounts.applied + statusCounts.under_review + statusCounts.shortlisted;
    const selectionRate =
      totalApplications > 0 ? Number(((statusCounts.selected / totalApplications) * 100).toFixed(1)) : 0;

    const appliedSet = new Set(appliedDriveIds.map((id) => String(id)));
    const evaluatedApproved = approvedActiveDrives.map((drive) => ({
      drive,
      eligibility: evaluateEligibility(student, drive)
    }));

    const eligibleList = evaluatedApproved.filter((item) => item.eligibility.eligible);
    const recommendedOpportunities = eligibleList
      .filter((item) => !appliedSet.has(String(item.drive._id)))
      .slice(0, 4)
      .map(({ drive, eligibility }) => ({
        _id: drive._id,
        jobTitle: drive.jobTitle,
        package: drive.package,
        jobLocation: drive.jobLocation,
        jobType: drive.jobType,
        applicationDeadline: drive.applicationDeadline,
        minimumCGPA: drive.minimumCGPA,
        maximumBacklogs: drive.maximumBacklogs,
        requiredSkills: drive.requiredSkills || [],
        company: drive.company,
        matchedSkills: eligibility.matchedSkills
      }));

    let eligibilityLabel = 'Criteria Restricted';
    if (statusCounts.selected > 0) {
      eligibilityLabel = 'Placed (Offer Confirmed)';
    } else if (!student.isActive) {
      eligibilityLabel = 'Account Inactive';
    } else if (profileCompletion < 60 || !(typeof sp.CGPA === 'number' && sp.CGPA > 0)) {
      eligibilityLabel = 'Profile Setup Required';
    } else if (eligibleList.length > 0) {
      eligibilityLabel = 'Placement Eligible';
    } else if (approvedActiveDrives.length === 0) {
      eligibilityLabel = 'No Active Drives';
    }

    return successResponse(res, 200, 'Student dashboard analytics retrieved successfully.', {
      student: {
        _id: student._id,
        email: student.email,
        displayName: student.displayName,
        isActive: student.isActive,
        studentProfile: sp
      },
      profileCompletion,
      eligibility: {
        statusLabel: eligibilityLabel,
        isProfileReady: Boolean(student.isActive && typeof sp.CGPA === 'number' && sp.CGPA > 0 && sp.department),
        totalApprovedActiveDrives: approvedActiveDrives.length,
        eligibleDrivesCount: eligibleList.length,
        hasResume: Boolean(sp.resumeUrl && sp.resumeUrl.trim()),
        skillsCount: Array.isArray(sp.skills) ? sp.skills.length : 0
      },
      applicationSummary: {
        totalApplications,
        activePipelineCount,
        selectionRate,
        ...statusCounts
      },
      recentApplications,
      recommendedOpportunities
    });
  } catch (error) {
    next(error);
  }
};

export default {
  getStudentProfile,
  updateStudentProfile,
  updateResumeUrl,
  getStudentEligibility,
  getStudentDashboardAnalytics,
  getStudentsDirectory,
  getStudentById,
  getStudentApplications
};
