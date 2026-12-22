import mongoose from 'mongoose';
import Notification, { NOTIFICATION_TYPES } from '../models/Notification.js';
import { successResponse, errorResponse } from '../utils/apiResponse.js';

/**
 * @desc    Get paginated notifications for authenticated user
 * @route   GET /api/v1/notifications
 * @access  Private (Authenticated User - own notifications only)
 */
export const getMyNotifications = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const query = { recipient: req.user._id };

    if (req.query.unreadOnly === 'true' || req.query.isRead === 'false') {
      query.isRead = false;
    } else if (req.query.isRead === 'true') {
      query.isRead = true;
    }

    if (req.query.type && NOTIFICATION_TYPES.includes(req.query.type)) {
      query.type = req.query.type;
    }

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(query)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit),
      Notification.countDocuments(query),
      Notification.countDocuments({ recipient: req.user._id, isRead: false })
    ]);

    const totalPages = Math.ceil(total / limit) || 1;

    return res.status(200).json({
      success: true,
      message: 'Notifications retrieved successfully.',
      timestamp: new Date().toISOString(),
      unreadCount,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasMore: page < totalPages
      },
      data: notifications
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get unread notification count for authenticated user
 * @route   GET /api/v1/notifications/unread-count
 * @access  Private (Authenticated User)
 */
export const getUnreadNotificationCount = async (req, res, next) => {
  try {
    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false
    });

    return successResponse(res, 200, 'Unread notification count retrieved.', {
      unreadCount
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Mark a single notification as read (owner only)
 * @route   PATCH /api/v1/notifications/:id/read
 * @access  Private (Notification Recipient Only)
 */
export const markNotificationAsRead = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return errorResponse(res, 400, 'Invalid notification ID format.');
    }

    const notification = await Notification.findById(id);
    if (!notification) {
      return errorResponse(res, 404, 'Notification not found.');
    }

    if (String(notification.recipient) !== String(req.user._id)) {
      return errorResponse(res, 403, 'Forbidden: You can only update your own notifications.');
    }

    if (!notification.isRead) {
      notification.isRead = true;
      notification.readAt = new Date();
      await notification.save();
    }

    return successResponse(res, 200, 'Notification marked as read.', notification);
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Mark all notifications as read for authenticated user
 * @route   PATCH /api/v1/notifications/read-all
 * @access  Private (Authenticated User)
 */
export const markAllNotificationsAsRead = async (req, res, next) => {
  try {
    const result = await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    return successResponse(res, 200, 'All notifications marked as read.', {
      modifiedCount: result.modifiedCount ?? 0,
      unreadCount: 0
    });
  } catch (error) {
    next(error);
  }
};

export default {
  getMyNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead
};
