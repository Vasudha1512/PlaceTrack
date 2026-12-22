import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import useEscapeKey from '../../hooks/useEscapeKey';
import driveService from '../../services/drive.service';
import companyService from '../../services/company.service';
import applicationService from '../../services/application.service';
import ActiveFilterBar from '../../components/common/ActiveFilterBar';
import { formatDate } from '../../utils/formatters';
import { accessCandidateResume } from '../../utils/resumeAccess';
import {
  Users,
  Search,
  Download,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Loader2,
  Briefcase,
  Award,
  RefreshCw,
  X,
  Eye,
  Building2,
  ChevronRight,
  ChevronLeft,
  FileText,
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

const STANDARD_DEPARTMENTS = [
  'All Departments',
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Other'
];

const ALLOWED_TRANSITIONS = {
  applied: ['under_review', 'shortlisted', 'rejected'],
  under_review: ['shortlisted', 'rejected'],
  shortlisted: ['selected', 'rejected'],
  selected: [],
  rejected: []
};

const formatStageLabel = (status) => {
  if (status === 'under_review') return 'Under Review';
  return status.charAt(0).toUpperCase() + status.slice(1);
};

const Applicants = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [drives, setDrives] = useState([]);
  const [company, setCompany] = useState(null);
  const [selectedDriveId, setSelectedDriveId] = useState('all');
  const [applications, setApplications] = useState([]);
  const [deepLinkedApplication, setDeepLinkedApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [metaReady, setMetaReady] = useState(false);
  const [error, setError] = useState(null);

  // Server-backed Filters, Sort & Pagination
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All Departments');
  const [minCGPAFilter, setMinCGPAFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, pages: 1 });
  const [refreshTick, setRefreshTick] = useState(0);

  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const prevFilterSigRef = useRef('');

  // Status Update & Review Modal
  const [selectedApp, setSelectedApp] = useState(null);
  const [targetStatus, setTargetStatus] = useState('');
  const [remarks, setRemarks] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateError, setUpdateError] = useState('');
  const [updateSuccess, setUpdateSuccess] = useState('');
  const [resumeBusy, setResumeBusy] = useState(false);
  const [resumeError, setResumeError] = useState('');
  useEscapeKey(Boolean(selectedApp) && !isUpdating, () => {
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

  // 1. Fetch Recruiter's Company & Drives
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const [compRes, drivesRes] = await Promise.all([
          companyService.getMyCompany().catch(() => null),
          driveService.getDrives({ myDrives: 'true', limit: 100 }).catch(() => null)
        ]);

        if (compRes?.success && compRes.data) {
          setCompany(compRes.data);
        } else {
          setCompany(null);
        }

        if (drivesRes?.success) {
          const driveList = drivesRes.data || [];
          setDrives(driveList);

          let paramDriveId = searchParams.get('driveId');
          const paramAppId = searchParams.get('applicationId');
          if (paramAppId) {
            const appRes = await applicationService.getApplicationById(paramAppId).catch(() => null);
            const linkedApplication =
              appRes?.success &&
              appRes.data &&
              String(appRes.data._id) === String(paramAppId)
                ? appRes.data
                : null;

            if (linkedApplication) {
              setDeepLinkedApplication(linkedApplication);
              const resolvedDriveId =
                linkedApplication.placementDrive?._id || linkedApplication.placementDrive;
              if (!paramDriveId && resolvedDriveId) paramDriveId = String(resolvedDriveId);
            }
          }

          if (paramDriveId && driveList.some(d => d._id === paramDriveId)) {
            setSelectedDriveId(paramDriveId);
          } else {
            setSelectedDriveId('all');
          }
        }
      } catch (err) {
        console.error('Failed to load drives & company:', err);
        setError('Failed to fetch placement drives.');
      } finally {
        setMetaReady(true);
        setLoading(false);
      }
    };

    loadData();
  }, []);

  // 2. Fetch filtered, sorted, paginated Applicants from backend
  useEffect(() => {
    if (!metaReady) return;
    if (!company || drives.length === 0) {
      setApplications([]);
      setPagination({ total: 0, page: 1, limit: 10, pages: 1 });
      return;
    }

    const filterSignature = JSON.stringify({
      selectedDriveId,
      statusFilter,
      debouncedSearch: debouncedSearch.trim(),
      departmentFilter,
      minCGPAFilter,
      sortBy
    });

    if (prevFilterSigRef.current && prevFilterSigRef.current !== filterSignature && page !== 1) {
      prevFilterSigRef.current = filterSignature;
      setPage(1);
      return;
    }
    prevFilterSigRef.current = filterSignature;

    const controller = new AbortController();
    const loadApplicants = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = {
          page,
          limit: 10,
          sort: sortBy
        };
        if (selectedDriveId && selectedDriveId !== 'all') params.driveId = selectedDriveId;
        if (statusFilter !== 'all') params.status = statusFilter;
        if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
        if (departmentFilter !== 'All Departments') params.department = departmentFilter;
        if (minCGPAFilter !== '') params.minCGPA = minCGPAFilter;

        const res = await applicationService.getRecruiterApplicants(params, { signal: controller.signal });
        if (res?.success) {
          const list = res.data || [];
          setApplications(list);
          setPagination(res.pagination || { total: list.length, page: 1, limit: 10, pages: 1 });

          const paramAppId = searchParams.get('applicationId');
          if (paramAppId) {
            const isDeepLinkedApplication =
              deepLinkedApplication &&
              String(deepLinkedApplication._id) === String(paramAppId) &&
              (selectedDriveId === 'all' ||
                String(
                  deepLinkedApplication.placementDrive?._id ||
                  deepLinkedApplication.placementDrive
                ) === String(selectedDriveId));
            const match =
              list.find((a) => String(a._id) === String(paramAppId)) ||
              (isDeepLinkedApplication ? deepLinkedApplication : null);
            if (match) {
              handleOpenStatusModal(match);
              const next = new URLSearchParams(searchParams);
              next.delete('applicationId');
              setSearchParams(next, { replace: true });
            }
          }
        }
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        console.error('Failed to load applicants:', err);
        setError(err.response?.data?.message || 'Failed to fetch applicants.');
        setApplications([]);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadApplicants();
    return () => controller.abort();
  }, [
    metaReady,
    company,
    drives.length,
    deepLinkedApplication,
    selectedDriveId,
    statusFilter,
    debouncedSearch,
    departmentFilter,
    minCGPAFilter,
    sortBy,
    page,
    refreshTick
  ]);

  const fetchApplicants = () => {
    setRefreshTick((prev) => prev + 1);
  };

  const handleDriveChange = (e) => {
    const nextDriveId = e.target.value;
    setSelectedDriveId(nextDriveId);
    const next = new URLSearchParams(searchParams);
    if (nextDriveId && nextDriveId !== 'all') {
      next.set('driveId', nextDriveId);
    } else {
      next.delete('driveId');
    }
    setSearchParams(next, { replace: true });
  };

  // Open Status Update Modal
  const handleOpenStatusModal = (app) => {
    setSelectedApp(app);
    const current = app.applicationStatus;
    const allowed = ALLOWED_TRANSITIONS[current] || [];
    setTargetStatus(allowed.length > 0 ? allowed[0] : '');
    setRemarks(app.remarks || '');
    setUpdateError('');
    setUpdateSuccess('');
  };

  const handleCloseStatusModal = () => {
    setSelectedApp(null);
    setTargetStatus('');
    setRemarks('');
    setUpdateError('');
    setUpdateSuccess('');
  };

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!selectedApp || !targetStatus) return;

    setIsUpdating(true);
    setUpdateError('');
    setUpdateSuccess('');

    try {
      const res = await applicationService.updateApplicationStatus(
        selectedApp._id,
        targetStatus,
        remarks.trim()
      );

      if (res?.success && res.data) {
        // Refresh applicant state from backend and broadcast notification refresh
        setApplications(prev => prev.map(a =>
          a._id === selectedApp._id
            ? { ...a, applicationStatus: targetStatus, remarks: remarks.trim() }
            : a
        ));
        fetchApplicants();
        window.dispatchEvent(new Event('notifications-updated'));
        setUpdateSuccess(`Applicant successfully moved to "${formatStageLabel(targetStatus).toUpperCase()}".`);
        setTimeout(() => {
          handleCloseStatusModal();
        }, 1200);
      } else {
        throw new Error(res.message || 'Status transition failed.');
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to update application status.';
      setUpdateError(msg);
    } finally {
      setIsUpdating(false);
    }
  };

  // Selected Drive metadata
  const currentDrive = selectedDriveId !== 'all' ? drives.find(d => d._id === selectedDriveId) : null;

  const resetAllFilters = () => {
    setSelectedDriveId('all');
    setStatusFilter('all');
    setSearchTerm('');
    setDepartmentFilter('All Departments');
    setMinCGPAFilter('');
    setSortBy('newest');
    setPage(1);
    const next = new URLSearchParams(searchParams);
    next.delete('driveId');
    setSearchParams(next, { replace: true });
  };

  const activeFilters = [];
  if (selectedDriveId !== 'all' && currentDrive) {
    activeFilters.push({
      key: 'drive',
      label: `Drive: ${currentDrive.jobTitle}`,
      onClear: () => setSelectedDriveId('all')
    });
  }
  if (searchTerm.trim()) {
    activeFilters.push({
      key: 'search',
      label: `Search: "${searchTerm.trim()}"`,
      onClear: () => setSearchTerm('')
    });
  }
  if (statusFilter !== 'all') {
    activeFilters.push({
      key: 'status',
      label: `Status: ${formatStageLabel(statusFilter)}`,
      onClear: () => setStatusFilter('all')
    });
  }
  if (departmentFilter !== 'All Departments') {
    activeFilters.push({
      key: 'department',
      label: `Dept: ${departmentFilter}`,
      onClear: () => setDepartmentFilter('All Departments')
    });
  }
  if (minCGPAFilter !== '') {
    activeFilters.push({
      key: 'minCGPA',
      label: `Min CGPA: ${minCGPAFilter}+`,
      onClear: () => setMinCGPAFilter('')
    });
  }

  const getStatusBadge = (status) => {
    switch (status) {
      case 'applied':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-blue-50 text-blue-700 border border-blue-200">
            <Clock className="w-3 h-3 text-blue-500" />
            Applied
          </span>
        );
      case 'under_review':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-indigo-50 text-indigo-700 border border-indigo-200">
            <FileText className="w-3 h-3 text-indigo-500" />
            Under Review
          </span>
        );
      case 'shortlisted':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-amber-50 text-amber-700 border border-amber-200">
            <CheckCircle2 className="w-3 h-3 text-amber-500" />
            Shortlisted
          </span>
        );
      case 'selected':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
            <Award className="w-3 h-3 text-emerald-600" />
            Selected
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-3 h-3 text-rose-500" />
            Rejected
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold uppercase bg-slate-100 text-slate-700">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 bg-[#142B4A] text-white rounded-md text-[11px] font-bold uppercase tracking-wider">
              Talent Evaluation
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-600 font-semibold">
              Candidate Applications
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            Applicants Management & Evaluation
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Evaluate student profiles, inspect academic credentials, review verified resumes, and manage interview progression.
          </p>
        </div>

        <button
          onClick={fetchApplicants}
          disabled={loading || drives.length === 0}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition disabled:opacity-50"
          title="Reload applicants"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Reload</span>
        </button>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between text-rose-800 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={fetchApplicants} className="font-semibold underline hover:text-rose-900">
            Retry
          </button>
        </div>
      )}

      {/* 2. Drive Selector and Snapshot */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="w-full sm:max-w-md">
          <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
            Filter by Placement Drive
          </label>
          <div className="relative">
            <Briefcase className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <select
              value={selectedDriveId}
              onChange={handleDriveChange}
              aria-label="Filter applicants by placement drive"
              className="w-full pl-9 pr-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition text-slate-800"
            >
              {drives.length === 0 ? (
                <option value="all">No Placement Drives Available</option>
              ) : (
                <>
                  <option value="all">All Company Drives ({drives.length})</option>
                  {drives.map(d => (
                    <option key={d._id} value={d._id}>
                      {d.jobTitle} ({d.package} • {d.status.toUpperCase()})
                    </option>
                  ))}
                </>
              )}
            </select>
          </div>
        </div>

        {currentDrive ? (
          <div className="flex flex-wrap items-center gap-3 text-xs bg-slate-50 px-4 py-2.5 rounded-lg border border-slate-200 w-full sm:w-auto">
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Matching Applicants</span>
              <span className="font-bold text-slate-900 text-sm">{pagination.total}</span>
            </div>
            <div className="h-6 w-px bg-slate-200" />
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Min CGPA</span>
              <span className="font-bold text-slate-700">{currentDrive.minimumCGPA ?? 0}</span>
            </div>
            <div className="h-6 w-px bg-slate-200" />
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Status</span>
              <span className="font-bold uppercase text-blue-600">{currentDrive.status}</span>
            </div>
          </div>
        ) : drives.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 text-xs bg-slate-50 px-4 py-2.5 rounded-lg border border-slate-200 w-full sm:w-auto">
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Company Drives</span>
              <span className="font-bold text-slate-900 text-sm">{drives.length}</span>
            </div>
            <div className="h-6 w-px bg-slate-200" />
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Matching Applicants</span>
              <span className="font-bold text-blue-600 text-sm">{pagination.total}</span>
            </div>
          </div>
        )}
      </div>

      {/* 3. Search, Status Pills, Department, CGPA & Sort */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search student name, roll number, or email..."
              aria-label="Search student applicants"
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear applicant search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Department Filter */}
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label="Filter applicants by department"
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 transition cursor-pointer"
            >
              {STANDARD_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>

            {/* Min CGPA Filter */}
            <select
              value={minCGPAFilter}
              onChange={(e) => setMinCGPAFilter(e.target.value)}
              aria-label="Filter applicants by minimum CGPA"
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 transition cursor-pointer"
            >
              <option value="">Any CGPA</option>
              <option value="6.0">CGPA ≥ 6.0</option>
              <option value="7.0">CGPA ≥ 7.0</option>
              <option value="7.5">CGPA ≥ 7.5</option>
              <option value="8.0">CGPA ≥ 8.0</option>
              <option value="8.5">CGPA ≥ 8.5</option>
              <option value="9.0">CGPA ≥ 9.0</option>
            </select>

            {/* Sort Dropdown */}
            <div className="inline-flex items-center gap-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort applicants"
                className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 transition cursor-pointer"
              >
                <option value="newest">Sort: Newest Application</option>
                <option value="oldest">Sort: Oldest Application</option>
                <option value="cgpa_desc">Sort: Highest CGPA</option>
                <option value="cgpa_asc">Sort: Lowest CGPA</option>
                <option value="name_asc">Sort: Student Name (A-Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Status Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="text-[11px] font-semibold text-slate-400 mr-1 hidden sm:inline">Stage:</span>
          {STATUS_FILTERS.map(f => (
            <button
              key={f.value}
              onClick={() => setStatusFilter(f.value)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg capitalize transition whitespace-nowrap cursor-pointer ${statusFilter === f.value
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <ActiveFilterBar
          total={pagination.total}
          showingCount={applications.length}
          itemLabel="applicants"
          filters={activeFilters}
          onResetAll={resetAllFilters}
          loading={loading}
        />
      </div>

      {/* 4. Applications List Area */}
      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200/90 p-12 flex flex-col items-center justify-center text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600 mb-2" />
          <span className="text-xs">Loading applicants for drive...</span>
        </div>
      ) : drives.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200/90 p-12 text-center">
          {!company ? (
            <>
              <div className="w-12 h-12 bg-amber-50 border border-amber-200 text-amber-600 rounded-xl flex items-center justify-center mx-auto mb-3 shadow-2xs">
                <Building2 className="w-6 h-6 text-amber-600" />
              </div>
              <p className="text-xs font-bold text-slate-700">Company Profile Setup Required</p>
              <p className="text-[11px] text-slate-400 max-w-sm mx-auto mt-1">
                Please register and complete your company profile details. Once verified by the TPO, you can publish placement drives and evaluate student applicants.
              </p>
              <Link
                to="/recruiter/company"
                className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
              >
                <span>Complete Company Setup</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </>
          ) : company.verificationStatus === 'pending' ? (
            <>
              <div className="w-12 h-12 bg-amber-50 border border-amber-200 text-amber-600 rounded-xl flex items-center justify-center mx-auto mb-3 shadow-2xs">
                <Clock className="w-6 h-6 text-amber-600" />
              </div>
              <p className="text-xs font-bold text-slate-700">Organization Verification Pending Review</p>
              <p className="text-[11px] text-slate-400 max-w-sm mx-auto mt-1">
                Your company profile has been submitted and is currently awaiting approval from the TPO. Placement drives can be published once verification is complete.
              </p>
              <Link
                to="/recruiter/company"
                className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 bg-[#142B4A] hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-xs transition"
              >
                <span>View Verification Status</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </>
          ) : company.verificationStatus === 'rejected' ? (
            <>
              <div className="w-12 h-12 bg-rose-50 border border-rose-200 text-rose-600 rounded-xl flex items-center justify-center mx-auto mb-3 shadow-2xs">
                <AlertCircle className="w-6 h-6 text-rose-600" />
              </div>
              <p className="text-xs font-bold text-slate-700">Company Verification Rejected by TPO</p>
              <p className="text-[11px] text-slate-400 max-w-sm mx-auto mt-1">
                Candidate evaluation is disabled while company verification is rejected.
                {company.rejectionReason && ` Reason: "${company.rejectionReason}"`}
              </p>
              <Link
                to="/recruiter/company"
                className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
              >
                <span>Review Company Profile</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </>
          ) : (
            <>
              <div className="w-12 h-12 bg-slate-50 border border-slate-200 text-slate-400 rounded-xl flex items-center justify-center mx-auto mb-3 shadow-2xs">
                <Users className="w-6 h-6 text-slate-400" />
              </div>
              <p className="text-xs font-bold text-slate-700">No Placement Drives Available</p>
              <p className="text-[11px] text-slate-400 max-w-sm mx-auto mt-1">
                Publish an active placement drive to begin collecting candidate applications.
              </p>
              <Link
                to="/recruiter/drives"
                className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
              >
                <span>Go to Placement Drives</span>
              </Link>
            </>
          )}
        </div>
      ) : applications.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200/90 p-12 text-center">
          <div className="w-12 h-12 bg-slate-50 border border-slate-200 text-slate-400 rounded-xl flex items-center justify-center mx-auto mb-3 shadow-2xs">
            <Users className="w-6 h-6 text-slate-400" />
          </div>
          <p className="text-xs font-bold text-slate-700">No Applicants Found</p>
          <p className="text-[11px] text-slate-400 max-w-sm mx-auto mt-1">
            {activeFilters.length > 0
              ? 'No applicants match your current search, drive, department, CGPA, or status filters.'
              : 'No students have applied yet. Applications will appear here as candidates submit their profiles.'}
          </p>
          {activeFilters.length > 0 && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-4 px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition cursor-pointer"
            >
              Reset All Filters
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 border-b border-slate-200/80 text-slate-500 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4 font-semibold">Student Candidate</th>
                  <th className="py-3 px-4 font-semibold">Department & Roll No</th>
                  <th className="py-3 px-4 font-semibold">Academics</th>
                  <th className="py-3 px-4 font-semibold">Applied Date</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Remarks</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applications.map((app) => {
                  const student = app.student || {};
                  const profile = student.studentProfile || student.profile || {};
                  const studentName = profile.fullName || student.email?.split('@')[0] || 'Candidate';
                  const dept = profile.department || 'N/A';
                  const roll = profile.rollNumber || 'N/A';
                  const cgpa = profile.CGPA !== undefined ? profile.CGPA : (profile.cgpa !== undefined ? profile.cgpa : 'N/A');
                  const backlogs = profile.backlogs !== undefined ? profile.backlogs : 0;
                  const driveTitle = app.placementDrive?.jobTitle;

                  return (
                    <tr key={app._id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-[#142B4A] text-white font-bold text-xs flex items-center justify-center flex-shrink-0">
                            {studentName[0].toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900">{studentName}</div>
                            <div className="text-[11px] text-slate-400 font-mono">{student.email}</div>
                            {driveTitle && selectedDriveId === 'all' && (
                              <div className="text-[10px] font-semibold text-[#2563EB] mt-0.5">{driveTitle}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-700">{dept}</div>
                        <div className="text-[11px] text-slate-400 font-mono">Roll: {roll}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 font-mono">CGPA: {cgpa}</div>
                        <div className="text-[11px] text-slate-500">Backlogs: {backlogs}</div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {formatDate(app.appliedAt || app.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {getStatusBadge(app.applicationStatus)}
                      </td>
                      <td className="py-3.5 px-4 max-w-[180px]">
                        {app.remarks ? (
                          <p className="text-[11px] text-slate-600 truncate" title={app.remarks}>
                            "{app.remarks}"
                          </p>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">None</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => handleOpenStatusModal(app)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Review</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards View */}
          <div className="md:hidden space-y-3">
            {applications.map((app) => {
              const student = app.student || {};
              const profile = student.studentProfile || student.profile || {};
              const studentName = profile.fullName || student.email?.split('@')[0] || 'Candidate';
              const dept = profile.department || 'N/A';
              const roll = profile.rollNumber || 'N/A';
              const cgpa = profile.CGPA !== undefined ? profile.CGPA : (profile.cgpa !== undefined ? profile.cgpa : 'N/A');
              const driveTitle = app.placementDrive?.jobTitle;

              return (
                <div key={app._id} className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-[#142B4A] text-white font-bold text-xs flex items-center justify-center flex-shrink-0">
                        {studentName[0].toUpperCase()}
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm">{studentName}</h3>
                        <p className="text-[11px] text-slate-400 font-mono">{student.email}</p>
                        {driveTitle && selectedDriveId === 'all' && (
                          <p className="text-[10px] font-semibold text-[#2563EB]">{driveTitle} • Roll: {roll}</p>
                        )}
                      </div>
                    </div>
                    <div>{getStatusBadge(app.applicationStatus)}</div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-semibold block">Department</span>
                      <span className="font-medium text-slate-800 truncate block">{dept}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-semibold block">Academic CGPA</span>
                      <span className="font-bold font-mono text-slate-900">{cgpa}</span>
                    </div>
                  </div>

                  {app.remarks && (
                    <div className="text-[11px] text-slate-600 bg-amber-50/60 p-2 rounded border border-amber-200/60">
                      <span className="font-semibold text-amber-800">Remarks:</span> {app.remarks}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-400">
                      Applied: {formatDate(app.appliedAt || app.createdAt)}
                    </span>
                    <button
                      onClick={() => handleOpenStatusModal(app)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Review Details</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {pagination.pages > 1 && (
            <div className="bg-white rounded-xl border border-slate-200/90 px-5 py-3.5 flex items-center justify-between text-xs shadow-xs">
              <span className="text-slate-500 font-medium">
                Page {pagination.page} of {pagination.pages} ({pagination.total} applicants)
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

      {/* 5. Applicant Review / Status Update Modal */}
      {selectedApp && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Applicant review and status update"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            {(() => {
              const sp = selectedApp.student?.studentProfile || selectedApp.student?.profile || {};
              const sName = sp.fullName || selectedApp.student?.email || 'Candidate';
              const sCgpa = sp.CGPA !== undefined ? sp.CGPA : sp.cgpa !== undefined ? sp.cgpa : 'N/A';
              const sBacklogs = sp.backlogs !== undefined ? sp.backlogs : 0;
              const sDept = sp.department || 'N/A';
              const sRoll = sp.rollNumber || 'N/A';
              const sSkills = sp.skills || [];

              return (
                <>
                  <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 flex-shrink-0">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-[#142B4A] text-white font-bold text-sm flex items-center justify-center flex-shrink-0">
                        {sName[0].toUpperCase()}
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm">
                          {sName}
                        </h3>
                        <p className="text-[11px] text-slate-500 font-mono">
                          {selectedApp.student?.email}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleCloseStatusModal}
                      aria-label="Close modal"
                      className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Modal Body */}
                  <form onSubmit={handleStatusSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs">
                    {updateSuccess && (
                      <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-xs flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        <span>{updateSuccess}</span>
                      </div>
                    )}

                    {updateError && (
                      <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                        <span>{updateError}</span>
                      </div>
                    )}

                    {/* Student Academic Snapshot */}
                    <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200/80">
                        <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                          Academic Credentials
                        </span>
                        <div>{getStatusBadge(selectedApp.applicationStatus)}</div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <span className="text-[10px] text-slate-400 uppercase font-semibold block">Department</span>
                          <span className="font-semibold text-slate-800">{sDept}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 uppercase font-semibold block">Roll Number</span>
                          <span className="font-mono text-slate-800">{sRoll}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 uppercase font-semibold block">Cumulative CGPA</span>
                          <span className="font-mono font-bold text-blue-600">{sCgpa}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 uppercase font-semibold block">Active Backlogs</span>
                          <span className="font-semibold text-slate-800">{sBacklogs}</span>
                        </div>
                      </div>

                      {/* Skills */}
                      {sSkills.length > 0 && (
                        <div className="pt-2 border-t border-slate-200/60">
                          <span className="text-[10px] text-slate-400 uppercase font-semibold block mb-1.5">Candidate Skills</span>
                          <div className="flex flex-wrap gap-1">
                            {sSkills.map((sk, idx) => (
                              <span key={idx} className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 text-[10px] font-medium">
                                {sk}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Candidate Resume Actions */}
                    <div className="p-3.5 bg-blue-50/60 border border-blue-200 rounded-xl space-y-2">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2 bg-blue-100 text-blue-700 rounded-lg">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="font-bold text-slate-800 text-xs">Student Resume Document</p>
                            <p className="text-[11px] text-slate-500">
                              {selectedApp.resumeUrl ? 'Verified candidate resume document' : 'No resume attached'}
                            </p>
                          </div>
                        </div>

                        {selectedApp.resumeUrl ? (
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => handleCandidateResume(selectedApp.resumeUrl, sName, false)}
                              disabled={resumeBusy}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition cursor-pointer disabled:opacity-50"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCandidateResume(selectedApp.resumeUrl, sName, true)}
                              disabled={resumeBusy}
                              className="inline-flex items-center gap-1 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-xs font-semibold shadow-xs transition cursor-pointer disabled:opacity-50"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Download</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Not available</span>
                        )}
                      </div>
                      {resumeError && (
                        <p className="text-[11px] text-rose-600 font-medium">{resumeError}</p>
                      )}
                    </div>

                    {/* Application Status Transition Controls */}
                    <div className="space-y-3 pt-2">
                      <label className="block font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                        Recruitment Status Progression
                      </label>

                      {ALLOWED_TRANSITIONS[selectedApp.applicationStatus]?.length === 0 ? (
                        <div className="p-3 bg-slate-100 border border-slate-200 rounded-lg text-slate-600 text-xs">
                          Candidate is in final stage: <strong className="uppercase text-slate-900">{selectedApp.applicationStatus}</strong>.
                          No further status transitions are allowed.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex flex-wrap gap-2">
                            {ALLOWED_TRANSITIONS[selectedApp.applicationStatus].map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => setTargetStatus(st)}
                                className={`px-3 py-2 rounded-lg text-xs font-bold capitalize transition border flex items-center gap-1.5 ${targetStatus === st
                                    ? st === 'under_review'
                                      ? 'bg-indigo-600 text-white border-indigo-700 shadow-xs'
                                      : st === 'shortlisted'
                                        ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                                        : st === 'selected'
                                          ? 'bg-emerald-600 text-white border-emerald-700 shadow-xs'
                                          : 'bg-rose-600 text-white border-rose-700 shadow-xs'
                                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                                  }`}
                              >
                                {targetStatus === st && <CheckCircle2 className="w-3.5 h-3.5" />}
                                <span>Move to {formatStageLabel(st)}</span>
                              </button>
                            ))}
                          </div>

                          <div>
                            <label className="block text-slate-700 font-semibold mb-1">
                              Recruiter Remarks / Interview Feedback (Optional)
                            </label>
                            <textarea
                              rows="3"
                              value={remarks}
                              onChange={(e) => setRemarks(e.target.value)}
                              placeholder="Add evaluation remarks or feedback visible to candidate..."
                              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition text-xs"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Modal Footer */}
                    <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
                      <button
                        type="button"
                        onClick={handleCloseStatusModal}
                        disabled={isUpdating}
                        className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition"
                      >
                        Close
                      </button>

                      {ALLOWED_TRANSITIONS[selectedApp.applicationStatus]?.length > 0 && (
                        <button
                          type="submit"
                          disabled={isUpdating || !targetStatus}
                          className="inline-flex items-center gap-1.5 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition disabled:opacity-50"
                        >
                          {isUpdating ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Updating Status...</span>
                            </>
                          ) : (
                            <span>Save Status Update</span>
                          )}
                        </button>
                      )}
                    </div>
                  </form>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};

export default Applicants;
