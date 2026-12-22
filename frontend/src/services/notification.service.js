import api from './api';

export const notificationService = {
  /**
   * Retrieve paginated notifications for the authenticated user
   * GET /api/v1/notifications
   * @param {Object} params - { page, limit, unreadOnly, isRead }
   */
  async getNotifications(params = {}) {
    const response = await api.get('/v1/notifications', { params });
    return response.data;
  },

  /**
   * Retrieve unread notification count for the authenticated user
   * GET /api/v1/notifications/unread-count
   */
  async getUnreadCount() {
    const response = await api.get('/v1/notifications/unread-count');
    return response.data;
  },

  /**
   * Mark a single notification as read (owner only)
   * PATCH /api/v1/notifications/:id/read
   * @param {string} id
   */
  async markAsRead(id) {
    const response = await api.patch(`/v1/notifications/${id}/read`);
    return response.data;
  },

  /**
   * Mark all notifications for the current user as read
   * PATCH /api/v1/notifications/read-all
   */
  async markAllAsRead() {
    const response = await api.patch('/v1/notifications/read-all');
    return response.data;
  }
};

export default notificationService;
