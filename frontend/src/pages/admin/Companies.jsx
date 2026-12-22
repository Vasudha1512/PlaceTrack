import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import useEscapeKey from '../../hooks/useEscapeKey';
import adminService from '../../services/admin.service';
import ActiveFilterBar from '../../components/common/ActiveFilterBar';
import { formatDate, getSafeWebsiteUrl } from '../../utils/formatters';
import {
  Building2,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Eye,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
  MapPin,
  Globe,
  Mail,
  User,
  ShieldCheck,
  ShieldAlert,
  Briefcase,
  ArrowUpDown
} from 'lucide-react';

const Companies = () => {
  const [searchParams] = useSearchParams();
  const [companies, setCompanies] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Server-backed Filters, Sort & Pagination
  const initialStatus = searchParams.get('status');
  const [statusFilter, setStatusFilter] = useState(
    ['all', 'pending', 'verified', 'rejected'].includes(initialStatus) ? initialStatus : 'all'
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);

  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const prevFilterSigRef = useRef('');

  // Selected company modal
  const [selectedCompany, setSelectedCompany] = useState(null);

  // Action modal state (Verification / Rejection)
  const [actionTarget, setActionTarget] = useState(null); // { company, action: 'verify' | 'reject' }
  const [rejectionReason, setRejectionReason] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [actionError, setActionError] = useState('');

  useEscapeKey(Boolean(selectedCompany) && !actionTarget, () => setSelectedCompany(null));
  useEscapeKey(Boolean(actionTarget) && !isProcessing, () => {
    setActionTarget(null);
    setActionError('');
  });

  useEffect(() => {
    const paramStatus = searchParams.get('status');
    if (paramStatus && ['all', 'pending', 'verified', 'rejected'].includes(paramStatus) && paramStatus !== statusFilter) {
      setStatusFilter(paramStatus);
    }
  }, [searchParams]);

  useEffect(() => {
    const filterSignature = JSON.stringify({
      statusFilter,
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
    const loadCompanies = async () => {
      setLoading(true);
      setError(null);
      try {
        const params = {
          page: currentPage,
          limit: 10,
          sort: sortBy
        };
        if (statusFilter !== 'all') params.status = statusFilter;
        if (debouncedSearch.trim()) params.search = debouncedSearch.trim();

        const res = await adminService.getCompanies(params, { signal: controller.signal });
        if (res?.success) {
          setCompanies(res.data || []);
          if (res.pagination) {
            setPagination(res.pagination);
          }
        } else {
          throw new Error(res?.message || 'Failed to fetch companies.');
        }
      } catch (err) {
        if (err?.name === 'CanceledError' || err?.code === 'ERR_CANCELED') return;
        console.error('Error fetching companies:', err);
        setError(err.response?.data?.message || err.message || 'Error fetching companies list.');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadCompanies();
    return () => controller.abort();
  }, [statusFilter, debouncedSearch, sortBy, currentPage, refreshTick]);

  const fetchCompanies = (targetPage = currentPage) => {
    if (targetPage !== currentPage) {
      setCurrentPage(targetPage);
    } else {
      setRefreshTick((t) => t + 1);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchCompanies(1);
  };

  const resetAllFilters = () => {
    setSearchTerm('');
    setStatusFilter('all');
    setSortBy('newest');
    setCurrentPage(1);
  };

  const activeFilters = [];
  if (searchTerm.trim()) {
    activeFilters.push({ key: 'search', label: `Search: "${searchTerm.trim()}"`, onClear: () => setSearchTerm('') });
  }
  if (statusFilter !== 'all') {
    activeFilters.push({ key: 'status', label: `Verification: ${statusFilter}`, onClear: () => setStatusFilter('all') });
  }

  const handleProcessVerification = async () => {
    if (!actionTarget) return;

    if (actionTarget.action === 'reject' && !rejectionReason.trim()) {
      setActionError('Please provide a specific rejection reason explaining institutional compliance requirements.');
      return;
    }

    setIsProcessing(true);
    setActionError('');
    try {
      const newStatus = actionTarget.action === 'verify' ? 'verified' : 'rejected';
      const reason = actionTarget.action === 'reject' ? rejectionReason.trim() : '';

      const res = await adminService.verifyCompany(actionTarget.company._id, newStatus, reason);
      if (res?.success) {
        // Update local list
        setCompanies(prev =>
          prev.map(c => (c._id === actionTarget.company._id ? { ...c, verificationStatus: newStatus, rejectionReason: reason } : c))
        );
        if (selectedCompany && selectedCompany._id === actionTarget.company._id) {
          setSelectedCompany(prev => ({ ...prev, verificationStatus: newStatus, rejectionReason: reason }));
        }
        setActionTarget(null);
        setRejectionReason('');
        window.dispatchEvent(new Event('notifications-updated'));
      } else {
        throw new Error(res?.message || 'Failed to update verification status.');
      }
    } catch (err) {
      console.error('Verification update failed:', err);
      setActionError(err.response?.data?.message || err.message || 'Error processing verification.');
    } finally {
      setIsProcessing(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'verified':
        return (
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200/80 text-[11px]">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Verified Partner
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200/80 text-[11px]">
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
            Rejected
          </span>
        );
      case 'pending':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200/80 text-[11px]">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            Pending Review
          </span>
        );
    }
  };

  const getInitials = (name) => {
    if (!name) return 'CP';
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
              Corporate Partner Desk
            </span>
            <span className="text-xs text-slate-300">•</span>
            <span className="text-xs text-slate-600 font-medium">
              {pagination.total} Registered Organizations
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#142B4A] tracking-tight">
            Corporate Partner Verification
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Evaluate corporate credentials, verify recruiter authorization, and authorize campus placement drives.
          </p>
        </div>
      </div>

      {/* 2. Filters & Search */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100/80 rounded-xl text-xs font-semibold overflow-x-auto border border-slate-200/50">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3.5 py-2 rounded-lg transition ${statusFilter === 'all'
                  ? 'bg-white text-[#142B4A] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              All Partners
            </button>
            <button
              onClick={() => setStatusFilter('pending')}
              className={`px-3.5 py-2 rounded-lg transition flex items-center gap-1.5 ${statusFilter === 'pending'
                  ? 'bg-white text-amber-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>Pending Review</span>
            </button>
            <button
              onClick={() => setStatusFilter('verified')}
              className={`px-3.5 py-2 rounded-lg transition flex items-center gap-1.5 ${statusFilter === 'verified'
                  ? 'bg-white text-emerald-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Verified</span>
            </button>
            <button
              onClick={() => setStatusFilter('rejected')}
              className={`px-3.5 py-2 rounded-lg transition flex items-center gap-1.5 ${statusFilter === 'rejected'
                  ? 'bg-white text-rose-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              <XCircle className="w-3.5 h-3.5 text-rose-600" />
              <span>Rejected</span>
            </button>
          </div>

          {/* Search & Sort */}
          <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2 flex-1 lg:justify-end">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search companies by name or industry..."
                aria-label="Search companies"
                className="w-full pl-10 pr-8 py-2 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Clear company search"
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
                aria-label="Sort companies"
                className="px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white text-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
              >
                <option value="newest">Sort: Newest Submitted</option>
                <option value="oldest">Sort: Oldest Submitted</option>
                <option value="name_asc">Sort: Name (A-Z)</option>
                <option value="name_desc">Sort: Name (Z-A)</option>
              </select>
            </div>
          </form>
        </div>

        <ActiveFilterBar
          total={pagination.total}
          showingCount={companies.length}
          itemLabel="companies"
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
          <button onClick={() => fetchCompanies(1)} className="font-semibold underline hover:text-rose-900">
            Retry
          </button>
        </div>
      )}

      {/* 3. Companies Table & Mobile Cards */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-20 text-center text-slate-500">
            <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-2" />
            <p className="text-xs font-medium">Loading corporate partner records...</p>
          </div>
        ) : companies.length === 0 ? (
          <div className="py-20 text-center text-slate-400">
            <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400 mb-3">
              <Building2 className="w-7 h-7" />
            </div>
            <p className="text-sm font-bold text-slate-800">No Corporate Partners Found</p>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              No organizations match the selected verification criteria or search term.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/80">
                  <tr>
                    <th className="px-6 py-3.5">Company Partner</th>
                    <th className="px-4 py-3.5">Industry & Location</th>
                    <th className="px-4 py-3.5">Recruiter Contact</th>
                    <th className="px-4 py-3.5">Verification Status</th>
                    <th className="px-6 py-3.5 text-right">Verification Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {companies.map((company) => {
                    const recruiter = company.recruiter || {};
                    const rp = recruiter.recruiterProfile || {};
                    const initials = getInitials(company.companyName);
                    const safeWebsite = getSafeWebsiteUrl(company.website);
                    return (
                      <tr key={company._id} className="hover:bg-slate-50/60 transition">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#142B4A] font-extrabold flex items-center justify-center text-xs flex-shrink-0 border border-slate-200/60">
                              {initials}
                            </div>
                            <div>
                              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                <span>{company.companyName}</span>
                                {safeWebsite && (
                                  <a
                                    href={safeWebsite}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`Open ${company.companyName} website`}
                                    className="text-slate-400 hover:text-blue-600 transition"
                                    title="Open website"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 line-clamp-1 max-w-xs mt-0.5">
                                {company.description || 'Corporate profile pending description.'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-slate-700">
                          <div className="font-semibold text-slate-900">{company.industry || 'Unspecified'}</div>
                          <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3 text-slate-400" />
                            <span>{company.location || 'Location Not Set'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="font-semibold text-slate-800">{recruiter.email || 'N/A'}</div>
                          <div className="text-[11px] text-slate-400">{rp.designation || 'Hiring Lead'}</div>
                        </td>
                        <td className="px-4 py-4">
                          {getStatusBadge(company.verificationStatus)}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => setSelectedCompany(company)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-lg border border-slate-200 text-xs font-semibold transition"
                            >
                              <Eye className="w-3.5 h-3.5 text-slate-500" />
                              <span>Inspect</span>
                            </button>

                            {company.verificationStatus !== 'verified' && (
                              <button
                                onClick={() => setActionTarget({ company, action: 'verify' })}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg border border-emerald-200 text-xs font-semibold transition"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Approve</span>
                              </button>
                            )}

                            {company.verificationStatus !== 'rejected' && (
                              <button
                                onClick={() => {
                                  setActionTarget({ company, action: 'reject' });
                                  setRejectionReason('');
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg border border-rose-200 text-xs font-semibold transition"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            )}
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
              {companies.map((company) => {
                const recruiter = company.recruiter || {};
                const rp = recruiter.recruiterProfile || {};
                const initials = getInitials(company.companyName);
                const safeWebsite = getSafeWebsiteUrl(company.website);
                return (
                  <div key={company._id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#142B4A] font-extrabold flex items-center justify-center text-xs flex-shrink-0 border border-slate-200">
                          {initials}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                            <span>{company.companyName}</span>
                            {safeWebsite && (
                              <a
                                href={safeWebsite}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Open ${company.companyName} website`}
                                title="Open website"
                                className="text-slate-400 hover:text-blue-600 transition"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400">
                            {company.industry || 'General Industry'} • {company.location || 'Location Not Set'}
                          </p>
                        </div>
                      </div>
                      <div>
                        {getStatusBadge(company.verificationStatus)}
                      </div>
                    </div>

                    <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 text-xs">
                      <span className="text-[10px] text-slate-400 uppercase font-semibold block">Hiring Lead</span>
                      <span className="font-semibold text-slate-800 block mt-0.5">
                        {recruiter.email || 'N/A'} {rp.designation ? `(${rp.designation})` : ''}
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        onClick={() => setSelectedCompany(company)}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl border border-slate-200 text-xs font-semibold transition"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-500" />
                        <span>Inspect</span>
                      </button>

                      {company.verificationStatus !== 'verified' && (
                        <button
                          onClick={() => setActionTarget({ company, action: 'verify' })}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl border border-emerald-200 text-xs font-semibold transition"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                      )}

                      {company.verificationStatus !== 'rejected' && (
                        <button
                          onClick={() => {
                            setActionTarget({ company, action: 'reject' });
                            setRejectionReason('');
                          }}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-xl border border-rose-200 text-xs font-semibold transition"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Pagination Bar */}
        {pagination.totalPages > 1 && (
          <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 bg-slate-50/50">
            <div>
              Showing Page <span className="font-bold text-[#142B4A]">{pagination.page}</span> of{' '}
              <span className="font-bold text-[#142B4A]">{pagination.totalPages}</span> ({pagination.total} registered)
            </div>
            <div className="flex items-center gap-1.5">
              <button
                disabled={pagination.page <= 1}
                onClick={() => fetchCompanies(pagination.page - 1)}
                className="p-2 rounded-lg border border-slate-200 hover:bg-white disabled:opacity-40 transition text-slate-700"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => fetchCompanies(pagination.page + 1)}
                className="p-2 rounded-lg border border-slate-200 hover:bg-white disabled:opacity-40 transition text-slate-700"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. Company Details Inspect Modal */}
      {selectedCompany && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Company profile details"
        >
          <div className="bg-white rounded-2xl max-w-xl w-full border border-slate-200 shadow-2xl p-6 space-y-5 text-xs">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#142B4A] font-extrabold flex items-center justify-center text-sm border border-slate-200">
                  {getInitials(selectedCompany.companyName)}
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#142B4A]">{selectedCompany.companyName}</h3>
                  <p className="text-slate-400 font-medium">{selectedCompany.industry || 'Corporate Partner'}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCompany(null)}
                aria-label="Close modal"
                className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200/60">
                <span className="font-bold text-slate-700">Verification Status</span>
                <div>{getStatusBadge(selectedCompany.verificationStatus)}</div>
              </div>

              {selectedCompany.rejectionReason && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-800">
                  <span className="font-bold block text-[11px] mb-1">TPO Rejection Feedback:</span>
                  <p className="leading-relaxed">{selectedCompany.rejectionReason}</p>
                </div>
              )}

              <div>
                <span className="font-bold text-slate-800 block mb-1">Company Description</span>
                <p className="text-slate-600 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-200/60">
                  {selectedCompany.description || 'No corporate description provided.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">Headquarters</span>
                  <span className="font-bold text-slate-800 mt-0.5 block">{selectedCompany.location || 'Not Specified'}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/60">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold block">Corporate Website</span>
                  <span className="font-bold text-slate-800 mt-0.5 block truncate">
                    {(() => {
                      const safeSelectedWebsite = getSafeWebsiteUrl(selectedCompany.website);
                      if (safeSelectedWebsite) {
                        return (
                          <a
                            href={safeSelectedWebsite}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-blue-600 hover:underline max-w-full"
                          >
                            <span className="truncate">{safeSelectedWebsite}</span>
                            <ExternalLink className="w-3 h-3 flex-shrink-0" />
                          </a>
                        );
                      }
                      return selectedCompany.website?.trim() || 'Not Specified';
                    })()}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <span className="font-bold text-[#142B4A] block mb-2">Recruiter Point of Contact</span>
                <div className="p-3 bg-slate-50/80 rounded-xl border border-slate-200/60 space-y-1.5 text-slate-600">
                  <p><strong>Email Address:</strong> {selectedCompany.recruiter?.email}</p>
                  <p><strong>Official Designation:</strong> {selectedCompany.recruiter?.recruiterProfile?.designation || 'Campus Lead'}</p>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => setSelectedCompany(null)}
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-xl transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Verification Action Modal (Approve / Reject) */}
      {actionTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Company verification decision"
        >
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center gap-3">
              <div className={`p-3 rounded-xl ${actionTarget.action === 'verify' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                {actionTarget.action === 'verify' ? <ShieldCheck className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {actionTarget.action === 'verify' ? 'Approve Corporate Partnership' : 'Reject Partner Registration'}
                </h3>
                <p className="text-slate-500 mt-0.5">{actionTarget.company.companyName}</p>
              </div>
            </div>

            {actionError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700">
                {actionError}
              </div>
            )}

            {actionTarget.action === 'verify' ? (
              <p className="text-slate-600 leading-relaxed">
                Approving this company will verify their corporate partnership status and permit the recruiter to schedule campus placement drives.
              </p>
            ) : (
              <div className="space-y-2">
                <label className="block font-semibold text-slate-700">
                  Specific Rejection Reason <span className="text-rose-600">*</span>
                </label>
                <textarea
                  rows="3"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Explain why this corporate registration does not meet college placement criteria..."
                  className="w-full p-2.5 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 transition"
                />
                <p className="text-[11px] text-slate-400">
                  This explanation will be recorded and displayed to the recruiter.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setActionTarget(null)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition"
              >
                Cancel
              </button>
              <button
                onClick={handleProcessVerification}
                disabled={isProcessing}
                className={`px-4 py-2.5 text-white font-semibold rounded-xl transition flex items-center gap-1.5 ${actionTarget.action === 'verify'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                  }`}
              >
                {isProcessing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{actionTarget.action === 'verify' ? 'Confirm Approval' : 'Confirm Rejection'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Companies;
