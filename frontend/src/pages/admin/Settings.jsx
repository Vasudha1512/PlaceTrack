import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import {
  ShieldCheck,
  Shield,
  Server,
  Database,
  Lock,
  LogOut,
  Loader2,
  CheckCircle2,
  FileText,
  KeyRound,
  User,
  Sparkles
} from 'lucide-react';

const Settings = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login/admin', { replace: true });
    } catch (err) {
      console.error('Logout error:', err);
      navigate('/login/admin', { replace: true });
    }
  };

  const getInitials = (email) => {
    if (!email) return 'AD';
    return email.substring(0, 2).toUpperCase();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 bg-[#142B4A] text-white rounded-md text-[11px] font-bold uppercase tracking-wider">
              TPO Administration
            </span>
            <span className="text-xs text-slate-300">•</span>
            <span className="text-xs text-slate-600 font-medium">System Configuration & Security</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#142B4A] tracking-tight">
            System & Session Settings
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Review institutional placement controls, session credentials, and server environment status.
          </p>
        </div>

        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold transition disabled:opacity-50"
        >
          {loggingOut ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
          <span>Sign Out Session</span>
        </button>
      </div>

      {/* 2. Administrative Security & Authentication Profile */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 font-extrabold flex items-center justify-center text-sm border border-blue-100">
            {getInitials(user?.displayName || user?.email)}
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-[#142B4A]">
              {user?.displayName ? `${user.displayName} — Administrative Authority` : 'Administrative Authority Credentials'}
            </h3>
            <p className="text-xs text-slate-500 font-mono mt-0.5">{user?.email}</p>
          </div>
        </div>

        <div className="space-y-3.5 text-xs">
          <div className="flex items-center justify-between py-2 border-b border-slate-100">
            <span className="font-semibold text-slate-700">Administrator Account Email</span>
            <span className="font-mono text-slate-800 font-bold">{user?.email}</span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-slate-100">
            <span className="font-semibold text-slate-700">Authorized Access Role</span>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 uppercase tracking-wide">
              {user?.role} (TPO Officer)
            </span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-slate-100">
            <span className="font-semibold text-slate-700">Institutional Account Status</span>
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200/80 text-[11px]">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Active Institutional Authority
            </span>
          </div>
          <div className="flex items-center justify-between py-2 border-b border-slate-100">
            <span className="font-semibold text-slate-700">Cryptographic Protocol</span>
            <span className="text-slate-600 font-mono font-medium">HMAC SHA-256 JWT Bearer Token</span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="font-semibold text-slate-700">Provisioning Standard</span>
            <span className="text-slate-600 font-medium">Secure Environment Bootstrap (CLI / .env)</span>
          </div>
        </div>
      </div>

      {/* 3. Platform Architecture Health */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 text-xs font-bold text-slate-800 uppercase tracking-wider">
          <Server className="w-4 h-4 text-teal-600" />
          <span>System Environment & Infrastructure</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 bg-slate-50/70 rounded-xl border border-slate-200/60">
            <span className="text-[10px] text-slate-400 font-semibold uppercase block">Frontend Engine</span>
            <span className="font-bold text-[#142B4A] mt-1 block">React 19 + Vite</span>
            <span className="text-[11px] text-slate-500 mt-0.5 block">Tailwind CSS v4 Engine</span>
          </div>
          <div className="p-4 bg-slate-50/70 rounded-xl border border-slate-200/60">
            <span className="text-[10px] text-slate-400 font-semibold uppercase block">Backend Service</span>
            <span className="font-bold text-[#142B4A] mt-1 block">Node.js + Express.js</span>
            <span className="text-[11px] text-slate-500 mt-0.5 block">ES Modules Architecture</span>
          </div>
          <div className="p-4 bg-slate-50/70 rounded-xl border border-slate-200/60">
            <span className="text-[10px] text-slate-400 font-semibold uppercase block">Database Engine</span>
            <span className="font-bold text-[#142B4A] mt-1 block">MongoDB + Mongoose</span>
            <span className="text-[11px] text-emerald-600 mt-0.5 block font-semibold">Replica / Index Active</span>
          </div>
        </div>
      </div>

      {/* 4. Placement System Security Guidelines */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs text-xs text-slate-600 space-y-3">
        <div className="flex items-center gap-2 font-bold text-[#142B4A] text-sm">
          <ShieldCheck className="w-4 h-4 text-blue-600" />
          <span>Placement Management Security Guarantees</span>
        </div>
        <ul className="list-disc pl-5 space-y-1.5 text-slate-500 leading-relaxed">
          <li>Public administrator registration is strictly prohibited across all network endpoints.</li>
          <li>Student records, CGPA criteria, and candidate applications are protected by server-side authorization checks.</li>
          <li>Corporate partner verification is mandatory before companies can schedule placement drives.</li>
          <li>Self-deactivation of administrator accounts is disallowed to prevent administrative lockout.</li>
        </ul>
      </div>
    </div>
  );
};

export default Settings;
