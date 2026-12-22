import api from './api';

export const driveService = {
  /**
   * Fetch placement drives with search, department, and pagination filters
   * GET /api/v1/drives
   * @param {Object} params - { search, department, minCGPA, jobType, status, myDrives, page, limit }
   */
  async getDrives(params = {}, config = {}) {
    const response = await api.get('/v1/drives', { params, ...config });
    return response.data;
  },

  /**
   * Fetch details for a specific placement drive
   * GET /api/v1/drives/:id
   * @param {string} driveId
   */
  async getDriveById(driveId) {
    const response = await api.get(`/v1/drives/${driveId}`);
    return response.data;
  },

  /**
   * Create a new placement drive (Verified recruiter or Admin)
   * POST /api/v1/drives
   * @param {Object} data
   */
  async createDrive(data) {
    const response = await api.post('/v1/drives', data);
    return response.data;
  },

  /**
   * Update placement drive details
   * PUT /api/v1/drives/:id
   * @param {string} driveId
   * @param {Object} data
   */
  async updateDrive(driveId, data) {
    const response = await api.put(`/v1/drives/${driveId}`, data);
    return response.data;
  },

  /**
   * Update placement drive status (draft, active, closed, completed)
   * PATCH /api/v1/drives/:id/status
   * @param {string} driveId
   * @param {string} status
   */
  async updateDriveStatus(driveId, status) {
    const response = await api.patch(`/v1/drives/${driveId}/status`, { status });
    return response.data;
  },

  /**
   * Submit or resubmit a placement drive for TPO approval
   * PATCH /api/v1/drives/:id/submit
   * @param {string} driveId
   */
  async submitDriveForApproval(driveId) {
    const response = await api.patch(`/v1/drives/${driveId}/submit`);
    return response.data;
  },

  /**
   * Delete placement drive (blocked if applications exist)
   * DELETE /api/v1/drives/:id
   * @param {string} driveId
   */
  async deleteDrive(driveId) {
    const response = await api.delete(`/v1/drives/${driveId}`);
    return response.data;
  },

  /**
   * Get applicants for a placement drive
   * GET /api/v1/drives/:driveId/applications
   * @param {string} driveId
   * @param {Object} params - { status, page, limit }
   */
  async getDriveApplicants(driveId, params = {}, config = {}) {
    const response = await api.get(`/v1/drives/${driveId}/applications`, { params, ...config });
    return response.data;
  }
};

export default driveService;
