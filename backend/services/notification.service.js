import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { evaluateEligibility } from './eligibility.service.js';

/**
 * Create a single persistent notification with duplicate-retry protection.
 * If an unread notification with the same recipient + dedupeKey already exists,
 * returns the existing document instead of creating a duplicate.
 */
export const createNotification = async ({
  recipient,
  actor = null,
  type,
  title,
  message,
  relatedEntity = null,
  relatedEntityType = null,
  dedupeKey = undefined
}) => {
  if (!recipient || !type || !title || !message) {
    return null;
  }

  if (dedupeKey) {
    const existingUnread = await Notification.findOne({
      recipient,
      dedupeKey,
      isRead: false
    });
    if (existingUnread) {
      return existingUnread;
    }
  }

  try {
    return await Notification.create({
      recipient,
      actor,
      type,
      title: String(title).trim().slice(0, 160),
      message: String(message).trim().slice(0, 600),
      relatedEntity,
      relatedEntityType,
      dedupeKey: dedupeKey || undefined,
      isRead: false
    });
  } catch (error) {
    // Handle concurrent race on partial unique index gracefully
    if (error.code === 11000 && dedupeKey) {
      return await Notification.findOne({ recipient, dedupeKey, isRead: false });
    }
    throw error;
  }
};

/**
 * Broadcast notification to all active TPO/admin users.
 */
export const notifyAdmins = async ({
  actor = null,
  type,
  title,
  message,
  relatedEntity = null,
  relatedEntityType = null,
  dedupeKeyPrefix = ''
}) => {
  const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
  if (!admins.length) return [];

  const created = await Promise.all(
    admins.map((admin) =>
      createNotification({
        recipient: admin._id,
        actor,
        type,
        title,
        message,
        relatedEntity,
        relatedEntityType,
        dedupeKey: dedupeKeyPrefix ? `${dedupeKeyPrefix}:${admin._id}` : undefined
      }).catch(() => null)
    )
  );
  return created.filter(Boolean);
};

/**
 * Event: Recruiter submits company profile for TPO verification.
 */
export const notifyCompanySubmitted = async (company, actorId) => {
  if (!company) return [];
  return notifyAdmins({
    actor: actorId,
    type: 'company_submitted',
    title: `Company Verification Request: ${company.companyName}`,
    message: `${company.companyName} submitted its corporate profile for TPO verification review.`,
    relatedEntity: company._id,
    relatedEntityType: 'Company',
    dedupeKeyPrefix: `company_submitted:${company._id}`
  });
};

/**
 * Event: TPO approves or rejects a company profile.
 */
export const notifyCompanyVerificationDecision = async (company, actorId) => {
  if (!company || !company.recruiter) return null;
  if (!['verified', 'rejected'].includes(company.verificationStatus)) return null;

  const isVerified = company.verificationStatus === 'verified';
  const title = isVerified
    ? `Company Approved: ${company.companyName}`
    : `Company Verification Rejected: ${company.companyName}`;

  const message = isVerified
    ? `Your company profile for ${company.companyName} has been verified by the TPO. You can now submit placement drives for approval.`
    : `Your company verification for ${company.companyName} was rejected by the TPO.${company.rejectionReason ? ` Reason: ${company.rejectionReason}` : ''}`;

  return createNotification({
    recipient: company.recruiter._id || company.recruiter,
    actor: actorId,
    type: isVerified ? 'company_verified' : 'company_rejected',
    title,
    message,
    relatedEntity: company._id,
    relatedEntityType: 'Company',
    dedupeKey: `company_decision:${company._id}:${company.verificationStatus}:${company.rejectionReason || ''}`
  }).catch(() => null);
};

/**
 * Event: Recruiter submits a placement drive for TPO approval.
 */
export const notifyDriveSubmitted = async (drive, company, actorId) => {
  if (!drive) return [];
  const companyName = company?.companyName || 'Corporate Partner';
  const updatedStamp = drive.updatedAt ? new Date(drive.updatedAt).getTime() : '';

  const adminNotifications = await notifyAdmins({
    actor: actorId,
    type: 'drive_submitted',
    title: `Drive Approval Requested: ${drive.jobTitle}`,
    message: `${companyName} submitted the "${drive.jobTitle}" placement drive (${drive.package}) for TPO approval.`,
    relatedEntity: drive._id,
    relatedEntityType: 'PlacementDrive',
    dedupeKeyPrefix: `drive_submitted:${drive._id}:${updatedStamp}`
  });

  const recruiterId = company?.recruiter?._id || company?.recruiter || drive.createdBy;
  if (recruiterId) {
    await createNotification({
      recipient: recruiterId,
      actor: actorId,
      type: 'drive_submitted',
      title: `Submitted for TPO Review: ${drive.jobTitle}`,
      message: `Your "${drive.jobTitle}" placement drive (${drive.package}) has been submitted to the Training & Placement Office for approval.`,
      relatedEntity: drive._id,
      relatedEntityType: 'PlacementDrive',
      dedupeKey: `drive_submitted_recruiter:${drive._id}:${updatedStamp}`
    }).catch(() => null);
  }

  return adminNotifications;
};

/**
 * Event: TPO approves a placement drive -> notifies recruiter and eligible students.
 */
export const notifyDriveApproved = async (drive, company, actorId) => {
  if (!drive) return { recruiterNotification: null, studentNotifications: [] };
  const companyName = company?.companyName || 'Corporate Partner';
  const recruiterId = company?.recruiter?._id || company?.recruiter || drive.createdBy;

  const recruiterNotification = await createNotification({
    recipient: recruiterId,
    actor: actorId,
    type: 'drive_approved',
    title: `Placement Drive Approved: ${drive.jobTitle}`,
    message: `Your "${drive.jobTitle}" drive for ${companyName} has been approved by the TPO and is now ${drive.status}.`,
    relatedEntity: drive._id,
    relatedEntityType: 'PlacementDrive',
    dedupeKey: `drive_approved:${drive._id}`
  }).catch(() => null);

  let studentNotifications = [];
  if (drive.status === 'active') {
    const candidateStudents = await User.find({
      role: 'student',
      isActive: true,
      isEmailVerified: { $ne: false }
    }).select('_id studentProfile');

    const eligibleStudents = candidateStudents.filter(
      (student) => evaluateEligibility(student, drive).eligible
    );

    const createdList = await Promise.all(
      eligibleStudents.map((student) =>
        createNotification({
          recipient: student._id,
          actor: actorId,
          type: 'new_drive_eligible',
          title: `New Eligible Opening: ${drive.jobTitle}`,
          message: `${companyName} is hiring for ${drive.jobTitle} (${drive.package}) and you meet the eligibility criteria.`,
          relatedEntity: drive._id,
          relatedEntityType: 'PlacementDrive',
          dedupeKey: `new_drive_eligible:${drive._id}:${student._id}`
        }).catch(() => null)
      )
    );
    studentNotifications = createdList.filter(Boolean);
  }

  return { recruiterNotification, studentNotifications };
};

/**
 * Event: TPO rejects a placement drive -> notifies owning recruiter with reason.
 */
export const notifyDriveRejected = async (drive, company, actorId) => {
  if (!drive) return null;
  const companyName = company?.companyName || 'Corporate Partner';
  const recruiterId = company?.recruiter?._id || company?.recruiter || drive.createdBy;

  return createNotification({
    recipient: recruiterId,
    actor: actorId,
    type: 'drive_rejected',
    title: `Placement Drive Rejected: ${drive.jobTitle}`,
    message: `Your "${drive.jobTitle}" drive for ${companyName} was rejected by the TPO.${drive.rejectionReason ? ` Reason: ${drive.rejectionReason}` : ''}`,
    relatedEntity: drive._id,
    relatedEntityType: 'PlacementDrive',
    dedupeKey: `drive_rejected:${drive._id}:${drive.rejectionReason || ''}`
  }).catch(() => null);
};

/**
 * Event: Student submits application -> notifies owning recruiter.
 */
export const notifyApplicationSubmitted = async (application, drive, studentUser, company) => {
  if (!application || !drive) return null;
  const studentName = studentUser?.studentProfile?.fullName || studentUser?.email || 'A student';
  const studentId = studentUser?._id || application.student;
  const companyName = company?.companyName || 'Corporate Partner';

  const recruiterNotification = company?.recruiter
    ? await createNotification({
        recipient: company.recruiter._id || company.recruiter,
        actor: studentId,
        type: 'application_submitted',
        title: `New Applicant: ${studentName}`,
        message: `${studentName} applied for ${drive.jobTitle} at ${companyName}.`,
        relatedEntity: application._id,
        relatedEntityType: 'Application',
        dedupeKey: `application_submitted:${application._id}`
      }).catch(() => null)
    : null;

  if (studentId) {
    await createNotification({
      recipient: studentId,
      actor: studentId,
      type: 'application_submitted',
      title: `Application Submitted: ${drive.jobTitle}`,
      message: `Your application for ${drive.jobTitle} at ${companyName} (${drive.package || 'Competitive CTC'}) has been submitted.`,
      relatedEntity: application._id,
      relatedEntityType: 'Application',
      dedupeKey: `application_submitted_student:${application._id}`
    }).catch(() => null);
  }

  return recruiterNotification;
};

/**
 * Event: Recruiter or TPO updates application status -> notifies student.
 */
export const notifyApplicationStatusUpdated = async (application, drive, company, actorId) => {
  if (!application || !application.student) return null;
  const jobTitle = drive?.jobTitle || 'Placement Drive';
  const companyName = company?.companyName ? ` at ${company.companyName}` : '';
  const statusLabels = {
    applied: 'Applied',
    under_review: 'Under Review',
    shortlisted: 'Shortlisted',
    selected: 'Selected',
    rejected: 'Not Selected'
  };
  const label = statusLabels[application.applicationStatus] || application.applicationStatus;

  return createNotification({
    recipient: application.student._id || application.student,
    actor: actorId,
    type: 'application_status_updated',
    title: `Application ${label}: ${jobTitle}`,
    message: `Your application status for ${jobTitle}${companyName} was updated to ${label}.${application.remarks ? ` Remarks: ${application.remarks}` : ''}`,
    relatedEntity: application._id,
    relatedEntityType: 'Application',
    dedupeKey: `app_status:${application._id}:${application.applicationStatus}:${application.remarks || ''}`
  }).catch(() => null);
};

export default {
  createNotification,
  notifyAdmins,
  notifyCompanySubmitted,
  notifyCompanyVerificationDecision,
  notifyDriveSubmitted,
  notifyDriveApproved,
  notifyDriveRejected,
  notifyApplicationSubmitted,
  notifyApplicationStatusUpdated
};
