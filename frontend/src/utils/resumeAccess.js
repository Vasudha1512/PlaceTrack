import api from '../services/api';

const INTERNAL_RESUME_PATH_REGEX = /\/api\/v1\/resumes\/student\/([a-f0-9]{24})(?:\?.*)?$/i;

/**
 * Determine whether a resume URL points to PlaceTrack's authenticated internal PDF endpoint
 * @param {string} resumeUrl
 * @returns {boolean}
 */
export const isProtectedResumeUrl = (resumeUrl) => {
  if (!resumeUrl || typeof resumeUrl !== 'string') return false;
  return INTERNAL_RESUME_PATH_REGEX.test(resumeUrl.trim());
};

/**
 * Validate external HTTP/HTTPS URL or controlled internal PlaceTrack resume path
 * @param {string} resumeUrl
 * @returns {boolean}
 */
export const isValidResumeInput = (resumeUrl) => {
  if (!resumeUrl || typeof resumeUrl !== 'string') return false;
  const trimmed = resumeUrl.trim();
  if (!trimmed) return false;
  if (isProtectedResumeUrl(trimmed) && trimmed.startsWith('/api/v1/resumes/student/')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

/**
 * Map a protected internal resume URL to a relative path compatible with the Axios client baseURL
 * @param {string} resumeUrl
 * @returns {string}
 */
const toApiEndpoint = (resumeUrl) => {
  const match = String(resumeUrl || '').trim().match(INTERNAL_RESUME_PATH_REGEX);
  if (!match) return '';
  return `/v1/resumes/student/${match[1]}`;
};

/**
 * Extract download filename cleanly from Content-Disposition header
 * @param {string} [headerValue]
 * @param {string} fallback
 * @returns {string}
 */
const extractFilename = (headerValue, fallback) => {
  if (typeof headerValue === 'string') {
    const match = headerValue.match(/filename="?([^";\r\n]+)"?/i);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return fallback;
};

/**
 * Extract readable error message even when Axios responseType:'blob' receives JSON errors
 * @param {any} err
 * @returns {Promise<string>}
 */
const resolveBlobRequestError = async (err) => {
  const status = err?.response?.status;
  const data = err?.response?.data;

  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const parsed = JSON.parse(text);
      if (parsed?.message) return parsed.message;
    } catch {
      // Ignore parse failure and fall back to status-based guidance
    }
  } else if (data?.message) {
    return data.message;
  }

  if (status === 401) return 'Your session has expired. Please log in again to access this resume.';
  if (status === 403) return 'You do not have permission to access this candidate resume.';
  if (status === 404) return 'Candidate resume PDF was not found.';
  return err?.message || 'Unable to load candidate resume.';
};

/**
 * View or download a candidate resume safely using authenticated Axios blobs for internal PDFs
 * and standard navigation for external HTTP/HTTPS URLs.
 *
 * @param {string} resumeUrl
 * @param {Object} [options]
 * @param {boolean} [options.download=false]
 * @param {string} [options.fallbackFilename='Candidate_Resume.pdf']
 * @returns {Promise<{ mode: 'internal' | 'external' }>}
 */
export const accessCandidateResume = async (
  resumeUrl,
  { download = false, fallbackFilename = 'Candidate_Resume.pdf' } = {}
) => {
  const trimmed = String(resumeUrl || '').trim();
  if (!trimmed) {
    throw new Error('No resume is currently available for this candidate.');
  }

  if (!isProtectedResumeUrl(trimmed)) {
    if (download) {
      const link = document.createElement('a');
      link.href = trimmed;
      link.setAttribute('download', fallbackFilename);
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      window.open(trimmed, '_blank', 'noopener,noreferrer');
    }
    return { mode: 'external' };
  }

  const endpoint = toApiEndpoint(trimmed);
  if (!endpoint) {
    throw new Error('Invalid candidate resume endpoint.');
  }

  // Open blank tab synchronously on click when viewing inline to prevent popup blocking
  const previewTab = !download ? window.open('', '_blank') : null;
  if (previewTab) {
    try {
      previewTab.opener = null;
    } catch {
      // Ignore cross-origin opener restriction
    }
  }

  try {
    const response = await api.get(endpoint, {
      params: download ? { download: 'true' } : undefined,
      responseType: 'blob'
    });

    const contentType = response.headers?.['content-type'] || 'application/pdf';
    if (!contentType.includes('pdf')) {
      throw new Error('Server did not return a valid PDF document.');
    }

    const filename = extractFilename(response.headers?.['content-disposition'], fallbackFilename);
    const pdfBlob = new Blob([response.data], { type: 'application/pdf' });
    const blobUrl = URL.createObjectURL(pdfBlob);

    if (download) {
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('download', filename);
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    } else if (previewTab && !previewTab.closed) {
      previewTab.location.href = blobUrl;
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    } else {
      const link = document.createElement('a');
      link.href = blobUrl;
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    }

    return { mode: 'internal', filename };
  } catch (err) {
    if (previewTab && !previewTab.closed) {
      previewTab.close();
    }
    const friendlyMessage = await resolveBlobRequestError(err);
    throw new Error(friendlyMessage);
  }
};

export default {
  isProtectedResumeUrl,
  isValidResumeInput,
  accessCandidateResume
};
