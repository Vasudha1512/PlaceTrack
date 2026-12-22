import mongoose from 'mongoose';
import Application from '../models/Application.js';
import PlacementDrive from '../models/PlacementDrive.js';
import Company from '../models/Company.js';
import User from '../models/User.js';
import { evaluateEligibility } from '../services/eligibility.service.js';
import {
  notifyApplicationSubmitted,
  notifyApplicationStatusUpdated
} from '../services/notification.service.js';
import { successResponse, errorResponse } from '../utils/apiResponse.js';
import { escapeRegex, isValidResumeUrl } from '../utils/sanitize.js';

const VALID_APPLICATION_STATUSES = ['applied', 'under_review', 'shortlisted', 'selected', 'rejected'];
const STANDARD_DEPARTMENTS = [
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Other'
];

const ALLOWED_STATUS_TRANSITIONS = {
  applied: ['under_review', 'shortlisted', 'rejected'],
  under_review: ['shortlisted', 'rejected'],
  shortlisted: ['selected', 'rejected'],
  selected: [],
  rejected: []
};

/**
 * @desc    Apply to a placement drive
 * @route   POST /api/v1/applications/:driveId
 * @access  Private (Student only)
 */
export const applyToDrive = async (req, res, next) => {
  try {
    const { driveId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(driveId)) {
      return errorResponse(res, 400, 'Invalid placement drive ID format.');
    }

    const drive = await PlacementDrive.findById(driveId).populate('company', 'companyName recruiter verificationStatus');
    if (!drive) {
      return errorResponse(res, 404, 'Placement drive not found.');
    }

    // 1. Check drive status & TPO approval
    if (drive.status !== 'active' || drive.approvalStatus !== 'approved') {
      return errorResponse(
        res,
        400,
        `Placement drive is not approved and active (status: ${drive.status}, approval: ${drive.approvalStatus || 'pending'}). Applications cannot be accepted.`
      );
    }

    // 2. Reliably verify associated company exists and is currently TPO-verified
    const companyId = drive.company?._id || drive.company;
    let company =
      drive.company &&
      typeof drive.company === 'object' &&
      drive.company.verificationStatus !== undefined
        ? drive.company
        : null;

    if (!company && companyId && mongoose.Types.ObjectId.isValid(companyId)) {
      company = await Company.findById(companyId).select('companyName recruiter verificationStatus');
    }

    if (!company) {
      return errorResponse(
        res,
        400,
        'This placement drive is not linked to a valid company record and cannot accept applications.'
      );
    }

    if (company.verificationStatus !== 'verified') {
      return errorResponse(
        res,
        403,
        company.verificationStatus === 'rejected'
          ? 'This company has been rejected by the TPO and is not authorized to accept applications.'
          : 'This company is pending TPO verification and cannot accept applications yet.'
      );
    }
    drive.company = company;

    // 3. Check application deadline
    if (drive.applicationDeadline && new Date(drive.applicationDeadline) < new Date()) {
      return errorResponse(
        res,
        400,
        'The application deadline for this placement drive has passed.'
      );
    }

    // 4. Prevent duplicate applications
    const existingApp = await Application.findOne({
      student: req.user._id,
      placementDrive: drive._id
    });
    if (existingApp) {
      return errorResponse(
        res,
        409,
        'You have already submitted an application for this placement drive.'
      );
    }

    // 5. Backend-authoritative eligibility evaluation
    const student = await User.findById(req.user._id).select('-password');
    const eligibility = evaluateEligibility(student, drive);

    if (!eligibility.eligible) {
      return errorResponse(
        res,
        400,
        'You do not meet the eligibility criteria for this placement drive.',
        eligibility.reasons
      );
    }

    // 6. Snapshot resume URL (prevent cross-student internal path spoofing)
    let resumeUrl = student.studentProfile?.resumeUrl || '';
    if (req.body.resumeUrl !== undefined) {
      const candidateUrl = String(req.body.resumeUrl).trim();
      if (candidateUrl) {
        if (!isValidResumeUrl(candidateUrl, req.user._id)) {
          return errorResponse(res, 400, 'Please provide a valid resume URL.');
        }
        resumeUrl = candidateUrl;
      }
    }

    // 6. Create application - applicationStatus is strictly enforced as 'applied'
    const application = await Application.create({
      student: req.user._id,
      placementDrive: drive._id,
      resumeUrl,
      applicationStatus: 'applied',
      appliedAt: new Date(),
      remarks: typeof req.body.remarks === 'string' ? req.body.remarks.trim() : ''
    });

    const populatedApp = await Application.findById(application._id)
      .populate({
        path: 'placementDrive',
        select: 'jobTitle package jobLocation applicationDeadline status approvalStatus company',
        populate: {
          path: 'company',
          select: 'companyName logo location'
        }
      });

    await notifyApplicationSubmitted(application, drive, student, drive.company);

    return successResponse(res, 201, 'Application submitted successfully.', populatedApp);
  } catch (error) {
    // Catch compound unique index collision in case of race condition
    if (error.code === 11000) {
      return errorResponse(res, 409, 'You have already submitted an application for this placement drive.');
    }
    next(error);
  }
};

/**
 * @desc    Get logged-in student's applications with search, filter, sort & pagination
 * @route   GET /api/v1/applications/me
 * @access  Private (Student only)
 */
export const getMyApplications = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const hasExplicitLimit = req.query.limit !== undefined;
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || (hasExplicitLimit ? 10 : 50)));
    const skip = (page - 1) * limit;

    const query = { student: req.user._id };

    if (req.query.status && VALID_APPLICATION_STATUSES.includes(req.query.status)) {
      query.applicationStatus = req.query.status;
    }

    if (req.query.search && typeof req.query.search === 'string' && req.query.search.trim()) {
      const termRegex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      const matchingCompanyIds = await Company.find({ companyName: termRegex }).distinct('_id');
      const matchingDriveIds = await PlacementDrive.find({
        $or: [
          { jobTitle: termRegex },
          { company: { $in: matchingCompanyIds } }
        ]
      }).distinct('_id');
      query.placementDrive = { $in: matchingDriveIds };
    }

    const sortOption = req.query.sort === 'oldest'
      ? { appliedAt: 1, _id: 1 }
      : { appliedAt: -1, _id: -1 };

    const [applications, total] = await Promise.all([
      Application.find(query)
        .populate({
          path: 'placementDrive',
          select: 'jobTitle package jobLocation jobType applicationDeadline driveDate status approvalStatus company',
          populate: {
            path: 'company',
            select: 'companyName logo location'
          }
        })
        .sort(sortOption)
        .skip(skip)
        .limit(limit),
      Application.countDocuments(query)
    ]);

    const pages = total === 0 ? 1 : Math.ceil(total / limit);

    return res.status(200).json({
      success: true,
      message: 'Applications retrieved successfully.',
      count: applications.length,
      pagination: {
        total,
        page,
        limit,
        pages,
        totalPages: pages
      },
      data: applications,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get individual application details with ownership checks
 * @route   GET /api/v1/applications/:id
 * @access  Private (Student owner, drive-owning recruiter, or Admin)
 */
export const getApplicationById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, 400, 'Invalid application ID format.');
    }

    const application = await Application.findById(id)
      .populate({
        path: 'placementDrive',
        populate: {
          path: 'company',
          select: 'companyName recruiter logo location'
        }
      })
      .populate('student', '-password');

    if (!application) {
      return errorResponse(res, 404, 'Application not found.');
    }

    // Role-based Ownership Authorization Check
    if (req.user.role === 'student') {
      if (!application.student._id.equals(req.user._id)) {
        return errorResponse(res, 403, 'Access denied. You can only view your own applications.');
      }
    } else if (req.user.role === 'recruiter') {
      const recruiterCompany = await Company.findOne({ recruiter: req.user._id });
      if (!recruiterCompany || !application.placementDrive?.company?._id.equals(recruiterCompany._id)) {
        return errorResponse(
          res,
          403,
          'Access denied. This application does not belong to your company drives.'
        );
      }
    }
    // Admins have unrestricted access

    return successResponse(res, 200, 'Application details retrieved successfully.', application);
  } catch (error) {
    next(error);
  }
};

const APPLICATION_POPULATE_DRIVE = {
  path: 'placementDrive',
  select: 'jobTitle package jobLocation jobType applicationDeadline status approvalStatus company',
  populate: {
    path: 'company',
    select: 'companyName logo location'
  }
};

const buildFilteredApplicationQuery = async (baseQuery, reqQuery) => {
  const query = { ...baseQuery };

  if (reqQuery.status && VALID_APPLICATION_STATUSES.includes(reqQuery.status)) {
    query.applicationStatus = reqQuery.status;
  }

  const studentConditions = [{ role: 'student' }];
  if (reqQuery.department && STANDARD_DEPARTMENTS.includes(reqQuery.department)) {
    studentConditions.push({ 'studentProfile.department': reqQuery.department });
  }
  if (reqQuery.minCGPA !== undefined && reqQuery.minCGPA !== '') {
    const cgpa = Number(reqQuery.minCGPA);
    if (!Number.isNaN(cgpa)) {
      studentConditions.push({ 'studentProfile.CGPA': { $gte: cgpa } });
    }
  }
  if (reqQuery.search && typeof reqQuery.search === 'string' && reqQuery.search.trim()) {
    const searchRegex = new RegExp(escapeRegex(reqQuery.search.trim()), 'i');
    studentConditions.push({
      $or: [
        { email: searchRegex },
        { 'studentProfile.fullName': searchRegex },
        { 'studentProfile.rollNumber': searchRegex }
      ]
    });
  }

  if (studentConditions.length > 1) {
    const studentIds = await User.find({ $and: studentConditions }).distinct('_id');
    query.student = { $in: studentIds };
  }

  return query;
};

const queryPaginatedApplicants = async (query, reqQuery) => {
  const page = Math.max(1, parseInt(reqQuery.page, 10) || 1);
  const limit = Math.max(1, Math.min(100, parseInt(reqQuery.limit, 10) || 10));
  const skip = (page - 1) * limit;

  const sortKey = typeof reqQuery.sort === 'string' ? reqQuery.sort : 'newest';
  const isMemorySort = ['cgpa', 'cgpa_desc', 'cgpa_asc', 'name', 'name_asc', 'name_desc'].includes(sortKey);

  if (isMemorySort) {
    const allApps = await Application.find(query)
      .populate('student', '-password')
      .populate(APPLICATION_POPULATE_DRIVE)
      .sort({ appliedAt: -1, _id: -1 });

    allApps.sort((a, b) => {
      let cmp = 0;
      if (sortKey.startsWith('cgpa')) {
        const cgpaA = Number(a.student?.studentProfile?.CGPA ?? -1);
        const cgpaB = Number(b.student?.studentProfile?.CGPA ?? -1);
        cmp = sortKey === 'cgpa_asc' ? cgpaA - cgpaB : cgpaB - cgpaA;
      } else {
        const nameA = String(a.student?.studentProfile?.fullName || a.student?.email || '');
        const nameB = String(b.student?.studentProfile?.fullName || b.student?.email || '');
        cmp = sortKey === 'name_desc'
          ? nameB.localeCompare(nameA, 'en', { sensitivity: 'base' })
          : nameA.localeCompare(nameB, 'en', { sensitivity: 'base' });
      }
      if (cmp !== 0) return cmp;
      const timeDiff = new Date(b.appliedAt || 0) - new Date(a.appliedAt || 0);
      if (timeDiff !== 0) return timeDiff;
      return String(b._id).localeCompare(String(a._id));
    });

    const total = allApps.length;
    const pages = Math.ceil(total / limit) || 1;
    return {
      applications: allApps.slice(skip, skip + limit),
      total,
      page,
      limit,
      pages
    };
  }

  const sortSpec = sortKey === 'oldest' ? { appliedAt: 1, _id: 1 } : { appliedAt: -1, _id: -1 };
  const [applications, total] = await Promise.all([
    Application.find(query)
      .populate('student', '-password')
      .populate(APPLICATION_POPULATE_DRIVE)
      .sort(sortSpec)
      .skip(skip)
      .limit(limit),
    Application.countDocuments(query)
  ]);

  const pages = Math.ceil(total / limit) || 1;
  return { applications, total, page, limit, pages };
};

/**
 * @desc    Get applicants across all placement drives owned by authenticated recruiter
 * @route   GET /api/v1/applications/recruiter
 * @access  Private (Recruiter only)
 */
export const getRecruiterApplicants = async (req, res, next) => {
  try {
    const company = await Company.findOne({ recruiter: req.user._id });
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 10));

    if (!company) {
      return res.status(200).json({
        success: true,
        message: 'Recruiter applicants retrieved successfully.',
        count: 0,
        pagination: { total: 0, page, limit, pages: 1, totalPages: 1 },
        data: [],
        timestamp: new Date().toISOString()
      });
    }

    const companyDriveIds = await PlacementDrive.find({ company: company._id }).distinct('_id');
    const baseQuery = {};

    if (req.query.driveId) {
      if (!mongoose.Types.ObjectId.isValid(req.query.driveId)) {
        return errorResponse(res, 400, 'Invalid placement drive ID format.');
      }
      const isOwned = companyDriveIds.some(id => id.toString() === req.query.driveId);
      if (!isOwned) {
        const exists = await PlacementDrive.exists({ _id: req.query.driveId });
        if (!exists) {
          return errorResponse(res, 404, 'Placement drive not found.');
        }
        return errorResponse(
          res,
          403,
          'Access denied. You can only view applicants for drives published by your own company.'
        );
      }
      baseQuery.placementDrive = req.query.driveId;
    } else {
      baseQuery.placementDrive = { $in: companyDriveIds };
    }

    const query = await buildFilteredApplicationQuery(baseQuery, req.query);
    const result = await queryPaginatedApplicants(query, req.query);

    return res.status(200).json({
      success: true,
      message: 'Recruiter applicants retrieved successfully.',
      count: result.applications.length,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        pages: result.pages,
        totalPages: result.pages
      },
      data: result.applications,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get applicants for a placement drive
 * @route   GET /api/v1/drives/:driveId/applications
 * @access  Private (Owning Recruiter or Admin)
 */
export const getDriveApplications = async (req, res, next) => {
  try {
    const { driveId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(driveId)) {
      return errorResponse(res, 400, 'Invalid placement drive ID format.');
    }

    const drive = await PlacementDrive.findById(driveId);
    if (!drive) {
      return errorResponse(res, 404, 'Placement drive not found.');
    }

    // Recruiter Ownership Check
    if (req.user.role === 'recruiter') {
      const recruiterCompany = await Company.findOne({ recruiter: req.user._id });
      if (!recruiterCompany || !drive.company.equals(recruiterCompany._id)) {
        return errorResponse(
          res,
          403,
          'Access denied. You can only view applicants for drives published by your own company.'
        );
      }
    }

    const query = await buildFilteredApplicationQuery({ placementDrive: driveId }, req.query);
    const result = await queryPaginatedApplicants(query, req.query);

    return res.status(200).json({
      success: true,
      message: 'Drive applicants retrieved successfully.',
      count: result.applications.length,
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        pages: result.pages,
        totalPages: result.pages
      },
      data: result.applications,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update application status
 * @route   PATCH /api/v1/applications/:id/status
 * @access  Private (Owning Recruiter or Admin)
 */
export const updateApplicationStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, remarks } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, 400, 'Invalid application ID format.');
    }

    if (!status || !VALID_APPLICATION_STATUSES.includes(status)) {
      return errorResponse(
        res,
        400,
        `Invalid application status. Allowed values: ${VALID_APPLICATION_STATUSES.join(', ')}.`
      );
    }

    const application = await Application.findById(id).populate({
      path: 'placementDrive',
      select: 'company jobTitle',
      populate: {
        path: 'company',
        select: 'companyName recruiter'
      }
    });

    if (!application) {
      return errorResponse(res, 404, 'Application not found.');
    }

    // Ownership check for recruiter
    if (req.user.role === 'recruiter') {
      const recruiterCompany = await Company.findOne({ recruiter: req.user._id });
      if (!recruiterCompany || !application.placementDrive?.company?.equals(recruiterCompany._id)) {
        return errorResponse(
          res,
          403,
          'Access denied. You can only manage applications for your own company drives.'
        );
      }
    }

    // Status transition validation
    const currentStatus = application.applicationStatus;
    if (currentStatus === status) {
      return errorResponse(res, 400, `Application is already in '${status}' status.`);
    }

    const allowedNextStatuses = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
    if (!allowedNextStatuses.includes(status)) {
      return errorResponse(
        res,
        400,
        `Invalid status transition from '${currentStatus}' to '${status}'. Allowed transitions: ${allowedNextStatuses.length ? allowedNextStatuses.join(', ') : 'none (terminal state)'}.`
      );
    }

    application.applicationStatus = status;
    if (typeof remarks === 'string') {
      application.remarks = remarks.trim();
    }
    await application.save();

    await notifyApplicationStatusUpdated(
      application,
      application.placementDrive,
      application.placementDrive?.company,
      req.user._id
    );

    return successResponse(res, 200, 'Application status updated successfully.', application);
  } catch (error) {
    next(error);
  }
};

export default {
  applyToDrive,
  getMyApplications,
  getApplicationById,
  getDriveApplications,
  updateApplicationStatus
};
