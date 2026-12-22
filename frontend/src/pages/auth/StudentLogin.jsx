import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import AuthSplitLayout from '../../components/auth/AuthSplitLayout';
import { StudentCareerIllustration } from '../../components/auth/AuthIllustrations';
import {
  GraduationCap,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  ArrowRight,
  Building2,
  ShieldCheck,
  Sparkles
} from 'lucide-react';

const StudentLogin = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [demoQuickFillActive, setDemoQuickFillActive] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login, demoLogin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const localDemoEmail = import.meta.env.VITE_DEMO_STUDENT_EMAIL;
  const localDemoPassword = import.meta.env.VITE_DEMO_STUDENT_PASSWORD;
  const hasLocalDemoCredentials =
    import.meta.env.DEV &&
    import.meta.env.VITE_ENABLE_DEMO === 'true' &&
    Boolean(localDemoEmail && localDemoPassword);
  const showDemoHelper = hasLocalDemoCredentials || !import.meta.env.DEV;

  const from = location.state?.from?.pathname || '/student/dashboard';

  const validate = () => {
    const errors = {};
    if (!formData.email.trim()) {
      errors.email = 'Email address is required';
    } else if (!/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/.test(formData.email.trim())) {
      errors.email = 'Please enter a valid email address';
    }

    if (!formData.password) {
      errors.password = 'Password is required';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setDemoQuickFillActive(false);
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
    setNeedsVerification(false);

    try {
      const user = demoQuickFillActive
        ? await demoLogin('student')
        : await login(formData.email.trim(), formData.password);
      if (user.role === 'student') {
        navigate(from, { replace: true });
      } else {
        await logout();
        setServerError('Access Denied: This login page is strictly for Student accounts. Please use the Recruiter or TPO/Admin portal.');
      }
    } catch (err) {
      setServerError(err.message || 'Authentication failed. Please verify credentials.');
      setNeedsVerification(Boolean(err.requiresEmailVerification));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      roleBadge="Student Portal"
      roleIcon={GraduationCap}
      heading="Build Your Career Future"
      tagline="Discover verified campus opportunities, apply with ease, and track your selection journey."
      illustration={StudentCareerIllustration}
      title="Student Sign In"
      subtitle="Enter your academic credentials to access your placement dashboard"
      serverError={serverError}
      maxWidth="max-w-md"
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        {/* Email Address */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
            Email Address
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
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
              Password
            </label>
            <Link to="/forgot-password" className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 hover:underline">
              Forgot password?
            </Link>
          </div>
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
              autoComplete="current-password"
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

        {needsVerification && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-2 text-xs text-amber-900">
            <span>Email not verified yet?</span>
            <Link to="/resend-verification" className="font-bold text-blue-700 hover:underline">
              Resend verification email
            </Link>
          </div>
        )}

        {/* Demo Account Quick-Fill Helper */}
        {showDemoHelper && (
          <div className="p-3 bg-slate-50 border border-slate-200/90 rounded-xl flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-600">
              <Sparkles className="w-4 h-4 text-blue-600 flex-shrink-0" />
              <span className="font-medium text-[11px]">
                {hasLocalDemoCredentials ? 'Testing locally?' : 'Demo account access'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (hasLocalDemoCredentials) {
                  setFormData({
                    email: localDemoEmail,
                    password: localDemoPassword
                  });
                  setDemoQuickFillActive(false);
                } else {
                  setFormData({
                    email: 'student.demo@placetrack.edu',
                    password: '••••••••••••'
                  });
                  setDemoQuickFillActive(true);
                }
                setValidationErrors({});
                setServerError('');
              }}
              className="px-2.5 py-1 text-[11px] font-bold text-blue-700 bg-blue-100/80 hover:bg-blue-200/80 rounded-lg transition cursor-pointer"
            >
              Fill Demo Credentials
            </button>
          </div>
        )}

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full mt-2 flex items-center justify-center gap-2 py-3 px-4 rounded-xl shadow-xs text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 cursor-pointer transition"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <span>Sign In as Student</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      {/* Switcher & Registration Options */}
      <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col gap-4 text-center text-xs">
        <p className="text-slate-600">
          Don't have a student account?{' '}
          <Link to="/register/student" className="font-bold text-blue-600 hover:text-blue-700 hover:underline">
            Register as Student
          </Link>
        </p>

        <div className="pt-2 border-t border-slate-100/80 flex items-center justify-center gap-4 text-[11px] text-slate-500 font-medium">
          <Link
            to="/login/recruiter"
            className="flex items-center gap-1.5 hover:text-slate-900 transition py-1 px-2 rounded-lg hover:bg-slate-50"
          >
            <Building2 className="w-3.5 h-3.5 text-teal-600" />
            <span>Recruiter Portal</span>
          </Link>
          <span className="text-slate-300">•</span>
          <Link
            to="/login/admin"
            className="flex items-center gap-1.5 hover:text-slate-900 transition py-1 px-2 rounded-lg hover:bg-slate-50"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
            <span>TPO Admin</span>
          </Link>
        </div>
      </div>
    </AuthSplitLayout>
  );
};

export default StudentLogin;
