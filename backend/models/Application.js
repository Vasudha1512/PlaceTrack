import mongoose from 'mongoose';
import { createScopedModel } from '../config/dbContext.js';

const applicationSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Application must belong to a student user'],
    index: true
  },
  placementDrive: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PlacementDrive',
    required: [true, 'Application must reference a placement drive'],
    index: true
  },
  resumeUrl: {
    type: String,
    trim: true
  },
  applicationStatus: {
    type: String,
    enum: ['applied', 'under_review', 'shortlisted', 'selected', 'rejected'],
    default: 'applied',
    index: true
  },
  appliedAt: {
    type: Date,
    default: Date.now
  },
  remarks: {
    type: String,
    trim: true,
    default: ''
  }
}, {
  timestamps: true
});

// Enforce single application per student per placement drive
applicationSchema.index({ student: 1, placementDrive: 1 }, { unique: true });

// Query indexes for recruiters and admins reviewing applicants
applicationSchema.index({ placementDrive: 1, applicationStatus: 1 });
applicationSchema.index({ placementDrive: 1, appliedAt: -1 });
applicationSchema.index({ applicationStatus: 1, appliedAt: -1 });
applicationSchema.index({ appliedAt: -1 });
applicationSchema.index({ student: 1, appliedAt: -1 });

const Application = createScopedModel('Application', applicationSchema);

export default Application;

