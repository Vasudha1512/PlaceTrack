import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import useEscapeKey from '../../hooks/useEscapeKey';
import driveService from '../../services/drive.service';
import companyService from '../../services/company.service';
import ActiveFilterBar from '../../components/common/ActiveFilterBar';
import { formatDate } from '../../utils/formatters';
import { 
  Briefcase, 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  Users, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Calendar,
  MapPin, 
  Loader2, 
  X, 
  RefreshCw,
  AlertTriangle,
  Building2,
  Check,
  ChevronRight,
  ChevronLeft,
  XCircle,
  Send,
  ArrowUpDown
} from 'lucide-react';

const STANDARD_DEPARTMENTS = [
  'Computer Science & Engineering',
  'Information Technology',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Other'
];

const STATUS_OPTIONS = ['draft', 'active', 'closed', 'completed'];

const PlacementDrives = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [drives, setDrives] = useState([]);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Server-backed Filters, Sort & Pagination
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [approvalFilter, setApprovalFilter] = useState('all');
  const [jobTypeFilter, setJobTypeFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 8, totalPages: 1 });
  const [refreshTick, setRefreshTick] = useState(0);

  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const debouncedLocation = useDebouncedValue(locationFilter, 300);
  const prevFilterSigRef = useRef('');

  // Action feedback & approval submission
  const [actionFeedback, setActionFeedback] = useState(null);
  const [submittingApprovalId, setSubmittingApprovalId] = useState(null);

  // Modal State (Create & Edit)
  const [showDriveModal, setShowDriveModal] = useState(false);
  const [editingDrive, setEditingDrive] = useState(null);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  // Delete Confirmation State
  const [driveToDelete, setDriveToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEscapeKey(showDriveModal && !modalSubmitting, () => {
    setShowDriveModal(false);
    setEditingDrive(null);
  });
  useEscapeKey(Boolean(driveToDelete) && !isDeleting, () => {
    setDriveToDelete(null);
    setDeleteError('');
  });

  // Form State
  const initialForm = {
    jobTitle: '',
    jobDescription: '',
    package: '',
    jobLocation: '',
    jobType: 'full-time',
    eligibleDepartments: ['Computer Science & Engineering', 'Information Technology'],
    minimumCGPA: 7.0,
    maximumBacklogs: 0,
    requiredSkills: '',
    applicationDeadline: '',
    driveDate: '',
    status: 'draft'
  };
  const [formData, setFormData] = useState(initialForm);
  const [validationErrors, setValidationErrors] = useState({});

  useEffect(() => {
    companyService.getMyCompany()
      .then((compRes) => {
        if (compRes?.success && compRes.data) {
          setCompany(compRes.data);
        }
      })
      .catch(() => {});
  }, [refreshTick]);

  useEffect(() => {
    const filterSignature = JSON.stringify({
      debouncedSearch: debouncedSearch.trim(),
      debouncedLocation: debouncedLocation.trim(),
      statusFilter,
      approvalFilter,
      jobTypeFilter,
      sortBy
    });

    if (prevFilterSigRef.current && prevFilterSigRef.current !== filterSignature && page !== 1) {
      prevFilterSigRef.current = filterSignature;
      setPage(1);
      return;
    }
    prevFilterSigRef.current = filterSignature;

    const controller = new AbortController();
    const loadDrives = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = {
          myDrives: 'true',
          page,
          limit: 8,
          sort: sortBy
        };
        if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
        if (debouncedLocation.trim()) params.location = debouncedLocation.trim();
        if (statusFilter !== 'all') params.status = statusFilter;
        if (approvalFilter !== 'all') params.approvalStatus = approvalFilter;
        if (jobTypeFilter !== 'all') params.jobType = jobTypeFilter;

        const drivesRes = await driveService.getDrives(params, { signal: controller.signal });
        if (drivesRes?.success) {
          setDrives(drivesRes.data || []);
          setPagination(drivesRes.pagination || { total: (drivesRes.data || []).length, page: 1, limit: 8, totalPages: 1 });
        }
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        console.error('Failed to load drives:', err);
        setError('Failed to fetch placement drives. Please check your connection.');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadDrives();
    return () => controller.abort();
  }, [
    debouncedSearch,
    debouncedLocation,
    statusFilter,
    approvalFilter,
    jobTypeFilter,
    sortBy,
    page,
    refreshTick
  ]);

  const fetchDrivesAndCompany = () => {
    setRefreshTick((prev) => prev + 1);
  };

  // Handle URL search param action=create
  useEffect(() => {
    if (searchParams.get('action') === 'create' && company?.verificationStatus === 'verified') {
      handleOpenCreateModal();
      return;
    }
    const driveIdParam = searchParams.get('driveId');
    if (driveIdParam && !loading && drives.length > 0) {
      const match = drives.find((d) => String(d._id) === String(driveIdParam));
      if (match) {
        handleOpenEditModal(match);
      }
      const next = new URLSearchParams(searchParams);
      next.delete('driveId');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, company, drives, loading]);

  // The Company document is the single source of truth for company verification.
  // When no Company document exists, the status is strictly 'not_submitted'.
  const verificationStatus = company ? (company.verificationStatus || 'pending') : 'not_submitted';
  const isVerified = verificationStatus === 'verified';

  const handleOpenCreateModal = () => {
    setEditingDrive(null);
    setFormData(initialForm);
    setValidationErrors({});
    setModalError('');
    setShowDriveModal(true);
  };

  const handleOpenEditModal = (drive) => {
    setEditingDrive(drive);
    setFormData({
      jobTitle: drive.jobTitle || '',
      jobDescription: drive.jobDescription || '',
      package: drive.package || '',
      jobLocation: drive.jobLocation || '',
      jobType: drive.jobType || 'full-time',
      eligibleDepartments: drive.eligibleDepartments || [],
      minimumCGPA: drive.minimumCGPA !== undefined ? drive.minimumCGPA : 0,
      maximumBacklogs: drive.maximumBacklogs !== undefined ? drive.maximumBacklogs : 0,
      requiredSkills: Array.isArray(drive.requiredSkills) ? drive.requiredSkills.join(', ') : '',
      applicationDeadline: drive.applicationDeadline ? new Date(drive.applicationDeadline).toISOString().split('T')[0] : '',
      driveDate: drive.driveDate ? new Date(drive.driveDate).toISOString().split('T')[0] : '',
      status: drive.status || 'draft'
    });
    setValidationErrors({});
    setModalError('');
    setShowDriveModal(true);
  };

  const handleCloseModal = () => {
    setShowDriveModal(false);
    setEditingDrive(null);
    if (searchParams.get('action')) {
      searchParams.delete('action');
      setSearchParams(searchParams);
    }
  };

  const handleDepartmentToggle = (dept) => {
    setFormData(prev => {
      const exists = prev.eligibleDepartments.includes(dept);
      const updated = exists 
        ? prev.eligibleDepartments.filter(d => d !== dept)
        : [...prev.eligibleDepartments, dept];
      return { ...prev, eligibleDepartments: updated };
    });
  };

  const validateForm = () => {
    const errors = {};

    if (!formData.jobTitle.trim()) errors.jobTitle = 'Job title is required.';
    if (!formData.jobDescription.trim()) errors.jobDescription = 'Job description is required.';
    if (!formData.package.trim()) errors.package = 'Package / CTC is required (e.g. 10 LPA).';
    if (!formData.jobLocation.trim()) errors.jobLocation = 'Job location is required.';

    if (!formData.eligibleDepartments || formData.eligibleDepartments.length === 0) {
      errors.eligibleDepartments = 'Select at least one eligible department.';
    }

    const cgpa = Number(formData.minimumCGPA);
    if (isNaN(cgpa) || cgpa < 0 || cgpa > 10) {
      errors.minimumCGPA = 'CGPA must be between 0.0 and 10.0.';
    }

    const backlogs = Number(formData.maximumBacklogs);
    if (!Number.isInteger(backlogs) || backlogs < 0) {
      errors.maximumBacklogs = 'Maximum backlogs must be 0 or a positive integer.';
    }

    if (!formData.applicationDeadline) {
      errors.applicationDeadline = 'Application deadline date is required.';
    } else if (!editingDrive) {
      const selectedDate = new Date(formData.applicationDeadline);
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      if (selectedDate <= now) {
        errors.applicationDeadline = 'Deadline must be a future date.';
      }
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleModalSubmit = async (e) => {
    e.preventDefault();
    setModalError('');

    if (!validateForm()) return;

    setModalSubmitting(true);
    try {
      const skillsArray = formData.requiredSkills
        ? formData.requiredSkills.split(',').map(s => s.trim()).filter(Boolean)
        : [];

      const payload = {
        jobTitle: formData.jobTitle.trim(),
        jobDescription: formData.jobDescription.trim(),
        package: formData.package.trim(),
        jobLocation: formData.jobLocation.trim(),
        jobType: formData.jobType,
        eligibleDepartments: formData.eligibleDepartments,
        minimumCGPA: Number(formData.minimumCGPA),
        maximumBacklogs: Number(formData.maximumBacklogs),
        requiredSkills: skillsArray,
        applicationDeadline: new Date(formData.applicationDeadline).toISOString(),
        driveDate: formData.driveDate ? new Date(formData.driveDate).toISOString() : undefined,
        status:
          editingDrive && editingDrive.approvalStatus === 'approved'
            ? formData.status
            : formData.status === 'active'
              ? 'draft'
              : formData.status
      };

      if (editingDrive) {
        const res = await driveService.updateDrive(editingDrive._id, payload);
        if (res?.success && res.data) {
          setDrives(prev => prev.map(d => d._id === editingDrive._id ? res.data : d));
          setActionFeedback({
            type: 'success',
            message: `Updated "${res.data.jobTitle}". ${res.data.approvalStatus === 'approved' ? '' : 'Submit or await TPO review before activating.'}`
          });
          window.dispatchEvent(new Event('notifications-updated'));
          handleCloseModal();
        }
      } else {
        const res = await driveService.createDrive(payload);
        if (res?.success && res.data) {
          setDrives(prev => [res.data, ...prev]);
          setActionFeedback({
            type: 'success',
            message: `"${res.data.jobTitle}" created and submitted for TPO approval.`
          });
          window.dispatchEvent(new Event('notifications-updated'));
          handleCloseModal();
        }
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to save placement drive.';
      setModalError(msg);
    } finally {
      setModalSubmitting(false);
    }
  };

  // Status Change (inline)
  const handleStatusChange = async (drive, newStatus) => {
    setActionFeedback(null);
    const effectiveApproval = drive.approvalStatus || 'pending';
    if (newStatus === 'active' && effectiveApproval !== 'approved') {
      setActionFeedback({
        type: 'error',
        message: 'Placement drives cannot be activated before TPO approval.'
      });
      return;
    }

    try {
      const res = await driveService.updateDriveStatus(drive._id, newStatus);
      if (res?.success && res.data) {
        setDrives(prev => prev.map(d => d._id === drive._id ? { ...d, ...res.data, status: newStatus } : d));
        setActionFeedback({
          type: 'success',
          message: `Drive "${drive.jobTitle}" status updated to ${newStatus.toUpperCase()}.`
        });
        window.dispatchEvent(new Event('notifications-updated'));
      }
    } catch (err) {
      setActionFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to update drive status.'
      });
    }
  };

  // Submit / Resubmit Drive for TPO Approval
  const handleSubmitForApproval = async (drive) => {
    setActionFeedback(null);
    setSubmittingApprovalId(drive._id);
    try {
      const res = await driveService.submitDriveForApproval(drive._id);
      if (res?.success && res.data) {
        setDrives(prev => prev.map(d => d._id === drive._id ? { ...d, ...res.data } : d));
        setActionFeedback({
          type: 'success',
          message: res.message || `Drive "${drive.jobTitle}" submitted for TPO review.`
        });
        window.dispatchEvent(new Event('notifications-updated'));
      }
    } catch (err) {
      setActionFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Failed to submit placement drive for TPO approval.'
      });
    } finally {
      setSubmittingApprovalId(null);
    }
  };

  // Delete Drive
  const handleDeleteConfirm = async () => {
    if (!driveToDelete) return;
    setIsDeleting(true);
    setDeleteError('');
    try {
      const res = await driveService.deleteDrive(driveToDelete._id);
      if (res?.success) {
        setDrives(prev => prev.filter(d => d._id !== driveToDelete._id));
        setDriveToDelete(null);
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Cannot delete drive with active applications.';
      setDeleteError(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const resetAllFilters = () => {
    setSearchTerm('');
    setLocationFilter('');
    setStatusFilter('all');
    setApprovalFilter('all');
    setJobTypeFilter('all');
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
  if (locationFilter.trim()) {
    activeFilters.push({
      key: 'location',
      label: `Location: ${locationFilter.trim()}`,
      onClear: () => setLocationFilter('')
    });
  }
  if (statusFilter !== 'all') {
    activeFilters.push({
      key: 'status',
      label: `Status: ${statusFilter}`,
      onClear: () => setStatusFilter('all')
    });
  }
  if (approvalFilter !== 'all') {
    activeFilters.push({
      key: 'approval',
      label: `TPO Approval: ${approvalFilter}`,
      onClear: () => setApprovalFilter('all')
    });
  }
  if (jobTypeFilter !== 'all') {
    activeFilters.push({
      key: 'jobType',
      label: `Type: ${jobTypeFilter}`,
      onClear: () => setJobTypeFilter('all')
    });
  }

  const getApprovalBadge = (drive) => {
    const approval = drive.approvalStatus || 'pending';
    if (approval === 'approved') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
          TPO Approved
        </span>
      );
    }
    if (approval === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle className="w-3 h-3 text-rose-600" />
          TPO Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-amber-50 text-amber-700 border border-amber-200">
        <Clock className="w-3 h-3 text-amber-600" />
        Pending TPO Review
      </span>
    );
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'active':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
            Active
          </span>
        );
      case 'draft':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-slate-100 text-slate-700 border border-slate-200">
            Draft
          </span>
        );
      case 'closed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-amber-50 text-amber-700 border border-amber-200">
            Closed
          </span>
        );
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-blue-50 text-blue-700 border border-blue-200">
            Completed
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
              Recruitment Drives
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-600 font-semibold">
              {company?.companyName || user?.recruiterProfile?.companyName || 'Corporate Partner'}
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            Placement Drive Management
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create, schedule, publish, and oversee campus placement openings for students.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchDrivesAndCompany}
            disabled={loading}
            className="p-2.5 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-lg border border-slate-200 text-xs transition disabled:opacity-50"
            title="Refresh drives list"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleOpenCreateModal}
            disabled={!isVerified}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition disabled:opacity-50 disabled:cursor-not-allowed"
            title={!isVerified ? 'Verification required to create drives' : 'Create new placement drive'}
          >
            <Plus className="w-4 h-4" />
            <span>Create Drive</span>
          </button>
        </div>
      </div>

      {/* 2. Verification Restriction Warning */}
      {!company ? (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3 text-amber-900 text-xs shadow-2xs">
          <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Company Profile Setup Required</p>
            <p className="text-amber-800 leading-relaxed">
              You must register and submit your company profile before scheduling campus placement drives. Once submitted, the Training & Placement Office will verify your organization.
            </p>
            <Link to="/recruiter/company" className="inline-block mt-1 font-bold text-amber-900 underline">
              Complete Company Setup →
            </Link>
          </div>
        </div>
      ) : verificationStatus === 'pending' ? (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3 text-amber-900 text-xs shadow-2xs">
          <Clock className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Company verification is pending review by the Training & Placement Office.</p>
            <p className="text-amber-800 leading-relaxed">
              Placement drives cannot be published until institutional verification is approved. Once verified by the TPO, drive creation and publishing will be unlocked immediately.
            </p>
            <Link to="/recruiter/company" className="inline-block mt-1 font-bold text-amber-900 underline">
              View Organization Verification Status →
            </Link>
          </div>
        </div>
      ) : verificationStatus === 'rejected' ? (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3 text-rose-900 text-xs shadow-2xs">
          <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Company verification was rejected by the Training & Placement Office.</p>
            <p className="text-rose-800 leading-relaxed">
              Placement drives cannot be published because company verification was rejected.
              {company.rejectionReason && (
                <span className="block mt-1 font-semibold text-rose-900">
                  Reason provided by TPO: "{company.rejectionReason}"
                </span>
              )}
            </p>
            <Link to="/recruiter/company" className="inline-block mt-1 font-bold text-rose-900 underline">
              Review and Update Company Details →
            </Link>
          </div>
        </div>
      ) : null}

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between text-rose-800 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={fetchDrivesAndCompany} className="font-semibold underline hover:text-rose-900">
            Retry
          </button>
        </div>
      )}

      {actionFeedback && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between text-xs ${
            actionFeedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {actionFeedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            )}
            <span>{actionFeedback.message}</span>
          </div>
          <button
            onClick={() => setActionFeedback(null)}
            className="font-semibold underline ml-4 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 3. Search, Status, Job Type, Location & Sort */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          {/* Search */}
          <div className="relative md:col-span-5">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search placement drives by job title..."
              aria-label="Search recruiter drives"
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

          {/* Location */}
          <div className="relative md:col-span-3">
            <MapPin className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              placeholder="Filter location..."
              aria-label="Filter drives by location"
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

          {/* Job Type */}
          <div className="md:col-span-2">
            <select
              value={jobTypeFilter}
              onChange={(e) => setJobTypeFilter(e.target.value)}
              aria-label="Filter by job type"
              className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Job Types</option>
              <option value="full-time">Full-Time</option>
              <option value="internship">Internship</option>
              <option value="internship-plus-full-time">Internship + Full-Time</option>
            </select>
          </div>

          {/* Sort */}
          <div className="md:col-span-2 flex items-center gap-1.5">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort drives"
              className="w-full px-2.5 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="newest">Sort: Newest</option>
              <option value="deadline">Sort: Deadline</option>
              <option value="oldest">Sort: Oldest</option>
            </select>
          </div>
        </div>

        {/* Status & Approval Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            <span className="text-[11px] font-semibold text-slate-400 mr-1 hidden sm:inline">Status:</span>
            {['all', 'active', 'draft', 'closed', 'completed'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg capitalize transition whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <select
            value={approvalFilter}
            onChange={(e) => setApprovalFilter(e.target.value)}
            aria-label="Filter by TPO approval status"
            className="px-3 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All TPO Approvals</option>
            <option value="pending">Pending Review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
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

      {/* 4. Drives Content Area */}
      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200/90 p-12 flex flex-col items-center justify-center text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600 mb-2" />
          <span className="text-xs">Loading drives catalog...</span>
        </div>
      ) : drives.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200/90 p-12 text-center">
          <div className="w-12 h-12 bg-slate-50 border border-slate-200 text-slate-400 rounded-xl flex items-center justify-center mx-auto mb-3 shadow-2xs">
            <Briefcase className="w-6 h-6 text-slate-400" />
          </div>
          <p className="text-xs font-bold text-slate-700">No Placement Drives Found</p>
          <p className="text-[11px] text-slate-400 max-w-sm mx-auto mt-1">
            {activeFilters.length > 0
              ? 'No placement drives match your current search and filter criteria.'
              : isVerified
                ? 'Create your first campus recruitment drive to announce career opportunities to eligible students.'
                : 'Placement drives can be published once your organization is verified by the TPO.'}
          </p>
          {activeFilters.length > 0 ? (
            <button
              onClick={resetAllFilters}
              className="mt-4 px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition cursor-pointer"
            >
              Reset All Filters
            </button>
          ) : isVerified && (
            <button
              onClick={handleOpenCreateModal}
              className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Drive</span>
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
                  <th className="py-3 px-4 font-semibold">Position & Type</th>
                  <th className="py-3 px-4 font-semibold">Compensation</th>
                  <th className="py-3 px-4 font-semibold">Location</th>
                  <th className="py-3 px-4 font-semibold">Deadline</th>
                  <th className="py-3 px-4 font-semibold">TPO Approval</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Applicants</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {drives.map((drive) => {
                  const isDriveApproved = drive.approvalStatus === 'approved';
                  const isDriveRejected = drive.approvalStatus === 'rejected';
                  return (
                  <tr key={drive._id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">{drive.jobTitle}</div>
                      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 capitalize mt-0.5">
                        {drive.jobType || 'full-time'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-blue-600">
                      {drive.package}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      <div className="flex items-center gap-1 truncate max-w-[160px]">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        <span>{drive.jobLocation}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                      {formatDate(drive.applicationDeadline)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="space-y-1">
                        {getApprovalBadge(drive)}
                        {isDriveRejected && drive.rejectionReason && (
                          <p
                            className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded px-2 py-1 max-w-[210px] whitespace-normal"
                            title={drive.rejectionReason}
                          >
                            Reason: {drive.rejectionReason}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {getStatusBadge(drive.status)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <Link
                        to={`/recruiter/applicants?driveId=${drive._id}`}
                        className="inline-flex items-center gap-1 text-slate-700 hover:text-blue-600 font-semibold"
                      >
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        <span>{drive.totalApplicants !== undefined ? drive.totalApplicants : 'View'}</span>
                      </Link>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {!isDriveApproved && (
                          <button
                            onClick={() => handleSubmitForApproval(drive)}
                            disabled={submittingApprovalId === drive._id || !isVerified}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition cursor-pointer disabled:opacity-50 ${
                              isDriveRejected
                                ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                                : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200'
                            }`}
                            title={isDriveRejected ? 'Resubmit drive to TPO for review' : 'Submit drive to TPO for review'}
                          >
                            {submittingApprovalId === drive._id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Send className="w-3 h-3" />
                            )}
                            <span>{isDriveRejected ? 'Resubmit' : 'Submit for Approval'}</span>
                          </button>
                        )}

                        <Link
                          to={`/recruiter/applicants?driveId=${drive._id}`}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                          title="View Applicants"
                        >
                          <Users className="w-4 h-4" />
                        </Link>

                        <button
                          onClick={() => handleOpenEditModal(drive)}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                          title="Edit Drive"
                        >
                          <Edit className="w-4 h-4" />
                        </button>

                        {/* Inline status selector */}
                        <select
                          value={drive.status}
                          onChange={(e) => handleStatusChange(drive, e.target.value)}
                          className="text-[11px] font-semibold bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500"
                          title={isDriveApproved ? 'Change drive status' : 'Drive must be TPO approved before activation'}
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option
                              key={st}
                              value={st}
                              disabled={st === 'active' && !isDriveApproved}
                            >
                              {st === 'active' && !isDriveApproved ? 'active (TPO Approval Required)' : st}
                            </option>
                          ))}
                        </select>

                        <button
                          onClick={() => {
                            setDriveToDelete(drive);
                            setDeleteError('');
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                          title="Delete Drive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards View */}
          <div className="md:hidden space-y-3">
            {drives.map((drive) => {
              const isDriveApproved = drive.approvalStatus === 'approved';
              const isDriveRejected = drive.approvalStatus === 'rejected';
              return (
              <div key={drive._id} className="bg-white rounded-xl border border-slate-200/90 p-4 shadow-xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">{drive.jobTitle}</h3>
                    <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500">
                      <span className="font-semibold text-blue-600">{drive.package}</span>
                      <span>•</span>
                      <span className="capitalize">{drive.jobType || 'full-time'}</span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {getStatusBadge(drive.status)}
                    {getApprovalBadge(drive)}
                  </div>
                </div>

                {isDriveRejected && drive.rejectionReason && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-[11px] text-rose-800">
                    <span className="font-bold">TPO Rejection Reason: </span>
                    {drive.rejectionReason}
                  </div>
                )}

                <div className="text-xs text-slate-600 space-y-1 pt-1 border-t border-slate-100">
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>{drive.jobLocation}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>Deadline: {formatDate(drive.applicationDeadline)}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Link
                      to={`/recruiter/applicants?driveId=${drive._id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 bg-blue-50 px-2.5 py-1.5 rounded-lg border border-blue-200"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Applicants</span>
                    </Link>

                    {!isDriveApproved && (
                      <button
                        onClick={() => handleSubmitForApproval(drive)}
                        disabled={submittingApprovalId === drive._id || !isVerified}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-200 cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{isDriveRejected ? 'Resubmit' : 'Submit'}</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleOpenEditModal(drive)}
                      className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg border border-slate-200 transition"
                      title="Edit Drive"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => {
                        setDriveToDelete(drive);
                        setDeleteError('');
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg border border-slate-200 transition"
                      title="Delete Drive"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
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

      {/* 5. Create / Edit Drive Modal */}
      {showDriveModal && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingDrive ? 'Edit placement drive' : 'Create placement drive'}
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 flex-shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-50 text-blue-600 rounded-lg border border-blue-200">
                  <Briefcase className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    {editingDrive ? 'Edit Placement Drive' : 'Create New Placement Drive'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Specify role details, academic criteria, and deadlines.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="Close modal"
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleModalSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs">
              {modalError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Job Title */}
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Job Title <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.jobTitle}
                    onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                    placeholder="e.g. Software Development Engineer"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                  {validationErrors.jobTitle && (
                    <p className="text-[11px] text-rose-600 mt-1">{validationErrors.jobTitle}</p>
                  )}
                </div>

                {/* Job Type */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Job Type
                  </label>
                  <select
                    value={formData.jobType}
                    onChange={(e) => setFormData({ ...formData, jobType: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  >
                    <option value="full-time">Full-Time</option>
                    <option value="internship">Internship</option>
                    <option value="internship-plus-full-time">Internship + Full-Time</option>
                  </select>
                </div>

                {/* Package / CTC */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Package / CTC <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.package}
                    onChange={(e) => setFormData({ ...formData, package: e.target.value })}
                    placeholder="e.g. 12 LPA"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                  {validationErrors.package && (
                    <p className="text-[11px] text-rose-600 mt-1">{validationErrors.package}</p>
                  )}
                </div>

                {/* Job Location */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Job Location <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.jobLocation}
                    onChange={(e) => setFormData({ ...formData, jobLocation: e.target.value })}
                    placeholder="e.g. Bengaluru, India / Remote"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                  {validationErrors.jobLocation && (
                    <p className="text-[11px] text-rose-600 mt-1">{validationErrors.jobLocation}</p>
                  )}
                </div>

                {/* Status */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Drive Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  >
                    {STATUS_OPTIONS.map((st) => {
                      const canActivate = editingDrive?.approvalStatus === 'approved';
                      const disableOption = st === 'active' && !canActivate;
                      return (
                        <option key={st} value={st} disabled={disableOption}>
                          {disableOption ? 'ACTIVE (Requires TPO Approval)' : st.toUpperCase()}
                        </option>
                      );
                    })}
                  </select>
                  {(!editingDrive || editingDrive.approvalStatus !== 'approved') && (
                    <p className="text-[10px] text-amber-700 mt-1">
                      New and updated drives require TPO approval before they can be set to Active.
                    </p>
                  )}
                </div>

                {/* Minimum CGPA */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Minimum CGPA (0 - 10)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="10"
                    value={formData.minimumCGPA}
                    onChange={(e) => setFormData({ ...formData, minimumCGPA: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                  {validationErrors.minimumCGPA && (
                    <p className="text-[11px] text-rose-600 mt-1">{validationErrors.minimumCGPA}</p>
                  )}
                </div>

                {/* Maximum Backlogs */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Maximum Allowed Backlogs
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.maximumBacklogs}
                    onChange={(e) => setFormData({ ...formData, maximumBacklogs: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                  {validationErrors.maximumBacklogs && (
                    <p className="text-[11px] text-rose-600 mt-1">{validationErrors.maximumBacklogs}</p>
                  )}
                </div>

                {/* Application Deadline */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Application Deadline <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={formData.applicationDeadline}
                    onChange={(e) => setFormData({ ...formData, applicationDeadline: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                  {validationErrors.applicationDeadline && (
                    <p className="text-[11px] text-rose-600 mt-1">{validationErrors.applicationDeadline}</p>
                  )}
                </div>

                {/* Drive Date (Optional) */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Drive / Interview Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={formData.driveDate}
                    onChange={(e) => setFormData({ ...formData, driveDate: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                </div>

                {/* Required Skills */}
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Required Skills (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={formData.requiredSkills}
                    onChange={(e) => setFormData({ ...formData, requiredSkills: e.target.value })}
                    placeholder="e.g. React, Node.js, Python, PostgreSQL"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                </div>

                {/* Eligible Departments */}
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1.5">
                    Eligible Departments <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {STANDARD_DEPARTMENTS.map((dept) => {
                      const selected = formData.eligibleDepartments.includes(dept);
                      return (
                        <button
                          key={dept}
                          type="button"
                          onClick={() => handleDepartmentToggle(dept)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition border flex items-center gap-1 ${
                            selected
                              ? 'bg-blue-50 border-blue-300 text-blue-700'
                              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {selected && <Check className="w-3 h-3 text-blue-600" />}
                          <span>{dept}</span>
                        </button>
                      );
                    })}
                  </div>
                  {validationErrors.eligibleDepartments && (
                    <p className="text-[11px] text-rose-600 mt-1">{validationErrors.eligibleDepartments}</p>
                  )}
                </div>

                {/* Job Description */}
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Job Description <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows="3"
                    value={formData.jobDescription}
                    onChange={(e) => setFormData({ ...formData, jobDescription: e.target.value })}
                    placeholder="Detail key responsibilities, role expectations, and prerequisites..."
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                  />
                  {validationErrors.jobDescription && (
                    <p className="text-[11px] text-rose-600 mt-1">{validationErrors.jobDescription}</p>
                  )}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={modalSubmitting}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  className="inline-flex items-center gap-1.5 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition disabled:opacity-50"
                >
                  {modalSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving Drive...</span>
                    </>
                  ) : (
                    <span>{editingDrive ? 'Update Placement Drive' : 'Save & Submit for Approval'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Delete Confirmation Modal */}
      {driveToDelete && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Delete placement drive confirmation"
        >
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Delete Placement Drive</h3>
                <p className="text-[11px] text-slate-500">This action cannot be undone.</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to delete <strong className="text-slate-800">"{driveToDelete.jobTitle}"</strong>?
              Note that drives with active student applications cannot be removed.
            </p>

            {deleteError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setDriveToDelete(null);
                  setDeleteError('');
                }}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={isDeleting}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold shadow-xs transition disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete Drive</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PlacementDrives;
