import fs from 'fs';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Company from '../models/Company.js';
import PlacementDrive from '../models/PlacementDrive.js';
import Application from '../models/Application.js';
import { errorResponse, successResponse } from '../utils/apiResponse.js';
import { INTERNAL_RESUME_PATH_REGEX, buildInternalResumePath } from '../utils/sanitize.js';
import { ensureCandidateResumePdf } from '../services/resumeGenerator.service.js';
import { getActiveDatabaseName } from '../config/dbContext.js';

/**
 * @desc    View or download a candidate's generated PDF resume
 * @route   GET /api/v1/resumes/student/:studentId
 * @access  Private (Student own | Verified Company Recruiter w/ applicant | Admin/TPO)
 */
export const getStudentResumePdf = async (req, res, next) => {
  try {
    const { studentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      return errorResponse(res, 400, 'Invalid candidate identifier.');
    }

    const student = await User.findById(studentId).select('-password');
    if (!student || student.role !== 'student') {
      return errorResponse(res, 404, 'Candidate resume record not found.');
    }

    const requesterRole = req.user?.role;
    const requesterId = String(req.user?._id || '');
    const targetStudentId = String(student._id);

    if (requesterRole === 'admin') {
      // TPO/Admin authorized for institutional oversight
    } else if (requesterRole === 'student') {
      if (requesterId !== targetStudentId) {
        return errorResponse(res, 403, 'You are not authorized to access another student\'s resume.');
      }
    } else if (requesterRole === 'recruiter') {
      const company = await Company.findOne({ recruiter: req.user._id }).select('_id verificationStatus');
      if (!company || company.verificationStatus !== 'verified') {
        return errorResponse(
          res,
          403,
          'Only recruiters from verified companies can access candidate resumes.'
        );
      }

      const companyDrives = await PlacementDrive.find({ company: company._id }).select('_id');
      const driveIds = companyDrives.map((d) => d._id);

      const hasApplied = driveIds.length > 0
        ? await Application.exists({
            student: student._id,
            placementDrive: { $in: driveIds }
          })
        : null;

      if (!hasApplied) {
        return errorResponse(
          res,
          403,
          'Access denied: candidate has not applied to your company\'s placement drives.'
        );
      }
    } else {
      return errorResponse(res, 403, 'Not authorized to access candidate resumes.');
    }

    const storedResumeUrl = String(student.studentProfile?.resumeUrl || '').trim();
    const internalMatch = storedResumeUrl.match(INTERNAL_RESUME_PATH_REGEX);
    if (!internalMatch || internalMatch[1].toLowerCase() !== targetStudentId.toLowerCase()) {
      return errorResponse(res, 404, 'No generated PlaceTrack PDF resume exists for this candidate.');
    }

    const { filePath, downloadFilename } = await ensureCandidateResumePdf(student, {
      dbName: getActiveDatabaseName()
    });

    const pdfBuffer = await fs.promises.readFile(filePath);
    const isDownload = String(req.query.download || '').toLowerCase() === 'true';
    const disposition = isDownload ? 'attachment' : 'inline';

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${disposition}; filename="${downloadFilename}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Length', String(pdfBuffer.length));

    return res.status(200).send(pdfBuffer);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Generate or regenerate the logged-in student's ATS PDF resume from their profile
 * @route   POST /api/v1/students/me/resume/generate
 * @access  Private (Student only)
 */
export const generateMyResume = async (req, res, next) => {
  try {
    const student = await User.findById(req.user._id);
    if (!student || student.role !== 'student') {
      return errorResponse(res, 404, 'Student account not found.');
    }

    if (!student.studentProfile) {
      student.studentProfile = {};
    }

    const { downloadFilename } = await ensureCandidateResumePdf(student, {
      dbName: getActiveDatabaseName(),
      force: true
    });

    const internalPath = buildInternalResumePath(student._id);
    student.studentProfile.resumeUrl = internalPath;
    await student.save();

    return successResponse(res, 200, 'ATS resume generated successfully from your profile.', {
      resumeUrl: internalPath,
      downloadFilename,
      generatedAt: new Date().toISOString()
    });
  } catch (error) {
    next(error);
  }
};

export default {
  getStudentResumePdf,
  generateMyResume
};
