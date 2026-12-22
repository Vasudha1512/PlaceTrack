import React, { useState } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import {
  GraduationCap,
  ShieldCheck,
  HeartHandshake,
  LogIn,
  UserPlus,
  LayoutDashboard,
  LogOut,
  Building2,
  Menu,
  X,
  Sparkles
} from 'lucide-react';

const MainLayout = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const isHomePage = location.pathname === '/';
  const isAuthPage = location.pathname.startsWith('/login') || location.pathname.startsWith('/register');

  if (isAuthPage) {
    return <Outlet />;
  }

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 text-slate-800 transition-colors font-sans">
      {/* Top Navbar */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-2xs transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand Logo */}
          <div className="flex items-center gap-8">
            <Link
              to="/"
              className="flex items-center gap-2.5 font-bold text-xl text-blue-600 hover:opacity-90 transition outline-none focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 rounded-lg py-1"
            >
              <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                <GraduationCap className="w-5 h-5" />
              </div>
              <span className="tracking-tight text-slate-900 font-extrabold">PlaceTrack</span>
            </Link>

            {/* Desktop Anchor Navigation (when on Home page) */}
            {isHomePage && (
              <nav className="hidden lg:flex items-center gap-6 text-xs font-semibold text-slate-600">
                <a href="#features" className="hover:text-blue-600 transition">
                  Features
                </a>
                <a href="#how-it-works" className="hover:text-blue-600 transition">
                  How It Works
                </a>
                <a href="#portals" className="hover:text-blue-600 transition">
                  Portals
                </a>
              </nav>
            )}
          </div>

          {/* Desktop Right Actions */}
          <div className="hidden md:flex items-center gap-3 text-xs font-semibold">
            {isAuthenticated ? (
              <div className="flex items-center gap-3">
                {user?.role === 'admin' ? (
                  <Link
                    to="/admin/dashboard"
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-[#142B4A] text-white rounded-xl hover:bg-slate-800 shadow-xs transition"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                    <span>TPO Dashboard</span>
                  </Link>
                ) : user?.role === 'recruiter' ? (
                  <Link
                    to="/recruiter/dashboard"
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-[#142B4A] text-white rounded-xl hover:bg-slate-800 shadow-xs transition"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    <span>Recruiter Dashboard</span>
                  </Link>
                ) : (
                  <Link
                    to="/student/dashboard"
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 shadow-xs transition"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    <span>Student Dashboard</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-1 px-3 py-2 text-slate-600 hover:text-rose-600 rounded-xl hover:bg-slate-100 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 lg:gap-3">
                <Link
                  to="/login/student"
                  className="flex items-center gap-1.5 px-3 py-2 text-slate-700 hover:text-blue-600 rounded-xl hover:bg-slate-100 transition"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Student Login</span>
                </Link>
                <Link
                  to="/register/student"
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 shadow-xs transition font-bold"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Student Register</span>
                </Link>
                <div className="h-4 w-px bg-slate-200" />
                <Link
                  to="/login/recruiter"
                  className="px-2.5 py-1.5 text-slate-600 hover:text-slate-900 transition"
                >
                  Recruiter Portal
                </Link>
                <Link
                  to="/login/admin"
                  className="px-2.5 py-1.5 text-slate-600 hover:text-slate-900 transition"
                >
                  TPO Portal
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Actions: Hamburger Button */}
          <div className="flex md:hidden items-center">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(prev => !prev)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-3 shadow-xl transition-all">
            {isHomePage && (
              <div className="pb-3 border-b border-slate-100 flex flex-col space-y-2 text-xs font-semibold text-slate-600">
                <a
                  href="#features"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-2 py-1.5 rounded-lg hover:bg-slate-100"
                >
                  Platform Features
                </a>
                <a
                  href="#how-it-works"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-2 py-1.5 rounded-lg hover:bg-slate-100"
                >
                  How It Works
                </a>
                <a
                  href="#portals"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-2 py-1.5 rounded-lg hover:bg-slate-100"
                >
                  User Portals
                </a>
              </div>
            )}

            {isAuthenticated ? (
              <div className="space-y-2">
                {user?.role === 'admin' ? (
                  <Link
                    to="/admin/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-2 w-full py-2.5 bg-[#142B4A] text-white rounded-xl text-xs font-bold"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Go to TPO Dashboard</span>
                  </Link>
                ) : user?.role === 'recruiter' ? (
                  <Link
                    to="/recruiter/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-2 w-full py-2.5 bg-[#142B4A] text-white rounded-xl text-xs font-bold"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Go to Recruiter Dashboard</span>
                  </Link>
                ) : (
                  <Link
                    to="/student/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-2 w-full py-2.5 bg-blue-600 text-white rounded-xl text-xs font-bold"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Go to Student Dashboard</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="flex items-center justify-center gap-2 w-full py-2 text-rose-600 text-xs font-semibold hover:bg-rose-50 rounded-xl"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout Session</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2 text-xs font-semibold">
                <Link
                  to="/login/student"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 w-full px-3 py-2.5 text-slate-700 hover:bg-slate-100 rounded-xl"
                >
                  <LogIn className="w-4 h-4 text-blue-600" />
                  <span>Student Login</span>
                </Link>
                <Link
                  to="/register/student"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center gap-2 w-full py-2.5 bg-blue-600 text-white rounded-xl font-bold shadow-xs"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Register as Student</span>
                </Link>
                <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
                  <Link
                    to="/login/recruiter"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-100 text-slate-800 rounded-xl text-center"
                  >
                    <Building2 className="w-3.5 h-3.5 text-teal-600" />
                    <span>Recruiter Portal</span>
                  </Link>
                  <Link
                    to="/login/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-center gap-1.5 py-2 px-3 bg-slate-100 text-slate-800 rounded-xl text-center"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                    <span>TPO Portal</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 w-full">
        <Outlet />
      </main>

      {/* Structured SaaS Footer */}
      <footer className="border-t border-slate-200 bg-white text-slate-600 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
            {/* Brand Column */}
            <div className="space-y-3 md:col-span-1">
              <Link to="/" className="flex items-center gap-2 font-bold text-lg text-blue-600">
                <div className="p-1.5 bg-blue-50 rounded-lg text-blue-600">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <span className="font-extrabold text-slate-900 tracking-tight">PlaceTrack</span>
              </Link>
              <p className="text-xs text-slate-500 leading-relaxed">
                Centralized campus placement management software connecting students, corporate recruiters, and training & placement officers.
              </p>
              <div className="pt-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  MERN Production Stack
                </span>
              </div>
            </div>

            {/* User Portals Column */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3">
                User Portals
              </h4>
              <ul className="space-y-2 text-xs">
                <li>
                  <Link to="/login/student" className="hover:text-blue-600 transition">
                    Student Placement Portal
                  </Link>
                </li>
                <li>
                  <Link to="/register/student" className="hover:text-blue-600 transition">
                    Student Registration
                  </Link>
                </li>
                <li>
                  <Link to="/login/recruiter" className="hover:text-blue-600 transition">
                    Corporate Recruiter Portal
                  </Link>
                </li>
                <li>
                  <Link to="/register/recruiter" className="hover:text-blue-600 transition">
                    Company Registration
                  </Link>
                </li>
                <li>
                  <Link to="/login/admin" className="hover:text-blue-600 transition">
                    TPO / Officer Administration
                  </Link>
                </li>
              </ul>
            </div>

            {/* Platform Capabilities Column */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3">
                Platform Capabilities
              </h4>
              <ul className="space-y-2 text-xs">
                <li>
                  <a href="#features" className="hover:text-blue-600 transition">
                    Eligibility Engine
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-blue-600 transition">
                    Application Lifecycle Tracking
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-blue-600 transition">
                    Company Accreditation Screening
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-blue-600 transition">
                    Placement Drive Scheduling
                  </a>
                </li>
                <li>
                  <a href="#features" className="hover:text-blue-600 transition">
                    Formula-Safe CSV Exports
                  </a>
                </li>
              </ul>
            </div>

            {/* Security & Technology Column */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3">
                Security & Technology
              </h4>
              <ul className="space-y-2 text-xs">
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
                  <span>Role-Based Access Control (RBAC)</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
                  <span>JWT Authentication & Password Hashing</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
                  <span>CSV Formula-Injection Protection</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
                  <span>MongoDB Document Persistence</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <p>© {new Date().getFullYear()} PlaceTrack — Campus Placement Management System</p>
            <div className="flex items-center gap-1 text-slate-400">
              <HeartHandshake className="w-4 h-4 text-blue-500" />
              <span>Engineered for University Placement Cells</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default MainLayout;
