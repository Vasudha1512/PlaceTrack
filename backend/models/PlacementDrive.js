import mongoose from 'mongoose';
import { createScopedModel } from '../config/dbContext.js';

const placementDriveSchema = new mongoose.Schema({
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Company',
    required: [true, 'Placement drive must be associated with a company'],
    index: true
  },
  jobTitle: {
    type: String,
    required: [true, 'Please specify the job title'],
    trim: true,
    maxlength: [150, 'Job title cannot exceed 150 characters']
  },
  jobDescription: {
    type: String,
    required: [true, 'Please provide the job description'],
    trim: true
  },
  eligibleDepartments: [{
    type: String,
    trim: true,
    enum: [
      'Computer Science & Engineering',
      'Information Technology',
      'Electronics & Communication',
      'Electrical Engineering',
      'Mechanical Engineering',
      'Civil Engineering',
      'Other'
    ]
  }],
  minimumCGPA: {
    type: Number,
    min: [0, 'Minimum CGPA cannot be negative'],
    max: [10, 'Minimum CGPA cannot exceed 10.0'],
    default: 0.0
  },
  maximumBacklogs: {
    type: Number,
    min: [0, 'Maximum backlogs allowed cannot be negative'],
    default: 0
  },
  requiredSkills: [{
    type: String,
    trim: true
  }],
  package: {
    type: String,
    required: [true, 'Please provide package compensation details (e.g. 12 LPA)'],
    trim: true
  },
  jobLocation: {
    type: String,
    required: [true, 'Please specify job location'],
    trim: true
  },
  applicationDeadline: {
    type: Date,
    required: [true, 'Please specify application deadline date'],
    index: true
  },
  driveDate: {
    type: Date,
    index: true
  },
  jobType: {
    type: String,
    enum: ['full-time', 'internship', 'internship-plus-full-time'],
    default: 'full-time',
    index: true
  },
  status: {
    type: String,
    enum: ['draft', 'active', 'closed', 'completed'],
    default: 'draft',
    index: true
  },
  approvalStatus: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending',
    index: true
  },
  rejectionReason: {
    type: String,
    trim: true,
    default: ''
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  reviewedAt: {
    type: Date,
    default: null
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Placement drive creator user must be specified'],
    index: true
  }
}, {
  timestamps: true
});

// Compound indexes for optimal filtering and student eligibility queries
placementDriveSchema.index({ status: 1, applicationDeadline: 1 });
placementDriveSchema.index({ status: 1, approvalStatus: 1, applicationDeadline: 1 });
placementDriveSchema.index({ company: 1, status: 1 });
placementDriveSchema.index({ company: 1, approvalStatus: 1, status: 1, applicationDeadline: 1 });
placementDriveSchema.index({ eligibleDepartments: 1, minimumCGPA: 1 });
placementDriveSchema.index({ jobType: 1, jobLocation: 1 });
placementDriveSchema.index({ requiredSkills: 1 });

const PlacementDrive = createScopedModel('PlacementDrive', placementDriveSchema);

export default PlacementDrive;

