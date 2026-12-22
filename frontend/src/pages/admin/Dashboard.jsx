import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import adminService from '../../services/admin.service';
import StatusPipelineChart from '../../components/analytics/StatusPipelineChart';
import { formatRelativeTime, formatExactDateTime } from '../../utils/formatters';
import {
  GraduationCap,
  Building2,
  Briefcase,
  FileCheck2,
  Award,
  Clock,
  AlertCircle,
  RefreshCw,
  Loader2,
  CheckCircle2,
  ChevronRight,
  TrendingUp,
  Inbox,
  BarChart3,
  Layers,
  ArrowUpRight,
  Activity
} from 'lucide-react';

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.getDashboardAnalytics();
      if (res?.success && res.data) {
        setData(res.data);
      } else {
        throw new Error(res?.message || 'Failed to retrieve analytics data.');
      }
    } catch (err) {
      console.error('Error loading TPO dashboard data:', err);
      setError(err.response?.data?.message || err.message || 'Unable to connect to placement server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const counts = data?.counts || {
    totalStudents: 0,
    activeStudents: 0,
    inactiveStudents: 0,
    totalRecruiters: 0,
    totalCompanies: 0,
    verifiedCompanies: 0,
    pendingCompanies: 0,
    rejectedCompanies: 0,
    totalDrives: 0,
    activeDrives: 0,
    pendingApprovalDrives: 0,
    approvedDrives: 0,
    rejectedDrives: 0,
    totalApplications: 0,
    totalApplied: 0,
    totalUnderReview: 0,
    totalShortlisted: 0,
    totalSelected: 0,
    totalRejected: 0,
    uniqueSelectedStudents: 0,
    placementRate: 0
  };

  const departmentStats = data?.departmentStats || [];
  const companyRecruitmentStats = data?.companyRecruitmentStats || [];
  const driveActivityStats = data?.driveActivityStats || [];
  const pendingCompanies = data?.pendingCompanyRequests || [];
  const pendingDrives = data?.pendingDriveRequests || [];
  const recentActivity = data?.recentActivity || [];

  const totalApps = counts.totalApplications || 0;
  const pipelineSummary = {
    applied: counts.totalApplied || 0,
    under_review: counts.totalUnderReview || 0,
    shortlisted: counts.totalShortlisted || 0,
    selected: counts.totalSelected || 0,
    rejected: counts.totalRejected || 0
  };

  const totalDrives = counts.totalDrives || 0;
  const approvalPct = (val) => (totalDrives > 0 ? Number(((val / totalDrives) * 100).toFixed(1)) : 0);

  return (
    <div className="space-y-6">
      {/* 1. Institutional Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 bg-[#142B4A] text-white rounded-md text-[11px] font-bold uppercase tracking-wider">
              Training &amp; Placement Cell
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-600 font-semibold">Institutional Command Center</span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Institutional Placement Overview
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live database analytics across registered students, corporate partners, TPO drive approvals, and student outcomes.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchDashboardData}
            disabled={loading}
            aria-label="Refresh analytics"
            className="p-2.5 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-lg border border-slate-200 text-xs transition disabled:opacity-50 cursor-pointer"
            title="Refresh analytics data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-blue-600' : ''}`} />
          </button>

          <Link
            to="/admin/drives"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
          >
            <Briefcase className="w-4 h-4" />
            <span>Drive Approvals</span>
            {counts.pendingApprovalDrives > 0 && (
              <span className="px-1.5 py-0.2 bg-amber-400 text-slate-900 rounded-full text-[10px] font-extrabold">
                {counts.pendingApprovalDrives}
              </span>
            )}
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between text-rose-800 text-xs shadow-2xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={fetchDashboardData} className="font-semibold underline hover:text-rose-900 cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* 2. Primary KPI Cards Grid (6 Metric Grid) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Placement Rate</span>
            <div className="p-2 bg-teal-50 text-teal-600 rounded-lg">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div>
            <span className="text-2xl font-extrabold text-slate-900">{loading ? '-' : `${counts.placementRate}%`}</span>
            <p className="mt-1 text-[11px] text-slate-500 font-medium">
              {counts.uniqueSelectedStudents} of {counts.totalStudents} placed
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Students</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <GraduationCap className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-slate-900">{loading ? '-' : counts.totalStudents}</span>
              <span className="text-[11px] text-slate-400 font-normal">Registered</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {counts.activeStudents} active • {counts.inactiveStudents} inactive
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Companies</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-slate-900">{loading ? '-' : counts.verifiedCompanies}</span>
              <span className="text-[11px] text-emerald-600 font-bold">Verified</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {counts.pendingCompanies} pending • {counts.rejectedCompanies} rejected
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Drives</span>
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
              <Briefcase className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-slate-900">{loading ? '-' : counts.activeDrives}</span>
              <span className="text-[11px] text-emerald-600 font-bold">Active / {counts.totalDrives} Total</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {counts.pendingApprovalDrives} pending • {counts.rejectedDrives} rejected
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Applications</span>
            <div className="p-2 bg-slate-100 text-slate-700 rounded-lg">
              <FileCheck2 className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-slate-900">{loading ? '-' : counts.totalApplications}</span>
              <span className="text-[11px] text-slate-400 font-normal">Total</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {counts.totalUnderReview} review • {counts.totalShortlisted} shortlisted
            </p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Placed Offers</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-extrabold text-emerald-600">{loading ? '-' : counts.totalSelected}</span>
              <span className="text-[11px] text-slate-400 font-normal">Selected</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500 font-medium">
              {counts.uniqueSelectedStudents} unique students placed
            </p>
          </div>
        </div>
      </div>

      {/* 3. Quick Operations Ribbon */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs">
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            Quick Administration Shortcuts
          </span>
          <span className="text-[11px] text-slate-400">Direct Navigation</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
          <Link to="/admin/students" className="p-3 bg-slate-50 hover:bg-blue-50/60 border border-slate-200 hover:border-blue-200 rounded-xl font-semibold text-slate-800 hover:text-blue-600 transition flex items-center justify-between group">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-blue-600" />
              <span>Student Directory</span>
            </div>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 transition" />
          </Link>
          <Link to="/admin/companies" className="p-3 bg-slate-50 hover:bg-blue-50/60 border border-slate-200 hover:border-blue-200 rounded-xl font-semibold text-slate-800 hover:text-blue-600 transition flex items-center justify-between group">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-emerald-600" />
              <span>Company Verification</span>
            </div>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 transition" />
          </Link>
          <Link to="/admin/drives" className="p-3 bg-slate-50 hover:bg-blue-50/60 border border-slate-200 hover:border-blue-200 rounded-xl font-semibold text-slate-800 hover:text-blue-600 transition flex items-center justify-between group">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-indigo-600" />
              <span>Placement Drives</span>
            </div>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 transition" />
          </Link>
          <Link to="/admin/applications" className="p-3 bg-slate-50 hover:bg-blue-50/60 border border-slate-200 hover:border-blue-200 rounded-xl font-semibold text-slate-800 hover:text-blue-600 transition flex items-center justify-between group">
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-slate-700" />
              <span>Applications</span>
            </div>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 transition" />
          </Link>
          <Link to="/admin/reports" className="p-3 bg-slate-50 hover:bg-blue-50/60 border border-slate-200 hover:border-blue-200 rounded-xl font-semibold text-slate-800 hover:text-blue-600 transition flex items-center justify-between group col-span-2 sm:col-span-1">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-teal-600" />
              <span>Reports &amp; CSV</span>
            </div>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 transition" />
          </Link>
        </div>
      </div>

      {/* 4. Department Placement & Application Status Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-blue-600" />
                Department-wise Placement Performance
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Unique placed students vs registered students per branch
              </p>
            </div>
            <Link to="/admin/reports" className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1">
              <span>Full Analytics</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-blue-600 mb-2" />
              <span className="text-xs">Loading department analytics...</span>
            </div>
          ) : departmentStats.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              <Inbox className="w-8 h-8 mx-auto text-slate-300 mb-1" />
              No student records registered in database.
            </div>
          ) : (
            <div className="space-y-3.5">
              {departmentStats.map((item) => (
                <div key={item.department} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 truncate max-w-[260px]">{item.department}</span>
                    <span className="text-slate-500 font-medium">
                      <strong className="text-slate-900 font-bold">{item.placedStudents}</strong> of {item.totalStudents} placed
                      <span className="ml-2 font-mono font-bold text-blue-600">({item.placementRate}%)</span>
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
                    <div
                      className="h-full bg-blue-600 rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(0, item.placementRate))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <StatusPipelineChart
          title="Application Status Distribution"
          subtitle="Institution-wide 5-stage pipeline"
          counts={pipelineSummary}
          total={totalApps}
          loading={loading}
          emptyTitle="No Applications Submitted"
          emptyDescription="Application metrics will appear once students submit to approved drives."
        />
      </div>

      {/* 5. Drive Approval Overview & Company-wise Recruitment Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Drive Approval Overview & Drive Activity */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-indigo-600" />
                <span>Drive Approval Overview &amp; Top Drives</span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                TPO governance summary across {totalDrives} total drives
              </p>
            </div>
            <Link to="/admin/drives" className="text-xs font-semibold text-blue-600 hover:underline">
              Review Queue →
            </Link>
          </div>

          {loading ? (
            <div className="py-10 text-center text-slate-400 text-xs">
              <Loader2 className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-1" />
              Loading drive overview...
            </div>
          ) : totalDrives === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No placement drives created yet.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex">
                <div style={{ width: `${approvalPct(counts.approvedDrives)}%` }} className="bg-emerald-500" title={`Approved: ${counts.approvedDrives}`} />
                <div style={{ width: `${approvalPct(counts.pendingApprovalDrives)}%` }} className="bg-amber-500" title={`Pending: ${counts.pendingApprovalDrives}`} />
                <div style={{ width: `${approvalPct(counts.rejectedDrives)}%` }} className="bg-rose-500" title={`Rejected: ${counts.rejectedDrives}`} />
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs text-center">
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200">
                  <span className="text-[10px] font-bold uppercase text-emerald-700 block">Approved</span>
                  <span className="text-base font-extrabold text-emerald-900">{counts.approvedDrives}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200">
                  <span className="text-[10px] font-bold uppercase text-amber-700 block">Pending</span>
                  <span className="text-base font-extrabold text-amber-900">{counts.pendingApprovalDrives}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200">
                  <span className="text-[10px] font-bold uppercase text-rose-700 block">Rejected</span>
                  <span className="text-base font-extrabold text-rose-900">{counts.rejectedDrives}</span>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                {driveActivityStats.slice(0, 5).map((drv) => (
                  <div key={drv.driveId} className="flex items-center justify-between gap-3 text-xs py-1">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 truncate">{drv.jobTitle}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {drv.companyName} • {drv.package}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 text-[11px]">
                      <span className="font-mono font-bold text-slate-700">{drv.totalApplications} apps</span>
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                        {drv.selectedCount} sel
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Company-wise Recruitment Activity */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <Building2 className="w-4 h-4 text-teal-600" />
                <span>Company-wise Recruitment Activity</span>
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Drives, candidate submissions, and hires across corporate partners
              </p>
            </div>
            <Link to="/admin/companies" className="text-xs font-semibold text-blue-600 hover:underline">
              All Partners →
            </Link>
          </div>

          {loading ? (
            <div className="py-10 text-center text-slate-400 text-xs">
              <Loader2 className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-1" />
              Loading company activity...
            </div>
          ) : companyRecruitmentStats.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No companies registered yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400">
                    <th className="pb-2 font-semibold">Company</th>
                    <th className="pb-2 font-semibold text-center">Drives</th>
                    <th className="pb-2 font-semibold text-center">Apps</th>
                    <th className="pb-2 font-semibold text-right">Selected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {companyRecruitmentStats.slice(0, 6).map((c) => (
                    <tr key={c.companyId} className="hover:bg-slate-50/60">
                      <td className="py-2.5 pr-2">
                        <p className="font-bold text-slate-900 truncate max-w-[190px]">{c.companyName}</p>
                        <span className="text-[10px] text-slate-400 capitalize">{c.verificationStatus}</span>
                      </td>
                      <td className="py-2.5 text-center font-semibold text-slate-700">{c.drivesCount}</td>
                      <td className="py-2.5 text-center font-mono text-slate-700">{c.totalApplications}</td>
                      <td className="py-2.5 text-right">
                        <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200 font-bold font-mono text-[11px]">
                          {c.selectedCount}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* 6. Queues & Recent Placement Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending Governance Queues */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Pending TPO Governance Queue ({pendingCompanies.length + pendingDrives.length})
                </h3>
              </div>
              <Link to="/admin/drives" className="text-xs font-semibold text-blue-600 hover:underline">
                Open Drives →
              </Link>
            </div>

            {loading ? (
              <div className="py-8 text-center text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-1" />
                <span className="text-xs">Checking governance queues...</span>
              </div>
            ) : pendingCompanies.length === 0 && pendingDrives.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-500 space-y-1">
                <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500 mb-1" />
                <p className="font-bold text-slate-700">All Verification &amp; Approval Queues Clear</p>
                <p className="text-[11px] text-slate-400">
                  No pending company verifications or drive approvals awaiting action.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {pendingCompanies.map((c) => (
                  <div key={c._id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{c.companyName}</p>
                      <p className="text-[11px] text-slate-500">Company Verification Request</p>
                    </div>
                    <Link to="/admin/companies?status=pending" className="px-3 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg font-semibold flex-shrink-0">
                      Review Company
                    </Link>
                  </div>
                ))}
                {pendingDrives.map((d) => (
                  <div key={d._id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{d.jobTitle}</p>
                      <p className="text-[11px] text-slate-500">{d.company?.companyName || 'Partner'} • Drive Approval Request</p>
                    </div>
                    <Link to="/admin/drives" className="px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg font-semibold flex-shrink-0">
                      Review Drive
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Institutional Placement Activity */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-blue-600" />
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Recent Placement Activity
                </h3>
              </div>
              <Link to="/admin/applications" className="text-xs font-semibold text-blue-600 hover:underline">
                View Applications →
              </Link>
            </div>

            {loading ? (
              <div className="py-8 text-center text-slate-400">
                <Loader2 className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-1" />
                <span className="text-xs">Loading activity timeline...</span>
              </div>
            ) : recentActivity.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-400">
                <Inbox className="w-8 h-8 mx-auto text-slate-300 mb-1" />
                <p className="font-semibold text-slate-600">No Placement Activity Recorded</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Drives and student application updates will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {recentActivity.slice(0, 6).map((act) => {
                  const inner = (
                    <div className="flex items-start gap-3 text-xs p-2 -mx-2 rounded-lg hover:bg-slate-50 transition">
                      <div
                        className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                          act.type === 'application'
                            ? 'bg-teal-600'
                            : act.type === 'company'
                              ? 'bg-amber-500'
                              : 'bg-blue-600'
                        }`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[9px] font-bold uppercase">
                            {act.type || 'event'}
                          </span>
                          <span
                            className="text-[10px] text-slate-400 font-mono"
                            title={formatExactDateTime(act.timestamp)}
                          >
                            {formatRelativeTime(act.timestamp)}
                          </span>
                        </div>
                        <p className="font-semibold text-slate-900 truncate mt-0.5">{act.title}</p>
                        <p className="text-[11px] text-slate-500 truncate">{act.detail}</p>
                      </div>
                    </div>
                  );
                  return act.targetPath ? (
                    <Link key={act.id} to={act.targetPath} className="block">
                      {inner}
                    </Link>
                  ) : (
                    <div key={act.id}>{inner}</div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
