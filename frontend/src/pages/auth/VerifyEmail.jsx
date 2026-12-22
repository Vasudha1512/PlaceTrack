import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import authService from '../../services/auth.service';
import AuthSplitLayout from '../../components/auth/AuthSplitLayout';
import { StudentCareerIllustration } from '../../components/auth/AuthIllustrations';
import {
  MailCheck,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  GraduationCap,
  Building2
} from 'lucide-react';

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [status, setStatus] = useState(token ? 'verifying' : 'missing'); // verifying | success | error | missing
  const [message, setMessage] = useState('');
  const [verifiedRole, setVerifiedRole] = useState('');

  useEffect(() => {
    let cancelled = false;

    const runVerification = async () => {
      if (!token) {
        setStatus('missing');
        setMessage('No verification token was found in this link.');
        return;
      }

      setStatus('verifying');
      try {
        const res = await authService.verifyEmail(token);
        if (!cancelled) {
          setStatus('success');
          setMessage(res.message || 'Your email address has been verified.');
          setVerifiedRole(res.data?.role || '');
        }
      } catch (err) {
        if (!cancelled) {
          setStatus('error');
          setMessage(
            err.response?.data?.message ||
              'Verification failed. The link may be invalid, expired, or already used.'
          );
        }
      }
    };

    runVerification();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const primaryLoginPath = verifiedRole === 'recruiter' ? '/login/recruiter' : '/login/student';
  const primaryLoginLabel = verifiedRole === 'recruiter' ? 'Continue to Recruiter Sign In' : 'Continue to Student Sign In';

  return (
    <AuthSplitLayout
      roleBadge="Email Verification"
      roleIcon={MailCheck}
      heading="Confirm Your Institutional Identity"
      tagline="Email verification ensures only verified candidates and hiring partners access campus placement drives."
      illustration={StudentCareerIllustration}
      title="Email Verification"
      subtitle="Validating your account activation token"
      maxWidth="max-w-md"
    >
      {status === 'verifying' && (
        <div className="p-6 bg-blue-50/70 border border-blue-200 rounded-2xl flex flex-col items-center text-center gap-3">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          <p className="text-sm font-bold text-slate-900">Verifying your email address...</p>
          <p className="text-xs text-slate-500">Please wait a moment while we validate your activation link.</p>
        </div>
      )}

      {status === 'success' && (
        <div className="space-y-5">
          <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3.5 text-emerald-900">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-emerald-950">Email Verified Successfully</h3>
              <p className="text-xs leading-relaxed text-emerald-800">{message}</p>
            </div>
          </div>

          <Link
            to={primaryLoginPath}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl shadow-xs text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 transition"
          >
            <span>{primaryLoginLabel}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <div className="flex items-center justify-center gap-4 text-xs text-slate-500 pt-2">
            <Link to="/login/student" className="inline-flex items-center gap-1.5 hover:text-blue-600 font-medium">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Student Portal</span>
            </Link>
            <span className="text-slate-300">•</span>
            <Link to="/login/recruiter" className="inline-flex items-center gap-1.5 hover:text-teal-600 font-medium">
              <Building2 className="w-3.5 h-3.5" />
              <span>Recruiter Portal</span>
            </Link>
          </div>
        </div>
      )}

      {(status === 'error' || status === 'missing') && (
        <div className="space-y-5">
          <div className="p-5 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3.5 text-rose-900" role="alert">
            <AlertCircle className="w-6 h-6 text-rose-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-rose-950">
                {status === 'missing' ? 'Missing Verification Token' : 'Verification Link Invalid or Expired'}
              </h3>
              <p className="text-xs leading-relaxed text-rose-800">{message}</p>
            </div>
          </div>

          <Link
            to="/resend-verification"
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl shadow-xs text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 transition"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Request New Verification Email</span>
          </Link>

          <div className="text-center text-xs text-slate-500">
            Already verified?{' '}
            <Link to="/login/student" className="font-bold text-blue-600 hover:underline">
              Back to Sign In
            </Link>
          </div>
        </div>
      )}
    </AuthSplitLayout>
  );
};

export default VerifyEmail;
