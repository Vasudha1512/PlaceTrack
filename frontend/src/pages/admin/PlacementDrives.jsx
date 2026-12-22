import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import useEscapeKey from '../../hooks/useEscapeKey';
import adminService from '../../services/admin.service';
import ActiveFilterBar from '../../components/common/ActiveFilterBar';
import { formatDate } from '../../utils/formatters';
import {
  Briefcase,
  Search,
  Plus,
  Edit,
  Trash2,
  AlertCircle,
  Eye,
  CheckCircle2,
  Clock,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
  Building2,
  MapPin,
  Calendar,
  Users,
  Award,
  Sparkles,
  ArrowUpDown
} from 'lucide-react';

const DEPARTMENTS = [
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Other'
];

const PlacementDrives = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [drives, setDrives] = useState([]);
  const [pendingDrives, setPendingDrives] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [pendingLoading, setPendingLoading] = useState(true);
  const [error, setError] = useState(null);

  // Server-backed Filters, Sort & Pagination
  const [statusFilter, setStatusFilter] = useState('all');
  const [approvalFilter, setApprovalFilter] = useState('all');
  const [jobTypeFilter, setJobTypeFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);

  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const debouncedLocation = useDebouncedValue(locationFilter, 300);
  const prevFilterSigRef = useRef('');

  // Modals
  const [inspectDrive, setInspectDrive] = useState(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingDrive, setEditingDrive] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [approvalTarget, setApprovalTarget] = useState(null); // { drive, action: 'approve' | 'reject' }
  const [rejectionReason, setRejectionReason] = useState('');
  const [approvalError, setApprovalError] = useState('');
  const [isReviewing, setIsReviewing] = useState(false);

  // Form State (Create / Edit)
  const initialForm = {
    company: '',
    jobTitle: '',
    jobDescription: '',
    package: '',
    jobLocation: '',
    jobType: 'full-time',
    eligibleDepartments: [...DEPARTMENTS],
    minimumCGPA: 6.0,
    maximumBacklogs: 0,
    requiredSkills: '',
    applicationDeadline: '',
    driveDate: '',
    status: 'draft'
  };
  const [formData, setFormData] = useState(initialForm);
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [statusFeedback, setStatusFeedback] = useState(null);

  useEscapeKey(Boolean(approvalTarget) && !isReviewing, () => {
    setApprovalTarget(null);
    setApprovalError('');
  });
  useEscapeKey(Boolean(deleteTarget) && !isSubmitting, () => {
    setDeleteTarget(null);
    setActionError('');
  });
  useEscapeKey((isCreateModalOpen || Boolean(editingDrive)) && !isSubmitting, () => {
    setIsCreateModalOpen(false);
    setEditingDrive(null);
  });
  useEscapeKey(Boolean(inspectDrive) && !approvalTarget && !isCreateModalOpen && !editingDrive && !deleteTarget, () => {
    setInspectDrive(null);
  });

  useEffect(() => {
    const filterSignature = JSON.stringify({
      statusFilter,
      approvalFilter,
      jobTypeFilter,
      debouncedLocation: debouncedLocation.trim(),
      debouncedSearch: debouncedSearch.trim(),
      sortBy
    });

    if (prevFilterSigRef.current && prevFilterSigRef.current !== filterSignature && currentPage !== 1) {
      prevFilterSigRef.current = filterSignature;
      setCurrentPage(1);
      return;
    }
    prevFilterSigRef.current = filterSignature;

    const controller = new AbortController();
    const loadDrives = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = {
          page: currentPage,
          limit: 10,
          sort: sortBy
        };
        if (statusFilter !== 'all') params.status = statusFilter;
        if (approvalFilter !== 'all') params.approvalStatus = approvalFilter;
        if (jobTypeFilter !== 'all') params.jobType = jobTypeFilter;
        if (debouncedLocation.trim()) params.location = debouncedLocation.trim();
        if (debouncedSearch.trim()) params.search = debouncedSearch.trim();

        const res = await adminService.getDrives(params, { signal: controller.signal });
        if (res?.success) {
          setDrives(res.data || []);
          if (res.pagination) setPagination(res.pagination);
        }
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        console.error('Failed to load drives:', err);
        setError(err.response?.data?.message || err.message || 'Error fetching placement drives.');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadDrives();
    return () => controller.abort();
  }, [statusFilter, approvalFilter, jobTypeFilter, debouncedLocation, debouncedSearch, sortBy, currentPage, refreshTick]);

  const fetchDrives = (targetPage = currentPage) => {
    if (targetPage !== currentPage) {
      setCurrentPage(targetPage);
    } else {
      setRefreshTick((t) => t + 1);
    }
  };

  const fetchPendingDrives = async () => {
    setPendingLoading(true);
    try {
      const res = await adminService.getDrives({ approvalStatus: 'pending', limit: 50 });
      if (res?.success) {
        setPendingDrives(res.data || []);
      }
    } catch (err) {
      console.error('Failed to load pending drive approvals:', err);
    } finally {
      setPendingLoading(false);
    }
  };

  const fetchCompanies = async () => {
    try {
      const res = await adminService.getCompanies({ limit: 100 });
      if (res?.success) {
        setCompanies(res.data || []);
      }
    } catch (err) {
      console.error('Failed to load companies list:', err);
    }
  };

  useEffect(() => {
    fetchPendingDrives();
    fetchCompanies();
  }, []);

  // Auto-open inspect modal when navigated via Notification Center / Activity (?driveId=...)
  useEffect(() => {
    const driveIdParam = searchParams.get('driveId');
    if (driveIdParam && !loading && !pendingLoading) {
      const match =
        pendingDrives.find((d) => String(d._id) === String(driveIdParam)) ||
        drives.find((d) => String(d._id) === String(driveIdParam));
      if (match) {
        setInspectDrive(match);
      }
      const next = new URLSearchParams(searchParams);
      next.delete('driveId');
      setSearchParams(next, { replace: true });
    }
  }, [drives, pendingDrives, loading, pendingLoading, searchParams]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchDrives(1);
  };

  const resetAllFilters = () => {
    setSearchTerm('');
    setLocationFilter('');
    setStatusFilter('all');
    setApprovalFilter('all');
    setJobTypeFilter('all');
    setSortBy('newest');
    setCurrentPage(1);
  };

  const activeFilters = [];
  if (searchTerm.trim()) {
    activeFilters.push({ key: 'search', label: `Search: "${searchTerm.trim()}"`, onClear: () => setSearchTerm('') });
  }
  if (locationFilter.trim()) {
    activeFilters.push({ key: 'location', label: `Location: ${locationFilter.trim()}`, onClear: () => setLocationFilter('') });
  }
  if (statusFilter !== 'all') {
    activeFilters.push({ key: 'status', label: `Status: ${statusFilter}`, onClear: () => setStatusFilter('all') });
  }
  if (approvalFilter !== 'all') {
    activeFilters.push({ key: 'approval', label: `Approval: ${approvalFilter}`, onClear: () => setApprovalFilter('all') });
  }
  if (jobTypeFilter !== 'all') {
    activeFilters.push({ key: 'jobType', label: `Type: ${jobTypeFilter}`, onClear: () => setJobTypeFilter('all') });
  }

  // Form Validation
  const validateForm = () => {
    const errors = {};
    if (!formData.company) errors.company = 'Target partner company is required';
    if (!formData.jobTitle.trim()) errors.jobTitle = 'Job title is required';
    if (!formData.jobDescription.trim()) errors.jobDescription = 'Job description is required';
    if (!formData.package.trim()) errors.package = 'Package / CTC is required';
    if (!formData.jobLocation.trim()) errors.jobLocation = 'Job location is required';
    if (!formData.eligibleDepartments.length) errors.eligibleDepartments = 'Select at least one department';
    if (!formData.applicationDeadline) errors.applicationDeadline = 'Deadline is required';

    const cgpa = Number(formData.minimumCGPA);
    if (isNaN(cgpa) || cgpa < 0 || cgpa > 10) errors.minimumCGPA = 'CGPA must be between 0.0 and 10.0';

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleOpenCreateModal = () => {
    setFormData(initialForm);
    setFormErrors({});
    setActionError('');
    setIsCreateModalOpen(true);
  };

  const handleOpenEditModal = (drive) => {
    setEditingDrive(drive);
    setFormData({
      company: drive.company?._id || drive.company,
      jobTitle: drive.jobTitle,
      jobDescription: drive.jobDescription,
      package: drive.package,
      jobLocation: drive.jobLocation,
      jobType: drive.jobType || 'full-time',
      eligibleDepartments: drive.eligibleDepartments || [...DEPARTMENTS],
      minimumCGPA: drive.minimumCGPA ?? 6.0,
      maximumBacklogs: drive.maximumBacklogs ?? 0,
      requiredSkills: Array.isArray(drive.requiredSkills) ? drive.requiredSkills.join(', ') : '',
      applicationDeadline: drive.applicationDeadline ? new Date(drive.applicationDeadline).toISOString().split('T')[0] : '',
      driveDate: drive.driveDate ? new Date(drive.driveDate).toISOString().split('T')[0] : '',
      status: drive.status || 'draft'
    });
    setFormErrors({});
    setActionError('');
  };

  const handleSaveDrive = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    setActionError('');
    try {
      const payload = {
        ...formData,
        minimumCGPA: Number(formData.minimumCGPA),
        maximumBacklogs: Number(formData.maximumBacklogs),
        requiredSkills: formData.requiredSkills ? formData.requiredSkills.split(',').map(s => s.trim()).filter(Boolean) : [],
        applicationDeadline: formData.applicationDeadline ? new Date(formData.applicationDeadline).toISOString() : undefined,
        driveDate: formData.driveDate ? new Date(formData.driveDate).toISOString() : undefined
      };

      if (editingDrive) {
        await adminService.updateDrive(editingDrive._id, payload);
      } else {
        await adminService.createDrive(payload);
      }

      setIsCreateModalOpen(false);
      setEditingDrive(null);
      fetchDrives(pagination.page);
      fetchPendingDrives();
      window.dispatchEvent(new Event('notifications-updated'));
    } catch (err) {
      console.error('Save drive failed:', err);
      setActionError(err.response?.data?.message || err.message || 'Failed to save drive details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Quick Status Transition
  const handleQuickStatusChange = async (driveId, newStatus) => {
    setStatusFeedback(null);
    try {
      await adminService.updateDriveStatus(driveId, newStatus);
      setDrives(prev => prev.map(d => (d._id === driveId ? { ...d, status: newStatus } : d)));
      setStatusFeedback({
        type: 'success',
        message: `Placement drive status updated to "${newStatus}".`
      });
    } catch (err) {
      setStatusFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update status.'
      });
    }
  };

  // TPO Drive Approval / Rejection
  const handleOpenApprovalModal = (drive, action) => {
    setApprovalTarget({ drive, action });
    setRejectionReason('');
    setApprovalError('');
  };

  const handleConfirmApprovalDecision = async () => {
    if (!approvalTarget) return;
    const { drive, action } = approvalTarget;

    if (action === 'reject' && !rejectionReason.trim()) {
      setApprovalError('A clear rejection reason is required when rejecting a placement drive.');
      return;
    }

    setIsReviewing(true);
    setApprovalError('');
    try {
      const payload =
        action === 'approve'
          ? { approvalStatus: 'approved', activate: true }
          : { approvalStatus: 'rejected', rejectionReason: rejectionReason.trim() };

      const res = await adminService.reviewDriveApproval(drive._id, payload);
      if (res?.success) {
        setApprovalTarget(null);
        setRejectionReason('');
        await Promise.all([fetchDrives(pagination.page), fetchPendingDrives()]);
        window.dispatchEvent(new Event('notifications-updated'));
      }
    } catch (err) {
      setApprovalError(err.response?.data?.message || err.message || 'Failed to submit review decision.');
    } finally {
      setIsReviewing(false);
    }
  };

  const getApprovalBadge = (drive) => {
    const ap = drive.approvalStatus || 'pending';
    if (ap === 'approved') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
          TPO Approved
        </span>
      );
    }
    if (ap === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle className="w-3 h-3 text-rose-600" />
          TPO Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200">
        <Clock className="w-3 h-3 text-amber-600" />
        Pending Approval
      </span>
    );
  };

  // Delete Drive
  const handleDeleteDrive = async () => {
    if (!deleteTarget) return;
    setIsSubmitting(true);
    setActionError('');
    try {
      await adminService.deleteDrive(deleteTarget._id);
      setDeleteTarget(null);
      fetchDrives(pagination.page);
    } catch (err) {
      console.error('Delete drive error:', err);
      setActionError(err.response?.data?.message || err.message || 'Cannot delete drive.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
      case 'draft':
        return 'bg-slate-100 text-slate-700 border-slate-200';
      case 'closed':
        return 'bg-rose-50 text-rose-700 border-rose-200/80';
      case 'completed':
        return 'bg-blue-50 text-blue-700 border-blue-200/80';
      default:
        return 'bg-slate-50 text-slate-600 border-slate-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 bg-[#142B4A] text-white rounded-md text-[11px] font-bold uppercase tracking-wider">
              Recruitment Drives
            </span>
            <span className="text-xs text-slate-300">•</span>
            <span className="text-xs text-slate-600 font-medium">
              {pagination.total} Institution Drives
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#142B4A] tracking-tight">
            Placement Drive Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Oversee on-campus recruitment schedules, configure academic eligibility criteria, and publish opportunities.
          </p>
        </div>

        <button
          onClick={handleOpenCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition"
        >
          <Plus className="w-4 h-4" />
          <span>Create Placement Drive</span>
        </button>
      </div>

      {/* 1b. Pending TPO Drive Approval Queue */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600" />
            <h2 className="text-xs font-bold text-[#142B4A] uppercase tracking-wider">
              Pending Drive Approvals Queue ({pendingDrives.length})
            </h2>
          </div>
          <span className="text-[11px] text-slate-500">
            Recruiter submissions require TPO approval before appearing to students
          </span>
        </div>

        {pendingLoading ? (
          <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            <span>Loading pending drive submissions...</span>
          </div>
        ) : pendingDrives.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500 flex flex-col items-center gap-1">
            <CheckCircle2 className="w-6 h-6 text-emerald-500" />
            <p className="font-semibold text-slate-700">No Placement Drives Pending Approval</p>
            <p className="text-[11px] text-slate-400">All submitted drives have been reviewed by the TPO.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {pendingDrives.map((pd) => (
              <div
                key={pd._id}
                className="p-4 rounded-xl border border-amber-200/80 bg-amber-50/30 space-y-3 text-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-bold text-slate-900 text-sm truncate">{pd.jobTitle}</h3>
                    <p className="text-[11px] text-slate-600 font-semibold mt-0.5 truncate">
                      {pd.company?.companyName || 'Corporate Partner'} • Recruiter: {pd.createdBy?.email || 'Partner'}
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-800 border border-amber-200 flex-shrink-0">
                    Pending
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] text-slate-600 bg-white p-2.5 rounded-lg border border-slate-200/70">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">Package</span>
                    <span className="font-bold text-[#142B4A]">{pd.package}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">Eligibility</span>
                    <span className="font-semibold text-slate-800">
                      {pd.minimumCGPA ?? 0} CGPA • {pd.maximumBacklogs ?? 0} bl
                    </span>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold block">Deadline</span>
                    <span className="font-semibold text-slate-800">
                      {pd.applicationDeadline ? formatDate(pd.applicationDeadline) : 'TBD'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setInspectDrive(pd)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-blue-600 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Criteria</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenApprovalModal(pd, 'reject')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold transition cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenApprovalModal(pd, 'approve')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. Filters & Search */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="relative md:col-span-5">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search drives by job title or company name..."
              aria-label="Search institutional drives"
              className="w-full pl-10 pr-8 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear drive search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="relative md:col-span-3">
            <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              placeholder="Filter location..."
              aria-label="Filter drives by location"
              className="w-full pl-8 pr-7 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
            />
            {locationFilter && (
              <button
                type="button"
                onClick={() => setLocationFilter('')}
                aria-label="Clear location filter"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by job type"
              value={jobTypeFilter}
              onChange={(e) => setJobTypeFilter(e.target.value)}
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            >
              <option value="all">All Job Types</option>
              <option value="full-time">Full-Time</option>
              <option value="internship">Internship</option>
              <option value="internship-plus-full-time">Internship + Full-Time</option>
            </select>
          </div>

          <div className="md:col-span-2 flex items-center gap-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
            <select
              aria-label="Sort placement drives"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full px-2.5 py-2 border border-slate-200 rounded-xl text-xs bg-white text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            >
              <option value="newest">Sort: Newest</option>
              <option value="deadline">Sort: Deadline</option>
              <option value="company">Sort: Company (A-Z)</option>
            </select>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100/80 rounded-xl text-xs font-semibold overflow-x-auto border border-slate-200/50">
            {['all', 'active', 'draft', 'closed', 'completed'].map(status => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-lg transition capitalize cursor-pointer ${
                  statusFilter === status
                    ? 'bg-white text-[#142B4A] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by approval status"
            value={approvalFilter}
            onChange={(e) => setApprovalFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          >
            <option value="all">All Approval States</option>
            <option value="pending">Pending Approval</option>
            <option value="approved">TPO Approved</option>
            <option value="rejected">TPO Rejected</option>
          </select>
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

      {statusFeedback && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between text-xs ${
            statusFeedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusFeedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            )}
            <span>{statusFeedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusFeedback(null)}
            aria-label="Dismiss status message"
            className="font-semibold underline ml-4 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between text-rose-800 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => fetchDrives(1)} className="font-semibold underline hover:text-rose-900">
            Retry
          </button>
        </div>
      )}

      {/* 3. Placement Drives Table & Mobile Cards */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-20 text-center text-slate-500">
            <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-2" />
            <p className="text-xs font-medium">Retrieving placement drives...</p>
          </div>
        ) : drives.length === 0 ? (
          <div className="py-20 text-center text-slate-400">
            <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400 mb-3">
              <Briefcase className="w-7 h-7" />
            </div>
            <p className="text-sm font-bold text-slate-800">No Placement Drives Found</p>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              No placement drives match the current status filter or search parameters.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/80">
                  <tr>
                    <th className="pl-4 pr-2.5 py-3.5">Role & Partner</th>
                    <th className="px-2.5 py-3.5">Package & Location</th>
                    <th className="px-2.5 py-3.5">Academic Eligibility</th>
                    <th className="px-2.5 py-3.5">Application Deadline</th>
                    <th className="px-2.5 py-3.5">TPO Approval</th>
                    <th className="px-2.5 py-3.5">Drive Status</th>
                    <th className="pl-2.5 pr-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {drives.map((drive) => {
                    const company = drive.company || {};
                    return (
                      <tr key={drive._id} className="hover:bg-slate-50/60 transition">
                        <td className="pl-4 pr-2.5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 font-bold flex items-center justify-center flex-shrink-0 border border-blue-100">
                              <Building2 className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 text-xs">{drive.jobTitle}</div>
                              <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                                <span>{company.companyName || 'Corporate Partner'}</span>
                                {drive.createdBy?.email && (
                                  <>
                                    <span>•</span>
                                    <span className="truncate max-w-[140px]">{drive.createdBy.email}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-2.5 py-4">
                          <div className="font-extrabold text-[#142B4A] text-xs">{drive.package}</div>
                          <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3 text-slate-400" />
                            <span>{drive.jobLocation}</span>
                          </div>
                        </td>
                        <td className="px-2.5 py-4">
                          <div className="text-slate-800 font-semibold">
                            Min CGPA: <span className="font-bold text-blue-600">{drive.minimumCGPA ?? 0}</span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            Max Backlogs: {drive.maximumBacklogs ?? 0}
                          </div>
                        </td>
                        <td className="px-2.5 py-4 text-slate-700">
                          {drive.applicationDeadline ? (
                            <span className="inline-flex items-center gap-1.5 text-slate-600">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              {formatDate(drive.applicationDeadline)}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">No Deadline</span>
                          )}
                        </td>
                        <td className="px-2.5 py-4">
                          <div className="space-y-1">
                            {getApprovalBadge(drive)}
                            {drive.approvalStatus === 'rejected' && drive.rejectionReason && (
                              <p className="text-[10px] text-rose-600 max-w-[160px] truncate" title={drive.rejectionReason}>
                                {drive.rejectionReason}
                              </p>
                            )}
                          </div>
                        </td>
                        <td className="px-2.5 py-4">
                          <select
                            value={drive.status}
                            onChange={(e) => handleQuickStatusChange(drive._id, e.target.value)}
                            className={`px-2 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border focus:outline-none focus:ring-1 focus:ring-blue-600 cursor-pointer ${getStatusColor(drive.status)}`}
                          >
                            <option value="draft">Draft</option>
                            <option value="active">Active</option>
                            <option value="closed">Closed</option>
                            <option value="completed">Completed</option>
                          </select>
                        </td>
                        <td className="pl-2.5 pr-4 py-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            {drive.approvalStatus !== 'approved' && (
                              <button
                                onClick={() => handleOpenApprovalModal(drive, 'approve')}
                                className="p-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg border border-emerald-200 transition cursor-pointer"
                                title="Approve drive"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {drive.approvalStatus !== 'rejected' && (
                              <button
                                onClick={() => handleOpenApprovalModal(drive, 'reject')}
                                className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg border border-rose-200 transition cursor-pointer"
                                title="Reject drive"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => setInspectDrive(drive)}
                              className="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-lg border border-slate-200 transition"
                              title="Inspect drive criteria"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleOpenEditModal(drive)}
                              className="p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg border border-blue-200 transition"
                              title="Edit drive details"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setDeleteTarget(drive)}
                              className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg border border-rose-200 transition"
                              title="Delete placement drive"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
              {drives.map((drive) => {
                const company = drive.company || {};
                return (
                  <div key={drive._id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">{drive.jobTitle}</h4>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Building2 className="w-3 h-3 text-slate-400" />
                          <span>{company.companyName || 'Corporate Partner'}</span>
                        </p>
                      </div>
                      <select
                        value={drive.status}
                        onChange={(e) => handleQuickStatusChange(drive._id, e.target.value)}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${getStatusColor(drive.status)}`}
                      >
                        <option value="draft">Draft</option>
                        <option value="active">Active</option>
                        <option value="closed">Closed</option>
                        <option value="completed">Completed</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2 bg-slate-50 rounded-lg border border-slate-100">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold block">Compensation</span>
                        <span className="font-extrabold text-[#142B4A] block mt-0.5">{drive.package}</span>
                      </div>
                      <div className="p-2 bg-slate-50 rounded-lg border border-slate-100">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold block">Location</span>
                        <span className="font-semibold text-slate-800 block truncate mt-0.5">{drive.jobLocation}</span>
                      </div>
                      <div className="p-2 bg-slate-50 rounded-lg border border-slate-100">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold block">Eligibility</span>
                        <span className="font-semibold text-slate-800 block mt-0.5">
                          {drive.minimumCGPA ?? 0} CGPA • {drive.maximumBacklogs ?? 0} bl
                        </span>
                      </div>
                      <div className="p-2 bg-slate-50 rounded-lg border border-slate-100">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold block">Deadline</span>
                        <span className="font-semibold text-slate-800 block mt-0.5">
                          {drive.applicationDeadline ? formatDate(drive.applicationDeadline) : 'No Deadline'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] font-semibold text-slate-500">TPO Review:</span>
                      {getApprovalBadge(drive)}
                    </div>

                    {drive.approvalStatus === 'rejected' && drive.rejectionReason && (
                      <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-[11px] text-rose-700">
                        <span className="font-bold">Rejection Reason: </span>
                        {drive.rejectionReason}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      {drive.approvalStatus !== 'approved' && (
                        <button
                          onClick={() => handleOpenApprovalModal(drive, 'approve')}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold transition cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                      )}
                      {drive.approvalStatus !== 'rejected' && (
                        <button
                          onClick={() => handleOpenApprovalModal(drive, 'reject')}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold transition cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      )}
                      <button
                        onClick={() => setInspectDrive(drive)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl border border-slate-200 text-xs font-semibold transition"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-500" />
                        <span>Inspect</span>
                      </button>
                      <button
                        onClick={() => handleOpenEditModal(drive)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl border border-blue-200 text-xs font-semibold transition"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        onClick={() => setDeleteTarget(drive)}
                        className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl border border-rose-200 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 bg-slate-50/50">
            <div>
              Showing Page <span className="font-bold text-[#142B4A]">{pagination.page}</span> of{' '}
              <span className="font-bold text-[#142B4A]">{pagination.totalPages}</span> ({pagination.total} registered)
            </div>
            <div className="flex items-center gap-1.5">
              <button
                disabled={pagination.page <= 1}
                onClick={() => fetchDrives(pagination.page - 1)}
                className="p-2 rounded-lg border border-slate-200 hover:bg-white disabled:opacity-40 transition text-slate-700"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => fetchDrives(pagination.page + 1)}
                className="p-2 rounded-lg border border-slate-200 hover:bg-white disabled:opacity-40 transition text-slate-700"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. Inspect Drive Criteria Modal */}
      {inspectDrive && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Placement drive details"
        >
          <div className="bg-white rounded-2xl max-w-xl w-full border border-slate-200 shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 font-bold flex items-center justify-center border border-blue-100">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#142B4A]">{inspectDrive.jobTitle}</h3>
                  <p className="text-slate-400 font-medium">{inspectDrive.company?.companyName || 'Corporate Partner'}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectDrive(null)}
                aria-label="Close modal"
                className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <span className="font-bold text-slate-800 block mb-1">Job Description</span>
                <p className="text-slate-600 bg-slate-50 p-3.5 rounded-xl border border-slate-200/60 leading-relaxed">
                  {inspectDrive.jobDescription}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">Package (CTC)</span>
                  <span className="font-extrabold text-[#142B4A] mt-0.5 block">{inspectDrive.package}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">Job Location</span>
                  <span className="font-bold text-slate-800 mt-0.5 block">{inspectDrive.jobLocation}</span>
                </div>
              </div>

              <div>
                <span className="font-bold text-slate-800 block mb-1.5">Eligible Departments</span>
                <div className="flex flex-wrap gap-1.5">
                  {inspectDrive.eligibleDepartments?.map((dept, i) => (
                    <span key={i} className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg text-[11px] font-medium border border-slate-200">
                      {dept}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <span className="font-bold text-slate-800 block mb-1.5">Required Skills</span>
                <div className="flex flex-wrap gap-1.5">
                  {inspectDrive.requiredSkills?.length ? (
                    inspectDrive.requiredSkills.map((skill, i) => (
                      <span key={i} className="px-2.5 py-1 bg-blue-50 text-blue-700 rounded-lg text-[11px] font-medium border border-blue-200">
                        {skill}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-400 italic">No specific skill prerequisites</span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button
                onClick={() => setInspectDrive(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-xl transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Create / Edit Drive Modal */}
      {(isCreateModalOpen || editingDrive) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={editingDrive ? 'Edit placement drive' : 'Schedule new placement drive'}
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full border border-slate-200 shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-[#142B4A]">
                {editingDrive ? 'Edit Placement Drive' : 'Schedule New Placement Drive'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsCreateModalOpen(false);
                  setEditingDrive(null);
                }}
                aria-label="Close modal"
                className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700">
                {actionError}
              </div>
            )}

            <form onSubmit={handleSaveDrive} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Corporate Partner *</label>
                  <select
                    value={formData.company}
                    onChange={(e) => setFormData(prev => ({ ...prev, company: e.target.value }))}
                    disabled={!!editingDrive}
                    className="w-full p-2.5 border border-slate-200 rounded-xl text-xs bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 disabled:bg-slate-100 transition"
                  >
                    <option value="">Select Company Partner</option>
                    {companies.map(c => (
                      <option key={c._id} value={c._id}>
                        {c.companyName} ({c.verificationStatus})
                      </option>
                    ))}
                  </select>
                  {formErrors.company && <p className="text-rose-600 text-[11px] mt-0.5">{formErrors.company}</p>}
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Job Title *</label>
                  <input
                    type="text"
                    value={formData.jobTitle}
                    onChange={(e) => setFormData(prev => ({ ...prev, jobTitle: e.target.value }))}
                    placeholder="e.g. Associate Software Engineer"
                    className="w-full p-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                  />
                  {formErrors.jobTitle && <p className="text-rose-600 text-[11px] mt-0.5">{formErrors.jobTitle}</p>}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Job Description *</label>
                <textarea
                  rows="3"
                  value={formData.jobDescription}
                  onChange={(e) => setFormData(prev => ({ ...prev, jobDescription: e.target.value }))}
                  placeholder="Outline responsibilities, compensation details, and evaluation rounds..."
                  className="w-full p-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                />
                {formErrors.jobDescription && <p className="text-rose-600 text-[11px] mt-0.5">{formErrors.jobDescription}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Package / CTC *</label>
                  <input
                    type="text"
                    value={formData.package}
                    onChange={(e) => setFormData(prev => ({ ...prev, package: e.target.value }))}
                    placeholder="e.g. 14 LPA"
                    className="w-full p-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                  />
                  {formErrors.package && <p className="text-rose-600 text-[11px] mt-0.5">{formErrors.package}</p>}
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Location *</label>
                  <input
                    type="text"
                    value={formData.jobLocation}
                    onChange={(e) => setFormData(prev => ({ ...prev, jobLocation: e.target.value }))}
                    placeholder="e.g. Bangalore / Hybrid"
                    className="w-full p-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                  />
                  {formErrors.jobLocation && <p className="text-rose-600 text-[11px] mt-0.5">{formErrors.jobLocation}</p>}
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Drive Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData(prev => ({ ...prev, status: e.target.value }))}
                    className="w-full p-2.5 border border-slate-200 rounded-xl text-xs bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                  >
                    <option value="draft">Draft</option>
                    <option value="active">Active</option>
                    <option value="closed">Closed</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Minimum CGPA (0.0 - 10.0)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="10"
                    value={formData.minimumCGPA}
                    onChange={(e) => setFormData(prev => ({ ...prev, minimumCGPA: e.target.value }))}
                    className="w-full p-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Maximum Allowed Backlogs</label>
                  <input
                    type="number"
                    min="0"
                    value={formData.maximumBacklogs}
                    onChange={(e) => setFormData(prev => ({ ...prev, maximumBacklogs: e.target.value }))}
                    className="w-full p-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Application Deadline *</label>
                  <input
                    type="date"
                    value={formData.applicationDeadline}
                    onChange={(e) => setFormData(prev => ({ ...prev, applicationDeadline: e.target.value }))}
                    className="w-full p-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                  />
                  {formErrors.applicationDeadline && <p className="text-rose-600 text-[11px] mt-0.5">{formErrors.applicationDeadline}</p>}
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Skills (comma separated)</label>
                  <input
                    type="text"
                    value={formData.requiredSkills}
                    onChange={(e) => setFormData(prev => ({ ...prev, requiredSkills: e.target.value }))}
                    placeholder="React, Node.js, Python"
                    className="w-full p-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsCreateModalOpen(false);
                    setEditingDrive(null);
                  }}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition flex items-center gap-1.5"
                >
                  {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingDrive ? 'Update Placement Drive' : 'Publish Drive'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Delete placement drive confirmation"
        >
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-rose-50 text-rose-600 rounded-xl">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Delete Placement Drive</h3>
                <p className="text-slate-500 mt-0.5">{deleteTarget.jobTitle}</p>
              </div>
            </div>

            {actionError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700">
                {actionError}
              </div>
            )}

            <p className="text-slate-600 leading-relaxed">
              Are you sure you want to delete this placement drive? Drives linked to submitted candidate applications cannot be deleted.
            </p>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteDrive}
                disabled={isSubmitting}
                className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl transition flex items-center gap-1.5"
              >
                {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Deletion</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. TPO Drive Approval / Rejection Modal */}
      {approvalTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tpo-drive-review-title"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full border border-slate-200 shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`p-3 rounded-xl ${
                    approvalTarget.action === 'approve'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-600'
                  }`}
                >
                  {approvalTarget.action === 'approve' ? (
                    <CheckCircle2 className="w-5 h-5" />
                  ) : (
                    <XCircle className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 id="tpo-drive-review-title" className="text-sm font-bold text-[#142B4A]">
                    {approvalTarget.action === 'approve'
                      ? 'Approve Placement Drive'
                      : 'Reject Placement Drive'}
                  </h3>
                  <p className="text-slate-500 mt-0.5">
                    {approvalTarget.drive.jobTitle} •{' '}
                    {approvalTarget.drive.company?.companyName || 'Corporate Partner'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setApprovalTarget(null);
                  setApprovalError('');
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                aria-label="Close modal"
              >
                <XCircle className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Package</span>
                <span className="font-bold text-[#142B4A]">{approvalTarget.drive.package}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Deadline</span>
                <span className="font-semibold text-slate-700">
                  {approvalTarget.drive.applicationDeadline
                    ? formatDate(approvalTarget.drive.applicationDeadline)
                    : 'Not set'}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Eligibility</span>
                <span className="font-semibold text-slate-700">
                  Min CGPA {approvalTarget.drive.minimumCGPA ?? 0} • Max {approvalTarget.drive.maximumBacklogs ?? 0} backlogs
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Recruiter</span>
                <span className="font-semibold text-slate-700 truncate block">
                  {approvalTarget.drive.createdBy?.name || 'Recruiter'}
                </span>
              </div>
            </div>

            {approvalError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-medium">
                {approvalError}
              </div>
            )}

            {approvalTarget.action === 'approve' ? (
              <p className="text-slate-600 leading-relaxed">
                Approving this placement drive publishes it as active so eligible students can view and apply immediately, and notifies the recruiter and eligible candidates.
              </p>
            ) : (
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Rejection Reason (Required) *
                </label>
                <textarea
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => {
                    setRejectionReason(e.target.value);
                    if (approvalError) setApprovalError('');
                  }}
                  placeholder="Provide clear feedback so the recruiter can update and resubmit this drive..."
                  className="w-full p-3 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition resize-none"
                />
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setApprovalTarget(null);
                  setApprovalError('');
                }}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmApprovalDecision}
                disabled={isReviewing}
                className={`px-4 py-2.5 text-white font-semibold rounded-xl transition flex items-center gap-1.5 cursor-pointer ${
                  approvalTarget.action === 'approve'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {isReviewing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {approvalTarget.action === 'approve' ? 'Confirm Approval' : 'Confirm Rejection'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PlacementDrives;
