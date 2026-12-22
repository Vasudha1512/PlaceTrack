import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import authService from '../../services/auth.service';
import AuthSplitLayout from '../../components/auth/AuthSplitLayout';
import { StudentCareerIllustration } from '../../components/auth/AuthIllustrations';
import {
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  ArrowRight,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const errors = {};
    if (!password) {
      errors.password = 'New password is required';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters long';
    } else if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      errors.password = 'Password must include uppercase, lowercase, and a number';
    }

    if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setServerError('');

    try {
      const res = await authService.resetPassword(token, password);
      setSuccessMessage(
        res.message || 'Your password has been reset successfully. You may now sign in.'
      );
    } catch (err) {
      setServerError(
        err.response?.data?.message ||
          'Unable to reset password. The reset link may be invalid, expired, or already used.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      roleBadge="Password Reset"
      roleIcon={KeyRound}
      heading="Set a New Password"
      tagline="Choose a strong password to protect your PlaceTrack placement account. Previous active sessions will be signed out."
      illustration={StudentCareerIllustration}
      title="Reset Password"
      subtitle="Enter and confirm your new account password"
      serverError={serverError}
      maxWidth="max-w-md"
    >
      {!token ? (
        <div className="space-y-5">
          <div className="p-5 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3 text-rose-900" role="alert">
            <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-rose-950">Missing Reset Token</h3>
              <p className="text-xs leading-relaxed text-rose-800">
                No password reset token was found in this link. Please request a new password reset email.
              </p>
            </div>
          </div>
          <Link
            to="/forgot-password"
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl shadow-xs text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 transition"
          >
            <span>Request Password Reset</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : successMessage ? (
        <div className="space-y-5">
          <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3 text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-emerald-950">Password Updated</h3>
              <p className="text-xs leading-relaxed text-emerald-800">{successMessage}</p>
            </div>
          </div>

          <Link
            to="/login/student"
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl shadow-xs text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 transition"
          >
            <span>Continue to Sign In</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <div className="flex items-center justify-center gap-3 text-[11px] text-slate-500 pt-1">
            <Link to="/login/recruiter" className="font-semibold hover:text-teal-600">
              Recruiter Sign In
            </Link>
            <span className="text-slate-300">•</span>
            <Link to="/login/admin" className="font-semibold hover:text-blue-600">
              TPO / Admin Sign In
            </Link>
          </div>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          {/* New Password */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              New Password
            </label>
            <div className="relative rounded-xl shadow-2xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Lock className="h-4 w-4" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setValidationErrors((prev) => ({ ...prev, password: '' }));
                  setServerError('');
                }}
                disabled={isSubmitting}
                placeholder="Min. 8 characters (A-Z, a-z, 0-9)"
                autoComplete="new-password"
                className={`block w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50/60 hover:bg-white border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition ${
                  validationErrors.password ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer focus:outline-none"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {validationErrors.password && (
              <p className="mt-1 text-xs text-rose-600 font-medium">{validationErrors.password}</p>
            )}
          </div>

          {/* Confirm Password */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Confirm New Password
            </label>
            <div className="relative rounded-xl shadow-2xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Lock className="h-4 w-4" />
              </div>
              <input
                type={showConfirm ? 'text' : 'password'}
                name="confirmPassword"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setValidationErrors((prev) => ({ ...prev, confirmPassword: '' }));
                  setServerError('');
                }}
                disabled={isSubmitting}
                placeholder="Re-enter your new password"
                autoComplete="new-password"
                className={`block w-full pl-10 pr-10 py-2.5 text-sm bg-slate-50/60 hover:bg-white border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition ${
                  validationErrors.confirmPassword ? 'border-rose-400 focus:ring-rose-400' : 'border-slate-200'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer focus:outline-none"
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {validationErrors.confirmPassword && (
              <p className="mt-1 text-xs text-rose-600 font-medium">{validationErrors.confirmPassword}</p>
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
                <span>Updating password...</span>
              </>
            ) : (
              <>
                <span>Reset Password</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>
      )}
    </AuthSplitLayout>
  );
};

export default ResetPassword;
