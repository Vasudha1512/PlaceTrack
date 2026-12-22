import api from './api';

export const companyService = {
  /**
   * Get logged-in recruiter's company profile
   * GET /api/v1/companies/me
   */
  async getMyCompany() {
    const response = await api.get('/v1/companies/me');
    return response.data;
  },

  /**
   * Fetch company-scoped recruitment analytics for logged-in recruiter
   * GET /api/v1/companies/me/analytics
   */
  async getRecruiterAnalytics() {
    const response = await api.get('/v1/companies/me/analytics');
    return response.data;
  },

  /**
   * Create / register a company profile
   * POST /api/v1/companies
   * @param {Object} data - { companyName, website, industry, location, description, logo }
   */
  async createCompany(data) {
    const response = await api.post('/v1/companies', data);
    return response.data;
  },

  /**
   * Update company profile details
   * PUT /api/v1/companies/:id
   * @param {string} companyId
   * @param {Object} data
   */
  async updateCompany(companyId, data) {
    const response = await api.put(`/v1/companies/${companyId}`, data);
    return response.data;
  },

  /**
   * Get single company details by ID
   * GET /api/v1/companies/:id
   * @param {string} companyId
   */
  async getCompanyById(companyId) {
    const response = await api.get(`/v1/companies/${companyId}`);
    return response.data;
  }
};

export default companyService;

