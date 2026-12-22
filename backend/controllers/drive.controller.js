import mongoose from 'mongoose';
import PlacementDrive from '../models/PlacementDrive.js';
import Company from '../models/Company.js';
import Application from '../models/Application.js';
import User from '../models/User.js';
import { evaluateEligibility } from '../services/eligibility.service.js';
import {
  notifyDriveSubmitted,
  notifyDriveApproved,
  notifyDriveRejected
} from '../services/notification.service.js';
import { successResponse, errorResponse } from '../utils/apiResponse.js';
import { escapeRegex } from '../utils/sanitize.js';

const VALID_STATUSES = ['draft', 'active', 'closed', 'completed'];
const VALID_APPROVAL_STATUSES = ['pending', 'approved', 'rejected'];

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
 * @desc    Create a new placement drive
 * @route   POST /api/v1/drives
 * @access  Private (Verified Recruiter or Admin)
 */
export const createDrive = async (req, res, next) => {
  try {
    let companyId;

    if (req.user.role === 'recruiter') {
      // Find the recruiter's registered company
      const company = await Company.findOne({ recruiter: req.user._id });
      if (!company) {
        return errorResponse(res, 400, 'You must register a company profile before scheduling placement drives.');
      }

      // Enforce company verification
      if (company.verificationStatus !== 'verified') {
        const errorMsg = company.verificationStatus === 'rejected'
          ? `Forbidden: Your company profile has been rejected by the TPO${company.rejectionReason ? ` (${company.rejectionReason})` : ''}. Drives can only be published once verified.`
          : 'Forbidden: Your company profile is pending TPO verification. Drives can only be published once verified.';
        return errorResponse(
          res, 
          403, 
          errorMsg
        );
      }

      companyId = company._id;
    } else if (req.user.role === 'admin') {
      if (!req.body.company || !mongoose.Types.ObjectId.isValid(req.body.company)) {
        return errorResponse(res, 400, 'Admin must specify a valid target company ID.');
      }
      const company = await Company.findById(req.body.company);
      if (!company) {
        return errorResponse(res, 404, 'Specified company not found.');
      }
      companyId = company._id;
    }

    const {
      jobTitle,
      jobDescription,
      eligibleDepartments,
      minimumCGPA = 0,
      maximumBacklogs = 0,
      requiredSkills = [],
      package: drivePackage,
      jobLocation,
      applicationDeadline,
      driveDate,
      jobType = 'full-time',
      status = 'draft'
    } = req.body;

    // Field Validations
    if (!jobTitle || !String(jobTitle).trim()) {
      return errorResponse(res, 400, 'Job title is required.');
    }

    if (!jobDescription || !String(jobDescription).trim()) {
      return errorResponse(res, 400, 'Job description is required.');
    }

    if (!drivePackage || !String(drivePackage).trim()) {
      return errorResponse(res, 400, 'Package / CTC details are required (e.g. 12 LPA).');
    }

    if (!jobLocation || !String(jobLocation).trim()) {
      return errorResponse(res, 400, 'Job location is required.');
    }

    if (!eligibleDepartments || !Array.isArray(eligibleDepartments) || eligibleDepartments.length === 0) {
      return errorResponse(res, 400, 'At least one eligible department must be selected.');
    }

    // Validate CGPA & backlogs bounds
    const cgpaNum = Number(minimumCGPA);
    if (isNaN(cgpaNum) || cgpaNum < 0 || cgpaNum > 10) {
      return errorResponse(res, 400, 'Minimum CGPA must be a valid number between 0.0 and 10.0.');
    }

    const backlogsNum = Number(maximumBacklogs);
    if (isNaN(backlogsNum) || backlogsNum < 0) {
      return errorResponse(res, 400, 'Maximum backlogs allowed cannot be negative.');
    }

    // Validate Dates
    if (!applicationDeadline) {
      return errorResponse(res, 400, 'Application deadline is required.');
    }

    const deadlineDate = new Date(applicationDeadline);
    if (isNaN(deadlineDate.getTime())) {
      return errorResponse(res, 400, 'Invalid application deadline date format.');
    }

    if (deadlineDate <= new Date()) {
      return errorResponse(res, 400, 'Application deadline must be a future date and time.');
    }

    let parsedDriveDate = undefined;
    if (driveDate) {
      parsedDriveDate = new Date(driveDate);
      if (isNaN(parsedDriveDate.getTime())) {
        return errorResponse(res, 400, 'Invalid drive event date format.');
      }
      if (parsedDriveDate < deadlineDate) {
        return errorResponse(res, 400, 'Drive event date cannot be earlier than application deadline.');
      }
    }

    if (!VALID_STATUSES.includes(status)) {
      return errorResponse(res, 400, `Status must be one of: ${VALID_STATUSES.join(', ')}`);
    }

    // Recruiters cannot self-approve or immediately activate drives without TPO approval
    if (req.user.role === 'recruiter') {
      if (req.body.approvalStatus && req.body.approvalStatus !== 'pending') {
        return errorResponse(
          res,
          403,
          'Forbidden: Recruiters cannot set drive approval status. Only the TPO can approve or reject drives.'
        );
      }
      if (status === 'active') {
        return errorResponse(
          res,
          403,
          'Forbidden: Placement drives require TPO approval before activation. Create the drive as a draft for TPO review.'
        );
      }
    }

    let approvalStatus = 'pending';
    let reviewedBy = null;
    let reviewedAt = null;
    let rejectionReason = '';

    if (req.user.role === 'admin') {
      approvalStatus = VALID_APPROVAL_STATUSES.includes(req.body.approvalStatus)
        ? req.body.approvalStatus
        : 'approved';
      if (approvalStatus !== 'pending') {
        reviewedBy = req.user._id;
        reviewedAt = new Date();
      }
      if (approvalStatus === 'rejected') {
        rejectionReason = String(req.body.rejectionReason || '').trim();
      }
    }

    const drive = await PlacementDrive.create({
      company: companyId,
      jobTitle: String(jobTitle).trim(),
      jobDescription: String(jobDescription).trim(),
      eligibleDepartments: eligibleDepartments.map(d => String(d).trim()),
      minimumCGPA: cgpaNum,
      maximumBacklogs: backlogsNum,
      requiredSkills: Array.isArray(requiredSkills) ? requiredSkills.map(s => String(s).trim()) : [],
      package: String(drivePackage).trim(),
      jobLocation: String(jobLocation).trim(),
      applicationDeadline: deadlineDate,
      driveDate: parsedDriveDate,
      jobType,
      status,
      approvalStatus,
      rejectionReason,
      reviewedBy,
      reviewedAt,
      createdBy: req.user._id
    });

    const populatedDrive = await PlacementDrive.findById(drive._id)
      .populate('company', 'companyName logo location industry website verificationStatus recruiter')
      .populate('createdBy', 'email role')
      .populate('reviewedBy', 'email role');

    if (populatedDrive.approvalStatus === 'pending') {
      await notifyDriveSubmitted(populatedDrive, populatedDrive.company, req.user._id);
    } else if (populatedDrive.approvalStatus === 'approved' && populatedDrive.status === 'active') {
      await notifyDriveApproved(populatedDrive, populatedDrive.company, req.user._id);
    }

    return successResponse(res, 201, 'Placement drive created successfully.', populatedDrive);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    List placement drives with filters and pagination
 * @route   GET /api/v1/drives
 * @access  Public / Private
 */
export const getDrives = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const query = {};

    // 1. Role-based status & approval enforcement:
    // Students and unauthenticated visitors CAN ONLY SEE 'active' + 'approved' drives from verified companies.
    // Query parameters ?status=... or ?approvalStatus=... are strictly ignored for students to prevent bypassing.
    if (!req.user || req.user.role === 'student') {
      query.status = 'active';
      query.approvalStatus = 'approved';
      const verifiedCompanyIds = await Company.find({ verificationStatus: 'verified' }).distinct('_id');
      query.company = { $in: verifiedCompanyIds };
    } else {
      if (req.query.status && VALID_STATUSES.includes(req.query.status)) {
        query.status = req.query.status;
      }
      if (req.query.approvalStatus && VALID_APPROVAL_STATUSES.includes(req.query.approvalStatus)) {
        query.approvalStatus = req.query.approvalStatus;
      }
      if (req.user.role === 'admin' && req.query.company && mongoose.Types.ObjectId.isValid(req.query.company)) {
        query.company = req.query.company;
      }
    }

    // If recruiter requests their own company's drives
    if (req.user && req.user.role === 'recruiter' && (req.query.myDrives === 'true' || req.query.mine === 'true')) {
      const myCompany = await Company.findOne({ recruiter: req.user._id });
      if (myCompany) {
        query.company = myCompany._id;
      } else {
        // Recruiter has no registered company yet; cannot have any drives
        return res.status(200).json({
          success: true,
          message: 'Placement drives retrieved successfully.',
          timestamp: new Date().toISOString(),
          pagination: {
            total: 0,
            page,
            limit,
            totalPages: 0
          },
          data: []
        });
      }
    }

    // 2. Department filter
    if (req.query.department) {
      query.eligibleDepartments = req.query.department;
    }

    // 3. Minimum CGPA filter (drives where minimumCGPA <= specified query)
    if (req.query.minimumCGPA !== undefined || req.query.minCGPA !== undefined) {
      const cgpa = Number(req.query.minimumCGPA || req.query.minCGPA);
      if (!isNaN(cgpa)) {
        query.minimumCGPA = { $lte: cgpa };
      }
    }

    // 4. Job type filter
    if (req.query.jobType) {
      query.jobType = req.query.jobType;
    }

    // 5. Location filter
    if (req.query.location || req.query.jobLocation) {
      const loc = req.query.location || req.query.jobLocation;
      if (String(loc).trim()) {
        query.jobLocation = new RegExp(escapeRegex(String(loc).trim()), 'i');
      }
    }

    // 6. Required skills filter (comma-separated or single skill)
    const rawSkills = req.query.skills || req.query.requiredSkills;
    if (rawSkills && typeof rawSkills === 'string' && rawSkills.trim()) {
      const skillTokens = rawSkills
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
      if (skillTokens.length > 0) {
        const skillConditions = skillTokens.map(token => ({
          requiredSkills: { $elemMatch: { $regex: escapeRegex(token), $options: 'i' } }
        }));
        query.$and = [...(query.$and || []), ...skillConditions];
      }
    }

    // 7. Search query (job title, company name, package, or location)
    if (req.query.search && typeof req.query.search === 'string' && req.query.search.trim()) {
      const term = escapeRegex(req.query.search.trim());
      const termRegex = new RegExp(term, 'i');
      const matchingCompanyIds = await Company.find({ companyName: termRegex }).distinct('_id');
      query.$or = [
        { jobTitle: termRegex },
        { package: termRegex },
        { jobLocation: termRegex },
        { company: { $in: matchingCompanyIds } }
      ];
    }

    // 8. Validated Sort Whitelist
    const DRIVE_SORT_MAP = {
      deadline: { applicationDeadline: 1, createdAt: -1, _id: -1 },
      deadline_asc: { applicationDeadline: 1, createdAt: -1, _id: -1 },
      deadline_desc: { applicationDeadline: -1, createdAt: -1, _id: -1 },
      newest: { createdAt: -1, _id: -1 },
      oldest: { createdAt: 1, _id: 1 }
    };
    const sortKey = typeof req.query.sort === 'string' ? req.query.sort : 'deadline';
    const isCompanySort = sortKey === 'company' || sortKey === 'company_asc' || sortKey === 'company_desc';
    const mongoSort = DRIVE_SORT_MAP[sortKey] || DRIVE_SORT_MAP.deadline;

    // 9. Student Eligibility & Application Status Filter
    const isStudent = Boolean(req.user && req.user.role === 'student');
    const eligibilityFilter = req.query.eligibleOnly === 'true'
      ? 'eligible'
      : (['eligible', 'ineligible'].includes(req.query.eligibilityStatus) ? req.query.eligibilityStatus : 'all');

    const VALID_APP_FILTER_STATUSES = ['not_applied', 'applied', 'under_review', 'shortlisted', 'selected', 'rejected'];
    const appStatusFilter = isStudent && VALID_APP_FILTER_STATUSES.includes(req.query.applicationStatus)
      ? req.query.applicationStatus
      : null;

    const needsInMemoryEvaluation = (isStudent && (eligibilityFilter !== 'all' || Boolean(appStatusFilter))) || isCompanySort;

    if (needsInMemoryEvaluation) {
      const [allCandidateDrives, studentDoc, studentApps] = await Promise.all([
        PlacementDrive.find(query)
          .populate('company', 'companyName logo location industry website verificationStatus')
          .populate('createdBy', 'email role')
          .populate('reviewedBy', 'email role')
          .sort(mongoSort),
        isStudent ? User.findById(req.user._id).select('-password') : Promise.resolve(null),
        isStudent ? Application.find({ student: req.user._id }).select('placementDrive applicationStatus') : Promise.resolve([])
      ]);

      const appStatusByDrive = new Map(
        studentApps.map(app => [app.placementDrive.toString(), app.applicationStatus])
      );

      let processedDrives = [];
      for (const drive of allCandidateDrives) {
        const obj = drive.toObject();
        if (isStudent && studentDoc) {
          obj.eligibility = evaluateEligibility(studentDoc, drive);
          obj.myApplicationStatus = appStatusByDrive.get(drive._id.toString()) || null;

          if (eligibilityFilter === 'eligible' && !obj.eligibility.eligible) continue;
          if (eligibilityFilter === 'ineligible' && obj.eligibility.criteriaEligible) continue;
          if (appStatusFilter === 'not_applied' && obj.myApplicationStatus !== null) continue;
          if (appStatusFilter && appStatusFilter !== 'not_applied' && obj.myApplicationStatus !== appStatusFilter) continue;
        }
        processedDrives.push(obj);
      }

      if (isCompanySort) {
        processedDrives.sort((a, b) => {
          const compA = String(a.company?.companyName || '');
          const compB = String(b.company?.companyName || '');
          const cmp = sortKey === 'company_desc'
            ? compB.localeCompare(compA, 'en', { sensitivity: 'base' })
            : compA.localeCompare(compB, 'en', { sensitivity: 'base' });
          if (cmp !== 0) return cmp;
          const deadlineDiff = new Date(a.applicationDeadline || 0) - new Date(b.applicationDeadline || 0);
          if (deadlineDiff !== 0) return deadlineDiff;
          return String(b._id).localeCompare(String(a._id));
        });
      }

      const total = processedDrives.length;
      const paged = processedDrives.slice(skip, skip + limit);

      return res.status(200).json({
        success: true,
        message: 'Placement drives retrieved successfully.',
        timestamp: new Date().toISOString(),
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit) || 1
        },
        data: paged
      });
    }

    const [total, drives, studentDoc, studentApps] = await Promise.all([
      PlacementDrive.countDocuments(query),
      PlacementDrive.find(query)
        .populate('company', 'companyName logo location industry website verificationStatus')
        .populate('createdBy', 'email role')
        .populate('reviewedBy', 'email role')
        .sort(mongoSort)
        .skip(skip)
        .limit(limit),
      isStudent ? User.findById(req.user._id).select('-password') : Promise.resolve(null),
      isStudent ? Application.find({ student: req.user._id }).select('placementDrive applicationStatus') : Promise.resolve([])
    ]);

    let responseData = drives;
    if (isStudent && studentDoc) {
      const appStatusByDrive = new Map(
        studentApps.map(app => [app.placementDrive.toString(), app.applicationStatus])
      );
      responseData = drives.map((drive) => {
        const obj = drive.toObject();
        obj.eligibility = evaluateEligibility(studentDoc, drive);
        obj.myApplicationStatus = appStatusByDrive.get(drive._id.toString()) || null;
        return obj;
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Placement drives retrieved successfully.',
      timestamp: new Date().toISOString(),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1
      },
      data: responseData
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single drive details
 * @route   GET /api/v1/drives/:id
 * @access  Public / Private
 */
export const getDriveById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return errorResponse(res, 400, 'Invalid placement drive ID format.');
    }

    const drive = await PlacementDrive.findById(req.params.id)
      .populate('company', 'companyName logo location industry website verificationStatus recruiter')
      .populate('createdBy', 'email role')
      .populate('reviewedBy', 'email role');

    if (!drive) {
      return errorResponse(res, 404, 'Placement drive not found.');
    }

    // Access control: Non-active, unapproved, or unverified-company drives are only visible to the owner recruiter or admin
    const isPubliclyOpen =
      drive.status === 'active' &&
      drive.approvalStatus === 'approved' &&
      drive.company?.verificationStatus === 'verified';

    if (!isPubliclyOpen) {
      const isOwner = req.user && req.user.role === 'recruiter' && 
        drive.company && String(drive.company.recruiter) === String(req.user._id);
      const isAdmin = req.user && req.user.role === 'admin';

      if (!isOwner && !isAdmin) {
        return errorResponse(res, 403, 'Forbidden: This placement drive is not active or approved.');
      }
    }

    return successResponse(res, 200, 'Placement drive retrieved successfully.', drive);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update placement drive details
 * @route   PUT /api/v1/drives/:id
 * @access  Private (Owner Recruiter or Admin)
 */
export const updateDrive = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return errorResponse(res, 400, 'Invalid placement drive ID format.');
    }

    const drive = await PlacementDrive.findById(req.params.id).populate('company');
    if (!drive) {
      return errorResponse(res, 404, 'Placement drive not found.');
    }

    // Ownership check
    const isOwner = req.user.role === 'recruiter' && 
      drive.company && String(drive.company.recruiter) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return errorResponse(res, 403, 'Forbidden: You cannot modify a placement drive belonging to another company.');
    }

    if (req.user.role === 'recruiter' && req.body.approvalStatus !== undefined) {
      return errorResponse(res, 403, 'Forbidden: Recruiters cannot modify TPO approval status.');
    }

    // Explicit field extraction
    const {
      jobTitle,
      jobDescription,
      eligibleDepartments,
      minimumCGPA,
      maximumBacklogs,
      requiredSkills,
      package: drivePackage,
      jobLocation,
      applicationDeadline,
      driveDate,
      jobType
    } = req.body;

    if (jobTitle !== undefined) {
      if (!String(jobTitle).trim()) return errorResponse(res, 400, 'Job title cannot be empty.');
      drive.jobTitle = String(jobTitle).trim();
    }

    if (jobDescription !== undefined) {
      if (!String(jobDescription).trim()) return errorResponse(res, 400, 'Job description cannot be empty.');
      drive.jobDescription = String(jobDescription).trim();
    }

    if (eligibleDepartments !== undefined) {
      if (!Array.isArray(eligibleDepartments) || eligibleDepartments.length === 0) {
        return errorResponse(res, 400, 'Eligible departments must be a non-empty list.');
      }
      drive.eligibleDepartments = eligibleDepartments.map(d => String(d).trim());
    }

    if (minimumCGPA !== undefined) {
      const cgpa = Number(minimumCGPA);
      if (isNaN(cgpa) || cgpa < 0 || cgpa > 10) {
        return errorResponse(res, 400, 'Minimum CGPA must be between 0.0 and 10.0.');
      }
      drive.minimumCGPA = cgpa;
    }

    if (maximumBacklogs !== undefined) {
      const backlogs = Number(maximumBacklogs);
      if (isNaN(backlogs) || backlogs < 0) {
        return errorResponse(res, 400, 'Maximum backlogs allowed cannot be negative.');
      }
      drive.maximumBacklogs = backlogs;
    }

    if (requiredSkills !== undefined) {
      drive.requiredSkills = Array.isArray(requiredSkills) ? requiredSkills.map(s => String(s).trim()) : [];
    }

    if (drivePackage !== undefined) {
      if (!String(drivePackage).trim()) return errorResponse(res, 400, 'Package details cannot be empty.');
      drive.package = String(drivePackage).trim();
    }

    if (jobLocation !== undefined) {
      if (!String(jobLocation).trim()) return errorResponse(res, 400, 'Job location cannot be empty.');
      drive.jobLocation = String(jobLocation).trim();
    }

    if (jobType !== undefined) {
      drive.jobType = jobType;
    }

    if (applicationDeadline !== undefined) {
      const newDeadline = new Date(applicationDeadline);
      if (isNaN(newDeadline.getTime())) {
        return errorResponse(res, 400, 'Invalid application deadline format.');
      }
      drive.applicationDeadline = newDeadline;
    }

    if (driveDate !== undefined) {
      if (driveDate === '' || driveDate === null) {
        drive.driveDate = undefined;
      } else {
        const newDriveDate = new Date(driveDate);
        if (isNaN(newDriveDate.getTime())) {
          return errorResponse(res, 400, 'Invalid drive date format.');
        }
        if (drive.applicationDeadline && newDriveDate < drive.applicationDeadline) {
          return errorResponse(res, 400, 'Drive event date cannot be earlier than application deadline.');
        }
        drive.driveDate = newDriveDate;
      }
    }

    const updated = await drive.save();
    return successResponse(res, 200, 'Placement drive updated successfully.', updated);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Change placement drive status
 * @route   PATCH /api/v1/drives/:id/status
 * @access  Private (Owner Recruiter or Admin)
 */
export const updateDriveStatus = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return errorResponse(res, 400, 'Invalid placement drive ID format.');
    }

    const { status } = req.body;
    if (!VALID_STATUSES.includes(status)) {
      return errorResponse(res, 400, `Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}`);
    }

    const drive = await PlacementDrive.findById(req.params.id).populate('company');
    if (!drive) {
      return errorResponse(res, 404, 'Placement drive not found.');
    }

    // Ownership check
    const isOwner = req.user.role === 'recruiter' && 
      drive.company && String(drive.company.recruiter) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return errorResponse(res, 403, 'Forbidden: You cannot modify the status of another company’s drive.');
    }

    // Drive Activation Verification (Recruiter only)
    if (req.user.role === 'recruiter' && status === 'active') {
      if (drive.approvalStatus !== 'approved') {
        return errorResponse(
          res,
          403,
          drive.approvalStatus === 'rejected'
            ? `Forbidden: This placement drive was rejected by the TPO${drive.rejectionReason ? ` (${drive.rejectionReason})` : ''}. Update and resubmit for approval before activation.`
            : 'Forbidden: Placement drive must be approved by the TPO before it can be activated.'
        );
      }

      const companyId = drive.company?._id || drive.company;
      if (!companyId) {
        return errorResponse(res, 403, 'Forbidden: Placement drive is not linked to a valid company.');
      }

      const company = await Company.findById(companyId);
      if (!company || company.verificationStatus !== 'verified') {
        const errorMsg = company?.verificationStatus === 'rejected'
          ? `Forbidden: Placement drives cannot be activated for a rejected company profile${company.rejectionReason ? ` (${company.rejectionReason})` : ''}.`
          : 'Forbidden: Placement drives can only be activated for verified companies.';
        return errorResponse(
          res,
          403,
          errorMsg
        );
      }
    }

    // Prevent invalid status transitions:
    // A completed drive cannot be set back to draft or active
    if (drive.status === 'completed' && ['draft', 'active'].includes(status)) {
      return errorResponse(res, 400, "Invalid transition: A 'completed' placement drive cannot be reverted to draft or active.");
    }

    // A closed drive cannot be reverted back to draft
    if (drive.status === 'closed' && status === 'draft') {
      return errorResponse(res, 400, "Invalid transition: A 'closed' placement drive cannot be reverted to draft.");
    }

    drive.status = status;
    await drive.save();

    return successResponse(res, 200, `Drive status changed to '${status}'.`, drive);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Submit or resubmit a placement drive for TPO approval
 * @route   PATCH /api/v1/drives/:id/submit
 * @access  Private (Owning Verified Recruiter)
 */
export const submitDriveForApproval = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return errorResponse(res, 400, 'Invalid placement drive ID format.');
    }

    const drive = await PlacementDrive.findById(req.params.id).populate('company');
    if (!drive) {
      return errorResponse(res, 404, 'Placement drive not found.');
    }

    const isOwner =
      req.user.role === 'recruiter' &&
      drive.company &&
      String(drive.company.recruiter) === String(req.user._id);

    if (!isOwner) {
      return errorResponse(res, 403, 'Forbidden: You can only submit your own company placement drives.');
    }

    if (drive.company.verificationStatus !== 'verified') {
      return errorResponse(
        res,
        403,
        'Forbidden: Company profile must be verified by the TPO before submitting placement drives for approval.'
      );
    }

    if (drive.approvalStatus === 'approved') {
      return errorResponse(res, 400, 'This placement drive is already approved by the TPO.');
    }

    if (['closed', 'completed'].includes(drive.status)) {
      return errorResponse(res, 400, `Cannot submit a '${drive.status}' drive for approval.`);
    }

    drive.approvalStatus = 'pending';
    drive.rejectionReason = '';
    drive.reviewedBy = null;
    drive.reviewedAt = null;
    drive.status = 'draft';
    await drive.save();

    await notifyDriveSubmitted(drive, drive.company, req.user._id);

    return successResponse(res, 200, 'Placement drive submitted for TPO approval.', drive);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    TPO/Admin approves or rejects a placement drive
 * @route   PATCH /api/v1/drives/:id/approval
 * @access  Private (Admin / TPO only)
 */
export const reviewDriveApproval = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return errorResponse(res, 400, 'Invalid placement drive ID format.');
    }

    const { approvalStatus, decision, rejectionReason, activate } = req.body;
    const targetApproval = approvalStatus || decision;

    if (!['approved', 'rejected'].includes(targetApproval)) {
      return errorResponse(
        res,
        400,
        "Invalid approval decision. Value must be 'approved' or 'rejected'."
      );
    }

    const drive = await PlacementDrive.findById(req.params.id).populate('company');
    if (!drive) {
      return errorResponse(res, 404, 'Placement drive not found.');
    }

    const companyId = drive.company?._id || drive.company;
    const company = companyId ? await Company.findById(companyId) : null;

    if (targetApproval === 'rejected') {
      const trimmedReason = typeof rejectionReason === 'string' ? rejectionReason.trim() : '';
      if (!trimmedReason) {
        return errorResponse(res, 400, 'Rejection reason is required when rejecting a placement drive.');
      }

      const wasChanged =
        drive.approvalStatus !== 'rejected' || drive.rejectionReason !== trimmedReason;

      drive.approvalStatus = 'rejected';
      drive.rejectionReason = trimmedReason;
      drive.reviewedBy = req.user._id;
      drive.reviewedAt = new Date();
      if (drive.status === 'active') {
        drive.status = 'draft';
      }
      await drive.save();

      if (wasChanged) {
        await notifyDriveRejected(drive, company, req.user._id);
      }

      return successResponse(res, 200, `Placement drive '${drive.jobTitle}' has been rejected.`, drive);
    }

    // Approving drive
    if (!company || company.verificationStatus !== 'verified') {
      return errorResponse(
        res,
        400,
        'Cannot approve placement drive because its associated company is not verified.'
      );
    }

    const wasAlreadyApproved = drive.approvalStatus === 'approved';
    drive.approvalStatus = 'approved';
    drive.rejectionReason = '';
    drive.reviewedBy = req.user._id;
    drive.reviewedAt = new Date();

    if (activate !== false && !['closed', 'completed'].includes(drive.status)) {
      drive.status = 'active';
    }
    await drive.save();

    if (!wasAlreadyApproved) {
      await notifyDriveApproved(drive, company, req.user._id);
    }

    return successResponse(
      res,
      200,
      `Placement drive '${drive.jobTitle}' has been approved.`,
      drive
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a placement drive (Only permitted if zero candidate applications exist)
 * @route   DELETE /api/v1/drives/:id
 * @access  Private (Owner Recruiter or Admin)
 */
export const deleteDrive = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return errorResponse(res, 400, 'Invalid placement drive ID format.');
    }

    const drive = await PlacementDrive.findById(req.params.id).populate('company');
    if (!drive) {
      return errorResponse(res, 404, 'Placement drive not found.');
    }

    // Ownership check
    const isOwner = req.user.role === 'recruiter' && 
      drive.company && String(drive.company.recruiter) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return errorResponse(res, 403, 'Forbidden: You cannot delete another company’s drive.');
    }

    // Integrity Rule: Do not allow deletion of drives that already have applications
    const applicationCount = await Application.countDocuments({ placementDrive: drive._id });
    if (applicationCount > 0) {
      return errorResponse(
        res, 
        400, 
        `Cannot delete placement drive: ${applicationCount} candidate application(s) are already linked to this drive.`
      );
    }

    await PlacementDrive.findByIdAndDelete(drive._id);

    return successResponse(res, 200, 'Placement drive deleted successfully.', { id: drive._id });
  } catch (error) {
    next(error);
  }
};

export default {
  createDrive,
  getDrives,
  getDriveById,
  updateDrive,
  updateDriveStatus,
  submitDriveForApproval,
  reviewDriveApproval,
  deleteDrive
};
