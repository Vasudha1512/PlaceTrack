import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import authService from '../../services/auth.service';
import AuthSplitLayout from '../../components/auth/AuthSplitLayout';
import { StudentCareerIllustration } from '../../components/auth/AuthIllustrations';
import {
  Mail,
  Loader2,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  Building2
} from 'lucide-react';

const ResendVerification = () => {
  const [email, setEmail] = useState('');
  const [validationError, setValidationError] = useState('');
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isDevPreview, setIsDevPreview] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setValidationError('Email address is required');
      return;
    }
    if (!/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/.test(trimmed)) {
      setValidationError('Please enter a valid email address');
      return;
    }

    setIsSubmitting(true);
    setValidationError('');
    setServerError('');
    setSuccessMessage('');

    try {
      const res = await authService.resendVerification(trimmed);
      setIsDevPreview(Boolean(res?.data?.devPreview));
      setSuccessMessage(
        res.message ||
          'If an unverified account matches this email address, a new verification link has been sent.'
      );
    } catch (err) {
      setServerError(
        err.response?.data?.message || 'Unable to process verification request right now. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      roleBadge="Account Activation"
      roleIcon={Mail}
      heading="Resend Activation Link"
      tagline="Need a fresh verification link? Enter the email address you registered with to receive a new activation link."
      illustration={StudentCareerIllustration}
      title="Resend Verification Email"
      subtitle="Enter your registered academic or corporate email address"
      serverError={serverError}
      maxWidth="max-w-md"
    >
      {successMessage ? (
        <div className="space-y-5">
          <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3 text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-emerald-950">Verification Request Received</h3>
              <p className="text-xs leading-relaxed text-emerald-800">{successMessage}</p>
              {isDevPreview && (
                <p className="text-[11px] font-medium text-amber-800 pt-1">
                  Local dev mode (no SMTP): if an eligible unverified account matched, the verification link was printed in the backend terminal.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-center gap-4 text-xs text-slate-600 pt-2">
            <Link to="/login/student" className="font-bold text-blue-600 hover:underline">
              Student Sign In
            </Link>
            <span className="text-slate-300">•</span>
            <Link to="/login/recruiter" className="font-bold text-teal-600 hover:underline">
              Recruiter Sign In
            </Link>
          </div>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Registered Email Address
            </label>
            <div className="relative rounded-xl shadow-2xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Mail className="h-4 w-4" />
              </div>
              <input
                type="email"
                name="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setValidationError('');
                  setServerError('');
                }}
                disabled={isSubmitting}
                placeholder="you@university.edu"
                autoComplete="email"
                className={`block w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50/60 hover:bg-white border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition ${
                  validationError ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200'
                }`}
              />
            </div>
            {validationError && (
              <p className="mt-1 text-xs text-rose-600 font-medium">{validationError}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full mt-2 flex items-center justify-center gap-2 py-3 px-4 rounded-xl shadow-xs text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 cursor-pointer transition"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Sending verification link...</span>
              </>
            ) : (
              <>
                <span>Send Verification Email</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      )}

      <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-center gap-4 text-[11px] text-slate-500 font-medium">
        <Link
          to="/login/student"
          className="flex items-center gap-1.5 hover:text-slate-900 transition py-1 px-2 rounded-lg hover:bg-slate-50"
        >
          <GraduationCap className="w-3.5 h-3.5 text-blue-600" />
          <span>Student Login</span>
        </Link>
        <span className="text-slate-300">•</span>
        <Link
          to="/login/recruiter"
          className="flex items-center gap-1.5 hover:text-slate-900 transition py-1 px-2 rounded-lg hover:bg-slate-50"
        >
          <Building2 className="w-3.5 h-3.5 text-teal-600" />
          <span>Recruiter Login</span>
        </Link>
      </div>
    </AuthSplitLayout>
  );
};

export default ResendVerification;
