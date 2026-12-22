import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import useEscapeKey from '../../hooks/useEscapeKey';
import applicationService from '../../services/application.service';
import studentService from '../../services/student.service';
import ActiveFilterBar from '../../components/common/ActiveFilterBar';
import { formatDate, formatScheduledDriveDate } from '../../utils/formatters';
import { accessCandidateResume } from '../../utils/resumeAccess';
import {
  FileCheck,
  Search,
  ArrowRight,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  Loader2,
  RefreshCw,
  Eye,
  Download,
  X,
  ChevronRight,
  ChevronLeft,
  ArrowUpDown
} from 'lucide-react';

const STATUS_FILTERS = [
  { label: 'All', value: 'all' },
  { label: 'Applied', value: 'applied' },
  { label: 'Under Review', value: 'under_review' },
  { label: 'Shortlisted', value: 'shortlisted' },
  { label: 'Selected', value: 'selected' },
  { label: 'Rejected', value: 'rejected' }
];

const Applications = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [applications, setApplications] = useState([]);
  const [statusCounts, setStatusCounts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Server-backed filters, sorting, and pagination
  const [searchTerm, setSearchTerm] = useState('');
  const [activeStatusFilter, setActiveStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 8, pages: 1 });
  const [refreshTick, setRefreshTick] = useState(0);

  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const prevFilterSigRef = useRef('');

  // Application Details Modal
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [resumeActionBusy, setResumeActionBusy] = useState(false);
  const [resumeActionError, setResumeActionError] = useState('');
  useEscapeKey(Boolean(selectedApplication), () => {
    setSelectedApplication(null);
    setResumeActionError('');
  });

  const handleResumeAccess = async (resumeUrl, download = false) => {
    if (!resumeUrl || resumeActionBusy) return;
    setResumeActionError('');
    setResumeActionBusy(true);
    try {
      const candidateName = String(user?.studentProfile?.fullName || user?.displayName || 'Candidate').trim();
      const safeBase = candidateName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'Candidate';
      await accessCandidateResume(resumeUrl, {
        download,
        fallbackFilename: `${safeBase}_Resume.pdf`
      });
    } catch (err) {
      setResumeActionError(err.message || 'Unable to load resume.');
    } finally {
      setResumeActionBusy(false);
    }
  };

  // Fetch accurate overall status breakdown for filter pill badges
  useEffect(() => {
    let active = true;
    studentService.getDashboardAnalytics()
      .then((res) => {
        if (active && res?.success && res.data?.applicationsSummary) {
          setStatusCounts(res.data.applicationsSummary);
        }
      })
      .catch(() => { });
    return () => { active = false; };
  }, [refreshTick]);

  // Fetch filtered, sorted, paginated applications
  useEffect(() => {
    const filterSignature = JSON.stringify({
      debouncedSearch: debouncedSearch.trim(),
      activeStatusFilter,
      sortBy
    });

    if (prevFilterSigRef.current && prevFilterSigRef.current !== filterSignature && page !== 1) {
      prevFilterSigRef.current = filterSignature;
      setPage(1);
      return;
    }
    prevFilterSigRef.current = filterSignature;

    const controller = new AbortController();
    const loadApplications = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = {
          page,
          limit: 8,
          sort: sortBy
        };
        if (activeStatusFilter !== 'all') params.status = activeStatusFilter;
        if (debouncedSearch.trim()) params.search = debouncedSearch.trim();

        const res = await applicationService.getMyApplications(params, { signal: controller.signal });
        if (res?.success) {
          setApplications(res.data || []);
          setPagination(res.pagination || { total: (res.data || []).length, page: 1, limit: 8, pages: 1 });
        }
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        console.error('Failed to load applications:', err);
        setError('Unable to fetch your applications. Please check your connection.');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadApplications();
    return () => controller.abort();
  }, [debouncedSearch, activeStatusFilter, sortBy, page, refreshTick]);

  const fetchApplications = () => {
    setRefreshTick((prev) => prev + 1);
  };

  // Auto-open specific application details when navigated from Notification Center / Activity (?applicationId=...)
  useEffect(() => {
    const appIdParam = searchParams.get('applicationId');
    if (appIdParam && !loading && applications.length > 0) {
      const match = applications.find((a) => String(a._id) === String(appIdParam));
      if (match) {
        setSelectedApplication(match);
      }
      const next = new URLSearchParams(searchParams);
      next.delete('applicationId');
      setSearchParams(next, { replace: true });
    }
  }, [applications, loading, searchParams]);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'selected':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Selected / Offer
          </span>
        );
      case 'under_review':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <Clock className="w-3.5 h-3.5 text-indigo-600" />
            Under Review
          </span>
        );
      case 'shortlisted':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            Shortlisted
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
            Rejected
          </span>
        );
      case 'applied':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
            <FileCheck className="w-3.5 h-3.5 text-blue-600" />
            Applied
          </span>
        );
    }
  };

  const resetAllFilters = () => {
    setSearchTerm('');
    setActiveStatusFilter('all');
    setSortBy('newest');
    setPage(1);
  };

  const activeFilters = [];
  if (searchTerm.trim()) {
    activeFilters.push({
      key: 'search',
      label: `Search: "${searchTerm.trim()}"`,
      onClear: () => setSearchTerm('')
    });
  }
  if (activeStatusFilter !== 'all') {
    const label = STATUS_FILTERS.find((s) => s.value === activeStatusFilter)?.label || activeStatusFilter;
    activeFilters.push({
      key: 'status',
      label: `Status: ${label}`,
      onClear: () => setActiveStatusFilter('all')
    });
  }

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-md text-[11px] font-bold uppercase tracking-wider">
              Recruitment Tracking
            </span>
            <span className="text-xs text-slate-300">•</span>
            <span className="text-xs text-slate-500 font-medium">
              {statusCounts?.total ?? pagination.total} Total Submissions
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">My Applications</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track your recruitment drive submissions, screening outcomes, and interview milestones.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchApplications}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            to="/student/opportunities"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition cursor-pointer"
          >
            <span>Explore Drives</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between text-rose-800 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={fetchApplications} className="font-semibold underline hover:text-rose-900 cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* 2. Filter, Search & Sort Controls */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
        {/* Status Pills */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 pb-3">
          {STATUS_FILTERS.map((tab) => {
            const count = tab.value === 'all'
              ? (statusCounts?.total ?? pagination.total)
              : (statusCounts?.breakdown?.[tab.value] ?? null);

            const isActive = activeStatusFilter === tab.value;

            return (
              <button
                key={tab.value}
                onClick={() => setActiveStatusFilter(tab.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${isActive
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/80'
                  }`}
              >
                <span>{tab.label}</span>
                {count !== null && (
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${isActive ? 'bg-blue-500 text-white' : 'bg-slate-200 text-slate-700'
                    }`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Search Input & Sort */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search submitted applications by job title or company name..."
              aria-label="Search my applications"
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear applications search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="inline-flex items-center gap-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort applications"
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 transition cursor-pointer"
            >
              <option value="newest">Sort: Most Recent</option>
              <option value="oldest">Sort: Oldest First</option>
            </select>
          </div>
        </div>

        <ActiveFilterBar
          total={pagination.total}
          showingCount={applications.length}
          itemLabel="applications"
          filters={activeFilters}
          onResetAll={resetAllFilters}
          loading={loading}
        />
      </div>

      {/* 3. Applications Content (Desktop Table & Mobile Cards) */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin mb-3 text-blue-600" />
          <p className="text-xs font-medium">Loading applications...</p>
        </div>
      ) : applications.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200/90 p-12 text-center shadow-xs">
          <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <FileCheck className="w-8 h-8" />
          </div>
          <h2 className="text-sm font-bold text-slate-800">
            {activeFilters.length === 0 ? 'No Job Applications Submitted Yet' : 'No Applications Match Filter'}
          </h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1.5 leading-relaxed">
            {activeFilters.length === 0
              ? 'You haven’t applied to any campus placement drives yet. Explore active opportunities to check your eligibility and submit applications.'
              : 'Try selecting a different status filter or clearing your search keywords.'}
          </p>
          {activeFilters.length === 0 ? (
            <div className="mt-6">
              <Link
                to="/student/opportunities"
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition cursor-pointer"
              >
                <span>Browse Opportunities</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <button
              onClick={resetAllFilters}
              className="mt-4 px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition cursor-pointer"
            >
              Reset All Filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* A. Desktop Table View (>= md screens) */}
          <div className="hidden md:block bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200/80 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th scope="col" className="px-6 py-3.5">Company & Role</th>
                    <th scope="col" className="px-6 py-3.5">Job Type & Location</th>
                    <th scope="col" className="px-6 py-3.5">Package</th>
                    <th scope="col" className="px-6 py-3.5">Applied Date</th>
                    <th scope="col" className="px-6 py-3.5">Scheduled Drive Date</th>
                    <th scope="col" className="px-6 py-3.5">Status</th>
                    <th scope="col" className="px-6 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {applications.map((app) => {
                    const drive = app.placementDrive || {};
                    const company = drive.company || {};

                    return (
                      <tr key={app._id} className="hover:bg-slate-50/60 transition">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white font-extrabold text-xs flex items-center justify-center flex-shrink-0 shadow-xs">
                              {company.companyName ? company.companyName[0].toUpperCase() : 'C'}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 truncate">
                                {drive.jobTitle || 'Placement Position'}
                              </p>
                              <p className="text-slate-500 text-[11px] truncate">
                                {company.companyName || 'Corporate Partner'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <p className="text-slate-800 font-medium capitalize">{drive.jobType || 'Full-Time'}</p>
                          <p className="text-slate-400 text-[11px] truncate">{drive.jobLocation || 'Campus'}</p>
                        </td>
                        <td className="px-6 py-4">
                          <span className="font-bold text-blue-600">{drive.package || 'Not disclosed'}</span>
                        </td>
                        <td className="px-6 py-4 text-slate-500">
                          {formatDate(app.appliedAt || app.createdAt)}
                        </td>
                        <td className="px-6 py-4 text-slate-700 font-medium">
                          {formatScheduledDriveDate(drive.driveDate)}
                        </td>
                        <td className="px-6 py-4">
                          {getStatusBadge(app.applicationStatus)}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            onClick={() => setSelectedApplication(app)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Details</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* B. Mobile Cards View (< md screens) */}
          <div className="md:hidden space-y-3">
            {applications.map((app) => {
              const drive = app.placementDrive || {};
              const company = drive.company || {};

              return (
                <div
                  key={app._id}
                  className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-blue-600 text-white font-extrabold text-xs flex items-center justify-center flex-shrink-0 shadow-xs">
                        {company.companyName ? company.companyName[0].toUpperCase() : 'C'}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 truncate">
                          {drive.jobTitle || 'Placement Position'}
                        </h3>
                        <p className="text-xs text-slate-500 font-medium truncate mt-0.5">
                          {company.companyName || 'Corporate Partner'}
                        </p>
                      </div>
                    </div>
                    <div>
                      {getStatusBadge(app.applicationStatus)}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                    <div>
                      <span className="text-[11px] text-slate-400 block font-medium">Package CTC</span>
                      <span className="font-bold text-blue-600">{drive.package || 'Disclosed soon'}</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 block font-medium">Location</span>
                      <span className="text-slate-800 font-medium">{drive.jobLocation || 'Campus'}</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 block font-medium">Applied Date</span>
                      <span className="text-slate-600">{formatDate(app.appliedAt || app.createdAt)}</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 block font-medium">Scheduled Drive Date</span>
                      <span className="text-slate-700 font-medium">{formatScheduledDriveDate(drive.driveDate)}</span>
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-400 block font-medium">Job Type</span>
                      <span className="text-slate-600 capitalize">{drive.jobType || 'Full-time'}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex justify-end">
                    <button
                      onClick={() => setSelectedApplication(app)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Details</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {pagination.pages > 1 && (
            <div className="bg-white rounded-xl border border-slate-200/90 px-5 py-3.5 flex items-center justify-between text-xs shadow-xs">
              <span className="text-slate-500 font-medium">
                Page {pagination.page} of {pagination.pages} ({pagination.total} applications)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-200 rounded-lg font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.pages}
                  onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-200 rounded-lg font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* 4. Application Details Modal */}
      {selectedApplication && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Application record details"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
              <h2 className="text-sm font-bold text-slate-900">Application Record</h2>
              <button
                type="button"
                onClick={() => setSelectedApplication(null)}
                aria-label="Close modal"
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-4 text-xs">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {selectedApplication.placementDrive?.jobTitle}
                </h3>
                <p className="text-slate-500 font-medium mt-0.5">
                  {selectedApplication.placementDrive?.company?.companyName}
                </p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Application Status:</span>
                  <div>{getStatusBadge(selectedApplication.applicationStatus)}</div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Submission Date:</span>
                  <span className="font-semibold text-slate-800">
                    {formatDate(selectedApplication.appliedAt || selectedApplication.createdAt)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Scheduled Drive Date:</span>
                  <span className="font-semibold text-slate-800">
                    {formatScheduledDriveDate(selectedApplication.placementDrive?.driveDate)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Compensation:</span>
                  <span className="font-bold text-blue-600">
                    {selectedApplication.placementDrive?.package}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Job Location:</span>
                  <span className="font-semibold text-slate-800">
                    {selectedApplication.placementDrive?.jobLocation}
                  </span>
                </div>
              </div>

              {/* Resume Attached Snapshot */}
              <div>
                <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Attached Resume Snapshot
                </span>
                {selectedApplication.resumeUrl ? (
                  <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-blue-50/60 border border-blue-100 rounded-lg">
                      <span className="font-mono text-[11px] text-blue-700 truncate max-w-xs">
                        {selectedApplication.resumeUrl}
                      </span>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => handleResumeAccess(selectedApplication.resumeUrl, false)}
                          disabled={resumeActionBusy}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleResumeAccess(selectedApplication.resumeUrl, true)}
                          disabled={resumeActionBusy}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-md text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </button>
                      </div>
                    </div>
                    {resumeActionError && (
                      <p className="text-[11px] text-rose-600 font-medium">{resumeActionError}</p>
                    )}
                  </div>
                ) : (
                  <p className="text-slate-400 italic">No resume URL was attached at submission.</p>
                )}
              </div>

              {/* Recruiter Remarks */}
              {selectedApplication.remarks && (
                <div>
                  <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block mb-1">
                    Application Remarks
                  </span>
                  <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg text-slate-700 leading-relaxed">
                    {selectedApplication.remarks}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 border-t border-slate-100 bg-slate-50/60 flex justify-end">
              <button
                onClick={() => setSelectedApplication(null)}
                className="px-4 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Applications;