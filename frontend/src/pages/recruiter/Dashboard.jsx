import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import companyService from '../../services/company.service';
import { formatRelativeTime, formatExactDateTime } from '../../utils/formatters';
import DrivePerformanceChart from '../../components/recruiter/DrivePerformanceChart';
import StatusPipelineChart from '../../components/analytics/StatusPipelineChart';
import {
  Building2,
  Briefcase,
  Users,
  CheckCircle2,
  Clock,
  AlertCircle,
  Plus,
  ArrowRight,
  Loader2,
  ShieldCheck,
  RefreshCw,
  Activity,
  ChevronRight,
  XCircle
} from 'lucide-react';

const Dashboard = () => {
  const { user } = useAuth();
  const [company, setCompany] = useState(null);
  const [driveCounts, setDriveCounts] = useState({
    totalDrives: 0,
    pendingApprovalDrives: 0,
    approvedDrives: 0,
    approvedActiveDrives: 0,
    rejectedDrives: 0
  });
  const [pipelineCounts, setPipelineCounts] = useState({
    totalApplicants: 0,
    applied: 0,
    under_review: 0,
    shortlisted: 0,
    selected: 0,
    rejected: 0,
    selectionRate: 0
  });
  const [driveStats, setDriveStats] = useState([]);
  const [recentApplicants, setRecentApplicants] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await companyService.getRecruiterAnalytics();
      if (!res?.success || !res.data) {
        throw new Error(res?.message || 'Unable to load recruiter analytics.');
      }

      const payload = res.data;
      setCompany(payload.company || null);

      if (!payload.hasCompany || !payload.company) {
        setDriveCounts({
          totalDrives: 0,
          pendingApprovalDrives: 0,
          approvedDrives: 0,
          approvedActiveDrives: 0,
          rejectedDrives: 0
        });
        setPipelineCounts({
          totalApplicants: 0,
          applied: 0,
          under_review: 0,
          shortlisted: 0,
          selected: 0,
          rejected: 0,
          selectionRate: 0
        });
        setDriveStats([]);
        setRecentApplicants([]);
        setRecentActivities([]);
        return;
      }

      setDriveCounts(payload.driveCounts || {});
      setPipelineCounts(payload.pipelineCounts || {});
      setDriveStats(payload.driveStats || []);
      setRecentApplicants(payload.recentApplications || []);
      setRecentActivities(payload.recentActivities || []);
    } catch (err) {
      console.error('Failed to load recruiter dashboard analytics:', err);
      setError(err.response?.data?.message || 'Unable to load dashboard data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const verificationStatus = company ? company.verificationStatus || 'pending' : 'not_submitted';
  const isVerified = verificationStatus === 'verified';
  const recruiterName =
    user?.displayName || user?.recruiterProfile?.fullName || (user?.email ? user.email.split('@')[0] : 'Partner');

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 bg-[#142B4A] text-white rounded-md text-[11px] font-bold uppercase tracking-wider">
              Recruiter Dashboard
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-600 font-semibold">
              {company?.companyName || user?.recruiterProfile?.companyName || 'Corporate Partner'}
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Welcome back, {recruiterName}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitor your company&apos;s drive approvals, candidate funnel metrics, and drive-level hiring progress.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchDashboardData}
            disabled={loading}
            aria-label="Refresh analytics"
            className="p-2.5 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-lg border border-slate-200 text-xs transition disabled:opacity-50 cursor-pointer"
            title="Refresh statistics"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          {isVerified ? (
            <Link
              to="/recruiter/drives?action=create"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
            >
              <Plus className="w-4 h-4" />
              <span>Create Placement Drive</span>
            </Link>
          ) : (
            <Link
              to="/recruiter/company"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#142B4A] hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-xs transition"
            >
              <span>{company ? 'Manage Company Profile' : 'Complete Company Setup'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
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

      {/* 2. Company Verification Status Banner */}
      {!company ? (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3 text-amber-900 text-xs">
          <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">No Company Profile Registered</p>
            <p className="text-amber-800 leading-relaxed">
              Please register your company profile with institutional details. Once verified by the TPO, you can submit placement drives for approval.
            </p>
            <Link to="/recruiter/company" className="inline-block mt-2 font-bold text-amber-900 underline">
              Complete Company Setup →
            </Link>
          </div>
        </div>
      ) : verificationStatus === 'pending' ? (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3 text-amber-900 text-xs">
          <Clock className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Organization Verification Pending Review</p>
            <p className="text-amber-800 mt-0.5 leading-relaxed">
              Your company profile for <strong>{company.companyName}</strong> is currently awaiting approval from the Training &amp; Placement Office (TPO).
            </p>
          </div>
        </div>
      ) : verificationStatus === 'rejected' ? (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3 text-rose-900 text-xs">
          <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Company Verification Rejected by TPO</p>
            <p className="text-rose-800 leading-relaxed">
              Administrative verification was not approved for this account.
              {company.rejectionReason && (
                <span className="block mt-1 font-semibold text-rose-900">
                  Reason provided by TPO: &quot;{company.rejectionReason}&quot;
                </span>
              )}
            </p>
            <Link to="/recruiter/company" className="inline-block mt-2 font-bold text-rose-900 underline">
              Review and Update Company Details →
            </Link>
          </div>
        </div>
      ) : (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-emerald-800 text-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>
              <strong>{company.companyName}</strong> is verified and authorized for campus placement drives.
            </span>
          </div>
          <span className="font-bold uppercase tracking-wider text-[10px] text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-200">
            Verified Partner
          </span>
        </div>
      )}

      {/* 3. Four Primary Recruiter KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">Total Drives</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <Briefcase className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900">{loading ? '-' : driveCounts.totalDrives}</span>
            <span className="text-[11px] text-slate-400 font-normal">Created</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            {driveCounts.pendingApprovalDrives} pending approval • {driveCounts.rejectedDrives} rejected
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">Approved Active</span>
            <div className="p-2 bg-teal-50 text-teal-600 rounded-lg">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-teal-600">
              {loading ? '-' : driveCounts.approvedActiveDrives}
            </span>
            <span className="text-[11px] text-slate-400 font-normal">
              of {driveCounts.approvedDrives} approved
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            Open and visible to eligible students
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">Total Applicants</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900">
              {loading ? '-' : pipelineCounts.totalApplicants}
            </span>
            <span className="text-[11px] text-slate-400 font-normal">
              {pipelineCounts.shortlisted} shortlisted
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            Applied: {pipelineCounts.applied} • Under Review: {pipelineCounts.under_review}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">Selected Offers</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-lg">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-emerald-600">
              {loading ? '-' : pipelineCounts.selected}
            </span>
            <span className="text-[11px] text-slate-400 font-normal">
              {pipelineCounts.selectionRate}% selection rate
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            Rejected: {pipelineCounts.rejected} • Offers confirmed
          </div>
        </div>
      </div>

      {/* 4. Visualizations Row: Drive-wise Chart & Overall Pipeline Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <DrivePerformanceChart driveData={driveStats} />
        </div>
        <StatusPipelineChart
          title="Candidate Pipeline"
          subtitle="All company applications by stage"
          counts={pipelineCounts}
          total={pipelineCounts.totalApplicants}
          loading={loading}
          emptyTitle="No Company Applications Yet"
          emptyDescription="Candidate stage breakdown will appear once students apply to your approved drives."
        />
      </div>

      {/* 5. Drive-wise Applicant & Selection Progress */}
      {company && (
        <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-blue-600" />
              <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Drive-wise Applicant Counts &amp; Selection Progress
              </h2>
            </div>
            <Link to="/recruiter/drives" className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1">
              <span>Manage Drives</span>
              <ChevronRight className="w-3 h-3" />
            </Link>
          </div>

          {loading ? (
            <div className="py-10 flex items-center justify-center text-slate-400 text-xs">
              <Loader2 className="w-5 h-5 animate-spin mr-2 text-blue-600" />
              Loading drive progress...
            </div>
          ) : driveStats.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No placement drives created for your company yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {driveStats.map((d) => (
                <div key={d._id} className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{d.jobTitle}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{d.package}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border flex-shrink-0 ${
                        d.approvalStatus === 'approved'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : d.approvalStatus === 'rejected'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {d.approvalStatus === 'approved'
                        ? d.status === 'active'
                          ? 'Approved Active'
                          : `Approved (${d.status})`
                        : d.approvalStatus === 'rejected'
                          ? 'TPO Rejected'
                          : 'Pending TPO'}
                    </span>
                  </div>

                  {d.approvalStatus === 'rejected' && d.rejectionReason && (
                    <div className="flex items-start gap-1.5 text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2">
                      <XCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                      <span>{d.rejectionReason}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-5 gap-1.5 text-center text-[10px]">
                    <div className="p-1.5 bg-white rounded border border-slate-200/70">
                      <span className="text-slate-400 block">Applied</span>
                      <span className="font-bold text-blue-700">{d.applied}</span>
                    </div>
                    <div className="p-1.5 bg-white rounded border border-slate-200/70">
                      <span className="text-slate-400 block">Review</span>
                      <span className="font-bold text-indigo-700">{d.underReview}</span>
                    </div>
                    <div className="p-1.5 bg-white rounded border border-slate-200/70">
                      <span className="text-slate-400 block">Shortlist</span>
                      <span className="font-bold text-amber-700">{d.shortlisted}</span>
                    </div>
                    <div className="p-1.5 bg-white rounded border border-slate-200/70">
                      <span className="text-slate-400 block">Selected</span>
                      <span className="font-bold text-emerald-700">{d.selected}</span>
                    </div>
                    <div className="p-1.5 bg-white rounded border border-slate-200/70">
                      <span className="text-slate-400 block">Total</span>
                      <span className="font-bold text-slate-900">{d.total}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 6. Recent Applicants & Recent Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Recent Applicants</h2>
            </div>
            <Link to="/recruiter/applicants" className="text-xs font-semibold text-blue-600 hover:underline inline-flex items-center gap-1">
              <span>View All</span>
              <ChevronRight className="w-3 h-3" />
            </Link>
          </div>

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin mb-2 text-blue-600" />
              <span className="text-xs">Loading applicants...</span>
            </div>
          ) : recentApplicants.length === 0 ? (
            <div className="py-10 text-center">
              <div className="w-10 h-10 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto mb-2">
                <Users className="w-5 h-5" />
              </div>
              <p className="text-xs font-bold text-slate-700">No Applicants Registered Yet</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Eligible students applying for your approved drives will appear here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase text-[10px] tracking-wider">
                    <th className="pb-2.5 font-semibold">Candidate</th>
                    <th className="pb-2.5 font-semibold">Department</th>
                    <th className="pb-2.5 font-semibold">Position</th>
                    <th className="pb-2.5 font-semibold">CGPA</th>
                    <th className="pb-2.5 font-semibold">Status</th>
                    <th className="pb-2.5 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentApplicants.map((app) => {
                    const sp = app.student?.studentProfile || {};
                    const studentName = sp.fullName || app.student?.email?.split('@')[0] || 'Candidate';
                    const dept = sp.department || 'Engineering';
                    const position = app.placementDrive?.jobTitle || 'Placement Position';
                    const cgpa = sp.CGPA !== undefined ? Number(sp.CGPA).toFixed(2) : 'N/A';
                    const driveId = app.placementDrive?._id || app.placementDrive;

                    const statusStyles = {
                      applied: 'bg-blue-50 text-blue-700 border-blue-200',
                      under_review: 'bg-indigo-50 text-indigo-700 border-indigo-200',
                      shortlisted: 'bg-amber-50 text-amber-700 border-amber-200',
                      selected: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                      rejected: 'bg-rose-50 text-rose-700 border-rose-200'
                    };

                    return (
                      <tr key={app._id} className="hover:bg-slate-50/60 transition">
                        <td className="py-3 font-semibold text-slate-800">{studentName}</td>
                        <td className="py-3 text-slate-600 truncate max-w-[140px]">{dept}</td>
                        <td className="py-3 text-slate-600 truncate max-w-[140px]">{position}</td>
                        <td className="py-3 font-mono text-slate-700">{cgpa}</td>
                        <td className="py-3">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${statusStyles[app.applicationStatus] || statusStyles.applied}`}>
                            {app.applicationStatus === 'under_review' ? 'Under Review' : app.applicationStatus}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <Link
                            to={`/recruiter/applicants?driveId=${driveId}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition"
                          >
                            <span>Review</span>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Activity className="w-4 h-4 text-blue-600" />
            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Recent Activity</h2>
          </div>

          {loading ? (
            <div className="py-8 flex flex-col items-center justify-center text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin mb-1 text-blue-600" />
              <span className="text-[11px]">Loading activity...</span>
            </div>
          ) : recentActivities.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-xs">
              <Clock className="w-6 h-6 mx-auto mb-1 text-slate-300" />
              <p className="font-semibold text-slate-600">No Recent Activity</p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Drive updates and candidate evaluations will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentActivities.map((act) => {
                const badgeLabel =
                  act.type === 'drive_approved'
                    ? 'Approved'
                    : act.type === 'drive_rejected'
                      ? 'Rejected'
                      : act.type === 'drive_created'
                        ? 'Drive'
                        : act.type === 'status_updated'
                          ? 'Pipeline'
                          : 'Applicant';
                const inner = (
                  <div className="flex items-start gap-3 p-2 -mx-2 rounded-lg hover:bg-slate-50 transition">
                    <div className="w-2 h-2 rounded-full bg-blue-600 mt-1.5 flex-shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[9px] font-bold uppercase">
                          {badgeLabel}
                        </span>
                        <span
                          className="text-[10px] text-slate-400 font-medium"
                          title={formatExactDateTime(act.timestamp)}
                        >
                          {formatRelativeTime(act.timestamp)}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-slate-800 leading-snug mt-0.5">{act.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 truncate">{act.detail}</p>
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
  );
};

export default Dashboard;
