import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  GraduationCap,
  Building2,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Server,
  UserCheck,
  Briefcase,
  FileCheck2,
  Layers,
  BarChart3,
  Clock,
  Sparkles,
  ChevronRight,
  Lock,
  Cpu,
  TrendingUp,
  Award
} from 'lucide-react';
import api from '../services/api';
import useAuth from '../hooks/useAuth';

const Home = () => {
  const { user, isAuthenticated } = useAuth();
  const [healthStatus, setHealthStatus] = useState({
    loading: true,
    data: null,
    error: null,
    timestamp: null
  });

  const checkHealth = async () => {
    setHealthStatus(prev => ({ ...prev, loading: true, error: null }));
    try {
      const response = await api.get('/health');
      setHealthStatus({
        loading: false,
        data: response.data,
        error: null,
        timestamp: new Date().toLocaleTimeString()
      });
    } catch (err) {
      setHealthStatus({
        loading: false,
        data: null,
        error: err.message || 'Failed to connect to backend server',
        timestamp: new Date().toLocaleTimeString()
      });
    }
  };

  useEffect(() => {
    checkHealth();
  }, []);

  return (
    <div className="space-y-20 lg:space-y-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      {/* ============================================================ */}
      {/* SECTION B: HERO SECTION                                     */}
      {/* ============================================================ */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center pt-2 sm:pt-6">
        {/* Left Column: Headline & Calls to Action */}
        <div className="lg:col-span-7 space-y-6 text-left">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200/80 text-blue-700 text-xs font-semibold tracking-wide shadow-2xs">
            <GraduationCap className="w-4 h-4 text-blue-600" />
            <span>Campus Placement Management System</span>
          </div>

          {/* Main Headline */}
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-[1.15]">
            Next-Generation Campus Recruitment Platform for Modern Institutions
          </h1>

          {/* Description */}
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
            PlaceTrack centralizes the entire placement lifecycle. Connecting students, corporate recruiters, and training & placement officers through automated eligibility screening, transparent drive scheduling, and centralized application tracking.
          </p>

          {/* Call to Actions */}
          <div className="pt-2 flex flex-wrap items-center gap-3">
            {isAuthenticated ? (
              <Link
                to={
                  user?.role === 'admin'
                    ? '/admin/dashboard'
                    : user?.role === 'recruiter'
                      ? '/recruiter/dashboard'
                      : '/student/dashboard'
                }
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md hover:shadow-lg transition-all duration-150 cursor-pointer"
              >
                <span>Go to Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/register/student"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md hover:shadow-lg transition-all duration-150 cursor-pointer"
                >
                  <span>Get Started as Student</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/login/admin"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition-all duration-150 shadow-2xs"
                >
                  <ShieldCheck className="w-4 h-4 text-blue-400" />
                  <span>TPO Portal</span>
                </Link>
                <Link
                  to="/login/recruiter"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition-all duration-150 shadow-2xs"
                >
                  <Building2 className="w-4 h-4 text-teal-400" />
                  <span>Recruiter Portal</span>
                </Link>
              </>
            )}
          </div>

          {/* Project Reviewer Demo Showcase Pill */}
          <div className="p-3 bg-blue-50/70 border border-blue-200/70 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-700">
              <Sparkles className="w-4 h-4 text-blue-600 flex-shrink-0" />
              <span className="font-semibold text-slate-900">Showcase Demo Accounts:</span>
              <span className="text-slate-500 hidden md:inline">Instant login available</span>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <Link
                to="/login/student"
                className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-700 font-bold rounded-lg border border-blue-200 text-[11px] shadow-2xs transition"
              >
                Student Demo
              </Link>
              <Link
                to="/login/recruiter"
                className="px-2.5 py-1 bg-white hover:bg-teal-50 text-teal-700 font-bold rounded-lg border border-teal-200 text-[11px] shadow-2xs transition"
              >
                Recruiter Demo
              </Link>
              <Link
                to="/login/admin"
                className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 font-bold rounded-lg border border-slate-200 text-[11px] shadow-2xs transition"
              >
                TPO Demo
              </Link>
            </div>
          </div>

          {/* Key Assurance Badges */}
          <div className="pt-3 border-t border-slate-200/80 grid grid-cols-3 gap-3 text-xs text-slate-600">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
              <span className="font-medium truncate">Eligibility Engine</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
              <span className="font-medium truncate">Application Tracking</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 flex-shrink-0" />
              <span className="font-medium truncate">TPO Governance</span>
            </div>
          </div>
        </div>

        {/* Right Column: Interactive Product UI Mockup */}
        <div className="lg:col-span-5 relative">
          <div className="relative mx-auto w-full max-w-lg lg:max-w-none">
            {/* Ambient Background Glow */}
            <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-blue-600/20 to-teal-500/20 blur-xl opacity-75" />

            {/* Main Mockup Container Card */}
            <div className="relative rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden transition-colors">
              {/* Window Header Bar */}
              <div className="h-10 px-4 bg-slate-100/90 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                  <span className="ml-2 text-[10px] font-semibold text-slate-500 font-mono">
                    placetrack.app/dashboard
                  </span>
                </div>
                <span className="text-[10px] font-bold text-slate-700 bg-slate-200/80 px-2.5 py-0.5 rounded-md border border-slate-300">
                  Illustrative Preview — Sample Data
                </span>
              </div>

              {/* Mockup Card Body */}
              <div className="p-5 space-y-4">
                {/* Active Placement Drive Card Preview */}
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/80 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                        Sample Company (Illustrative)
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                        Software Development Engineer
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Sample Location • Full-Time
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <span className="inline-block px-2 py-0.5 rounded-md bg-blue-100 text-blue-800 font-mono text-xs font-bold">
                        Sample: 18 LPA
                      </span>
                    </div>
                  </div>

                  {/* Criteria Tags */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 font-medium">
                      Sample Min CGPA: 7.5
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 font-medium">
                      Max Backlogs: 0
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 font-medium">
                      CSE / IT
                    </span>
                  </div>

                  {/* Real-Time Verification Status */}
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Sample Candidate (Eligible: CGPA 8.8)
                    </span>
                    <span className="text-[11px] font-bold text-blue-600">
                      Sample Action →
                    </span>
                  </div>
                </div>

                {/* Candidate Recruitment Stages Pipeline */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                    <span>Sample Recruitment Pipeline</span>
                    <span className="text-emerald-600 font-bold">Shortlisted</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] font-semibold">
                    <div className="py-1 rounded bg-emerald-100 text-emerald-800 border border-emerald-300">
                      1. Applied
                    </div>
                    <div className="py-1 rounded bg-blue-600 text-white font-bold shadow-xs">
                      2. Shortlist
                    </div>
                    <div className="py-1 rounded bg-slate-100 text-slate-400">
                      3. Interview
                    </div>
                    <div className="py-1 rounded bg-slate-100 text-slate-400">
                      4. Selection
                    </div>
                  </div>
                </div>

                {/* Verified Metrics Chips */}
                <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                  <div className="p-2.5 rounded-lg border border-slate-200 bg-white flex items-center gap-2">
                    <div className="w-7 h-7 rounded-md bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs">
                      95%
                    </div>
                    <div className="leading-tight">
                      <p className="font-bold text-slate-900 text-[11px]">Sample Profile (95%)</p>
                      <p className="text-[10px] text-slate-500">Academic Details Verified</p>
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 bg-white flex items-center gap-2">
                    <div className="w-7 h-7 rounded-md bg-teal-50 text-teal-600 flex items-center justify-center">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div className="leading-tight">
                      <p className="font-bold text-slate-900 text-[11px]">Corporate Partner</p>
                      <p className="text-[10px] text-emerald-600 font-semibold">TPO Verified Status</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* SECTION C: PLATFORM FEATURES                                */}
      {/* ============================================================ */}
      <section id="features" className="space-y-10 scroll-mt-24">
        <div className="text-center space-y-3 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold tracking-wide">
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>Comprehensive Platform Architecture</span>
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight">
            Engineered for Academic Rigor & Corporate Efficiency
          </h2>
          <p className="text-sm sm:text-base text-slate-600">
            Six purpose-built capabilities designed to eliminate spreadsheet chaos and ensure complete recruitment compliance.
          </p>
        </div>

        {/* 6 Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Feature 1 */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:shadow-md transition-all duration-200 space-y-4">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <UserCheck className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                1. Student Profile Management
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                Centralized academic credentials, official university roll numbers, verified CGPA metrics, live backlogs tracking, and secure resume snapshot management.
              </p>
            </div>
          </div>

          {/* Feature 2 */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:shadow-md transition-all duration-200 space-y-4">
            <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <Briefcase className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                2. Placement Opportunity Discovery
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                Filter and discover active campus drives matching your specific department, minimum CGPA requirements, required technical competencies, and compensation packages.
              </p>
            </div>
          </div>

          {/* Feature 3 */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:shadow-md transition-all duration-200 space-y-4">
            <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <FileCheck2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                3. Application Tracking Pipeline
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                Full recruitment lifecycle transparency. Candidates track progression through Applied, Shortlisted, Selected, and Closed stages with recruiter remarks and audit timestamps.
              </p>
            </div>
          </div>

          {/* Feature 4 */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:shadow-md transition-all duration-200 space-y-4">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                4. Recruiter Company Management
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                Hiring organization registration with institutional TPO verification screening. Prevents duplicate corporate records and guarantees legitimate recruiter identities.
              </p>
            </div>
          </div>

          {/* Feature 5 */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:shadow-md transition-all duration-200 space-y-4">
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                5. Placement Drive Management
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                Verified recruiters publish campus drives with precision eligibility rules. Enforces application deadlines, maximum backlog limits, and automated candidate filtering.
              </p>
            </div>
          </div>

          {/* Feature 6 */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:shadow-md transition-all duration-200 space-y-4">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#142B4A] flex items-center justify-center">
              <BarChart3 className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                6. TPO Administration & Analytics
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                Institutional administrative oversight, partner verification review, student directory management, and exportable placement reports with CSV formula-injection protection.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* SECTION D: HOW IT WORKS                                     */}
      {/* ============================================================ */}
      <section id="how-it-works" className="space-y-10 scroll-mt-24">
        <div className="text-center space-y-3 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 text-teal-700 text-xs font-semibold tracking-wide">
            <Clock className="w-3.5 h-3.5 text-teal-600" />
            <span>Streamlined Workflow</span>
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight">
            How PlaceTrack Works in Three Steps
          </h2>
          <p className="text-sm sm:text-base text-slate-600">
            A seamless three-tier coordination system aligning students, recruiters, and placement officers.
          </p>
        </div>

        {/* 3 Step Flow */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
          {/* Step 1 */}
          <div className="relative p-6 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-4 text-left">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-extrabold text-sm flex items-center justify-center shadow-xs">
              01
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                Students Build Verified Profiles
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                Students register with their email address, complete academic records (department, CGPA, backlogs), and link their resume URL. The platform validates eligibility automatically.
              </p>
            </div>
            <div className="pt-2 text-xs font-semibold text-blue-600 flex items-center gap-1">
              <span>Automatic eligibility check</span>
              <ChevronRight className="w-3 h-3" />
            </div>
          </div>

          {/* Step 2 */}
          <div className="relative p-6 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-4 text-left">
            <div className="w-10 h-10 rounded-xl bg-teal-600 text-white font-extrabold text-sm flex items-center justify-center shadow-xs">
              02
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                Recruiters Publish Drives & Screen
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                Verified hiring partners publish targeted placement opportunities with custom criteria. Only pre-qualified students can submit applications, eliminating unqualified overhead.
              </p>
            </div>
            <div className="pt-2 text-xs font-semibold text-teal-600 flex items-center gap-1">
              <span>Pre-screened applicant pool</span>
              <ChevronRight className="w-3 h-3" />
            </div>
          </div>

          {/* Step 3 */}
          <div className="relative p-6 rounded-2xl border border-slate-200 bg-white shadow-xs space-y-4 text-left">
            <div className="w-10 h-10 rounded-xl bg-[#142B4A] text-white font-extrabold text-sm flex items-center justify-center shadow-xs">
              03
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                TPOs Orchestrate & Track Offers
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                Institutional placement officers supervise recruitment schedules, review corporate profiles, track application outcomes, and generate exportable placement reports.
              </p>
            </div>
            <div className="pt-2 text-xs font-semibold text-blue-600 flex items-center gap-1">
              <span>Institution-wide visibility</span>
              <ChevronRight className="w-3 h-3" />
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* SECTION E: SEPARATE USER PORTALS                            */}
      {/* ============================================================ */}
      <section id="portals" className="space-y-10 scroll-mt-24">
        <div className="text-center space-y-3 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold tracking-wide">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
            <span>Role-Based Ecosystem</span>
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight">
            Dedicated Workspaces for Every Stakeholder
          </h2>
          <p className="text-sm sm:text-base text-slate-600">
            Tailored interfaces designed specifically for students, corporate recruiters, and placement administrators.
          </p>
        </div>

        {/* 3 Portal Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Portal 1: Student Portal */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <GraduationCap className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-slate-900 text-lg">
                Student Portal
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                For undergraduate and graduate candidates. Browse active recruitment drives, check automated eligibility, submit job applications, manage resumes, and track recruitment progress.
              </p>
              <ul className="space-y-2 text-xs text-slate-500 pt-1">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                  <span>Active placement drive criteria & details</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                  <span>Verified academic record & skills</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                  <span>Application status tracking & recruiter remarks</span>
                </li>
              </ul>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-100">
              <Link
                to="/login/student"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition shadow-xs"
              >
                <span>Student Login</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/register/student"
                className="w-full inline-flex items-center justify-center py-2 px-4 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold transition"
              >
                <span>Create Student Account</span>
              </Link>
            </div>
          </div>

          {/* Portal 2: Recruiter Portal */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                <Building2 className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-slate-900 text-lg">
                Recruiter Portal
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                For verified corporate talent acquisition teams. Register company profiles, create recruitment drives with custom eligibility thresholds, and review pre-qualified candidates.
              </p>
              <ul className="space-y-2 text-xs text-slate-500 pt-1">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 flex-shrink-0" />
                  <span>Institutional accreditation review</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 flex-shrink-0" />
                  <span>Publish drives with custom filters</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 flex-shrink-0" />
                  <span>Direct applicant review & shortlisting</span>
                </li>
              </ul>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-100">
              <Link
                to="/login/recruiter"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition shadow-xs"
              >
                <span>Recruiter Login</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/register/recruiter"
                className="w-full inline-flex items-center justify-center py-2 px-4 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl text-xs font-semibold transition"
              >
                <span>Register Company</span>
              </Link>
            </div>
          </div>

          {/* Portal 3: TPO Portal */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-xl bg-indigo-50 text-[#142B4A] flex items-center justify-center">
                <ShieldCheck className="w-6 h-6 text-blue-600" />
              </div>
              <h3 className="font-extrabold text-slate-900 text-lg">
                TPO / Admin Portal
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                For university Training & Placement Officers and administrators. Institutional governance, partner verification approvals, student directories, and comprehensive placement analytics.
              </p>
              <ul className="space-y-2 text-xs text-slate-500 pt-1">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                  <span>Company partner verification screening</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                  <span>Student academic compliance auditing</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                  <span>Exportable placement reports (CSV)</span>
                </li>
              </ul>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-100">
              <Link
                to="/login/admin"
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#142B4A] hover:bg-[#0E2038] text-white rounded-xl text-xs font-bold transition shadow-xs"
              >
                <span>TPO Officer Login</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <div className="py-2 text-center text-[11px] text-slate-400">
                Institutional Access via Administrative Provisioning
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* SECTION F: CALL-TO-ACTION SECTION                           */}
      {/* ============================================================ */}
      <section className="rounded-3xl bg-[#142B4A] border border-white/10 p-8 sm:p-12 lg:p-16 text-center text-white space-y-6 shadow-xl relative overflow-hidden">
        {/* Decorative Ambient Shape */}
        <div className="absolute top-0 right-0 -translate-y-12 translate-x-12 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 translate-y-12 -translate-x-12 w-64 h-64 bg-teal-500/10 rounded-full blur-3xl" />

        <div className="relative max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-blue-300 text-xs font-semibold tracking-wide">
            <Award className="w-3.5 h-3.5" />
            <span>Ready for Campus Recruitment</span>
          </div>

          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
            Elevate Your Institution's Placement Operations Today
          </h2>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl mx-auto">
            A centralized, role-based platform designed for university students, corporate recruiters, and institutional placement officers collaborating efficiently on campus placements.
          </p>

          <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/register/student"
              className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md transition"
            >
              <span>Register as Student</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/register/recruiter"
              className="inline-flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold border border-white/20 transition"
            >
              <Building2 className="w-4 h-4" />
              <span>Partner as Recruiter</span>
            </Link>
            <Link
              to="/login/admin"
              className="inline-flex items-center gap-2 px-5 py-3 bg-transparent hover:bg-white/5 text-blue-300 rounded-xl text-xs font-semibold transition"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>TPO Officer Access</span>
            </Link>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* SECTION G: LIVE SYSTEM ARCHITECTURE & API HEALTH            */}
      {/* ============================================================ */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4 transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
              <Server className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                System Architecture & Live API Connectivity
              </h3>
              <p className="text-xs text-slate-500">
                Live endpoint status probe to <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-[11px]">/api/health</code>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={checkHealth}
            disabled={healthStatus.loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition disabled:opacity-50 cursor-pointer w-fit"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${healthStatus.loading ? 'animate-spin' : ''}`} />
            <span>Recheck API Health</span>
          </button>
        </div>

        <div className="pt-1">
          {healthStatus.loading ? (
            <div className="flex items-center gap-2 text-slate-500 text-xs py-2">
              <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
              <span>Checking backend server response...</span>
            </div>
          ) : healthStatus.data ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-emerald-600 font-bold">
                  <CheckCircle2 className="w-4 h-4" />
                  PlaceTrack Backend Operational (HTTP 200 OK)
                </span>
                <span className="text-[11px] text-slate-400">
                  Last checked: {healthStatus.timestamp}
                </span>
              </div>
              <div className="bg-slate-950 rounded-xl p-3 font-mono text-xs text-emerald-400 overflow-x-auto border border-slate-800 shadow-inner">
                <pre>{JSON.stringify(healthStatus.data, null, 2)}</pre>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-amber-600 font-semibold text-xs">
                <XCircle className="w-4 h-4 flex-shrink-0" />
                <span>Backend unreachable: {healthStatus.error}</span>
              </div>
              <p className="text-xs text-slate-500 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                Ensure backend server is running on port 5000.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default Home;
