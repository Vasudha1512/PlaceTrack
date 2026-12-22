import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import useEscapeKey from '../../hooks/useEscapeKey';
import adminService from '../../services/admin.service';
import ActiveFilterBar from '../../components/common/ActiveFilterBar';
import { formatDate } from '../../utils/formatters';
import { accessCandidateResume } from '../../utils/resumeAccess';
import {
  FileCheck2,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Eye,
  Download,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
  Building2,
  MessageSquare,
  ArrowUpDown
} from 'lucide-react';

const DEPARTMENTS = [
  'All Departments',
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Other'
];

const Applications = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [applications, setApplications] = useState([]);
  const [drives, setDrives] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Server-backed Filters, Sort & Pagination
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedDept, setSelectedDept] = useState('All Departments');
  const [selectedDriveId, setSelectedDriveId] = useState('all');
  const [selectedYear, setSelectedYear] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);

  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const debouncedYear = useDebouncedValue(selectedYear, 300);
  const prevFilterSigRef = useRef('');

  // Inspect Modal
  const [selectedApp, setSelectedApp] = useState(null);
  const [resumeBusy, setResumeBusy] = useState(false);
  const [resumeError, setResumeError] = useState('');
  useEscapeKey(Boolean(selectedApp), () => {
    setSelectedApp(null);
    setResumeError('');
  });

  const handleCandidateResume = async (resumeUrl, candidateName, download = false) => {
    if (!resumeUrl || resumeBusy) return;
    setResumeError('');
    setResumeBusy(true);
    try {
      const safeBase = String(candidateName || 'Candidate')
        .trim()
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'Candidate';
      await accessCandidateResume(resumeUrl, {
        download,
        fallbackFilename: `${safeBase}_Resume.pdf`
      });
    } catch (err) {
      setResumeError(err.message || 'Unable to access candidate resume.');
    } finally {
      setResumeBusy(false);
    }
  };

  // Load drives list once for drive filter dropdown
  useEffect(() => {
    adminService.getDrives({ limit: 100 })
      .then((res) => {
        if (res?.success) {
          setDrives(res.data || []);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const filterSignature = JSON.stringify({
      debouncedSearch: debouncedSearch.trim(),
      statusFilter,
      selectedDept,
      selectedDriveId,
      debouncedYear: String(debouncedYear).trim(),
      sortBy
    });

    if (prevFilterSigRef.current && prevFilterSigRef.current !== filterSignature && currentPage !== 1) {
      prevFilterSigRef.current = filterSignature;
      setCurrentPage(1);
      return;
    }
    prevFilterSigRef.current = filterSignature;

    const controller = new AbortController();
    const loadApplications = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = {
          page: currentPage,
          limit: 15,
          sort: sortBy
        };
        if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
        if (statusFilter !== 'all') params.status = statusFilter;
        if (selectedDept !== 'All Departments') params.department = selectedDept;
        if (selectedDriveId !== 'all') params.drive = selectedDriveId;
        if (String(debouncedYear).trim()) params.graduationYear = String(debouncedYear).trim();

        const res = await adminService.getApplications(params, { signal: controller.signal });
        if (res?.success) {
          setApplications(res.data || []);
          if (res.pagination) {
            setPagination(res.pagination);
          }
        } else {
          throw new Error(res?.message || 'Failed to fetch applications.');
        }
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        console.error('Failed to load applications:', err);
        setError(err.response?.data?.message || err.message || 'Error fetching applications.');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadApplications();
    return () => controller.abort();
  }, [
    debouncedSearch,
    statusFilter,
    selectedDept,
    selectedDriveId,
    debouncedYear,
    sortBy,
    currentPage,
    refreshTick
  ]);

  const fetchApplications = (targetPage = currentPage) => {
    if (targetPage !== currentPage) {
      setCurrentPage(targetPage);
    } else {
      setRefreshTick((t) => t + 1);
    }
  };

  // Auto-open inspect modal when navigated via Notification Center / Activity (?applicationId=...)
  useEffect(() => {
    const appIdParam = searchParams.get('applicationId');
    if (appIdParam && !loading && applications.length > 0) {
      const match = applications.find((a) => String(a._id) === String(appIdParam));
      if (match) {
        setSelectedApp(match);
      }
      const next = new URLSearchParams(searchParams);
      next.delete('applicationId');
      setSearchParams(next, { replace: true });
    }
  }, [applications, loading, searchParams]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchApplications(1);
  };

  const resetAllFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setSelectedDept('All Departments');
    setSelectedDriveId('all');
    setSelectedYear('');
    setSortBy('newest');
    setCurrentPage(1);
  };

  const activeFilters = [];
  if (searchTerm.trim()) {
    activeFilters.push({ key: 'search', label: `Search: "${searchTerm.trim()}"`, onClear: () => setSearchTerm('') });
  }
  if (statusFilter !== 'all') {
    activeFilters.push({ key: 'status', label: `Status: ${statusFilter.replace('_', ' ')}`, onClear: () => setStatusFilter('all') });
  }
  if (selectedDept !== 'All Departments') {
    activeFilters.push({ key: 'dept', label: `Dept: ${selectedDept}`, onClear: () => setSelectedDept('All Departments') });
  }
  if (selectedDriveId !== 'all') {
    const dMatch = drives.find((d) => String(d._id) === String(selectedDriveId));
    activeFilters.push({
      key: 'drive',
      label: `Drive: ${dMatch ? dMatch.jobTitle : 'Selected'}`,
      onClear: () => setSelectedDriveId('all')
    });
  }
  if (selectedYear.trim()) {
    activeFilters.push({ key: 'year', label: `Batch: ${selectedYear.trim()}`, onClear: () => setSelectedYear('') });
  }

  const getStatusBadge = (status) => {
    switch (status) {
      case 'selected':
        return (
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200/80 text-[11px]">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Selected
          </span>
        );
      case 'shortlisted':
        return (
          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200/80 text-[11px]">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            Shortlisted
          </span>
        );
      case 'under_review':
        return (
          <span className="inline-flex items-center gap-1.5 font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-full border border-indigo-200/80 text-[11px]">
            <Clock className="w-3.5 h-3.5 text-indigo-600" />
            Under Review
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200/80 text-[11px]">
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
            Rejected
          </span>
        );
      case 'applied':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-full border border-blue-200/80 text-[11px]">
            <FileCheck2 className="w-3.5 h-3.5 text-blue-600" />
            Applied
          </span>
        );
    }
  };

  const getInitials = (name) => {
    if (!name) return 'CD';
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase();
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 bg-[#142B4A] text-white rounded-md text-[11px] font-bold uppercase tracking-wider">
              Application Monitoring
            </span>
            <span className="text-xs text-slate-300">•</span>
            <span className="text-xs text-slate-600 font-medium">
              {pagination.total} Total Candidate Submissions
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#142B4A] tracking-tight">
            Campus Placement Applications
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Real-time institution-wide screening logs, candidate academic snapshots, and recruiter evaluation notes.
          </p>
        </div>
      </div>

      {/* 2. Filters & Search */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
        <form onSubmit={handleSearchSubmit} className="space-y-3">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by student name, company name, roll number, or job title..."
                aria-label="Search institution applications"
                className="w-full pl-10 pr-8 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Clear applications search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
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
                className="px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs bg-white text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
              >
                <option value="newest">Sort: Newest First</option>
                <option value="oldest">Sort: Oldest First</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by application status"
              className="px-3.5 py-2 border border-slate-200 rounded-xl text-xs bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
            >
              <option value="all">All Statuses</option>
              <option value="applied">Applied</option>
              <option value="under_review">Under Review</option>
              <option value="shortlisted">Shortlisted</option>
              <option value="selected">Selected</option>
              <option value="rejected">Rejected</option>
            </select>

            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              aria-label="Filter by department"
              className="px-3.5 py-2 border border-slate-200 rounded-xl text-xs bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
            >
              {DEPARTMENTS.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            <select
              value={selectedDriveId}
              onChange={(e) => setSelectedDriveId(e.target.value)}
              aria-label="Filter by placement drive"
              className="px-3.5 py-2 border border-slate-200 rounded-xl text-xs bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition max-w-[240px]"
            >
              <option value="all">All Placement Drives</option>
              {drives.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.jobTitle} ({d.company?.companyName || 'Company'})
                </option>
              ))}
            </select>

            <input
              type="number"
              placeholder="Batch Year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              aria-label="Filter by batch year"
              className="w-28 px-3 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
              min="2000"
              max="2100"
            />
          </div>
        </form>

        <ActiveFilterBar
          total={pagination.total}
          showingCount={applications.length}
          itemLabel="applications"
          filters={activeFilters}
          onResetAll={resetAllFilters}
          loading={loading}
        />
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between text-rose-800 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => fetchApplications(1)} className="font-semibold underline hover:text-rose-900">
            Retry
          </button>
        </div>
      )}

      {resumeError && !selectedApp && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between text-rose-800 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{resumeError}</span>
          </div>
          <button
            type="button"
            onClick={() => setResumeError('')}
            className="font-semibold underline hover:text-rose-900 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3. Applications Table & Mobile Cards */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-20 text-center text-slate-500">
            <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-2" />
            <p className="text-xs font-medium">Loading application submissions...</p>
          </div>
        ) : applications.length === 0 ? (
          <div className="py-20 text-center text-slate-400">
            <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400 mb-3">
              <FileCheck2 className="w-7 h-7" />
            </div>
            <p className="text-sm font-bold text-slate-800">No Applications Found</p>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              No candidate submissions match your current filter parameters or search query.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/80">
                  <tr>
                    <th className="px-6 py-3.5">Candidate Details</th>
                    <th className="px-4 py-3.5">Drive & Partner</th>
                    <th className="px-4 py-3.5">Academic Standing</th>
                    <th className="px-4 py-3.5">Applied Date</th>
                    <th className="px-4 py-3.5">Application Status</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {applications.map((app) => {
                    const student = app.student || {};
                    const sp = student.studentProfile || {};
                    const drive = app.placementDrive || {};
                    const company = drive.company || {};
                    const initials = getInitials(sp.fullName);
                    return (
                      <tr key={app._id} className="hover:bg-slate-50/60 transition">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 font-extrabold flex items-center justify-center text-xs flex-shrink-0 border border-blue-100">
                              {initials}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 text-xs">
                                {sp.fullName || 'Candidate Profile'}
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                                {sp.rollNumber ? `${sp.rollNumber} • ` : ''}{student.email}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="font-bold text-slate-900">{drive.jobTitle || 'Placement Drive'}</div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                            <Building2 className="w-3 h-3 text-slate-400" />
                            <span>{company.companyName || 'Corporate Partner'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="font-semibold text-slate-800">{sp.department || 'Unassigned'}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            CGPA: <strong className="text-slate-700">{sp.CGPA?.toFixed(2) ?? '0.00'}</strong> • Backlogs: {sp.backlogs ?? 0}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-slate-700 font-medium">
                          {formatDate(app.appliedAt)}
                        </td>
                        <td className="px-4 py-4">
                          {getStatusBadge(app.applicationStatus)}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {app.resumeUrl && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleCandidateResume(app.resumeUrl, sp.fullName, false)}
                                  disabled={resumeBusy}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg text-xs font-semibold border border-blue-200 transition cursor-pointer disabled:opacity-50"
                                  title="View candidate resume"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>View</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCandidateResume(app.resumeUrl, sp.fullName, true)}
                                  disabled={resumeBusy}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold border border-slate-200 transition cursor-pointer disabled:opacity-50"
                                  title="Download candidate resume"
                                >
                                  <Download className="w-3 h-3" />
                                  <span>PDF</span>
                                </button>
                              </>
                            )}
                            <button
                              onClick={() => {
                                setResumeError('');
                                setSelectedApp(app);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg border border-slate-200 text-xs font-semibold transition cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-slate-500" />
                              <span>Inspect</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="block md:hidden divide-y divide-slate-100">
              {applications.map((app) => {
                const student = app.student || {};
                const sp = student.studentProfile || {};
                const drive = app.placementDrive || {};
                const company = drive.company || {};
                const initials = getInitials(sp.fullName);
                return (
                  <div key={app._id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 font-extrabold flex items-center justify-center text-xs flex-shrink-0 border border-blue-100">
                          {initials}
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900 text-sm">
                            {sp.fullName || 'Candidate Profile'}
                          </h4>
                          <p className="text-[11px] text-slate-400 font-mono">
                            {sp.rollNumber ? `${sp.rollNumber} • ` : ''}{student.email}
                          </p>
                        </div>
                      </div>
                      <div>
                        {getStatusBadge(app.applicationStatus)}
                      </div>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs space-y-1">
                      <div className="font-bold text-slate-900 flex items-center justify-between">
                        <span>{drive.jobTitle || 'Placement Drive'}</span>
                        <span className="text-[11px] font-normal text-slate-400">{formatDate(app.appliedAt)}</span>
                      </div>
                      <p className="text-slate-500 flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        <span>{company.companyName || 'Corporate Partner'}</span>
                      </p>
                      <p className="text-[11px] text-slate-400 pt-0.5">
                        {sp.department || 'Unassigned'} • {sp.CGPA?.toFixed(2) ?? '0.00'} CGPA ({sp.backlogs ?? 0} bl)
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      {app.resumeUrl && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleCandidateResume(app.resumeUrl, sp.fullName, false)}
                            disabled={resumeBusy}
                            className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl border border-blue-200 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCandidateResume(app.resumeUrl, sp.fullName, true)}
                            disabled={resumeBusy}
                            className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 rounded-xl border border-slate-200 text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download</span>
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => {
                          setResumeError('');
                          setSelectedApp(app);
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl border border-slate-200 text-xs font-semibold transition cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-500" />
                        <span>Inspect</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Pagination */}
        {pagination.pages > 1 && (
          <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 bg-slate-50/50">
            <div>
              Showing Page <span className="font-bold text-[#142B4A]">{pagination.page}</span> of{' '}
              <span className="font-bold text-[#142B4A]">{pagination.pages}</span> ({pagination.total} total)
            </div>
            <div className="flex items-center gap-1.5">
              <button
                disabled={pagination.page <= 1}
                onClick={() => fetchApplications(pagination.page - 1)}
                className="p-2 rounded-lg border border-slate-200 hover:bg-white disabled:opacity-40 transition text-slate-700"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={pagination.page >= pagination.pages}
                onClick={() => fetchApplications(pagination.page + 1)}
                className="p-2 rounded-lg border border-slate-200 hover:bg-white disabled:opacity-40 transition text-slate-700"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. Application Details Inspect Modal */}
      {selectedApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Application record details"
        >
          <div className="bg-white rounded-2xl max-w-xl w-full border border-slate-200 shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 font-extrabold flex items-center justify-center text-sm border border-blue-100">
                  {getInitials(selectedApp.student?.studentProfile?.fullName)}
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#142B4A]">
                    {selectedApp.student?.studentProfile?.fullName || 'Candidate Record'}
                  </h3>
                  <p className="text-slate-400 font-mono text-[11px] mt-0.5">
                    Application ID: {selectedApp._id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApp(null)}
                aria-label="Close modal"
                className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200/60">
                <span className="font-bold text-slate-700">Evaluation Status</span>
                <div>{getStatusBadge(selectedApp.applicationStatus)}</div>
              </div>

              {/* Candidate Info */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/60 space-y-1.5">
                <span className="font-bold text-[#142B4A] block text-[11px] uppercase tracking-wider">
                  Academic Credentials
                </span>
                <p><strong>Roll Number:</strong> {selectedApp.student?.studentProfile?.rollNumber || 'N/A'}</p>
                <p><strong>Institutional Email:</strong> {selectedApp.student?.email}</p>
                <p><strong>Department:</strong> {selectedApp.student?.studentProfile?.department || 'Unassigned'}</p>
                <p><strong>Academic Standing:</strong> {selectedApp.student?.studentProfile?.CGPA?.toFixed(2) ?? '0.00'} CGPA ({selectedApp.student?.studentProfile?.backlogs ?? 0} backlogs)</p>
              </div>

              {/* Placement Drive Info */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/60 space-y-1.5">
                <span className="font-bold text-[#142B4A] block text-[11px] uppercase tracking-wider">
                  Placement Drive Details
                </span>
                <p><strong>Role:</strong> {selectedApp.placementDrive?.jobTitle}</p>
                <p><strong>Corporate Partner:</strong> {selectedApp.placementDrive?.company?.companyName}</p>
                <p><strong>Offered CTC:</strong> {selectedApp.placementDrive?.package}</p>
                <p><strong>Job Location:</strong> {selectedApp.placementDrive?.jobLocation}</p>
              </div>

              {/* Recruiter Evaluation Remarks */}
              {selectedApp.remarks && (
                <div className="p-3.5 bg-blue-50/70 border border-blue-200/80 rounded-xl text-blue-900">
                  <span className="font-bold block text-[11px] mb-1 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                    Recruiter Evaluation Remarks
                  </span>
                  <p className="leading-relaxed">{selectedApp.remarks}</p>
                </div>
              )}
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100">
              {resumeError && (
                <p className="text-[11px] text-rose-600 font-medium">{resumeError}</p>
              )}
              <div className="flex justify-between items-center gap-2 flex-wrap">
                {selectedApp.resumeUrl ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleCandidateResume(
                          selectedApp.resumeUrl,
                          selectedApp.student?.studentProfile?.fullName,
                          false
                        )
                      }
                      disabled={resumeBusy}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View Resume</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleCandidateResume(
                          selectedApp.resumeUrl,
                          selectedApp.student?.studentProfile?.fullName,
                          true
                        )
                      }
                      disabled={resumeBusy}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF</span>
                    </button>
                  </div>
                ) : (
                  <span className="text-slate-400 italic">No resume attached</span>
                )}
                <button
                  onClick={() => {
                    setSelectedApp(null);
                    setResumeError('');
                  }}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-xl transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Applications;
