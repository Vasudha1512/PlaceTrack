/**
 * Input Sanitization & Validation Helpers
 */

/**
 * Escape special Regular Expression characters to prevent ReDoS and regex injection
 * @param {string} value
 * @returns {string}
 */
export const escapeRegex = (value) => {
  if (typeof value !== 'string') return '';
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

export const INTERNAL_RESUME_PATH_REGEX = /^\/api\/v1\/resumes\/student\/([a-f0-9]{24})$/i;

/**
 * Build canonical internal resume API path for a student
 * @param {string} studentId
 * @returns {string}
 */
export const buildInternalResumePath = (studentId) => `/api/v1/resumes/student/${String(studentId)}`;

/**
 * Validate resume URL (allows http/https external URLs or controlled internal PlaceTrack resume paths)
 * @param {string} url
 * @param {string} [expectedStudentId] - When supplied for student self-edits, internal paths must target own student ID
 * @returns {boolean}
 */
export const isValidResumeUrl = (url, expectedStudentId) => {
  if (!url) return true;
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return true;

  const internalMatch = trimmed.match(INTERNAL_RESUME_PATH_REGEX);
  if (internalMatch) {
    if (expectedStudentId && internalMatch[1].toLowerCase() !== String(expectedStudentId).toLowerCase()) {
      return false;
    }
    return true;
  }

  return isValidHttpUrl(trimmed);
};

/**
 * Validate HTTP/HTTPS URL safely
 * @param {string} url
 * @returns {boolean}
 */
export const isValidHttpUrl = (url) => {
  if (!url) return true;
  if (typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

/**
 * Validate password complexity and bcrypt bounds (8-72 chars, upper + lower + digit)
 * @param {string} password
 * @returns {{ valid: boolean, message?: string }}
 */
export const validatePasswordStrength = (password) => {
  if (typeof password !== 'string') {
    return { valid: false, message: 'Password must be a valid string.' };
  }
  if (password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters long.' };
  }
  if (Buffer.byteLength(password, 'utf8') > 72) {
    return { valid: false, message: 'Password must not exceed 72 bytes.' };
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      valid: false,
      message: 'Password must include at least one uppercase letter, one lowercase letter, and one number.'
    };
  }
  return { valid: true };
};

export default {
  escapeRegex,
  isValidHttpUrl,
  isValidResumeUrl,
  buildInternalResumePath,
  INTERNAL_RESUME_PATH_REGEX,
  validatePasswordStrength
};
