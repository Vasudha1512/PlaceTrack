import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import AuthSplitLayout from '../../components/auth/AuthSplitLayout';
import { RecruiterTalentIllustration } from '../../components/auth/AuthIllustrations';
import { 
  Building2, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  Loader2, 
  Globe, 
  Briefcase, 
  ShieldCheck,
  ArrowRight,
  MailCheck
} from 'lucide-react';

const RecruiterRegister = () => {
  const [formData, setFormData] = useState({
    companyName: '',
    designation: '',
    companyWebsite: '',
    email: '',
    password: ''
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
    if (!formData.companyName.trim()) errors.companyName = 'Company name is required';
    if (!formData.designation.trim()) errors.designation = 'Your role / designation is required';

    if (formData.companyWebsite.trim()) {
      try {
        const parsed = new URL(formData.companyWebsite.trim());
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          errors.companyWebsite = 'Website URL must start with http:// or https://';
        }
      } catch {
        errors.companyWebsite = 'Please enter a valid website URL (e.g. https://www.company.com)';
      }
    }

    if (!formData.email.trim()) {
      errors.email = 'Corporate email address is required';
    } else if (!/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/.test(formData.email.trim())) {
      errors.email = 'Please enter a valid corporate email address';
    }

    if (!formData.password) {
      errors.password = 'Password is required';
    } else if (formData.password.length < 8) {
      errors.password = 'Password must be at least 8 characters';
    } else if (!/[a-z]/.test(formData.password) || !/[A-Z]/.test(formData.password) || !/[0-9]/.test(formData.password)) {
      errors.password = 'Password must include uppercase, lowercase, and a number';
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
        role: 'recruiter',
        recruiterProfile: {
          companyName: formData.companyName.trim(),
          designation: formData.designation.trim(),
          companyWebsite: formData.companyWebsite.trim()
        }
      });
      if (result?.requiresEmailVerification) {
        setVerificationSentTo(formData.email.trim());
        setDevVerificationUrl(result.devVerificationUrl || '');
      } else {
        navigate('/recruiter/dashboard', { replace: true });
      }
    } catch (err) {
      setServerError(err.message || 'Registration failed. Please check your company details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      roleBadge="Company Registration"
      roleIcon={Building2}
      heading="Connect with Future Talent"
      tagline="Register your organization to publish placement drives and recruit verified graduates."
      illustration={RecruiterTalentIllustration}
      title="Register Hiring Organization"
      subtitle="Enter your corporate details to initiate an institutional placement partnership"
      serverError={serverError}
      maxWidth="max-w-lg"
    >
      {/* TPO Verification Notice Callout */}
      <div className="mb-6 p-4 bg-blue-50/80 border border-blue-200/80 rounded-xl flex items-start gap-3 text-blue-900 text-xs shadow-2xs">
        <ShieldCheck className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-bold text-blue-950">Verification Notice:</span> Newly registered recruiter accounts are designated as <em>Pending Verification</em>. Placement drive creation is enabled immediately upon TPO placement cell approval.
        </div>
      </div>

      {verificationSentTo ? (
        <div className="space-y-5">
          <div className="p-5 bg-blue-50 border border-blue-200 rounded-2xl flex items-start gap-3.5 text-blue-950">
            <MailCheck className="w-6 h-6 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h3 className="text-sm font-bold">Verify Your Corporate Email</h3>
              <p className="text-xs leading-relaxed text-blue-900">
                We sent a verification link to <span className="font-semibold">{verificationSentTo}</span>. Please confirm your email address before signing in to your Recruiter Portal.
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
              to="/login/recruiter"
              className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl shadow-xs text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 transition"
            >
              <span>Go to Recruiter Sign In</span>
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
        {/* Row 1: Company Name & Designation */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Company Name *
            </label>
            <div className="relative rounded-xl shadow-2xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Building2 className="h-4 w-4" />
              </div>
              <input
                type="text"
                name="companyName"
                value={formData.companyName}
                onChange={handleChange}
                disabled={isSubmitting}
                placeholder="e.g. Acme Corporation"
                autoComplete="organization"
                className={`block w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/60 hover:bg-white border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition ${
                  validationErrors.companyName ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200'
                }`}
              />
            </div>
            {validationErrors.companyName && (
              <p className="mt-1 text-xs text-rose-600 font-medium">{validationErrors.companyName}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Your Designation / Role *
            </label>
            <div className="relative rounded-xl shadow-2xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Briefcase className="h-4 w-4" />
              </div>
              <input
                type="text"
                name="designation"
                value={formData.designation}
                onChange={handleChange}
                disabled={isSubmitting}
                placeholder="e.g. Campus Talent Lead"
                autoComplete="organization-title"
                className={`block w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/60 hover:bg-white border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition ${
                  validationErrors.designation ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200'
                }`}
              />
            </div>
            {validationErrors.designation && (
              <p className="mt-1 text-xs text-rose-600 font-medium">{validationErrors.designation}</p>
            )}
          </div>
        </div>

        {/* Company Website */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
            Company Website
          </label>
          <div className="relative rounded-xl shadow-2xs">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Globe className="h-4 w-4" />
            </div>
            <input
              type="url"
              name="companyWebsite"
              value={formData.companyWebsite}
              onChange={handleChange}
              disabled={isSubmitting}
              placeholder="https://www.company.com"
              autoComplete="url"
              className={`block w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/60 hover:bg-white border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition ${
                validationErrors.companyWebsite ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200'
              }`}
            />
          </div>
          {validationErrors.companyWebsite && (
            <p className="mt-1 text-xs text-rose-600 font-medium">{validationErrors.companyWebsite}</p>
          )}
        </div>

        {/* Corporate Email Address */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
            Corporate Email Address *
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
              placeholder="recruiter@company.com"
              autoComplete="email"
              className={`block w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/60 hover:bg-white border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition ${
                validationErrors.email ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200'
              }`}
            />
          </div>
          {validationErrors.email && (
            <p className="mt-1 text-xs text-rose-600 font-medium">{validationErrors.email}</p>
          )}
        </div>

        {/* Password with Eye Toggle */}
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
              className={`block w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50/60 hover:bg-white border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition ${
                validationErrors.password ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200'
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

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full mt-4 flex items-center justify-center gap-2 py-3 px-4 rounded-xl shadow-xs text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 cursor-pointer transition"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Registering organization...</span>
            </>
          ) : (
            <>
              <span>Register as Recruiter</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>
      )}

      {/* Switcher & Registration Options */}
      <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col gap-4 text-center text-xs">
        <p className="text-slate-600">
          Already registered as a partner?{' '}
          <Link to="/login/recruiter" className="font-bold text-blue-600 hover:text-blue-700 hover:underline">
            Sign In here
          </Link>
        </p>

        <p className="text-slate-500 text-[11px]">
          Are you an enrolled student?{' '}
          <Link to="/register/student" className="font-semibold text-blue-600 hover:text-blue-700 hover:underline">
            Create Student Profile
          </Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
};

export default RecruiterRegister;
