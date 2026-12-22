import mongoose from 'mongoose';
import { createScopedModel } from '../config/dbContext.js';

const companySchema = new mongoose.Schema({
  companyName: {
    type: String,
    required: [true, 'Please provide the company name'],
    trim: true,
    maxlength: [150, 'Company name cannot exceed 150 characters'],
    index: true
  },
  description: {
    type: String,
    trim: true,
    maxlength: [2000, 'Description cannot exceed 2000 characters']
  },
  website: {
    type: String,
    trim: true
  },
  industry: {
    type: String,
    trim: true,
    index: true
  },
  location: {
    type: String,
    trim: true
  },
  logo: {
    type: String,
    trim: true,
    default: ''
  },
  recruiter: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Company must be associated with a recruiter user'],
    index: true
  },
  verificationStatus: {
    type: String,
    enum: ['pending', 'verified', 'rejected'],
    default: 'pending',
    index: true
  },
  rejectionReason: {
    type: String,
    trim: true,
    default: ''
  }
}, {
  timestamps: true
});

// Compound and text indexes for efficient recruiter querying and search
companySchema.index({ recruiter: 1, verificationStatus: 1 });
companySchema.index({ verificationStatus: 1, createdAt: -1 });
companySchema.index({ companyName: 'text', description: 'text', industry: 'text' });

const Company = createScopedModel('Company', companySchema);

export default Company;

