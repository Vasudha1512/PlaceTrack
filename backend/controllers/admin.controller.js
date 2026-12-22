import mongoose from 'mongoose';
import User from '../models/User.js';
import Company from '../models/Company.js';
import PlacementDrive from '../models/PlacementDrive.js';
import Application from '../models/Application.js';
import { successResponse, errorResponse } from '../utils/apiResponse.js';
import { escapeRegex } from '../utils/sanitize.js';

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
 * @desc    Get aggregate TPO dashboard statistics
 * @route   GET /api/v1/admin/dashboard
 * @access  Private (Admin only)
 */
export const getDashboardAnalytics = async (req, res, next) => {
  try {
    // 1. Parallel collection counts
    const [
      totalStudents,
      activeStudents,
      inactiveStudents,
      totalRecruiters,
      totalCompanies,
      verifiedCompanies,
      pendingCompanies,
      rejectedCompanies,
      totalDrives,
      activeDrives,
      pendingApprovalDrives,
      approvedDrives,
      rejectedDrives,
      totalApplications,
      totalApplied,
      totalUnderReview,
      totalShortlisted,
      totalSelected,
      totalRejected,
      distinctPlacedStudents
    ] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'student', isActive: true }),
      User.countDocuments({ role: 'student', isActive: { $ne: true } }),
      User.countDocuments({ role: 'recruiter' }),
      Company.countDocuments(),
      Company.countDocuments({ verificationStatus: 'verified' }),
      Company.countDocuments({ verificationStatus: 'pending' }),
      Company.countDocuments({ verificationStatus: 'rejected' }),
      PlacementDrive.countDocuments(),
      PlacementDrive.countDocuments({ status: 'active', approvalStatus: 'approved' }),
      PlacementDrive.countDocuments({ approvalStatus: 'pending' }),
      PlacementDrive.countDocuments({ approvalStatus: 'approved' }),
      PlacementDrive.countDocuments({ approvalStatus: 'rejected' }),
      Application.countDocuments(),
      Application.countDocuments({ applicationStatus: 'applied' }),
      Application.countDocuments({ applicationStatus: 'under_review' }),
      Application.countDocuments({ applicationStatus: 'shortlisted' }),
      Application.countDocuments({ applicationStatus: 'selected' }),
      Application.countDocuments({ applicationStatus: 'rejected' }),
      Application.distinct('student', { applicationStatus: 'selected' })
    ]);

    // Unique students placed calculation (prevents multiple offer duplication)
    const uniqueSelectedStudents = distinctPlacedStudents.length;
    const placementRate = totalStudents > 0 
      ? Number(((uniqueSelectedStudents / totalStudents) * 100).toFixed(1)) 
      : 0;

    // 2. Department-wise student distribution
    const deptStudentAgg = await User.aggregate([
      { $match: { role: 'student' } },
      {
        $group: {
          _id: { $ifNull: ['$studentProfile.department', 'Other'] },
          count: { $sum: 1 }
        }
      }
    ]);

    // 3. Department-wise placed student distribution (distinct students)
    const deptPlacedAgg = await Application.aggregate([
      { $match: { applicationStatus: 'selected' } },
      {
        $group: {
          _id: '$student'
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'studentDoc'
        }
      },
      { $unwind: '$studentDoc' },
      {
        $group: {
          _id: { $ifNull: ['$studentDoc.studentProfile.department', 'Other'] },
          placedCount: { $sum: 1 }
        }
      }
    ]);

    const studentMap = {};
    deptStudentAgg.forEach(item => {
      studentMap[item._id] = item.count;
    });

    const placedMap = {};
    deptPlacedAgg.forEach(item => {
      placedMap[item._id] = item.placedCount;
    });

    // Merge into standard departments
    const departmentStats = STANDARD_DEPARTMENTS.map(dept => {
      const students = studentMap[dept] || 0;
      const placed = placedMap[dept] || 0;
      const rate = students > 0 ? Number(((placed / students) * 100).toFixed(1)) : 0;
      return {
        department: dept,
        totalStudents: students,
        placedStudents: placed,
        placementRate: rate
      };
    });

    // 4. Recent activity snapshots & company/drive recruitment aggregations
    const [
      recentDrives,
      recentApplications,
      recentStudents,
      pendingCompanyRequests,
      pendingDriveRequests,
      allCompanies,
      allDrives,
      driveAppAgg
    ] = await Promise.all([
      PlacementDrive.find()
        .populate('company', 'companyName logo location industry verificationStatus')
        .sort({ createdAt: -1 })
        .limit(5),
      Application.find()
        .populate('student', 'email studentProfile')
        .populate({
          path: 'placementDrive',
          select: 'jobTitle package jobLocation status company',
          populate: { path: 'company', select: 'companyName logo' }
        })
        .sort({ appliedAt: -1 })
        .limit(5),
      User.find({ role: 'student' })
        .select('-password')
        .sort({ createdAt: -1 })
        .limit(5),
      Company.find({ verificationStatus: 'pending' })
        .populate('recruiter', 'email recruiterProfile')
        .sort({ createdAt: -1 })
        .limit(5),
      PlacementDrive.find({ approvalStatus: 'pending' })
        .populate('company', 'companyName verificationStatus')
        .populate('createdBy', 'email displayName')
        .sort({ createdAt: -1 })
        .limit(5),
      Company.find().select('companyName verificationStatus industry location').sort({ companyName: 1 }),
      PlacementDrive.find()
        .populate('company', 'companyName')
        .select('jobTitle company status approvalStatus package applicationDeadline createdAt')
        .sort({ createdAt: -1 }),
      Application.aggregate([
        {
          $group: {
            _id: { driveId: '$placementDrive', status: '$applicationStatus' },
            count: { $sum: 1 }
          }
        }
      ])
    ]);

    const driveMetricsMap = new Map();
    allDrives.forEach((d) => {
      driveMetricsMap.set(String(d._id), {
        driveId: d._id,
        jobTitle: d.jobTitle,
        companyId: d.company?._id || null,
        companyName: d.company?.companyName || 'Corporate Partner',
        status: d.status,
        approvalStatus: d.approvalStatus || 'pending',
        package: d.package,
        totalApplications: 0,
        appliedCount: 0,
        underReviewCount: 0,
        shortlistedCount: 0,
        selectedCount: 0,
        rejectedCount: 0
      });
    });

    driveAppAgg.forEach((row) => {
      const m = driveMetricsMap.get(String(row._id.driveId));
      if (!m) return;
      const c = row.count || 0;
      m.totalApplications += c;
      if (row._id.status === 'applied') m.appliedCount += c;
      else if (row._id.status === 'under_review') m.underReviewCount += c;
      else if (row._id.status === 'shortlisted') m.shortlistedCount += c;
      else if (row._id.status === 'selected') m.selectedCount += c;
      else if (row._id.status === 'rejected') m.rejectedCount += c;
    });

    const driveActivityStats = Array.from(driveMetricsMap.values());

    const companyRecruitmentStats = allCompanies.map((c) => {
      const compDrives = driveActivityStats.filter(
        (d) => String(d.companyId) === String(c._id)
      );
      return {
        companyId: c._id,
        companyName: c.companyName,
        verificationStatus: c.verificationStatus,
        industry: c.industry || 'Unspecified',
        drivesCount: compDrives.length,
        approvedDrivesCount: compDrives.filter((d) => d.approvalStatus === 'approved').length,
        pendingDrivesCount: compDrives.filter((d) => d.approvalStatus === 'pending').length,
        rejectedDrivesCount: compDrives.filter((d) => d.approvalStatus === 'rejected').length,
        totalApplications: compDrives.reduce((sum, d) => sum + d.totalApplications, 0),
        selectedCount: compDrives.reduce((sum, d) => sum + d.selectedCount, 0)
      };
    });

    const recentActivity = [];
    const seenAdminEvents = new Set();
    const pushAdminEvent = (ev) => {
      if (!ev?.id || seenAdminEvents.has(ev.id)) return;
      seenAdminEvents.add(ev.id);
      recentActivity.push(ev);
    };

    recentDrives.forEach((d) => {
      pushAdminEvent({
        id: `adm-drv-${d._id}`,
        type: 'drive',
        title: `${d.jobTitle} (${d.company?.companyName || 'Partner'})`,
        detail: `${d.package} • Approval: ${(d.approvalStatus || 'pending').toUpperCase()}`,
        targetPath: `/admin/drives?driveId=${d._id}`,
        timestamp: d.reviewedAt || d.createdAt
      });
    });
    pendingCompanyRequests.forEach((c) => {
      pushAdminEvent({
        id: `adm-co-pend-${c._id}`,
        type: 'company',
        title: `Verification Pending: ${c.companyName}`,
        detail: c.industry || 'Corporate Partner Request',
        targetPath: '/admin/companies?status=pending',
        timestamp: c.createdAt
      });
    });
    recentApplications.forEach((a) => {
      const sName = a.student?.studentProfile?.fullName || a.student?.email || 'Student';
      const role = a.placementDrive?.jobTitle || 'Drive';
      pushAdminEvent({
        id: `adm-app-${a._id}`,
        type: 'application',
        title: `${sName} — ${a.applicationStatus.replace('_', ' ').toUpperCase()}`,
        detail: `${role} • ${a.placementDrive?.company?.companyName || 'Partner'}`,
        targetPath: `/admin/applications?applicationId=${a._id}`,
        timestamp: a.updatedAt || a.appliedAt || a.createdAt
      });
    });
    recentActivity.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    return successResponse(res, 200, 'TPO dashboard analytics retrieved successfully.', {
      counts: {
        totalStudents,
        activeStudents,
        inactiveStudents,
        totalRecruiters,
        totalCompanies,
        verifiedCompanies,
        pendingCompanies,
        rejectedCompanies,
        totalDrives,
        activeDrives,
        pendingApprovalDrives,
        approvedDrives,
        rejectedDrives,
        totalApplications,
        totalApplied,
        totalUnderReview,
        totalShortlisted,
        totalSelected,
        totalRejected,
        uniqueSelectedStudents,
        placementRate
      },
      departmentStats,
      companyRecruitmentStats,
      driveActivityStats,
      recentDrives,
      recentApplications,
      recentStudents,
      pendingCompanyRequests,
      pendingDriveRequests,
      recentActivity: recentActivity.slice(0, 8)
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get detailed analytical reports (departments, companies, drives, graduation years)
 * @route   GET /api/v1/admin/reports
 * @access  Private (Admin only)
 */
export const getReportsAnalytics = async (req, res, next) => {
  try {
    // 1. Department-wise Analytics
    const [deptStudentAgg, deptPlacedAgg] = await Promise.all([
      User.aggregate([
        { $match: { role: 'student' } },
        {
          $group: {
            _id: { $ifNull: ['$studentProfile.department', 'Other'] },
            count: { $sum: 1 }
          }
        }
      ]),
      Application.aggregate([
        { $match: { applicationStatus: 'selected' } },
        { $group: { _id: '$student' } },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'studentDoc'
          }
        },
        { $unwind: '$studentDoc' },
        {
          $group: {
            _id: { $ifNull: ['$studentDoc.studentProfile.department', 'Other'] },
            placedCount: { $sum: 1 }
          }
        }
      ])
    ]);

    const studentMap = {};
    deptStudentAgg.forEach(item => {
      studentMap[item._id] = item.count;
    });

    const placedMap = {};
    deptPlacedAgg.forEach(item => {
      placedMap[item._id] = item.placedCount;
    });

    const departmentReport = STANDARD_DEPARTMENTS.map(dept => {
      const students = studentMap[dept] || 0;
      const placed = placedMap[dept] || 0;
      const rate = students > 0 ? Number(((placed / students) * 100).toFixed(1)) : 0;
      return {
        department: dept,
        totalStudents: students,
        placedStudents: placed,
        placementRate: rate
      };
    });

    // 2. Company-wise Analytics
    const companies = await Company.find()
      .populate('recruiter', 'email recruiterProfile')
      .sort({ companyName: 1 });

    const companyReport = await Promise.all(
      companies.map(async (company) => {
        const drives = await PlacementDrive.find({ company: company._id }).select('_id');
        const driveIds = drives.map(d => d._id);

        let totalApps = 0;
        let totalSelected = 0;

        if (driveIds.length > 0) {
          totalApps = await Application.countDocuments({ placementDrive: { $in: driveIds } });
          totalSelected = await Application.countDocuments({ 
            placementDrive: { $in: driveIds },
            applicationStatus: 'selected'
          });
        }

        return {
          companyId: company._id,
          companyName: company.companyName,
          industry: company.industry || 'Unspecified',
          location: company.location || 'Unspecified',
          verificationStatus: company.verificationStatus,
          totalDrives: drives.length,
          totalApplications: totalApps,
          selectedCandidates: totalSelected
        };
      })
    );

    // 3. Drive-wise Analytics
    const drives = await PlacementDrive.find()
      .populate('company', 'companyName')
      .sort({ createdAt: -1 });

    const driveReport = await Promise.all(
      drives.map(async (drive) => {
        const [totalApps, shortlisted, selected] = await Promise.all([
          Application.countDocuments({ placementDrive: drive._id }),
          Application.countDocuments({ placementDrive: drive._id, applicationStatus: 'shortlisted' }),
          Application.countDocuments({ placementDrive: drive._id, applicationStatus: 'selected' })
        ]);

        return {
          driveId: drive._id,
          jobTitle: drive.jobTitle,
          companyName: drive.company?.companyName || 'Unknown',
          status: drive.status,
          package: drive.package,
          jobLocation: drive.jobLocation,
          deadline: drive.applicationDeadline,
          totalApplications: totalApps,
          shortlistedCount: shortlisted,
          selectedCount: selected
        };
      })
    );

    // 4. Graduation-Year-wise Analytics
    const yearStudentAgg = await User.aggregate([
      { $match: { role: 'student' } },
      {
        $group: {
          _id: { $ifNull: ['$studentProfile.graduationYear', new Date().getFullYear()] },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    const yearPlacedAgg = await Application.aggregate([
      { $match: { applicationStatus: 'selected' } },
      { $group: { _id: '$student' } },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'studentDoc'
        }
      },
      { $unwind: '$studentDoc' },
      {
        $group: {
          _id: { $ifNull: ['$studentDoc.studentProfile.graduationYear', new Date().getFullYear()] },
          placedCount: { $sum: 1 }
        }
      }
    ]);

    const yearPlacedMap = {};
    yearPlacedAgg.forEach(item => {
      yearPlacedMap[item._id] = item.placedCount;
    });

    const graduationYearReport = yearStudentAgg.map(item => {
      const year = item._id;
      const count = item.count;
      const placed = yearPlacedMap[year] || 0;
      const rate = count > 0 ? Number(((placed / count) * 100).toFixed(1)) : 0;
      return {
        graduationYear: year,
        totalStudents: count,
        placedStudents: placed,
        placementRate: rate
      };
    });

    return successResponse(res, 200, 'TPO reports analytics retrieved successfully.', {
      departmentReport,
      companyReport,
      driveReport,
      graduationYearReport
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get institution-wide applications monitoring with search and filters
 * @route   GET /api/v1/admin/applications
 * @access  Private (Admin only)
 */
export const getInstitutionApplications = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 15));
    const skip = (page - 1) * limit;

    const andConditions = [];

    // 1. Status Filter
    if (
      req.query.status &&
      ['applied', 'under_review', 'shortlisted', 'selected', 'rejected'].includes(req.query.status)
    ) {
      andConditions.push({ applicationStatus: req.query.status });
    }

    // 2. Drive Filter
    if (req.query.drive && mongoose.Types.ObjectId.isValid(req.query.drive)) {
      andConditions.push({ placementDrive: req.query.drive });
    }

    // 3. Company Filter
    if (req.query.company && mongoose.Types.ObjectId.isValid(req.query.company)) {
      const companyDriveIds = await PlacementDrive.find({ company: req.query.company }).distinct('_id');
      andConditions.push({ placementDrive: { $in: companyDriveIds } });
    }

    // 4. Student Department or Batch filter
    if (req.query.department || req.query.graduationYear) {
      const studentQuery = { role: 'student' };
      if (req.query.department && STANDARD_DEPARTMENTS.includes(req.query.department)) {
        studentQuery['studentProfile.department'] = req.query.department;
      }
      if (req.query.graduationYear) {
        const yearNum = Number(req.query.graduationYear);
        if (!Number.isNaN(yearNum)) {
          studentQuery['studentProfile.graduationYear'] = yearNum;
        }
      }
      const studentIds = await User.find(studentQuery).distinct('_id');
      andConditions.push({ student: { $in: studentIds } });
    }

    // 5. Search query (student name, roll number, email, job title, or company name)
    if (req.query.search && typeof req.query.search === 'string' && req.query.search.trim()) {
      const term = escapeRegex(req.query.search.trim());
      const termRegex = new RegExp(term, 'i');

      const [matchingStudentIds, matchingCompanyIds] = await Promise.all([
        User.find({
          role: 'student',
          $or: [
            { email: termRegex },
            { 'studentProfile.fullName': termRegex },
            { 'studentProfile.rollNumber': termRegex }
          ]
        }).distinct('_id'),
        Company.find({ companyName: termRegex }).distinct('_id')
      ]);

      const matchingDriveIds = await PlacementDrive.find({
        $or: [
          { jobTitle: termRegex },
          { company: { $in: matchingCompanyIds } }
        ]
      }).distinct('_id');

      andConditions.push({
        $or: [
          { student: { $in: matchingStudentIds } },
          { placementDrive: { $in: matchingDriveIds } }
        ]
      });
    }

    const query = andConditions.length > 0 ? { $and: andConditions } : {};
    const sortSpec = req.query.sort === 'oldest'
      ? { appliedAt: 1, _id: 1 }
      : { appliedAt: -1, _id: -1 };

    const [applications, total] = await Promise.all([
      Application.find(query)
        .populate('student', '-password')
        .populate({
          path: 'placementDrive',
          populate: {
            path: 'company',
            select: 'companyName logo location industry'
          }
        })
        .sort(sortSpec)
        .skip(skip)
        .limit(limit),
      Application.countDocuments(query)
    ]);

    const pages = Math.ceil(total / limit) || 1;

    return res.status(200).json({
      success: true,
      message: 'Institution-wide applications retrieved successfully.',
      count: applications.length,
      pagination: {
        total,
        page,
        limit,
        pages
      },
      data: applications,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Toggle user account activation status
 * @route   PATCH /api/v1/admin/users/:id/status
 * @access  Private (Admin only)
 */
export const updateUserStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, 400, 'Invalid user ID format.');
    }

    if (isActive === undefined || typeof isActive !== 'boolean') {
      return errorResponse(res, 400, "Please provide 'isActive' as a boolean (true or false).");
    }

    // Guard against self-deactivation
    if (req.user._id.toString() === id.toString()) {
      return errorResponse(
        res,
        400,
        'Security Violation: Administrators are prohibited from deactivating their own administrative account.'
      );
    }

    const user = await User.findById(id).select('-password');
    if (!user) {
      return errorResponse(res, 404, 'User account not found.');
    }

    // Enforce role scope: Only student accounts can be managed via this endpoint
    if (user.role !== 'student') {
      return errorResponse(
        res,
        403,
        `Permission Denied: Account status modification via this endpoint is strictly restricted to student accounts. Target user has role '${user.role}'.`
      );
    }

    // Explicitly update only isActive (prevents role, email or credential tampering)
    user.isActive = isActive;
    await user.save();

    return successResponse(
      res,
      200,
      `Student account '${user.email}' has been ${isActive ? 'activated' : 'deactivated'} successfully.`,
      user
    );
  } catch (error) {
    next(error);
  }
};

export default {
  getDashboardAnalytics,
  getReportsAnalytics,
  getInstitutionApplications,
  updateUserStatus
};

