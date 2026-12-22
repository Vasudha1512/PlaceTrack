import mongoose from 'mongoose';
import { createScopedModel } from '../config/dbContext.js';

export const NOTIFICATION_TYPES = [
  'company_submitted',
  'company_verified',
  'company_rejected',
  'drive_submitted',
  'drive_approved',
  'drive_rejected',
  'new_drive_eligible',
  'application_submitted',
  'application_status_updated'
];

const notificationSchema = new mongoose.Schema({
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Notification must specify a recipient user'],
    index: true
  },
  actor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  type: {
    type: String,
    required: [true, 'Notification type is required'],
    enum: NOTIFICATION_TYPES,
    index: true
  },
  title: {
    type: String,
    required: [true, 'Notification title is required'],
    trim: true,
    maxlength: [160, 'Notification title cannot exceed 160 characters']
  },
  message: {
    type: String,
    required: [true, 'Notification message is required'],
    trim: true,
    maxlength: [600, 'Notification message cannot exceed 600 characters']
  },
  relatedEntity: {
    type: mongoose.Schema.Types.ObjectId,
    default: null
  },
  relatedEntityType: {
    type: String,
    enum: ['Company', 'PlacementDrive', 'Application', 'User', null],
    default: null
  },
  dedupeKey: {
    type: String,
    trim: true,
    default: undefined
  },
  isRead: {
    type: Boolean,
    default: false,
    index: true
  },
  readAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

// Fast user inbox & unread queries
notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, createdAt: -1 });

// Prevent duplicate unread notifications when the same operation is retried
notificationSchema.index(
  { recipient: 1, dedupeKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      dedupeKey: { $type: 'string' },
      isRead: false
    }
  }
);

const Notification = createScopedModel('Notification', notificationSchema);

export default Notification;
