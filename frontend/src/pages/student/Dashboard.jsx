import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import studentService from '../../services/student.service';
import StatusPipelineChart from '../../components/analytics/StatusPipelineChart';
import { formatDate, formatRelativeTime, formatExactDateTime } from '../../utils/formatters';
import {
  Sparkles,
  Briefcase,
  FileCheck,
  CheckCircle2,
  Clock,
  AlertCircle,
  Calendar,
  Award,
  Inbox,
  Loader2,
  RefreshCw,
  ChevronRight,
  ShieldCheck,
  TrendingUp,
  Compass
} from 'lucide-react';

const Dashboard = () => {
  const { user, updateUser } = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await studentService.getDashboardAnalytics();
      if (res?.success && res.data) {
        setAnalytics(res.data);
        if (res.data.student) {
          updateUser(res.data.student);
        }
      } else {
        throw new Error(res?.message || 'Unable to load student analytics.');
      }
    } catch (err) {
      console.error('Failed to load student dashboard analytics:', err);
      setError(err.response?.data?.message || 'Unable to load dashboard analytics. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const profile = analytics?.student?.studentProfile || user?.studentProfile || {};
  const completionPercentage = analytics?.profileCompletion ?? 0;
  const eligibility = analytics?.eligibility || {
    statusLabel: 'Checking...',
    isProfileReady: false,
    totalApprovedActiveDrives: 0,
    eligibleDrivesCount: 0,
    hasResume: false,
    skillsCount: 0
  };
  const appSummary = analytics?.applicationSummary || {
    totalApplications: 0,
    activePipelineCount: 0,
    selectionRate: 0,
    applied: 0,
    under_review: 0,
    shortlisted: 0,
    selected: 0,
    rejected: 0
  };
  const recentApplications = analytics?.recentApplications || [];
  const recommendedOpportunities = analytics?.recommendedOpportunities || [];

  const isPlaced = (appSummary.selected || 0) > 0;

  const getStatusBadge = (status) => {
    switch (status) {
      case 'selected':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Selected
          </span>
        );
      case 'shortlisted':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3 h-3 text-amber-600" />
            Shortlisted
          </span>
        );
      case 'under_review':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <Clock className="w-3 h-3 text-indigo-600" />
            Under Review
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <AlertCircle className="w-3 h-3 text-rose-600" />
            Rejected
          </span>
        );
      case 'applied':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <FileCheck className="w-3 h-3 text-blue-600" />
            Applied
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Welcome Hero Banner */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-md text-[11px] font-bold uppercase tracking-wider">
              Student Placement Portal
            </span>
            <span className="text-xs text-slate-300">•</span>
            <span className="text-xs text-slate-500 font-medium">
              Batch of {profile.graduationYear || '2026'}
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Welcome back, {profile.fullName || user?.email?.split('@')[0] || 'Student'}!
          </h1>
          <p className="text-xs text-slate-500">
            Track your academic eligibility, live application progress, and tailored campus placement opportunities.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={fetchDashboardData}
            disabled={loading}
            aria-label="Refresh analytics"
            className="p-2 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-lg border border-slate-200 text-xs transition disabled:opacity-50 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <Link
            to="/student/opportunities"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Browse Drives</span>
          </Link>
          <Link
            to="/student/applications"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 transition cursor-pointer focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            <FileCheck className="w-3.5 h-3.5 text-slate-600" />
            <span>My Applications</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between text-rose-800 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={fetchDashboardData} className="font-semibold underline hover:text-rose-900 cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* 2. Four Student Analytics KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Eligible Drives */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs hover:border-teal-200 transition">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Eligible Drives</span>
            <div className="p-2 bg-teal-50 text-teal-600 rounded-lg">
              <Briefcase className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-teal-700">
              {loading ? '-' : eligibility.eligibleDrivesCount}
            </span>
            <span className="text-[11px] text-slate-400 font-normal">
              of {loading ? '-' : eligibility.totalApprovedActiveDrives} approved active
            </span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Matched via academic &amp; skill eligibility rules
          </p>
        </div>

        {/* KPI 2: Total Applications */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs hover:border-blue-200 transition">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Applications</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <FileCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900">
              {loading ? '-' : appSummary.totalApplications}
            </span>
            <span className="text-[11px] text-slate-400 font-normal">
              ({loading ? '-' : appSummary.activePipelineCount} in progress)
            </span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Applied: {appSummary.applied} • Under Review: {appSummary.under_review}
          </p>
        </div>

        {/* KPI 3: Shortlisted & Offers */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs hover:border-emerald-200 transition">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Offers &amp; Shortlists</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-emerald-600">
              {loading ? '-' : appSummary.selected}
            </span>
            <span className="text-[11px] text-slate-400 font-normal">
              selected • {loading ? '-' : appSummary.shortlisted} shortlisted
            </span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Selection conversion: {appSummary.selectionRate}%
          </p>
        </div>

        {/* KPI 4: Eligibility & Readiness */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs hover:border-amber-200 transition">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Eligibility Status</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-extrabold text-[#142B4A] truncate">
              {loading ? '-' : eligibility.statusLabel}
            </span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Profile readiness: <strong className="text-blue-600">{completionPercentage}%</strong> • CGPA {Number(profile.CGPA || 0).toFixed(2)}
          </p>
        </div>
      </div>

      {/* 3. Profile Completion Indicator */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Profile Readiness Indicator</h2>
          </div>
          <span className="text-xs font-extrabold text-blue-600">{completionPercentage}% Completed</span>
        </div>
        <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
          <div
            className={`h-2.5 rounded-full transition-all duration-500 ${
              completionPercentage >= 80 ? 'bg-emerald-500' : completionPercentage >= 50 ? 'bg-blue-600' : 'bg-amber-500'
            }`}
            style={{ width: `${completionPercentage}%` }}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between text-xs text-slate-500 gap-2">
          <p>
            {completionPercentage === 100
              ? 'Your profile is complete and ready for corporate recruiter evaluation.'
              : completionPercentage >= 80
                ? 'Your profile is nearly complete. Add the remaining details to improve recruiter visibility.'
                : 'Complete your CGPA, resume URL, and skills to maximize shortlisting visibility.'}
          </p>
          {completionPercentage < 100 && (
            <Link to="/student/profile" className="text-blue-600 font-semibold hover:underline">
              Complete Profile →
            </Link>
          )}
        </div>
      </div>

      {/* 4. Analytics Charts & Application Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <StatusPipelineChart
          title="Application Status Breakdown"
          subtitle="Live distribution across all 5 recruitment stages"
          counts={appSummary}
          total={appSummary.totalApplications}
          loading={loading}
          emptyTitle="No Applications Submitted Yet"
          emptyDescription="Apply to eligible placement drives to track your progress across Applied, Under Review, Shortlisted, Selected, and Rejected stages."
        />

        {/* Application Funnel & Academic Snapshot */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-teal-600" />
                <span>Application Progress &amp; Academic Snapshot</span>
              </h2>
              <Link to="/student/profile" className="text-xs font-semibold text-blue-600 hover:underline">
                Edit Profile
              </Link>
            </div>

            {/* Stage Progress Meters */}
            <div className="mt-4 space-y-3">
              {[
                { label: 'Active Screening (Applied + Under Review)', count: (appSummary.applied || 0) + (appSummary.under_review || 0), color: 'bg-blue-600' },
                { label: 'Shortlisted for Interviews', count: appSummary.shortlisted || 0, color: 'bg-amber-500' },
                { label: 'Confirmed Selections / Offers', count: appSummary.selected || 0, color: 'bg-teal-600' }
              ].map((step) => {
                const widthPct =
                  appSummary.totalApplications > 0
                    ? Math.round((step.count / appSummary.totalApplications) * 100)
                    : 0;
                return (
                  <div key={step.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">{step.label}</span>
                      <span className="font-mono font-bold text-slate-900">
                        {step.count} ({widthPct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${step.color}`} style={{ width: `${widthPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3 mt-5 pt-4 border-t border-slate-100 text-xs">
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">Department</span>
                <span className="font-bold text-slate-800 truncate block mt-0.5">
                  {profile.department || 'Not set'}
                </span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">Academic Standing</span>
                <span className="font-bold text-slate-800 block mt-0.5">
                  CGPA {Number(profile.CGPA || 0).toFixed(2)} • {profile.backlogs ?? 0} Backlogs
                </span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">Roll Number</span>
                <span className="font-bold font-mono text-slate-800 block mt-0.5">
                  {profile.rollNumber || 'Not set'}
                </span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                <span className="text-[10px] text-slate-400 uppercase font-semibold block">Placement Status</span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 mt-0.5 rounded-full text-[10px] font-bold border ${
                    isPlaced
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : appSummary.totalApplications > 0
                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {isPlaced ? 'Placed / Selected' : appSummary.totalApplications > 0 ? 'Active Applicant' : 'Seeking Opportunities'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Recommended Opportunities & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recommended Eligible Opportunities (Not Yet Applied) */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-slate-800 font-bold text-xs uppercase tracking-wider">
                <Compass className="w-4 h-4 text-teal-600" />
                <span>Recommended Eligible Openings ({recommendedOpportunities.length})</span>
              </div>
              <Link to="/student/opportunities" className="text-xs text-blue-600 hover:underline font-semibold">
                Explore All ({eligibility.eligibleDrivesCount})
              </Link>
            </div>

            {loading ? (
              <div className="py-12 flex flex-col items-center justify-center text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin mb-2 text-blue-600" />
                <span className="text-xs">Evaluating eligibility engine...</span>
              </div>
            ) : recommendedOpportunities.length === 0 ? (
              <div className="py-10 flex flex-col items-center justify-center text-center px-4">
                <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mb-3">
                  <Inbox className="w-6 h-6" />
                </div>
                <h3 className="text-xs font-bold text-slate-700">No Pending Eligible Recommendations</h3>
                <p className="text-[11px] text-slate-400 max-w-xs mt-1">
                  {eligibility.eligibleDrivesCount > 0
                    ? 'You have already applied to all active drives matching your eligibility profile.'
                    : 'No active approved drives currently match your department, CGPA, backlog, and skill profile.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 mt-2">
                {recommendedOpportunities.map((drive) => (
                  <div key={drive._id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">{drive.jobTitle}</span>
                        <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[10px] font-semibold">
                          Eligible
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                        {drive.company?.companyName || 'Corporate Partner'} • {drive.jobLocation}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 mt-1">
                        <span className="font-semibold text-blue-600">{drive.package}</span>
                        <span>•</span>
                        <span>Deadline: {formatDate(drive.applicationDeadline)}</span>
                      </div>
                    </div>
                    <Link
                      to={`/student/opportunities?driveId=${drive._id}`}
                      className="px-2.5 py-1 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-md transition flex-shrink-0"
                    >
                      Apply
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 mt-3 text-right">
            <Link to="/student/opportunities" className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline">
              <span>View all eligible drives</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Recent Application Activity */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 text-slate-800 font-bold text-xs uppercase tracking-wider">
                <Calendar className="w-4 h-4 text-blue-600" />
                <span>Recent Application Activity</span>
              </div>
              <Link to="/student/applications" className="text-xs text-blue-600 hover:underline font-semibold">
                View all ({appSummary.totalApplications})
              </Link>
            </div>

            {loading ? (
              <div className="py-12 flex flex-col items-center justify-center text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin mb-2 text-blue-600" />
                <span className="text-xs">Loading applications...</span>
              </div>
            ) : recentApplications.length === 0 ? (
              <div className="py-10 flex flex-col items-center justify-center text-center px-4">
                <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mb-3">
                  <FileCheck className="w-6 h-6" />
                </div>
                <h3 className="text-xs font-bold text-slate-700">No Application Activity</h3>
                <p className="text-[11px] text-slate-400 max-w-xs mt-1">
                  You haven&apos;t submitted any job applications yet. Browse active placement opportunities to start applying.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 mt-2">
                {recentApplications.slice(0, 4).map((app) => (
                  <Link
                    key={app._id}
                    to={`/student/applications?applicationId=${app._id}`}
                    className="py-3 flex items-start justify-between gap-3 hover:bg-slate-50/80 px-1.5 rounded-lg transition"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {app.placementDrive?.jobTitle || 'Placement Position'}
                      </p>
                      <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                        {app.placementDrive?.company?.companyName || 'Corporate Partner'} • {app.placementDrive?.package || ''}
                      </p>
                      <p
                        className="text-[10px] text-slate-400 mt-1"
                        title={formatExactDateTime(app.updatedAt || app.appliedAt || app.createdAt)}
                      >
                        {formatRelativeTime(app.updatedAt || app.appliedAt || app.createdAt)} • Applied{' '}
                        {formatDate(app.appliedAt || app.createdAt)}
                      </p>
                    </div>
                    <div className="flex-shrink-0">{getStatusBadge(app.applicationStatus)}</div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 mt-3 text-right">
            <Link to="/student/applications" className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline">
              <span>View application tracking</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
