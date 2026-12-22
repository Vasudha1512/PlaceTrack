import mongoose from 'mongoose';
import Company from '../models/Company.js';
import User from '../models/User.js';
import PlacementDrive from '../models/PlacementDrive.js';
import Application from '../models/Application.js';
import { successResponse, errorResponse } from '../utils/apiResponse.js';
import { escapeRegex } from '../utils/sanitize.js';
import {
  notifyCompanySubmitted,
  notifyCompanyVerificationDecision
} from '../services/notification.service.js';

/**
 * Validate URL helper
 */
const isValidUrl = (url) => {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

/**
 * @desc    Create a new company profile
 * @route   POST /api/v1/companies
 * @access  Private (Recruiter only)
 */
export const createCompany = async (req, res, next) => {
  try {
    const { companyName, description, website, industry, location, logo } = req.body;

    // 1. Validation
    if (!companyName || typeof companyName !== 'string' || !companyName.trim()) {
      return errorResponse(res, 400, 'Company name is required.');
    }

    if (companyName.trim().length > 150) {
      return errorResponse(res, 400, 'Company name cannot exceed 150 characters.');
    }

    if (website && !isValidUrl(website.trim())) {
      return errorResponse(res, 400, 'Please provide a valid website URL (must start with http:// or https://).');
    }

    // 2. Prevent duplicate company for same recruiter
    const existingCompany = await Company.findOne({ recruiter: req.user._id });
    if (existingCompany) {
      return errorResponse(
        res, 
        400, 
        'A company profile is already associated with this recruiter account. You may update your existing profile.'
      );
    }

    // 3. Prevent duplicate company name across system
    const duplicateName = await Company.findOne({
      companyName: new RegExp(`^${escapeRegex(companyName.trim())}$`, 'i')
    });
    if (duplicateName) {
      return errorResponse(res, 400, 'A company with this name is already registered.');
    }

    // 4. Create company - verificationStatus defaults strictly to 'pending'
    const company = await Company.create({
      companyName: companyName.trim(),
      description: description ? String(description).trim() : '',
      website: website ? String(website).trim() : '',
      industry: industry ? String(industry).trim() : '',
      location: location ? String(location).trim() : '',
      logo: logo ? String(logo).trim() : '',
      recruiter: req.user._id,
      verificationStatus: 'pending'
    });

    // Sync recruiter profile
    await User.findByIdAndUpdate(req.user._id, {
      'recruiterProfile.companyName': company.companyName,
      'recruiterProfile.companyWebsite': company.website,
      'recruiterProfile.verificationStatus': 'pending'
    });

    await notifyCompanySubmitted(company, req.user._id);

    return successResponse(
      res, 
      201, 
      'Company profile submitted successfully. Status is pending TPO verification.', 
      company
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    List companies with search, status filtering, and pagination
 * @route   GET /api/v1/companies
 * @access  Public / Private
 */
export const getCompanies = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const query = {};

    // Role-based visibility enforcement
    if (req.user && req.user.role === 'recruiter' && (req.query.myCompany === 'true' || req.query.mine === 'true')) {
      query.recruiter = req.user._id;
    } else if (!req.user || req.user.role !== 'admin') {
      // Students, unauthenticated users, and non-admins only see verified companies
      query.verificationStatus = 'verified';
    } else if (req.query.status) {
      // Admins can filter by verificationStatus
      if (['pending', 'verified', 'rejected'].includes(req.query.status)) {
        query.verificationStatus = req.query.status;
      }
    }

    // Industry filter
    if (req.query.industry) {
      query.industry = new RegExp(escapeRegex(String(req.query.industry).trim()), 'i');
    }

    // Search query
    if (req.query.search) {
      const searchTerm = escapeRegex(String(req.query.search).trim());
      query.$or = [
        { companyName: new RegExp(searchTerm, 'i') },
        { industry: new RegExp(searchTerm, 'i') },
        { location: new RegExp(searchTerm, 'i') }
      ];
    }

    const COMPANY_SORT_MAP = {
      newest: { createdAt: -1, _id: -1 },
      oldest: { createdAt: 1, _id: 1 },
      name_asc: { companyName: 1, _id: -1 },
      name: { companyName: 1, _id: -1 },
      name_desc: { companyName: -1, _id: -1 }
    };
    const sortKey = typeof req.query.sort === 'string' && COMPANY_SORT_MAP[req.query.sort]
      ? req.query.sort
      : 'newest';

    let companyQuery = Company.find(query)
      .populate('recruiter', 'email recruiterProfile')
      .sort(COMPANY_SORT_MAP[sortKey])
      .skip(skip)
      .limit(limit);

    if (sortKey.startsWith('name')) {
      companyQuery = companyQuery.collation({ locale: 'en', strength: 2 });
    }

    const [total, companies] = await Promise.all([
      Company.countDocuments(query),
      companyQuery
    ]);

    return res.status(200).json({
      success: true,
      message: 'Companies retrieved successfully.',
      timestamp: new Date().toISOString(),
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1
      },
      data: companies
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get single company details
 * @route   GET /api/v1/companies/:id
 * @access  Public / Private
 */
export const getCompanyById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return errorResponse(res, 400, 'Invalid company ID format.');
    }

    const company = await Company.findById(req.params.id)
      .populate('recruiter', 'email recruiterProfile');

    if (!company) {
      return errorResponse(res, 404, 'Company not found.');
    }

    // Access control: Unverified companies can only be seen by owner or admin
    const isOwner = req.user && String(company.recruiter._id || company.recruiter) === String(req.user._id);
    const isAdmin = req.user && req.user.role === 'admin';

    if (company.verificationStatus !== 'verified' && !isOwner && !isAdmin) {
      return errorResponse(res, 403, 'Company profile is pending administrative verification.');
    }

    return successResponse(res, 200, 'Company retrieved successfully.', company);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update company details
 * @route   PUT /api/v1/companies/:id
 * @access  Private (Owner Recruiter or Admin)
 */
export const updateCompany = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return errorResponse(res, 400, 'Invalid company ID format.');
    }

    const company = await Company.findById(req.params.id);
    if (!company) {
      return errorResponse(res, 404, 'Company not found.');
    }

    // Ownership check: Recruiter can only modify their own company
    const isOwner = String(company.recruiter) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return errorResponse(res, 403, 'Forbidden: You are not authorized to update another recruiter’s company.');
    }

    // Explicit permitted field extraction (prevent mass assignment)
    const { companyName, description, website, industry, location, logo } = req.body;

    if (companyName !== undefined) {
      if (!companyName.trim()) {
        return errorResponse(res, 400, 'Company name cannot be empty.');
      }
      company.companyName = companyName.trim();
    }

    if (website !== undefined && website.trim()) {
      if (!isValidUrl(website.trim())) {
        return errorResponse(res, 400, 'Please provide a valid website URL.');
      }
      company.website = website.trim();
    }

    if (description !== undefined) company.description = String(description).trim();
    if (industry !== undefined) company.industry = String(industry).trim();
    if (location !== undefined) company.location = String(location).trim();
    if (logo !== undefined) company.logo = String(logo).trim();

    // Note: verificationStatus is strictly protected and cannot be changed here

    const updatedCompany = await company.save();

    return successResponse(res, 200, 'Company profile updated successfully.', updatedCompany);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Admin verifies or rejects a company profile
 * @route   PATCH /api/v1/companies/:id/verification
 * @access  Private (Admin only)
 */
export const verifyCompany = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return errorResponse(res, 400, 'Invalid company ID format.');
    }

    const { status, verificationStatus, rejectionReason } = req.body;
    const newStatus = status || verificationStatus;

    if (!['verified', 'rejected', 'pending'].includes(newStatus)) {
      return errorResponse(
        res, 
        400, 
        "Invalid status. Verification status must be 'verified', 'rejected', or 'pending'."
      );
    }

    const company = await Company.findById(req.params.id);
    if (!company) {
      return errorResponse(res, 404, 'Company not found.');
    }

    const previousStatus = company.verificationStatus;
    const previousReason = company.rejectionReason;

    company.verificationStatus = newStatus;
    if (newStatus === 'rejected') {
      company.rejectionReason = rejectionReason && String(rejectionReason).trim() 
        ? String(rejectionReason).trim() 
        : 'Company profile did not meet institutional partnership criteria.';
    } else if (newStatus === 'verified') {
      company.rejectionReason = '';
    }

    await company.save();

    // Sync recruiter profile status
    await User.findByIdAndUpdate(company.recruiter, {
      'recruiterProfile.verificationStatus': newStatus
    });

    if (
      previousStatus !== company.verificationStatus ||
      (newStatus === 'rejected' && previousReason !== company.rejectionReason)
    ) {
      await notifyCompanyVerificationDecision(company, req.user._id);
    }

    return successResponse(
      res, 
      200, 
      `Company '${company.companyName}' has been ${newStatus}.`, 
      company
    );
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get logged-in recruiter's company profile
 * @route   GET /api/v1/companies/me
 * @access  Private (Recruiter only)
 */
export const getMyCompany = async (req, res, next) => {
  try {
    const company = await Company.findOne({ recruiter: req.user._id })
      .populate('recruiter', 'email recruiterProfile');

    if (!company) {
      return successResponse(res, 200, 'No company registered yet.', null);
    }

    return successResponse(res, 200, 'Company profile retrieved successfully.', company);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Compute company-scoped recruitment analytics for authenticated recruiter
 * @route   GET /api/v1/companies/me/analytics
 * @access  Private (Recruiter only)
 */
export const getRecruiterDashboardAnalytics = async (req, res, next) => {
  try {
    const company = await Company.findOne({ recruiter: req.user._id })
      .populate('recruiter', 'email displayName recruiterProfile');

    if (!company) {
      return successResponse(res, 200, 'No company registered yet.', {
        hasCompany: false,
        company: null,
        driveCounts: {
          totalDrives: 0,
          pendingApprovalDrives: 0,
          approvedDrives: 0,
          approvedActiveDrives: 0,
          rejectedDrives: 0,
          draftDrives: 0,
          closedDrives: 0,
          completedDrives: 0
        },
        pipelineCounts: {
          totalApplicants: 0,
          applied: 0,
          under_review: 0,
          shortlisted: 0,
          selected: 0,
          rejected: 0,
          selectionRate: 0
        },
        driveStats: [],
        recentApplications: [],
        recentActivities: []
      });
    }

    const drives = await PlacementDrive.find({ company: company._id }).sort({ createdAt: -1 });
    const driveIds = drives.map((d) => d._id);

    const driveCounts = {
      totalDrives: drives.length,
      pendingApprovalDrives: drives.filter((d) => (d.approvalStatus || 'pending') === 'pending').length,
      approvedDrives: drives.filter((d) => d.approvalStatus === 'approved').length,
      approvedActiveDrives: drives.filter(
        (d) => d.approvalStatus === 'approved' && d.status === 'active'
      ).length,
      rejectedDrives: drives.filter((d) => d.approvalStatus === 'rejected').length,
      draftDrives: drives.filter((d) => d.status === 'draft').length,
      closedDrives: drives.filter((d) => d.status === 'closed').length,
      completedDrives: drives.filter((d) => d.status === 'completed').length
    };

    const [statusAgg, recentApplications] = await Promise.all([
      driveIds.length > 0
        ? Application.aggregate([
            { $match: { placementDrive: { $in: driveIds } } },
            {
              $group: {
                _id: { driveId: '$placementDrive', status: '$applicationStatus' },
                count: { $sum: 1 }
              }
            }
          ])
        : [],
      driveIds.length > 0
        ? Application.find({ placementDrive: { $in: driveIds } })
            .populate('student', 'email studentProfile')
            .populate('placementDrive', 'jobTitle package jobLocation status approvalStatus')
            .sort({ appliedAt: -1, createdAt: -1 })
            .limit(6)
        : []
    ]);

    const perDriveBreakdown = new Map();
    drives.forEach((d) => {
      perDriveBreakdown.set(String(d._id), {
        _id: d._id,
        jobTitle: d.jobTitle,
        package: d.package,
        status: d.status,
        approvalStatus: d.approvalStatus || 'pending',
        rejectionReason: d.rejectionReason || '',
        applicationDeadline: d.applicationDeadline,
        total: 0,
        applied: 0,
        underReview: 0,
        shortlisted: 0,
        selected: 0,
        rejected: 0,
        selectionRate: 0
      });
    });

    const pipelineCounts = {
      totalApplicants: 0,
      applied: 0,
      under_review: 0,
      shortlisted: 0,
      selected: 0,
      rejected: 0,
      selectionRate: 0
    };

    statusAgg.forEach((row) => {
      const driveIdStr = String(row._id.driveId);
      const status = row._id.status;
      const count = row.count || 0;

      pipelineCounts.totalApplicants += count;
      if (Object.prototype.hasOwnProperty.call(pipelineCounts, status)) {
        pipelineCounts[status] += count;
      }

      const dStats = perDriveBreakdown.get(driveIdStr);
      if (dStats) {
        dStats.total += count;
        if (status === 'applied') dStats.applied += count;
        else if (status === 'under_review') dStats.underReview += count;
        else if (status === 'shortlisted') dStats.shortlisted += count;
        else if (status === 'selected') dStats.selected += count;
        else if (status === 'rejected') dStats.rejected += count;
      }
    });

    pipelineCounts.selectionRate =
      pipelineCounts.totalApplicants > 0
        ? Number(((pipelineCounts.selected / pipelineCounts.totalApplicants) * 100).toFixed(1))
        : 0;

    const driveStats = Array.from(perDriveBreakdown.values()).map((d) => ({
      ...d,
      selectionRate: d.total > 0 ? Number(((d.selected / d.total) * 100).toFixed(1)) : 0
    }));

    // Build chronological recent activities from actual company drives and recent applications
    const activities = [];
    const seenActivityIds = new Set();
    const pushActivity = (item) => {
      if (!item?.id || seenActivityIds.has(item.id)) return;
      seenActivityIds.add(item.id);
      activities.push(item);
    };

    drives.slice(0, 6).forEach((drive) => {
      if (drive.createdAt) {
        pushActivity({
          id: `drive-created-${drive._id}`,
          type: 'drive_created',
          title: `Drive Created: ${drive.jobTitle}`,
          detail: `${drive.package} • ${drive.jobLocation}`,
          targetPath: `/recruiter/drives?driveId=${drive._id}`,
          timestamp: drive.createdAt
        });
      }
      if (drive.reviewedAt && (drive.approvalStatus === 'approved' || drive.approvalStatus === 'rejected')) {
        pushActivity({
          id: `drive-reviewed-${drive._id}`,
          type: drive.approvalStatus === 'approved' ? 'drive_approved' : 'drive_rejected',
          title: `Drive ${drive.approvalStatus === 'approved' ? 'Approved' : 'Rejected'} by TPO: ${drive.jobTitle}`,
          detail: drive.rejectionReason || `Drive is ${drive.status}`,
          targetPath: `/recruiter/drives?driveId=${drive._id}`,
          timestamp: drive.reviewedAt
        });
      }
    });

    recentApplications.forEach((app) => {
      const studentName = app.student?.studentProfile?.fullName || app.student?.email || 'Candidate';
      const jobTitle = app.placementDrive?.jobTitle || 'Drive';
      const driveId = app.placementDrive?._id || app.placementDrive;
      if (app.appliedAt || app.createdAt) {
        pushActivity({
          id: `app-applied-${app._id}`,
          type: 'application_submitted',
          title: `Application Received: ${studentName}`,
          detail: `Applied for ${jobTitle}`,
          targetPath: `/recruiter/applicants?driveId=${driveId}&applicationId=${app._id}`,
          timestamp: app.appliedAt || app.createdAt
        });
      }
      if (app.updatedAt && app.applicationStatus && app.applicationStatus !== 'applied') {
        pushActivity({
          id: `app-status-${app._id}`,
          type: 'status_updated',
          title: `${studentName} -> ${app.applicationStatus.replace('_', ' ').toUpperCase()}`,
          detail: jobTitle,
          targetPath: `/recruiter/applicants?driveId=${driveId}&applicationId=${app._id}`,
          timestamp: app.updatedAt
        });
      }
    });

    activities.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    return successResponse(res, 200, 'Recruiter dashboard analytics retrieved successfully.', {
      hasCompany: true,
      company,
      driveCounts,
      pipelineCounts,
      driveStats,
      recentApplications,
      recentActivities: activities.slice(0, 8)
    });
  } catch (error) {
    next(error);
  }
};

export default {
  createCompany,
  getCompanies,
  getCompanyById,
  getMyCompany,
  getRecruiterDashboardAnalytics,
  updateCompany,
  verifyCompany
};
