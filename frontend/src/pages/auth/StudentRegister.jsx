import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import AuthSplitLayout from '../../components/auth/AuthSplitLayout';
import { StudentCareerIllustration } from '../../components/auth/AuthIllustrations';
import {
  GraduationCap,
  User as UserIcon,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  BookOpen,
  Hash,
  Calendar,
  Award,
  Phone,
  ArrowRight,
  MailCheck
} from 'lucide-react';

const DEPARTMENTS = [
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Other'
];

const StudentRegister = () => {
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    rollNumber: '',
    department: 'Computer Science & Engineering',
    graduationYear: new Date().getFullYear(),
    CGPA: '',
    phoneNumber: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [verificationSentTo, setVerificationSentTo] = useState('');
  const [devVerificationUrl, setDevVerificationUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const validate = () => {
    const errors = {};
    if (!formData.fullName.trim()) errors.fullName = 'Full name is required';

    if (!formData.email.trim()) {
      errors.email = 'Email address is required';
    } else if (!/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/.test(formData.email.trim())) {
      errors.email = 'Please enter a valid email address';
    }

    if (!formData.password) {
      errors.password = 'Password is required';
    } else if (formData.password.length < 8) {
      errors.password = 'Password must be at least 8 characters';
    } else if (!/[a-z]/.test(formData.password) || !/[A-Z]/.test(formData.password) || !/[0-9]/.test(formData.password)) {
      errors.password = 'Password must include uppercase, lowercase, and a number';
    }

    if (!formData.rollNumber.trim()) {
      errors.rollNumber = 'College roll number / ID is required';
    }

    const gradYear = Number(formData.graduationYear);
    if (isNaN(gradYear) || gradYear < 2000 || gradYear > 2100) {
      errors.graduationYear = 'Graduation year must be between 2000 and 2100';
    }

    if (formData.CGPA !== '') {
      const cgpaNum = Number(formData.CGPA);
      if (isNaN(cgpaNum) || cgpaNum < 0 || cgpaNum > 10) {
        errors.CGPA = 'CGPA must be between 0.0 and 10.0';
      }
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (validationErrors[name]) {
      setValidationErrors(prev => ({ ...prev, [name]: '' }));
    }
    setServerError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setServerError('');

    try {
      const result = await register({
        email: formData.email.trim(),
        password: formData.password,
        role: 'student',
        studentProfile: {
          fullName: formData.fullName.trim(),
          rollNumber: formData.rollNumber.trim(),
          department: formData.department,
          graduationYear: Number(formData.graduationYear),
          CGPA: formData.CGPA ? Number(formData.CGPA) : 0,
          phoneNumber: formData.phoneNumber.trim()
        }
      });
      if (result?.requiresEmailVerification) {
        setVerificationSentTo(formData.email.trim());
        setDevVerificationUrl(result.devVerificationUrl || '');
      } else {
        navigate('/student/dashboard', { replace: true });
      }
    } catch (err) {
      setServerError(err.message || 'Registration failed. Please check your details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      roleBadge="Student Registration"
      roleIcon={GraduationCap}
      heading="Build Your Career Future"
      tagline="Create your verified student profile to participate in upcoming campus recruitment drives."
      illustration={StudentCareerIllustration}
      title="Create Student Profile"
      subtitle="Enter your personal and academic details to register for campus recruitment"
      serverError={serverError}
      maxWidth="max-w-xl"
    >
      {verificationSentTo ? (
        <div className="space-y-5">
          <div className="p-5 bg-blue-50 border border-blue-200 rounded-2xl flex items-start gap-3.5 text-blue-950">
            <MailCheck className="w-6 h-6 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold">Verify Your Email Address</h3>
              <p className="text-xs leading-relaxed text-blue-900">
                We sent a verification link to <span className="font-semibold">{verificationSentTo}</span>. Please check your inbox and verify your email before signing in.
              </p>
            </div>
          </div>

          {devVerificationUrl && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl space-y-2.5 text-amber-950">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Local Development Verification Preview (No SMTP)
              </p>
              <p className="text-xs leading-relaxed text-amber-900">
                SMTP is not configured locally, so email verification stays enabled via this development preview link:
              </p>
              <Link
                to={(() => {
                  try {
                    const parsed = new URL(devVerificationUrl);
                    return `${parsed.pathname}${parsed.search}`;
                  } catch {
                    return devVerificationUrl;
                  }
                })()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition"
              >
                <span>Verify Email Now (Local Dev)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              to="/login/student"
              className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl shadow-xs text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 transition"
            >
              <span>Go to Student Sign In</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/resend-verification"
              className="flex items-center justify-center py-3 px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Resend Email
            </Link>
          </div>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        {/* Row 1: Full Name & Email */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Full Name *
            </label>
            <div className="relative rounded-xl shadow-2xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <UserIcon className="h-4 w-4" />
              </div>
              <input
                type="text"
                name="fullName"
                value={formData.fullName}
                onChange={handleChange}
                disabled={isSubmitting}
                placeholder="e.g. Alex Morgan"
                autoComplete="name"
                className={`block w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/60 hover:bg-white border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition ${validationErrors.fullName ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200'
                  }`}
              />
            </div>
            {validationErrors.fullName && (
              <p className="mt-1 text-xs text-rose-600 font-medium">{validationErrors.fullName}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Email Address *
            </label>
            <div className="relative rounded-xl shadow-2xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Mail className="h-4 w-4" />
              </div>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                disabled={isSubmitting}
                placeholder="student@university.edu"
                autoComplete="email"
                className={`block w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/60 hover:bg-white border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition ${validationErrors.email ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200'
                  }`}
              />
            </div>
            {validationErrors.email && (
              <p className="mt-1 text-xs text-rose-600 font-medium">{validationErrors.email}</p>
            )}
          </div>
        </div>

        {/* Row 2: Roll Number & Department */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Roll / Registration ID *
            </label>
            <div className="relative rounded-xl shadow-2xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Hash className="h-4 w-4" />
              </div>
              <input
                type="text"
                name="rollNumber"
                value={formData.rollNumber}
                onChange={handleChange}
                disabled={isSubmitting}
                placeholder="e.g. CS2024-042"
                className={`block w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/60 hover:bg-white border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition ${validationErrors.rollNumber ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200'
                  }`}
              />
            </div>
            {validationErrors.rollNumber && (
              <p className="mt-1 text-xs text-rose-600 font-medium">{validationErrors.rollNumber}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Department *
            </label>
            <div className="relative rounded-xl shadow-2xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <BookOpen className="h-4 w-4" />
              </div>
              <select
                name="department"
                value={formData.department}
                onChange={handleChange}
                disabled={isSubmitting}
                className="block w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/60 hover:bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition cursor-pointer"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Row 3: Graduation Year & CGPA */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Graduation Year *
            </label>
            <div className="relative rounded-xl shadow-2xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Calendar className="h-4 w-4" />
              </div>
              <input
                type="number"
                name="graduationYear"
                value={formData.graduationYear}
                onChange={handleChange}
                disabled={isSubmitting}
                min={2000}
                max={2100}
                className={`block w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/60 hover:bg-white border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition ${validationErrors.graduationYear ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200'
                  }`}
              />
            </div>
            {validationErrors.graduationYear && (
              <p className="mt-1 text-xs text-rose-600 font-medium">{validationErrors.graduationYear}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Current CGPA (0.0 – 10.0)
            </label>
            <div className="relative rounded-xl shadow-2xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Award className="h-4 w-4" />
              </div>
              <input
                type="number"
                step="0.01"
                min="0"
                max="10"
                name="CGPA"
                value={formData.CGPA}
                onChange={handleChange}
                disabled={isSubmitting}
                placeholder="e.g. 8.50"
                className={`block w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/60 hover:bg-white border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition ${validationErrors.CGPA ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200'
                  }`}
              />
            </div>
            {validationErrors.CGPA && (
              <p className="mt-1 text-xs text-rose-600 font-medium">{validationErrors.CGPA}</p>
            )}
          </div>
        </div>

        {/* Row 4: Phone Number & Password */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Contact Phone
            </label>
            <div className="relative rounded-xl shadow-2xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Phone className="h-4 w-4" />
              </div>
              <input
                type="tel"
                name="phoneNumber"
                value={formData.phoneNumber}
                onChange={handleChange}
                disabled={isSubmitting}
                placeholder="e.g. +91 98765 43210"
                autoComplete="tel"
                className="block w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/60 hover:bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Password * (Min. 8 chars)
            </label>
            <div className="relative rounded-xl shadow-2xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Lock className="h-4 w-4" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={formData.password}
                onChange={handleChange}
                disabled={isSubmitting}
                placeholder="••••••••"
                autoComplete="new-password"
                className={`block w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50/60 hover:bg-white border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition ${validationErrors.password ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200'
                  }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(prev => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer focus:outline-none"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {validationErrors.password && (
              <p className="mt-1 text-xs text-rose-600 font-medium">{validationErrors.password}</p>
            )}
          </div>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full mt-4 flex items-center justify-center gap-2 py-3 px-4 rounded-xl shadow-xs text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 cursor-pointer transition"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Creating your profile...</span>
            </>
          ) : (
            <>
              <span>Complete Student Registration</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>
      )}

      {/* Switcher & Registration Options */}
      <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col gap-4 text-center text-xs">
        <p className="text-slate-600">
          Already have a student profile?{' '}
          <Link to="/login/student" className="font-bold text-blue-600 hover:text-blue-700 hover:underline">
            Sign In here
          </Link>
        </p>

        <p className="text-slate-500 text-[11px]">
          Looking to recruit graduates from our campus?{' '}
          <Link to="/register/recruiter" className="font-semibold text-teal-600 hover:text-teal-700 hover:underline">
            Register as Corporate Partner
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
};

export default StudentRegister;
