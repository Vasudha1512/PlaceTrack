import api from './api';

export const authService = {
  /**
   * Register a new student or recruiter account
   * @param {Object} userData
   */
  async register(userData) {
    const response = await api.post('/v1/auth/register', userData);
    return response.data;
  },

  /**
   * Verify registered email address using single-use token
   * @param {string} token
   */
  async verifyEmail(token) {
    const response = await api.post('/v1/auth/verify-email', { token });
    return response.data;
  },

  /**
   * Request a fresh email verification link
   * @param {string} email
   */
  async resendVerification(email) {
    const response = await api.post('/v1/auth/resend-verification', { email });
    return response.data;
  },

  /**
   * Authenticate user with email and password
   * @param {string} email
   * @param {string} password
   */
  async login(email, password) {
    const response = await api.post('/v1/auth/login', { email, password });
    return response.data;
  },

  /**
   * Start an isolated passwordless demo session for a permitted role
   * @param {'student'|'recruiter'|'admin'} role
   */
  async demoLogin(role) {
    const response = await api.post('/v1/auth/demo-login', { role });
    return response.data;
  },

  /**
   * Request a password recovery email
   * @param {string} email
   */
  async forgotPassword(email) {
    const response = await api.post('/v1/auth/forgot-password', { email });
    return response.data;
  },

  /**
   * Reset password using single-use reset token
   * @param {string} token
   * @param {string} password
   */
  async resetPassword(token, password) {
    const response = await api.post('/v1/auth/reset-password', { token, password });
    return response.data;
  },

  /**
   * Get current authenticated user profile
   */
  async getMe() {
    const response = await api.get('/v1/auth/me');
    return response.data;
  },

  /**
   * Logout user
   */
  async logout() {
    try {
      const response = await api.post('/v1/auth/logout');
      return response.data;
    } catch {
      // Return safe fallback if network error during logout
      return { success: true };
    }
  }
};

export default authService;
