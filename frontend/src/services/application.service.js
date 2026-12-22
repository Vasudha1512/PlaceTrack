import api from './api';

export const applicationService = {
  /**
   * Submit an application to a placement drive
   * POST /api/v1/applications/:driveId
   * @param {string} driveId
   * @param {Object} data - { resumeUrl, remarks }
   */
  async apply(driveId, data = {}) {
    const response = await api.post(`/v1/applications/${driveId}`, data);
    return response.data;
  },

  /**
   * Get logged-in student's applications with search, filter, sort & pagination
   * GET /api/v1/applications/me
   * @param {Object} params - { search, status, sort, page, limit }
   * @param {Object} config - Optional axios request config (e.g. { signal })
   */
  async getMyApplications(params = {}, config = {}) {
    const response = await api.get('/v1/applications/me', { params, ...config });
    return response.data;
  },

  /**
   * Get applicants across drives owned by the logged-in recruiter
   * GET /api/v1/applications/recruiter
   * @param {Object} params - { driveId, search, status, department, minCGPA, sort, page, limit }
   * @param {Object} config - Optional axios request config (e.g. { signal })
   */
  async getRecruiterApplicants(params = {}, config = {}) {
    const response = await api.get('/v1/applications/recruiter', { params, ...config });
    return response.data;
  },

  /**
   * Get individual application details
   * GET /api/v1/applications/:id
   * @param {string} applicationId
   */
  async getApplicationById(applicationId) {
    const response = await api.get(`/v1/applications/${applicationId}`);
    return response.data;
  },

  /**
   * Update applicant status (under_review, shortlisted, selected, rejected)
   * PATCH /api/v1/applications/:id/status
   * @param {string} applicationId
   * @param {string} status - 'under_review' | 'shortlisted' | 'selected' | 'rejected'
   * @param {string} remarks - Optional recruiter remarks
   */
  async updateApplicationStatus(applicationId, status, remarks = '') {
    const response = await api.patch(`/v1/applications/${applicationId}/status`, {
      status,
      remarks
    });
    return response.data;
  }
};

export default applicationService;
