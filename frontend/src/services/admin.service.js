import api from './api';

export const adminService = {
  /**
   * Get TPO aggregate dashboard analytics
   * GET /api/v1/admin/dashboard
   */
  async getDashboardAnalytics() {
    const response = await api.get('/v1/admin/dashboard');
    return response.data;
  },

  /**
   * Get analytical reports (departments, companies, drives, years)
   * GET /api/v1/admin/reports
   */
  async getReportsAnalytics() {
    const response = await api.get('/v1/admin/reports');
    return response.data;
  },

  /**
   * Get institution-wide applications monitoring with search and filters
   * GET /api/v1/admin/applications
   * @param {Object} params - { page, limit, status, department, graduationYear, company, drive, search }
   */
  async getApplications(params = {}, config = {}) {
    const response = await api.get('/v1/admin/applications', { params, ...config });
    return response.data;
  },

  /**
   * Activate or deactivate a user account
   * PATCH /api/v1/admin/users/:id/status
   * @param {string} userId
   * @param {boolean} isActive
   */
  async updateUserStatus(userId, isActive) {
    const response = await api.patch(`/v1/admin/users/${userId}/status`, { isActive });
    return response.data;
  },

  /**
   * Get student directory with search, filter, and pagination
   * GET /api/v1/students
   * @param {Object} params - { search, department, graduationYear, minCGPA, status, page, limit }
   */
  async getStudents(params = {}, config = {}) {
    const response = await api.get('/v1/students', { params, ...config });
    return response.data;
  },

  /**
   * Get student details by ID
   * GET /api/v1/students/:id
   * @param {string} studentId
   */
  async getStudentById(studentId) {
    const response = await api.get(`/v1/students/${studentId}`);
    return response.data;
  },

  /**
   * Get application history of a student
   * GET /api/v1/students/:id/applications
   * @param {string} studentId
   */
  async getStudentApplications(studentId) {
    const response = await api.get(`/v1/students/${studentId}/applications`);
    return response.data;
  },

  /**
   * Get companies with verification status filter and search
   * GET /api/v1/companies
   * @param {Object} params - { search, status, industry, page, limit }
   */
  async getCompanies(params = {}, config = {}) {
    const response = await api.get('/v1/companies', { params, ...config });
    return response.data;
  },

  /**
   * Get company details by ID
   * GET /api/v1/companies/:id
   * @param {string} companyId
   */
  async getCompanyById(companyId) {
    const response = await api.get(`/v1/companies/${companyId}`);
    return response.data;
  },

  /**
   * Approve or reject company verification
   * PATCH /api/v1/companies/:id/verification
   * @param {string} companyId
   * @param {string} status - 'verified' | 'rejected' | 'pending'
   * @param {string} rejectionReason
   */
  async verifyCompany(companyId, status, rejectionReason = '') {
    const response = await api.patch(`/v1/companies/${companyId}/verification`, {
      status,
      rejectionReason
    });
    return response.data;
  },

  /**
   * Get all placement drives with search and filter
   * GET /api/v1/drives
   * @param {Object} params - { search, status, department, jobType, page, limit }
   */
  async getDrives(params = {}, config = {}) {
    const response = await api.get('/v1/drives', { params, ...config });
    return response.data;
  },

  /**
   * Get single placement drive details
   * GET /api/v1/drives/:id
   * @param {string} driveId
   */
  async getDriveById(driveId) {
    const response = await api.get(`/v1/drives/${driveId}`);
    return response.data;
  },

  /**
   * Create a new placement drive as administrator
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
   * Update placement drive lifecycle status (draft, active, closed, completed)
   * PATCH /api/v1/drives/:id/status
   * @param {string} driveId
   * @param {string} status
   */
  async updateDriveStatus(driveId, status) {
    const response = await api.patch(`/v1/drives/${driveId}/status`, { status });
    return response.data;
  },

  /**
   * Approve or reject a placement drive submission (TPO/Admin only)
   * PATCH /api/v1/drives/:id/approval
   * @param {string} driveId
   * @param {Object} payload - { approvalStatus: 'approved'|'rejected', rejectionReason?: string, activate?: boolean }
   */
  async reviewDriveApproval(driveId, payload) {
    const response = await api.patch(`/v1/drives/${driveId}/approval`, payload);
    return response.data;
  },

  /**
   * Delete placement drive (only permitted if zero applications exist)
   * DELETE /api/v1/drives/:id
   * @param {string} driveId
   */
  async deleteDrive(driveId) {
    const response = await api.delete(`/v1/drives/${driveId}`);
    return response.data;
  }
};

export default adminService;
