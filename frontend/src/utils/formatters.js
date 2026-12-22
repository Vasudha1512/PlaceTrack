/**
 * Utility functions for PlaceTrack Portals
 */

/**
 * Calculates student profile completion percentage based on filled fields
 * @param {Object} studentProfile
 * @param {string} email
 * @returns {number} Percentage (0-100)
 */
export const calculateProfileCompletion = (studentProfile = {}, email = '') => {
  const fields = [
    Boolean(studentProfile.fullName),
    Boolean(studentProfile.rollNumber),
    Boolean(studentProfile.department),
    Boolean(studentProfile.graduationYear),
    Boolean(studentProfile.CGPA && studentProfile.CGPA > 0),
    Boolean(Array.isArray(studentProfile.skills) && studentProfile.skills.length > 0),
    Boolean(studentProfile.resumeUrl),
    Boolean(studentProfile.phoneNumber),
    Boolean(email)
  ];

  const completed = fields.filter(Boolean).length;
  return Math.round((completed / fields.length) * 100);
};

/**
 * Format date for UI display
 * @param {string|Date} date
 * @returns {string} Formatted date string
 */
export const formatDate = (date) => {
  if (!date) return 'N/A';
  const parsed = new Date(date);
  if (isNaN(parsed.getTime())) return 'N/A';
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

/**
 * Format a placement drive's scheduled date without timezone day shifts.
 * @param {string|Date} date
 * @returns {string} Formatted scheduled date or "Not scheduled"
 */
export const formatScheduledDriveDate = (date) => {
  if (!date) return 'Not scheduled';
  const parsed = new Date(date);
  if (isNaN(parsed.getTime())) return 'Not scheduled';
  return parsed.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

/**
 * Format exact date and time for detailed notification/activity inspection
 * @param {string|Date} date
 * @returns {string}
 */
export const formatExactDateTime = (date) => {
  if (!date) return 'N/A';
  const parsed = new Date(date);
  if (isNaN(parsed.getTime())) return 'N/A';
  return parsed.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
};

/**
 * Format relative timestamp (e.g., "Just now", "12m ago", "3h ago", "2d ago")
 * @param {string|Date} date
 * @returns {string}
 */
export const formatRelativeTime = (date) => {
  if (!date) return 'N/A';
  const parsed = new Date(date);
  if (isNaN(parsed.getTime())) return 'N/A';

  const diffSeconds = Math.max(0, Math.floor((Date.now() - parsed.getTime()) / 1000));
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(parsed);
};

const APPLICATION_STATUS_LABELS = {
  applied: 'Applied',
  under_review: 'Under Review',
  shortlisted: 'Shortlisted',
  selected: 'Selected',
  rejected: 'Rejected'
};

/**
 * Format an application status enum value into a human-readable label.
 * @param {string} status
 * @returns {string}
 */
export const formatApplicationStatus = (status) => {
  if (!status) return 'Applied';
  return APPLICATION_STATUS_LABELS[status] || String(status).replace(/_/g, ' ');
};

/**
 * Validate and return a safe external HTTP/HTTPS website URL, or null when missing/invalid.
 * Prevents whitespace-only, non-HTTP(S), or relative strings from rendering broken anchors.
 * @param {string} rawUrl
 * @returns {string|null}
 */
export const getSafeWebsiteUrl = (rawUrl) => {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')) {
      return null;
    }
    return trimmed;
  } catch {
    return null;
  }
};
