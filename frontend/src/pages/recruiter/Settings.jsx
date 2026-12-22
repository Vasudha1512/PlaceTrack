import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import companyService from '../../services/company.service';
import { 
  Building2, 
  Shield, 
  KeyRound, 
  Bell, 
  CheckCircle2, 
  LogOut, 
  Loader2, 
  Clock, 
  AlertCircle,
  ExternalLink,
  Mail,
  UserCheck,
  ChevronRight,
  ShieldCheck
} from 'lucide-react';

const Settings = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const [company, setCompany] = useState(null);

  useEffect(() => {
    let isMounted = true;
    const fetchCompany = async () => {
      try {
        const res = await companyService.getMyCompany();
        if (isMounted) {
          if (res?.success && res.data) {
            setCompany(res.data);
          } else {
            setCompany(null);
          }
        }
      } catch (err) {
        console.error('Failed to load company in settings:', err);
        if (isMounted) setCompany(null);
      }
    };
    fetchCompany();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login/recruiter', { replace: true });
    } catch (err) {
      console.error('Logout error:', err);
      navigate('/login/recruiter', { replace: true });
    }
  };

  const recruiterProfile = user?.recruiterProfile || {};
  // The Company document is the single source of truth for company verification.
  // When no Company document exists, the status is strictly 'not_submitted'.
  const verificationStatus = company ? (company.verificationStatus || 'pending') : 'not_submitted';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 bg-[#142B4A] text-white rounded-md text-[11px] font-bold uppercase tracking-wider">
              Recruiter Account Control
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-600 font-medium">Corporate Security & Preferences</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Account & Security Settings</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Review corporate partner credentials, verification records, and session controls.
          </p>
        </div>

        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold transition disabled:opacity-50"
        >
          {loggingOut ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
          <span>Sign Out</span>
        </button>
      </div>

      {/* 2. Account Credentials & Security Status */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 text-xs font-bold text-slate-800 uppercase tracking-wider">
          <Shield className="w-4 h-4 text-blue-600" />
          <span>Security & Authentication Status</span>
        </div>

        <div className="space-y-3 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2 border-b border-slate-50 gap-1">
            <span className="font-semibold text-slate-700">Corporate Email Address</span>
            <span className="font-mono text-slate-900 font-semibold">{user?.email}</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2 border-b border-slate-50 gap-1">
            <span className="font-semibold text-slate-700">Access Role</span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 uppercase self-start sm:self-auto">
              {user?.role || 'Recruiter'}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2 border-b border-slate-50 gap-1">
            <span className="font-semibold text-slate-700">Account Status</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Active and authorized
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between py-2 gap-1">
            <span className="font-semibold text-slate-700">Authentication Method</span>
            <span className="text-slate-600">Secure session authentication</span>
          </div>
        </div>
      </div>

      {/* 3. Corporate Partner Credentials */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
            <Building2 className="w-4 h-4 text-blue-600" />
            <span>Organization Registration Details</span>
          </div>
          <Link to="/recruiter/company" className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1">
            <span>Manage Company Profile</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
            <span className="text-[11px] text-slate-400 block font-medium uppercase">Company Name</span>
            <span className="font-bold text-slate-900 mt-1 block text-sm">
              {company?.companyName || recruiterProfile.companyName || 'Not configured'}
            </span>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
            <span className="text-[11px] text-slate-400 block font-medium uppercase">Designation / Role</span>
            <span className="font-bold text-slate-900 mt-1 block text-sm">
              {recruiterProfile.designation || 'Not specified'}
            </span>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
            <span className="text-[11px] text-slate-400 block font-medium uppercase">Corporate Website</span>
            <span className="font-semibold text-slate-800 mt-1 block truncate font-mono">
              {company?.website || recruiterProfile.companyWebsite || 'Not specified'}
            </span>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
            <span className="text-[11px] text-slate-400 block font-medium uppercase">TPO Verification Status</span>
            {verificationStatus === 'not_submitted' ? (
              <span className="inline-flex items-center gap-1 font-bold px-2.5 py-0.5 rounded-full text-[11px] mt-1 uppercase border bg-amber-50 text-amber-700 border-amber-200">
                <AlertCircle className="w-3 h-3 text-amber-500" />
                Complete Setup Required
              </span>
            ) : verificationStatus === 'verified' ? (
              <span className="inline-flex items-center gap-1 font-bold px-2.5 py-0.5 rounded-full text-[11px] mt-1 uppercase border bg-emerald-50 text-emerald-700 border-emerald-200">
                <ShieldCheck className="w-3 h-3 text-emerald-500" />
                Verified Partner
              </span>
            ) : verificationStatus === 'rejected' ? (
              <span className="inline-flex items-center gap-1 font-bold px-2.5 py-0.5 rounded-full text-[11px] mt-1 uppercase border bg-rose-50 text-rose-700 border-rose-200">
                <AlertCircle className="w-3 h-3 text-rose-500" />
                Rejected by TPO
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-bold px-2.5 py-0.5 rounded-full text-[11px] mt-1 uppercase border bg-amber-50 text-amber-700 border-amber-200">
                <Clock className="w-3 h-3 text-amber-500" />
                Pending Review
              </span>
            )}
          </div>
        </div>

        {verificationStatus === 'rejected' && company?.rejectionReason && (
          <div className="p-3 bg-rose-50/80 border border-rose-200 rounded-lg text-rose-900 text-xs mt-3">
            <span className="font-bold block text-[11px] uppercase tracking-wider text-rose-700 mb-0.5">
              Reason Provided by TPO:
            </span>
            "{company.rejectionReason}"
          </div>
        )}
      </div>

      {/* 4. Placement Communication & Alerts */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-3">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 text-xs font-bold text-slate-800 uppercase tracking-wider">
          <Bell className="w-4 h-4 text-blue-600" />
          <span>Placement Communications & Updates</span>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          Student applications, drive deadline reminders, and institutional verification updates are delivered directly to your registered corporate email: <strong className="text-slate-800 font-mono">{user?.email}</strong>.
        </p>
      </div>

      {/* 5. Session Sign Out Card */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Active Recruiter Session
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Safely terminate your current authenticated session on this device.
          </p>
        </div>

        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold transition disabled:opacity-50"
        >
          {loggingOut ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
          <span>Sign Out Session</span>
        </button>
      </div>
    </div>
  );
};

export default Settings;
