import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import AuthSplitLayout from '../../components/auth/AuthSplitLayout';
import { AdminGovernanceIllustration } from '../../components/auth/AuthIllustrations';
import {
  ShieldCheck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  ArrowRight,
  GraduationCap,
  Building2,
  AlertTriangle,
  Sparkles
} from 'lucide-react';

const AdminLogin = () => {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [demoQuickFillActive, setDemoQuickFillActive] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login, demoLogin, logout } = useAuth();
  const navigate = useNavigate();

  const localDemoEmail = import.meta.env.VITE_DEMO_ADMIN_EMAIL;
  const localDemoPassword = import.meta.env.VITE_DEMO_ADMIN_PASSWORD;
  const hasLocalDemoCredentials =
    import.meta.env.DEV &&
    import.meta.env.VITE_ENABLE_DEMO === 'true' &&
    Boolean(localDemoEmail && localDemoPassword);
  const showDemoHelper = hasLocalDemoCredentials || !import.meta.env.DEV;

  const validate = () => {
    const errors = {};
    if (!formData.email.trim()) {
      errors.email = 'Administrative email is required';
    } else if (!/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/.test(formData.email.trim())) {
      errors.email = 'Please enter a valid institutional email address';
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

    try {
      const user = demoQuickFillActive
        ? await demoLogin('admin')
        : await login(formData.email.trim(), formData.password);
      if (user.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else {
        // Enforce strict role isolation on the admin login page
        await logout();
        setServerError('Access Denied: This portal is strictly restricted to authorized Training & Placement Officers (TPO) and administrators.');
      }
    } catch (err) {
      setServerError(err.message || 'Authentication failed. Please verify administrative credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      roleBadge="TPO Administration"
      roleIcon={ShieldCheck}
      heading="Smarter Campus Placements"
      tagline="Streamline drive scheduling, candidate verification, and institutional placement governance."
      illustration={AdminGovernanceIllustration}
      title="TPO / Admin Sign In"
      subtitle="Enter your institutional administrator credentials to access the placement cell"
      serverError={serverError}
      maxWidth="max-w-md"
    >
      {/* Institutional Security Notice */}
      <div className="mb-6 p-4 bg-amber-50/80 border border-amber-200/80 rounded-xl flex items-start gap-3 text-amber-900 text-xs shadow-2xs">
        <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-bold text-amber-950">Restricted Institutional Access:</span> This portal is strictly reserved for authorized College Placement Officers and System Administrators. Public registration is disabled by institutional policy.
        </div>
      </div>

      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        {/* Administrative Email Address */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
            Institutional Email Address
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
              placeholder="admin@college.edu"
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

        {/* Administrative Password with Eye Toggle */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
              Administrative Password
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
              placeholder="••••••••••••"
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
                    email: 'admin.demo@placetrack.edu',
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
              <span>Verifying authorization...</span>
            </>
          ) : (
            <>
              <span>Sign In as Administrator</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      {/* Navigation to Other Portals */}
      <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col gap-4 text-center text-xs">
        <p className="text-slate-500">
          Need to access candidate or recruiter portals?
        </p>

        <div className="flex items-center justify-center gap-4 text-[11px] text-slate-500 font-medium">
          <Link
            to="/login/student"
            className="flex items-center gap-1.5 hover:text-slate-900 transition py-1 px-2 rounded-lg hover:bg-slate-50"
          >
            <GraduationCap className="w-3.5 h-3.5 text-blue-600" />
            <span>Student Portal</span>
          </Link>
          <span className="text-slate-300">•</span>
          <Link
            to="/login/recruiter"
            className="flex items-center gap-1.5 hover:text-slate-900 transition py-1 px-2 rounded-lg hover:bg-slate-50"
          >
            <Building2 className="w-3.5 h-3.5 text-teal-600" />
            <span>Recruiter Portal</span>
          </Link>
          <span className="text-slate-300">•</span>
          <Link
            to="/"
            className="text-slate-500 hover:text-slate-900 transition py-1 px-2 rounded-lg hover:bg-slate-50"
          >
            Public Home
          </Link>
        </div>
      </div>
    </AuthSplitLayout>
  );
};

export default AdminLogin;
