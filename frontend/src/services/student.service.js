import api from './api';

export const studentService = {
  /**
   * Get logged-in student's real profile
   * GET /api/v1/students/me
   */
  async getProfile() {
    const response = await api.get('/v1/students/me');
    return response.data;
  },

  /**
   * Update student personal and academic profile
   * PUT /api/v1/students/me
   * @param {Object} profileData
   */
  async updateProfile(profileData) {
    const response = await api.put('/v1/students/me', profileData);
    return response.data;
  },

  /**
   * Update student's resume URL
   * PATCH /api/v1/students/me/resume
   * @param {string} resumeUrl
   */
  async updateResume(resumeUrl) {
    const response = await api.patch('/v1/students/me/resume', { resumeUrl });
    return response.data;
  },

  /**
   * Generate ATS PDF resume from logged-in student's profile
   * POST /api/v1/students/me/resume/generate
   */
  async generateResume() {
    const response = await api.post('/v1/students/me/resume/generate');
    return response.data;
  },

  /**
   * Evaluate real-time student eligibility for a placement drive
   * GET /api/v1/students/me/eligibility/:driveId
   * @param {string} driveId
   */
  async getEligibility(driveId) {
    const response = await api.get(`/v1/students/me/eligibility/${driveId}`);
    return response.data;
  },

  /**
   * Fetch student-specific aggregated dashboard analytics
   * GET /api/v1/students/me/analytics
   */
  async getDashboardAnalytics() {
    const response = await api.get('/v1/students/me/analytics');
    return response.data;
  }
};

export default studentService;
