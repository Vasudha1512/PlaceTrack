import React, { useState, useEffect, useRef } from 'react';
import useAuth from '../../hooks/useAuth';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import useEscapeKey from '../../hooks/useEscapeKey';
import adminService from '../../services/admin.service';
import ActiveFilterBar from '../../components/common/ActiveFilterBar';
import { formatDate, formatApplicationStatus } from '../../utils/formatters';
import { accessCandidateResume } from '../../utils/resumeAccess';
import {
  GraduationCap,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Eye,
  Download,
  ChevronLeft,
  ChevronRight,
  Loader2,
  UserCheck,
  UserX,
  X,
  FileCheck2,
  Briefcase,
  ShieldAlert,
  Sparkles,
  BookOpen,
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

const Students = () => {
  const { user: currentAdmin } = useAuth();
  const [students, setStudents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Server-backed Filters, Sort & Pagination
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDept, setSelectedDept] = useState('All Departments');
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [minCGPA, setMinCGPA] = useState('');
  const [sortBy, setSortBy] = useState('rollNumber');
  const [currentPage, setCurrentPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);

  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const debouncedYear = useDebouncedValue(selectedYear, 300);
  const prevFilterSigRef = useRef('');

  // Inspection Modal State
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentApps, setStudentApps] = useState([]);
  const [loadingApps, setLoadingApps] = useState(false);

  // Status Change Dialog State
  const [statusConfirmTarget, setStatusConfirmTarget] = useState(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusActionError, setStatusActionError] = useState('');
  const [resumeBusy, setResumeBusy] = useState(false);
  const [resumeError, setResumeError] = useState('');

  useEscapeKey(Boolean(selectedStudent) && !statusConfirmTarget, () => {
    setSelectedStudent(null);
    setResumeError('');
  });

  const handleStudentResume = async (resumeUrl, candidateName, download = false) => {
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
      setResumeError(err.message || 'Unable to load candidate resume.');
    } finally {
      setResumeBusy(false);
    }
  };
  useEscapeKey(Boolean(statusConfirmTarget) && !isUpdatingStatus, () => {
    setStatusConfirmTarget(null);
    setStatusActionError('');
  });

  useEffect(() => {
    const filterSignature = JSON.stringify({
      debouncedSearch: debouncedSearch.trim(),
      selectedDept,
      debouncedYear: String(debouncedYear).trim(),
      selectedStatus,
      minCGPA,
      sortBy
    });

    if (prevFilterSigRef.current && prevFilterSigRef.current !== filterSignature && currentPage !== 1) {
      prevFilterSigRef.current = filterSignature;
      setCurrentPage(1);
      return;
    }
    prevFilterSigRef.current = filterSignature;

    const controller = new AbortController();
    const loadStudents = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = {
          page: currentPage,
          limit: 10,
          sort: sortBy
        };
        if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
        if (selectedDept !== 'All Departments') params.department = selectedDept;
        if (String(debouncedYear).trim()) params.graduationYear = String(debouncedYear).trim();
        if (selectedStatus !== 'all') params.status = selectedStatus;
        if (minCGPA !== '') params.minCGPA = minCGPA;

        const res = await adminService.getStudents(params, { signal: controller.signal });
        if (res?.success) {
          setStudents(res.data || []);
          if (res.pagination) {
            setPagination(res.pagination);
          }
        } else {
          throw new Error(res?.message || 'Failed to fetch student directory.');
        }
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        console.error('Failed to load students:', err);
        setError(err.response?.data?.message || err.message || 'Error fetching student directory.');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadStudents();
    return () => controller.abort();
  }, [
    debouncedSearch,
    selectedDept,
    debouncedYear,
    selectedStatus,
    minCGPA,
    sortBy,
    currentPage,
    refreshTick
  ]);

  const fetchStudents = (targetPage = currentPage) => {
    if (targetPage !== currentPage) {
      setCurrentPage(targetPage);
    } else {
      setRefreshTick((t) => t + 1);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchStudents(1);
  };

  const resetAllFilters = () => {
    setSearchTerm('');
    setSelectedDept('All Departments');
    setSelectedYear('');
    setSelectedStatus('all');
    setMinCGPA('');
    setSortBy('rollNumber');
    setCurrentPage(1);
  };

  const activeFilters = [];
  if (searchTerm.trim()) {
    activeFilters.push({ key: 'search', label: `Search: "${searchTerm.trim()}"`, onClear: () => setSearchTerm('') });
  }
  if (selectedDept !== 'All Departments') {
    activeFilters.push({ key: 'dept', label: `Dept: ${selectedDept}`, onClear: () => setSelectedDept('All Departments') });
  }
  if (selectedYear.trim()) {
    activeFilters.push({ key: 'year', label: `Batch: ${selectedYear.trim()}`, onClear: () => setSelectedYear('') });
  }
  if (selectedStatus !== 'all') {
    activeFilters.push({ key: 'status', label: `Account: ${selectedStatus}`, onClear: () => setSelectedStatus('all') });
  }
  if (minCGPA !== '') {
    activeFilters.push({ key: 'cgpa', label: `Min CGPA: ${minCGPA}+`, onClear: () => setMinCGPA('') });
  }

  // Inspect student and load application history
  const handleOpenStudentDetails = async (student) => {
    setSelectedStudent(student);
    setStudentApps([]);
    setLoadingApps(true);
    try {
      const res = await adminService.getStudentApplications(student._id);
      if (res?.success) {
        setStudentApps(res.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch student applications:', err);
    } finally {
      setLoadingApps(false);
    }
  };

  // Toggle Account Active / Inactive
  const handleConfirmStatusToggle = async () => {
    if (!statusConfirmTarget) return;

    setIsUpdatingStatus(true);
    setStatusActionError('');
    try {
      const newStatus = !statusConfirmTarget.isActive;
      const res = await adminService.updateUserStatus(statusConfirmTarget._id, newStatus);
      if (res?.success) {
        setStudents(prev =>
          prev.map(s => (s._id === statusConfirmTarget._id ? { ...s, isActive: newStatus } : s))
        );
        if (selectedStudent && selectedStudent._id === statusConfirmTarget._id) {
          setSelectedStudent(prev => ({ ...prev, isActive: newStatus }));
        }
        setStatusConfirmTarget(null);
      } else {
        throw new Error(res?.message || 'Failed to update account status.');
      }
    } catch (err) {
      console.error('Account status update error:', err);
      setStatusActionError(err.response?.data?.message || err.message || 'Error updating status.');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const getInitials = (name) => {
    if (!name) return 'ST';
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
              Student Directory
            </span>
            <span className="text-xs text-slate-300">•</span>
            <span className="text-xs text-slate-600 font-medium">
              {pagination.total} Registered Candidates
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#142B4A] tracking-tight">
            Enrolled Student Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Audit student academic records, verify placement eligibility, and manage campus account credentials.
          </p>
        </div>
      </div>

      {/* 2. Filters & Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-3">
        <form onSubmit={handleSearchSubmit} className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by student name, roll number, or institutional email..."
              aria-label="Search registered students"
              className="w-full pl-10 pr-8 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear student search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              aria-label="Filter by department"
              className="px-3 py-2.5 border border-slate-200 rounded-xl text-xs bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
            >
              {DEPARTMENTS.map(d => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            <input
              type="number"
              placeholder="Batch Year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              aria-label="Filter by batch year"
              className="w-28 px-3 py-2.5 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
              min="2000"
              max="2100"
            />

            <select
              value={minCGPA}
              onChange={(e) => setMinCGPA(e.target.value)}
              aria-label="Filter by minimum CGPA"
              className="px-3 py-2.5 border border-slate-200 rounded-xl text-xs bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
            >
              <option value="">Any CGPA</option>
              <option value="6.0">CGPA ≥ 6.0</option>
              <option value="7.0">CGPA ≥ 7.0</option>
              <option value="7.5">CGPA ≥ 7.5</option>
              <option value="8.0">CGPA ≥ 8.0</option>
              <option value="8.5">CGPA ≥ 8.5</option>
              <option value="9.0">CGPA ≥ 9.0</option>
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              aria-label="Filter by account status"
              className="px-3 py-2.5 border border-slate-200 rounded-xl text-xs bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
            >
              <option value="all">All Accounts</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>

            <div className="inline-flex items-center gap-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort students"
                className="px-3 py-2.5 border border-slate-200 rounded-xl text-xs bg-white text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
              >
                <option value="rollNumber">Sort: Roll Number</option>
                <option value="name_asc">Sort: Name (A-Z)</option>
                <option value="name_desc">Sort: Name (Z-A)</option>
                <option value="cgpa_desc">Sort: Highest CGPA</option>
                <option value="cgpa_asc">Sort: Lowest CGPA</option>
              </select>
            </div>
          </div>
        </form>

        <ActiveFilterBar
          total={pagination.total}
          showingCount={students.length}
          itemLabel="students"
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
          <button onClick={() => fetchStudents(1)} className="font-semibold underline hover:text-rose-900">
            Retry
          </button>
        </div>
      )}

      {/* 3. Students Directory Container */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-20 text-center text-slate-500">
            <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-2" />
            <p className="text-xs font-medium">Retrieving student records from registry...</p>
          </div>
        ) : students.length === 0 ? (
          <div className="py-20 text-center text-slate-400">
            <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400 mb-3">
              <GraduationCap className="w-7 h-7" />
            </div>
            <p className="text-sm font-bold text-slate-800">No Student Records Found</p>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              No registered students match the selected filter criteria or search parameters.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/80">
                  <tr>
                    <th className="px-6 py-3.5">Student Profile</th>
                    <th className="px-4 py-3.5">Department</th>
                    <th className="px-4 py-3.5">Batch</th>
                    <th className="px-4 py-3.5">Academic Standing</th>
                    <th className="px-4 py-3.5">Account Status</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {students.map((student) => {
                    const profile = student.studentProfile || {};
                    const initials = getInitials(profile.fullName);
                    return (
                      <tr key={student._id} className="hover:bg-slate-50/60 transition">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 font-extrabold flex items-center justify-center text-xs flex-shrink-0 border border-blue-100">
                              {initials}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 text-xs">
                                {profile.fullName || 'Profile Pending'}
                              </div>
                              <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                                {profile.rollNumber ? `${profile.rollNumber} • ` : ''}{student.email}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-slate-700">
                          <span className="inline-block px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg text-[11px] font-medium border border-slate-200/60">
                            {profile.department || 'Unassigned'}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-slate-600 font-medium">
                          Class of {profile.graduationYear || '2026'}
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2">
                            <div className="font-extrabold text-[#142B4A] text-xs">
                              {profile.CGPA?.toFixed(2) ?? '0.00'} CGPA
                            </div>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                              (profile.backlogs ?? 0) === 0
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}>
                              {profile.backlogs ?? 0} backlogs
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          {student.isActive ? (
                            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200/80 text-[11px]">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-rose-700 font-semibold bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200/80 text-[11px]">
                              <XCircle className="w-3.5 h-3.5 text-rose-600" />
                              Deactivated
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => handleOpenStudentDetails(student)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg border border-slate-200 text-xs font-semibold transition"
                              title="Inspect dossier & applications"
                            >
                              <Eye className="w-3.5 h-3.5 text-slate-500" />
                              <span>Inspect</span>
                            </button>
                            <button
                              onClick={() => setStatusConfirmTarget(student)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
                                student.isActive
                                  ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {student.isActive ? (
                                <>
                                  <UserX className="w-3.5 h-3.5" />
                                  <span>Deactivate</span>
                                </>
                              ) : (
                                <>
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>Activate</span>
                                </>
                              )}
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
              {students.map((student) => {
                const profile = student.studentProfile || {};
                const initials = getInitials(profile.fullName);
                return (
                  <div key={student._id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 font-extrabold flex items-center justify-center text-xs flex-shrink-0 border border-blue-100">
                          {initials}
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900 text-sm">
                            {profile.fullName || 'Profile Pending'}
                          </h4>
                          <p className="text-[11px] text-slate-400 font-mono">
                            {profile.rollNumber ? `${profile.rollNumber} • ` : ''}{student.email}
                          </p>
                        </div>
                      </div>
                      {student.isActive ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/80 text-[10px]">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-rose-700 font-semibold bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200/80 text-[10px]">
                          <XCircle className="w-3 h-3 text-rose-600" />
                          Deactivated
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2 bg-slate-50 rounded-lg border border-slate-100">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold block">Dept & Batch</span>
                        <span className="font-semibold text-slate-800 truncate block mt-0.5">
                          {profile.department || 'Unassigned'} ('{String(profile.graduationYear || '26').slice(-2)})
                        </span>
                      </div>
                      <div className="p-2 bg-slate-50 rounded-lg border border-slate-100">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold block">Standing</span>
                        <span className="font-bold text-[#142B4A] block mt-0.5">
                          {profile.CGPA?.toFixed(2) ?? '0.00'} CGPA <span className="text-slate-400 font-normal">({profile.backlogs ?? 0} bl)</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        onClick={() => handleOpenStudentDetails(student)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl border border-slate-200 text-xs font-semibold transition"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-500" />
                        <span>Inspect</span>
                      </button>
                      <button
                        onClick={() => setStatusConfirmTarget(student)}
                        className={`flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border text-xs font-semibold transition ${
                          student.isActive
                            ? 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                            : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                        }`}
                      >
                        {student.isActive ? (
                          <>
                            <UserX className="w-3.5 h-3.5" />
                            <span>Deactivate</span>
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Activate</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Pagination Bar */}
        {pagination.pages > 1 && (
          <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 bg-slate-50/50">
            <div>
              Showing Page <span className="font-bold text-[#142B4A]">{pagination.page}</span> of{' '}
              <span className="font-bold text-[#142B4A]">{pagination.pages}</span> ({pagination.total} registered)
            </div>
            <div className="flex items-center gap-1.5">
              <button
                disabled={pagination.page <= 1}
                onClick={() => fetchStudents(pagination.page - 1)}
                className="p-2 rounded-lg border border-slate-200 hover:bg-white disabled:opacity-40 transition text-slate-700"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={pagination.page >= pagination.pages}
                onClick={() => fetchStudents(pagination.page + 1)}
                className="p-2 rounded-lg border border-slate-200 hover:bg-white disabled:opacity-40 transition text-slate-700"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. Student Inspection Modal */}
      {selectedStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Student dossier details"
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/80">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 font-extrabold flex items-center justify-center text-sm border border-blue-200">
                  {getInitials(selectedStudent.studentProfile?.fullName)}
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#142B4A]">
                    {selectedStudent.studentProfile?.fullName || 'Student Dossier'}
                  </h3>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">
                    {selectedStudent.email} • {selectedStudent.studentProfile?.rollNumber || 'No Roll Number'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                aria-label="Close modal"
                className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 text-xs">
              {/* Academic Overview */}
              <div>
                <h4 className="font-bold text-[#142B4A] uppercase tracking-wider text-[11px] mb-3 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                  <span>Academic Profile</span>
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60">
                    <span className="text-[10px] text-slate-400 block font-semibold uppercase">Department</span>
                    <span className="font-bold text-slate-800 mt-0.5 block truncate">
                      {selectedStudent.studentProfile?.department || 'Unassigned'}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60">
                    <span className="text-[10px] text-slate-400 block font-semibold uppercase">Graduation Batch</span>
                    <span className="font-bold text-slate-800 mt-0.5 block">
                      Class of {selectedStudent.studentProfile?.graduationYear || '2026'}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60">
                    <span className="text-[10px] text-slate-400 block font-semibold uppercase">CGPA</span>
                    <span className="font-extrabold text-blue-600 text-sm mt-0.5 block">
                      {selectedStudent.studentProfile?.CGPA?.toFixed(2) ?? '0.00'}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60">
                    <span className="text-[10px] text-slate-400 block font-semibold uppercase">Active Backlogs</span>
                    <span className="font-bold text-slate-800 mt-0.5 block">
                      {selectedStudent.studentProfile?.backlogs ?? 0}
                    </span>
                  </div>
                </div>
              </div>

              {/* Skills & Resume */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50/70 rounded-xl border border-slate-200/60">
                  <h4 className="font-bold text-[#142B4A] uppercase tracking-wider text-[11px] mb-2.5 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                    <span>Technical Competencies</span>
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedStudent.studentProfile?.skills?.length > 0 ? (
                      selectedStudent.studentProfile.skills.map((skill, idx) => (
                        <span key={idx} className="px-2.5 py-1 bg-white text-slate-700 rounded-md text-[11px] font-medium border border-slate-200">
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-400 italic">No technical skills recorded</span>
                    )}
                  </div>
                </div>

                <div className="p-4 bg-slate-50/70 rounded-xl border border-slate-200/60 space-y-2">
                  <h4 className="font-bold text-[#142B4A] uppercase tracking-wider text-[11px] mb-2.5 flex items-center gap-1.5">
                    <FileCheck2 className="w-3.5 h-3.5 text-blue-600" />
                    <span>Resume Document</span>
                  </h4>
                  {selectedStudent.studentProfile?.resumeUrl ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleStudentResume(
                            selectedStudent.studentProfile.resumeUrl,
                            selectedStudent.studentProfile?.fullName || selectedStudent.displayName,
                            false
                          )
                        }
                        disabled={resumeBusy}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-xs shadow-xs transition cursor-pointer disabled:opacity-50"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleStudentResume(
                            selectedStudent.studentProfile.resumeUrl,
                            selectedStudent.studentProfile?.fullName || selectedStudent.displayName,
                            true
                          )
                        }
                        disabled={resumeBusy}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 rounded-xl font-semibold text-xs border border-slate-200 transition cursor-pointer disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </button>
                    </div>
                  ) : (
                    <span className="text-slate-400 italic">No resume linked</span>
                  )}
                  {resumeError && (
                    <p className="text-[11px] text-rose-600 font-medium">{resumeError}</p>
                  )}
                </div>
              </div>

              {/* Application History */}
              <div className="pt-2 border-t border-slate-100">
                <h4 className="font-bold text-[#142B4A] uppercase tracking-wider text-[11px] mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-blue-600" />
                    <span>Campus Placement Applications</span>
                  </div>
                  <span className="text-slate-500 font-medium">({studentApps.length} submitted)</span>
                </h4>

                {loadingApps ? (
                  <div className="py-6 text-center text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1.5 text-blue-600" />
                    <span>Retrieving application history...</span>
                  </div>
                ) : studentApps.length === 0 ? (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
                    <p className="text-slate-500 italic">
                      This student has not submitted applications to any campus placement drives.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {studentApps.map((app) => (
                      <div key={app._id} className="p-3.5 bg-slate-50 hover:bg-slate-100/80 border border-slate-200/70 rounded-xl flex items-center justify-between transition">
                        <div>
                          <p className="font-bold text-slate-900 text-xs">{app.placementDrive?.jobTitle || 'Placement Drive'}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {app.placementDrive?.company?.companyName || 'Corporate Partner'} • Applied {formatDate(app.appliedAt)}
                          </p>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide ${
                          app.applicationStatus === 'selected' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                          app.applicationStatus === 'shortlisted' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                          app.applicationStatus === 'under_review' ? 'bg-indigo-50 text-indigo-700 border border-indigo-200' :
                          app.applicationStatus === 'rejected' ? 'bg-rose-50 text-rose-700 border border-rose-200' :
                          'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}>
                          {formatApplicationStatus(app.applicationStatus)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50/80 flex justify-end">
              <button
                onClick={() => setSelectedStudent(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-xl text-xs transition"
              >
                Close Dossier
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Account Activation Confirmation Modal */}
      {statusConfirmTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Account status change confirmation"
        >
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-xl ${statusConfirmTarget.isActive ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>
                {statusConfirmTarget.isActive ? <ShieldAlert className="w-5 h-5" /> : <UserCheck className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {statusConfirmTarget.isActive ? 'Deactivate Student Account' : 'Activate Student Account'}
                </h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">
                  {statusConfirmTarget.email}
                </p>
              </div>
            </div>

            {statusActionError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs">
                {statusActionError}
              </div>
            )}

            <p className="text-xs text-slate-600 leading-relaxed">
              {statusConfirmTarget.isActive
                ? 'Deactivating this account will revoke login permissions and prevent this student from participating in active placement drives.'
                : 'Activating this account will restore institutional login permissions and permit active participation in campus drives.'}
            </p>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setStatusConfirmTarget(null)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-xs transition"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmStatusToggle}
                disabled={isUpdatingStatus}
                className={`px-4 py-2.5 text-white font-semibold rounded-xl text-xs transition flex items-center gap-1.5 ${
                  statusConfirmTarget.isActive
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {isUpdatingStatus && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{statusConfirmTarget.isActive ? 'Confirm Deactivation' : 'Confirm Activation'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Students;
