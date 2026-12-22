import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import useEscapeKey from '../../hooks/useEscapeKey';
import driveService from '../../services/drive.service';
import studentService from '../../services/student.service';
import applicationService from '../../services/application.service';
import ActiveFilterBar from '../../components/common/ActiveFilterBar';
import { formatDate } from '../../utils/formatters';
import { isProtectedResumeUrl } from '../../utils/resumeAccess';
import { 
  Search, 
  Inbox, 
  ShieldCheck, 
  MapPin, 
  Calendar, 
  Award, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  ChevronRight, 
  ChevronLeft,
  Loader2, 
  Send, 
  X, 
  Check, 
  Sparkles,
  ArrowUpDown,
  Clock
} from 'lucide-react';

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

const Opportunities = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [drives, setDrives] = useState([]);
  const [myApplications, setMyApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Server-backed filters, sorting, and pagination
  const [searchTerm, setSearchTerm] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [skillsFilter, setSkillsFilter] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('All Departments');
  const [selectedJobType, setSelectedJobType] = useState('all');
  const [eligibilityStatus, setEligibilityStatus] = useState('all');
  const [applicationStatusFilter, setApplicationStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('deadline');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 8, totalPages: 1 });
  const [refreshTick, setRefreshTick] = useState(0);

  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const debouncedLocation = useDebouncedValue(locationFilter, 300);
  const debouncedSkills = useDebouncedValue(skillsFilter, 300);
  const prevFilterSigRef = useRef('');

  // Detailed View & Eligibility Modal
  const [selectedDrive, setSelectedDrive] = useState(null);
  const [eligibilityData, setEligibilityData] = useState(null);
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [eligibilityError, setEligibilityError] = useState(null);

  // Apply Modal state
  const [showApplyConfirm, setShowApplyConfirm] = useState(false);
  const [applyRemarks, setApplyRemarks] = useState('');
  const [isApplying, setIsApplying] = useState(false);
  const [applyError, setApplyError] = useState('');
  const [applySuccess, setApplySuccess] = useState('');

  // Load student's existing applications once/on refresh for status badges
  const fetchMyApplicationsList = async () => {
    try {
      const appsRes = await applicationService.getMyApplications({ limit: 100 });
      if (appsRes?.success) {
        setMyApplications(appsRes.data || []);
      }
    } catch {
      // Non-fatal; drive cards still show myApplicationStatus from server
    }
  };

  useEffect(() => {
    fetchMyApplicationsList();
  }, [refreshTick]);

  // Fetch filtered, sorted, paginated drives from backend
  useEffect(() => {
    const filterSignature = JSON.stringify({
      debouncedSearch: debouncedSearch.trim(),
      debouncedLocation: debouncedLocation.trim(),
      debouncedSkills: debouncedSkills.trim(),
      selectedDepartment,
      selectedJobType,
      eligibilityStatus,
      applicationStatusFilter,
      sortBy
    });

    if (prevFilterSigRef.current && prevFilterSigRef.current !== filterSignature && page !== 1) {
      prevFilterSigRef.current = filterSignature;
      setPage(1);
      return;
    }
    prevFilterSigRef.current = filterSignature;

    const controller = new AbortController();
    const fetchDrives = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = {
          page,
          limit: 8,
          sort: sortBy,
          eligibilityStatus
        };
        if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
        if (debouncedLocation.trim()) params.location = debouncedLocation.trim();
        if (debouncedSkills.trim()) params.skills = debouncedSkills.trim();
        if (selectedDepartment !== 'All Departments') params.department = selectedDepartment;
        if (selectedJobType !== 'all') params.jobType = selectedJobType;
        if (applicationStatusFilter !== 'all') params.applicationStatus = applicationStatusFilter;

        const drivesRes = await driveService.getDrives(params, { signal: controller.signal });
        if (drivesRes?.success) {
          setDrives(drivesRes.data || []);
          setPagination(drivesRes.pagination || { total: 0, page: 1, limit: 8, totalPages: 1 });
        }
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        console.error('Failed to load opportunities:', err);
        setError('Failed to load placement opportunities. Please check your connection.');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchDrives();
    return () => controller.abort();
  }, [
    debouncedSearch,
    debouncedLocation,
    debouncedSkills,
    selectedDepartment,
    selectedJobType,
    eligibilityStatus,
    applicationStatusFilter,
    sortBy,
    page,
    refreshTick
  ]);

  const fetchDrivesAndApplications = () => {
    setRefreshTick((prev) => prev + 1);
  };

  // Open specific drive details when navigated via Notification Center (?driveId=...)
  useEffect(() => {
    const driveIdParam = searchParams.get('driveId');
    if (driveIdParam && !loading && drives.length > 0) {
      const targetDrive = drives.find((d) => String(d._id) === String(driveIdParam));
      if (targetDrive) {
        handleOpenDriveDetails(targetDrive);
      }
      const next = new URLSearchParams(searchParams);
      next.delete('driveId');
      setSearchParams(next, { replace: true });
    }
  }, [drives, loading, searchParams]);

  // When a drive is selected, evaluate backend eligibility
  const handleOpenDriveDetails = async (drive) => {
    setSelectedDrive(drive);
    setEligibilityData(null);
    setEligibilityError(null);
    setShowApplyConfirm(false);
    setApplyError('');
    setApplySuccess('');
    setEligibilityLoading(true);

    try {
      const res = await studentService.getEligibility(drive._id);
      if (res.success && res.data) {
        setEligibilityData(res.data);
      }
    } catch (err) {
      console.error('Failed to evaluate eligibility:', err);
      setEligibilityError(err.response?.data?.message || 'Could not evaluate eligibility.');
    } finally {
      setEligibilityLoading(false);
    }
  };

  const handleCloseModal = () => {
    setSelectedDrive(null);
    setEligibilityData(null);
    setShowApplyConfirm(false);
    setApplyError('');
    setApplySuccess('');
  };

  useEscapeKey(Boolean(selectedDrive), handleCloseModal);

  // Submit Application
  const handleConfirmApply = async () => {
    if (!selectedDrive) return;
    setIsApplying(true);
    setApplyError('');
    setApplySuccess('');

    try {
      const res = await applicationService.apply(selectedDrive._id, {
        remarks: applyRemarks.trim()
      });

      if (res.success && res.data) {
        setApplySuccess('Application submitted successfully!');
        // Update local list of applications
        setMyApplications(prev => [res.data, ...prev]);
        setShowApplyConfirm(false);
        window.dispatchEvent(new Event('notifications-updated'));
      } else {
        throw new Error(res.message || 'Application submission failed.');
      }
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Failed to submit application.';
      setApplyError(message);
    } finally {
      setIsApplying(false);
    }
  };

  // Check if current student has applied to a drive
  const getDriveApplication = (driveId) => {
    return myApplications.find(app => {
      const id = app.placementDrive?._id || app.placementDrive;
      return id === driveId;
    });
  };

  const resetAllFilters = () => {
    setSearchTerm('');
    setLocationFilter('');
    setSkillsFilter('');
    setSelectedDepartment('All Departments');
    setSelectedJobType('all');
    setEligibilityStatus('all');
    setApplicationStatusFilter('all');
    setSortBy('deadline');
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
  if (locationFilter.trim()) {
    activeFilters.push({
      key: 'location',
      label: `Location: ${locationFilter.trim()}`,
      onClear: () => setLocationFilter('')
    });
  }
  if (skillsFilter.trim()) {
    activeFilters.push({
      key: 'skills',
      label: `Skills: ${skillsFilter.trim()}`,
      onClear: () => setSkillsFilter('')
    });
  }
  if (selectedDepartment !== 'All Departments') {
    activeFilters.push({
      key: 'department',
      label: `Dept: ${selectedDepartment}`,
      onClear: () => setSelectedDepartment('All Departments')
    });
  }
  if (selectedJobType !== 'all') {
    activeFilters.push({
      key: 'jobType',
      label: `Type: ${selectedJobType}`,
      onClear: () => setSelectedJobType('all')
    });
  }
  if (eligibilityStatus !== 'all') {
    activeFilters.push({
      key: 'eligibility',
      label: eligibilityStatus === 'eligible' ? 'Eligible Only' : 'Ineligible Only',
      onClear: () => setEligibilityStatus('all')
    });
  }
  if (applicationStatusFilter !== 'all') {
    activeFilters.push({
      key: 'appStatus',
      label: `App Status: ${applicationStatusFilter.replace('_', ' ')}`,
      onClear: () => setApplicationStatusFilter('all')
    });
  }

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-md text-[11px] font-bold uppercase tracking-wider">
              Campus Recruitment
            </span>
            <span className="text-xs text-slate-300">•</span>
            <span className="text-xs text-slate-500 font-medium">{pagination.total} Drives Available</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Placement Opportunities</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Browse verified campus recruitment drives, verify your real-time eligibility, and apply directly.
          </p>
        </div>

        <button
          onClick={fetchDrivesAndApplications}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition disabled:opacity-50 cursor-pointer"
        >
          <Loader2 className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between text-rose-800 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={fetchDrivesAndApplications} className="font-semibold underline hover:text-rose-900 cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* 2. Search, Smart Filters & Sorting Bar */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          {/* Primary Search */}
          <div className="relative md:col-span-5">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by job title or company name..."
              aria-label="Search placement drives"
              className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear drive search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Location Filter */}
          <div className="relative md:col-span-3">
            <MapPin className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              placeholder="Filter location (e.g. Pune)..."
              aria-label="Filter by job location"
              className="w-full pl-8 pr-7 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
            />
            {locationFilter && (
              <button
                type="button"
                onClick={() => setLocationFilter('')}
                aria-label="Clear location filter"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Skills Filter */}
          <div className="relative md:col-span-4">
            <Sparkles className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={skillsFilter}
              onChange={(e) => setSkillsFilter(e.target.value)}
              placeholder="Required skills (e.g. React, Java)..."
              aria-label="Filter by required skills"
              className="w-full pl-8 pr-7 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
            />
            {skillsFilter && (
              <button
                type="button"
                onClick={() => setSkillsFilter('')}
                aria-label="Clear skills filter"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Eligibility Segmented Pills */}
          <div className="inline-flex items-center p-1 bg-slate-100/80 rounded-lg border border-slate-200/70 text-xs font-semibold">
            {[
              { value: 'all', label: 'All Approved' },
              { value: 'eligible', label: 'Eligible Only' },
              { value: 'ineligible', label: 'Ineligible Only' }
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setEligibilityStatus(opt.value)}
                className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                  eligibilityStatus === opt.value
                    ? 'bg-white text-[#142B4A] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Job Type Filter */}
          <select
            value={selectedJobType}
            onChange={(e) => setSelectedJobType(e.target.value)}
            aria-label="Filter by job type"
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 transition cursor-pointer"
          >
            <option value="all">All Job Types</option>
            <option value="full-time">Full-Time</option>
            <option value="internship">Internship</option>
            <option value="internship-plus-full-time">Internship + Full-Time</option>
          </select>

          {/* Application Status Filter */}
          <select
            value={applicationStatusFilter}
            onChange={(e) => setApplicationStatusFilter(e.target.value)}
            aria-label="Filter by application status"
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 transition cursor-pointer"
          >
            <option value="all">All Application States</option>
            <option value="not_applied">Not Applied Yet</option>
            <option value="applied">Applied</option>
            <option value="under_review">Under Review</option>
            <option value="shortlisted">Shortlisted</option>
            <option value="selected">Selected</option>
            <option value="rejected">Rejected</option>
          </select>

          {/* Department Filter */}
          <select
            value={selectedDepartment}
            onChange={(e) => setSelectedDepartment(e.target.value)}
            aria-label="Filter by eligible department"
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-500 transition cursor-pointer"
          >
            {STANDARD_DEPARTMENTS.map(dept => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>

          {/* Sort Dropdown */}
          <div className="inline-flex items-center gap-1.5 ml-auto">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort placement drives"
              className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 transition cursor-pointer"
            >
              <option value="deadline">Sort: Upcoming Deadline</option>
              <option value="newest">Sort: Newest Listed</option>
              <option value="company">Sort: Company Name (A-Z)</option>
            </select>
          </div>
        </div>

        <ActiveFilterBar
          total={pagination.total}
          showingCount={drives.length}
          itemLabel="drives"
          filters={activeFilters}
          onResetAll={resetAllFilters}
          loading={loading}
        />
      </div>

      {/* 3. Placement Drives Grid */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin mb-3 text-blue-600" />
          <p className="text-xs font-medium">Loading placement drives...</p>
        </div>
      ) : drives.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200/90 p-12 text-center shadow-xs">
          <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Inbox className="w-8 h-8" />
          </div>
          <h2 className="text-sm font-bold text-slate-800">No Placement Drives Found</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1.5 leading-relaxed">
            {activeFilters.length === 0
              ? 'No active placement drives are currently published. Drives will appear here as soon as verified corporate partners schedule them.'
              : 'No placement drives match your active search or filter criteria. Try switching to All Approved Drives or resetting filters.'}
          </p>
          {activeFilters.length > 0 && (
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {drives.map((drive) => {
              const existingApplication = getDriveApplication(drive._id);
              const isDeadlinePassed = Boolean(
                drive.eligibility?.isDeadlinePassed ||
                (drive.applicationDeadline && new Date(drive.applicationDeadline) < new Date())
              );
              const isCriteriaEligible = drive.eligibility
                ? (drive.eligibility.criteriaEligible ?? drive.eligibility.eligible)
                : true;
              const primaryCriteriaReason =
                drive.eligibility?.criteriaReasons?.[0] ||
                drive.eligibility?.reasons?.[0] ||
                'Criteria Not Met';

            return (
              <div 
                key={drive._id}
                className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs hover:border-blue-300 transition flex flex-col justify-between"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-blue-600 text-white font-extrabold text-sm flex items-center justify-center flex-shrink-0 shadow-xs">
                        {drive.company?.companyName ? drive.company.companyName[0].toUpperCase() : 'C'}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 truncate">
                          {drive.jobTitle}
                        </h3>
                        <p className="text-xs text-slate-500 font-medium truncate">
                          {drive.company?.companyName || 'Corporate Partner'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[10px] font-semibold uppercase tracking-wider rounded-md">
                        {drive.jobType || 'full-time'}
                      </span>
                      {drive.eligibility && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                            isCriteriaEligible
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {isCriteriaEligible ? 'Eligible' : 'Ineligible'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Highlights Grid */}
                  <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-slate-100 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Award className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                      <span className="font-bold text-slate-900 truncate">{drive.package}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                      <span className="truncate">{drive.jobLocation}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                      <span>Deadline: {formatDate(drive.applicationDeadline)}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-slate-500">
                      <ShieldCheck className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                      <span>Min CGPA: {drive.minimumCGPA ? Number(drive.minimumCGPA).toFixed(1) : '0.0'}</span>
                    </div>
                  </div>

                  {/* Required Skills Badges */}
                  {Array.isArray(drive.requiredSkills) && drive.requiredSkills.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {drive.requiredSkills.slice(0, 4).map((skill, idx) => (
                        <span key={idx} className="px-2 py-0.5 bg-slate-50 text-slate-600 rounded text-[11px] font-medium border border-slate-200">
                          {skill}
                        </span>
                      ))}
                      {drive.requiredSkills.length > 4 && (
                        <span className="px-1.5 py-0.5 text-slate-400 text-[10px]">
                          +{drive.requiredSkills.length - 4} more
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer Controls */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    {existingApplication ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                        <Check className="w-3 h-3" />
                        Status: {existingApplication.applicationStatus.replace('_', ' ').toUpperCase()}
                      </span>
                    ) : isDeadlinePassed ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                        <Clock className="w-3 h-3 text-amber-600" />
                        Application Closed
                      </span>
                    ) : drive.eligibility && !isCriteriaEligible ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600">
                        <XCircle className="w-3 h-3 flex-shrink-0" />
                        <span className="truncate">{primaryCriteriaReason}</span>
                      </span>
                    ) : (
                      <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Accepting Applications
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => handleOpenDriveDetails(drive)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition cursor-pointer"
                  >
                    <span>View Details & Eligibility</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
          </div>

          {pagination.totalPages > 1 && (
            <div className="bg-white rounded-xl border border-slate-200/90 px-5 py-3.5 flex items-center justify-between text-xs shadow-xs">
              <span className="text-slate-500 font-medium">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} drives)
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
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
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

      {/* 4. Drive Details & Real-Time Eligibility Modal */}
      {selectedDrive && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Placement drive details"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-600 text-white font-extrabold text-sm flex items-center justify-center shadow-xs">
                  {selectedDrive.company?.companyName ? selectedDrive.company.companyName[0].toUpperCase() : 'C'}
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {selectedDrive.jobTitle}
                  </h2>
                  <p className="text-xs text-slate-500 font-medium">
                    {selectedDrive.company?.companyName || 'Corporate Partner'} • {selectedDrive.jobLocation}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="Close modal"
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              {/* Alert notifications */}
              {applySuccess && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-emerald-800 text-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span className="font-semibold">{applySuccess}</span>
                </div>
              )}

              {applyError && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-rose-800 text-xs">
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                  <span className="font-semibold">{applyError}</span>
                </div>
              )}

              {/* Real-time Backend Eligibility Evaluation Banner */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-blue-600" />
                    Backend Eligibility Engine Assessment
                  </span>
                  {eligibilityLoading && (
                    <span className="text-xs text-slate-400 flex items-center gap-1">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                      Evaluating...
                    </span>
                  )}
                </div>

                {eligibilityLoading ? (
                  <div className="py-4 text-center text-xs text-slate-400">
                    Evaluating department, CGPA, backlogs, and skill alignment...
                  </div>
                ) : eligibilityError ? (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
                    {eligibilityError}
                  </div>
                ) : eligibilityData ? (() => {
                  const modalDeadlinePassed = Boolean(
                    eligibilityData.isDeadlinePassed ||
                    (selectedDrive.applicationDeadline && new Date(selectedDrive.applicationDeadline) < new Date())
                  );
                  const modalCriteriaEligible = eligibilityData.criteriaEligible ?? eligibilityData.eligible;
                  const criteriaFailureReasons = eligibilityData.criteriaReasons?.length
                    ? eligibilityData.criteriaReasons
                    : (modalDeadlinePassed ? [] : eligibilityData.reasons || []);
                  const hasMatchedSkill = (eligibilityData.matchedSkills?.length || 0) > 0;

                  return (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {modalCriteriaEligible ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          {modalDeadlinePassed ? 'Eligible (Academic & Skill Criteria Met)' : 'Eligible to Apply'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                          <XCircle className="w-4 h-4 text-amber-600" />
                          Not Eligible for this Drive
                        </span>
                      )}

                      {modalDeadlinePassed && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          <Clock className="w-3.5 h-3.5 text-rose-600" />
                          Application Closed
                        </span>
                      )}
                    </div>

                    {modalDeadlinePassed && (
                      <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 font-medium">
                        The application deadline for this drive has passed, so new submissions are closed.
                      </div>
                    )}

                    {!modalCriteriaEligible && criteriaFailureReasons.length > 0 && (
                      <div className="space-y-1 pt-1">
                        <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                          Ineligibility Reasons:
                        </span>
                        <ul className="list-disc pl-5 text-xs text-slate-600 space-y-1">
                          {criteriaFailureReasons.map((reason, idx) => (
                            <li key={idx}>{reason}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Skill Alignment breakdown */}
                    <div className="pt-2 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="text-[11px] font-semibold text-slate-500 block mb-1">
                          Matched Skills ({eligibilityData.matchedSkills?.length || 0}):
                        </span>
                        {hasMatchedSkill ? (
                          <div className="flex flex-wrap gap-1">
                            {eligibilityData.matchedSkills.map((s, idx) => (
                              <span key={idx} className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[10px] font-semibold">
                                ✓ {s}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-[11px]">
                            {(eligibilityData.missingSkills?.length || 0) === 0 ? 'No specific skills required' : 'None matched'}
                          </span>
                        )}
                      </div>

                      <div>
                        <span className="text-[11px] font-semibold text-slate-500 block mb-1">
                          {hasMatchedSkill
                            ? `Other Listed Skills (${eligibilityData.missingSkills?.length || 0})`
                            : `Missing Required Skills (${eligibilityData.missingSkills?.length || 0})`}
                          :
                        </span>
                        {eligibilityData.missingSkills?.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {eligibilityData.missingSkills.map((s, idx) => (
                              <span
                                key={idx}
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                  hasMatchedSkill
                                    ? 'bg-slate-100 text-slate-600 border-slate-200'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                                }`}
                              >
                                {hasMatchedSkill ? s : `✗ ${s}`}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-emerald-600 text-[11px] font-medium">All required skills matched</span>
                        )}
                      </div>
                    </div>
                  </div>
                  );
                })() : null}
              </div>

              {/* Key Position Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[11px] text-slate-400 font-medium block">Package CTC</span>
                  <span className="text-xs font-bold text-slate-900 mt-0.5 block">{selectedDrive.package}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[11px] text-slate-400 font-medium block">Location</span>
                  <span className="text-xs font-bold text-slate-900 mt-0.5 block">{selectedDrive.jobLocation}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[11px] text-slate-400 font-medium block">Min CGPA</span>
                  <span className="text-xs font-bold text-slate-900 mt-0.5 block">{selectedDrive.minimumCGPA ? Number(selectedDrive.minimumCGPA).toFixed(2) : '0.00'}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <span className="text-[11px] text-slate-400 font-medium block">Max Backlogs</span>
                  <span className="text-xs font-bold text-slate-900 mt-0.5 block">{selectedDrive.maximumBacklogs ?? 0}</span>
                </div>
              </div>

              {/* Job Description */}
              <div>
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                  Job Description & Scope
                </h3>
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                  {selectedDrive.jobDescription}
                </div>
              </div>

              {/* Eligible Departments */}
              <div>
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                  Eligible Academic Departments
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {selectedDrive.eligibleDepartments?.map((dept, idx) => (
                    <span key={idx} className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-md text-xs font-medium">
                      {dept}
                    </span>
                  ))}
                </div>
              </div>

              {/* Application Confirmation Form View */}
              {showApplyConfirm && (
                <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-xl space-y-3">
                  <div className="flex items-center gap-2 text-blue-900 text-xs font-bold uppercase tracking-wider">
                    <Send className="w-4 h-4 text-blue-600" />
                    <span>Confirm Application Submission</span>
                  </div>

                  <p className="text-xs text-blue-900">
                    Applying to <strong>{selectedDrive.jobTitle}</strong> at <strong>{selectedDrive.company?.companyName}</strong>.
                  </p>

                  <div className="p-3 bg-white rounded-lg border border-blue-100 text-xs text-slate-600 space-y-1">
                    <p className="font-semibold text-slate-800">Attached Resume Snapshot:</p>
                    <p className="font-mono text-[11px] text-blue-600 truncate">
                      {isProtectedResumeUrl(user?.studentProfile?.resumeUrl)
                        ? 'PlaceTrack Generated ATS Resume (PDF)'
                        : user?.studentProfile?.resumeUrl || 'No resume URL linked in profile.'}
                    </p>
                    {!user?.studentProfile?.resumeUrl && (
                      <p className="text-[11px] text-amber-600">
                        Tip: You can update your resume link in the <Link to="/student/resume" className="underline font-bold">Resume tab</Link>.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-blue-900 mb-1">
                      Applicant Remarks (Optional)
                    </label>
                    <input
                      type="text"
                      value={applyRemarks}
                      onChange={(e) => setApplyRemarks(e.target.value)}
                      placeholder="e.g. Completed summer internship in distributed systems"
                      className="w-full px-3 py-2 text-xs bg-white border border-blue-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowApplyConfirm(false)}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-lg transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmApply}
                      disabled={isApplying}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition disabled:opacity-50 cursor-pointer"
                    >
                      {isApplying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      <span>{isApplying ? 'Submitting...' : 'Confirm & Apply'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer Controls */}
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Application Deadline: <strong>{formatDate(selectedDrive.applicationDeadline)}</strong>
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleCloseModal}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition cursor-pointer"
                >
                  Close
                </button>

                {getDriveApplication(selectedDrive._id) ? (
                  <span className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-50 text-blue-800 border border-blue-200 rounded-lg text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4 text-blue-600" />
                    Already Applied
                  </span>
                ) : Boolean(
                    eligibilityData?.isDeadlinePassed ||
                    (selectedDrive.applicationDeadline && new Date(selectedDrive.applicationDeadline) < new Date())
                  ) ? (
                  <button
                    disabled
                    title="Application deadline for this drive has passed"
                    className="px-4 py-2 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg cursor-not-allowed"
                  >
                    Application Closed
                  </button>
                ) : (selectedDrive.approvalStatus && selectedDrive.approvalStatus !== 'approved') || !(eligibilityData?.criteriaEligible ?? eligibilityData?.eligible) ? (
                  <button
                    disabled
                    title={
                      selectedDrive.approvalStatus && selectedDrive.approvalStatus !== 'approved'
                        ? 'This drive is not approved for student applications'
                        : 'You do not meet the backend eligibility criteria for this drive'
                    }
                    className="px-4 py-2 text-xs font-semibold text-slate-400 bg-slate-100 border border-slate-200 rounded-lg cursor-not-allowed"
                  >
                    {selectedDrive.approvalStatus && selectedDrive.approvalStatus !== 'approved'
                      ? 'Unavailable to Apply'
                      : 'Ineligible to Apply'}
                  </button>
                ) : !showApplyConfirm ? (
                  <button
                    onClick={() => setShowApplyConfirm(true)}
                    className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Apply for Drive</span>
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Opportunities;