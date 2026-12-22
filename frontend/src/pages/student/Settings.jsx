import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { 
  Settings as SettingsIcon, 
  Shield, 
  KeyRound, 
  CheckCircle2, 
  LogOut, 
  User as UserIcon, 
  Hash, 
  BookOpen, 
  Award,
  Loader2,
  Calendar,
  Mail,
  ShieldCheck
} from 'lucide-react';

const Settings = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const profile = user?.studentProfile || {};

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login/student', { replace: true });
    } catch (err) {
      console.error('Logout error:', err);
      navigate('/login/student', { replace: true });
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-md text-[11px] font-bold uppercase tracking-wider">
              Account Control
            </span>
            <span className="text-xs text-slate-300">•</span>
            <span className="text-xs text-slate-500 font-medium">Security & Preferences</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Account Settings</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Review your credentials, university enrollment identifiers, and session status.
          </p>
        </div>

        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold transition disabled:opacity-50 cursor-pointer focus:outline-none focus:ring-2 focus:ring-rose-500"
        >
          {loggingOut ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
          <span>Sign Out</span>
        </button>
      </div>

      {/* 1. Security & Authentication Status */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 text-xs font-bold text-slate-800 uppercase tracking-wider">
          <Shield className="w-4 h-4 text-blue-600" />
          <span>Security & Authentication Status</span>
        </div>
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between py-2 border-b border-slate-50">
            <span className="font-semibold text-slate-700">Account Email</span>
            <span className="font-mono text-slate-800">{user?.email}</span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-slate-50">
            <span className="font-semibold text-slate-700">Access Role</span>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 uppercase">
              {user?.role}
            </span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-slate-50">
            <span className="font-semibold text-slate-700">Account Status</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Active & Verified
            </span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="font-semibold text-slate-700">Authentication</span>
            <span className="text-slate-600">Secure session authentication</span>
          </div>
        </div>
      </div>

      {/* 2. Student Enrollment Snapshot */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 text-xs font-bold text-slate-800 uppercase tracking-wider">
          <UserIcon className="w-4 h-4 text-blue-600" />
          <span>Academic Enrollment Record</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
            <span className="text-[11px] text-slate-400 block font-medium">Candidate Name</span>
            <span className="font-bold text-slate-800 mt-0.5 block">{profile.fullName || 'Not configured'}</span>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
            <span className="text-[11px] text-slate-400 block font-medium">University Roll Number</span>
            <span className="font-bold text-slate-800 mt-0.5 block font-mono">{profile.rollNumber || 'Not configured'}</span>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
            <span className="text-[11px] text-slate-400 block font-medium">Department</span>
            <span className="font-bold text-slate-800 mt-0.5 block">{profile.department || 'Not configured'}</span>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
            <span className="text-[11px] text-slate-400 block font-medium">Graduation Year</span>
            <span className="font-bold text-slate-800 mt-0.5 block">{profile.graduationYear || '2026'}</span>
          </div>
        </div>
      </div>

      {/* 3. Session & Logout */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Active Session</h2>
          <p className="text-xs text-slate-500 mt-0.5">End your current session across this browser securely.</p>
        </div>

        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold shadow-xs transition disabled:opacity-50 cursor-pointer focus:outline-none focus:ring-2 focus:ring-rose-500"
        >
          {loggingOut ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
          <span>Sign Out of Portal</span>
        </button>
      </div>
    </div>
  );
};

export default Settings;