import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { createScopedModel } from '../config/dbContext.js';

const studentProfileSchema = new mongoose.Schema({
  fullName: {
    type: String,
    trim: true,
    maxlength: [100, 'Full name cannot exceed 100 characters']
  },
  rollNumber: {
    type: String,
    trim: true
  },
  department: {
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
    ],
    default: 'Computer Science & Engineering'
  },
  graduationYear: {
    type: Number,
    min: [2000, 'Graduation year must be valid'],
    max: [2100, 'Graduation year must be valid'],
    default: () => new Date().getFullYear()
  },
  CGPA: {
    type: Number,
    min: [0, 'CGPA cannot be negative'],
    max: [10, 'CGPA cannot exceed 10.0'],
    default: 0.0
  },
  backlogs: {
    type: Number,
    min: [0, 'Backlogs cannot be negative'],
    default: 0
  },
  skills: [{
    type: String,
    trim: true
  }],
  resumeUrl: {
    type: String,
    trim: true
  },
  phoneNumber: {
    type: String,
    trim: true
  }
}, { _id: false });

const recruiterProfileSchema = new mongoose.Schema({
  fullName: {
    type: String,
    trim: true,
    maxlength: [100, 'Full name cannot exceed 100 characters']
  },
  companyName: {
    type: String,
    trim: true,
    maxlength: [150, 'Company name cannot exceed 150 characters']
  },
  designation: {
    type: String,
    trim: true,
    maxlength: [100, 'Designation cannot exceed 100 characters']
  },
  companyWebsite: {
    type: String,
    trim: true
  },
  verificationStatus: {
    type: String,
    enum: ['pending', 'verified', 'rejected'],
    default: 'pending'
  }
}, { _id: false });

const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: [true, 'Please provide an email address'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [
      /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/,
      'Please provide a valid email address'
    ]
  },
  password: {
    type: String,
    required: [true, 'Please provide a password'],
    minlength: [8, 'Password must be at least 8 characters long'],
    select: false // Automatically excluded from query projections
  },
  role: {
    type: String,
    enum: ['student', 'recruiter', 'admin'],
    default: 'student',
    index: true
  },
  displayName: {
    type: String,
    trim: true,
    maxlength: [100, 'Display name cannot exceed 100 characters']
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isEmailVerified: {
    type: Boolean
    // Fail-closed for new student/recruiter documents in pre('save'); omitted on legacy docs
  },
  emailVerificationTokenHash: {
    type: String,
    select: false
  },
  emailVerificationExpires: {
    type: Date,
    select: false
  },
  passwordResetTokenHash: {
    type: String,
    select: false
  },
  passwordResetExpires: {
    type: Date,
    select: false
  },
  tokenVersion: {
    type: Number,
    default: 0
  },
  passwordChangedAt: {
    type: Date
  },
  studentProfile: {
    type: studentProfileSchema,
    default: () => ({})
  },
  recruiterProfile: {
    type: recruiterProfileSchema,
    default: () => ({})
  }
}, {
  timestamps: true
});

// Indexes for query performance
userSchema.index({ 'studentProfile.rollNumber': 1 }, { sparse: true });
userSchema.index({ 'studentProfile.department': 1 });
userSchema.index({ 'studentProfile.graduationYear': 1 });
userSchema.index({ 'recruiterProfile.companyName': 1 });
userSchema.index({ role: 1, isActive: 1, 'studentProfile.CGPA': -1 });
userSchema.index({ role: 1, 'studentProfile.fullName': 1 });
userSchema.index({ role: 1, createdAt: -1 });

// Pre-save hook: Fail-closed email verification default on new accounts & bcrypt password hashing
userSchema.pre('save', async function () {
  if (this.isNew && this.isEmailVerified === undefined) {
    this.isEmailVerified = this.role === 'admin';
  }

  if (!this.isModified('password')) {
    return;
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Instance method: Secure password comparison
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Clean JSON representation (strip password, sensitive token hashes, and __v)
userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.emailVerificationTokenHash;
  delete obj.emailVerificationExpires;
  delete obj.passwordResetTokenHash;
  delete obj.passwordResetExpires;
  delete obj.__v;
  return obj;
};

const User = createScopedModel('User', userSchema);

export default User;
