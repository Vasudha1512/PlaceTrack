import React, { useState, useEffect, useCallback } from 'react';
import adminService from '../../services/admin.service';
import {
  BarChart3,
  Download,
  Building2,
  GraduationCap,
  Briefcase,
  Calendar,
  AlertCircle,
  Loader2,
  TrendingUp,
  Award,
  Users,
  CheckCircle2,
  FileSpreadsheet,
  ChevronRight,
  RefreshCw
} from 'lucide-react';

const Reports = () => {
  const [reportData, setReportData] = useState(null);
  const [activeTab, setActiveTab] = useState('departments');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.getReportsAnalytics();
      if (res?.success && res.data) {
        setReportData(res.data);
      } else {
        throw new Error(res?.message || 'Failed to fetch analytical reports.');
      }
    } catch (err) {
      console.error('Error loading reports:', err);
      setError(err.response?.data?.message || err.message || 'Error fetching analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const departmentReport = reportData?.departmentReport || [];
  const companyReport = reportData?.companyReport || [];
  const driveReport = reportData?.driveReport || [];
  const graduationYearReport = reportData?.graduationYearReport || [];

  // Helper to trigger safe client-side CSV download with formula injection protection (CWE-1236)
  const downloadCSV = (headers, rows, filename) => {
    const escapeCSV = (val) => {
      if (val === null || val === undefined) return '""';
      let str = String(val);
      // Neutralize spreadsheet formula injection (CWE-1236)
      // Characters =, +, -, @, \t, \r are prepended with an apostrophe to force text evaluation
      if (/^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`;
      }
      return `"${str.replace(/"/g, '""')}"`;
    };

    const csvContent = [
      headers.map(escapeCSV).join(','),
      ...rows.map(row => row.map(escapeCSV).join(','))
    ].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportDepartmentCSV = () => {
    const headers = ['Department', 'Registered Students', 'Placed Students', 'Placement Rate (%)'];
    const rows = departmentReport.map(d => [
      d.department,
      d.totalStudents,
      d.placedStudents,
      `${d.placementRate}%`
    ]);
    downloadCSV(headers, rows, 'department_placement_report');
  };

  const exportCompanyCSV = () => {
    const headers = ['Company Name', 'Industry', 'Location', 'Verification Status', 'Drives Scheduled', 'Total Applications', 'Offers Extended'];
    const rows = companyReport.map(c => [
      c.companyName,
      c.industry,
      c.location,
      c.verificationStatus,
      c.totalDrives,
      c.totalApplications,
      c.selectedCandidates
    ]);
    downloadCSV(headers, rows, 'company_recruitment_report');
  };

  const exportDriveCSV = () => {
    const headers = ['Job Title', 'Company Name', 'Status', 'Package (CTC)', 'Location', 'Total Applications', 'Shortlisted Candidates', 'Selected Candidates'];
    const rows = driveReport.map(d => [
      d.jobTitle,
      d.companyName,
      d.status,
      d.package,
      d.jobLocation,
      d.totalApplications,
      d.shortlistedCount,
      d.selectedCount
    ]);
    downloadCSV(headers, rows, 'drive_performance_report');
  };

  const exportYearCSV = () => {
    const headers = ['Graduation Batch Year', 'Registered Students', 'Placed Students', 'Placement Rate (%)'];
    const rows = graduationYearReport.map(y => [
      y.graduationYear,
      y.totalStudents,
      y.placedStudents,
      `${y.placementRate}%`
    ]);
    downloadCSV(headers, rows, 'batch_year_placement_report');
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 bg-[#142B4A] text-white rounded-md text-[11px] font-bold uppercase tracking-wider">
              TPO Analytics & Reporting
            </span>
            <span className="text-xs text-slate-300">•</span>
            <span className="text-xs text-slate-600 font-medium">Institution Placement Intelligence</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#142B4A] tracking-tight">
            Placement Analytics & Reports
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Audit institutional placement outcomes, corporate partner engagement, and department recruitment trends.
          </p>
        </div>

        {/* Refresh & Export Buttons for Active Tab */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchReports}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-semibold transition disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          {activeTab === 'departments' && (
            <button
              onClick={exportDepartmentCSV}
              disabled={loading || departmentReport.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#142B4A] hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Department CSV</span>
            </button>
          )}
          {activeTab === 'companies' && (
            <button
              onClick={exportCompanyCSV}
              disabled={loading || companyReport.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#142B4A] hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Companies CSV</span>
            </button>
          )}
          {activeTab === 'drives' && (
            <button
              onClick={exportDriveCSV}
              disabled={loading || driveReport.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#142B4A] hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Drives CSV</span>
            </button>
          )}
          {activeTab === 'years' && (
            <button
              onClick={exportYearCSV}
              disabled={loading || graduationYearReport.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#142B4A] hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Batch CSV</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between text-rose-800 text-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchReports}
            className="font-semibold underline hover:text-rose-900 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* 2. Navigation Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-100/80 rounded-2xl text-xs font-semibold overflow-x-auto border border-slate-200/50">
        <button
          onClick={() => setActiveTab('departments')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition ${
            activeTab === 'departments'
              ? 'bg-white text-[#142B4A] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <GraduationCap className="w-4 h-4 text-blue-600" />
          <span>Department Performance</span>
        </button>
        <button
          onClick={() => setActiveTab('companies')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition ${
            activeTab === 'companies'
              ? 'bg-white text-[#142B4A] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Building2 className="w-4 h-4 text-teal-600" />
          <span>Corporate Engagement</span>
        </button>
        <button
          onClick={() => setActiveTab('drives')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition ${
            activeTab === 'drives'
              ? 'bg-white text-[#142B4A] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Briefcase className="w-4 h-4 text-amber-600" />
          <span>Drive Performance</span>
        </button>
        <button
          onClick={() => setActiveTab('years')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition ${
            activeTab === 'years'
              ? 'bg-white text-[#142B4A] shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Calendar className="w-4 h-4 text-blue-600" />
          <span>Graduation Batches</span>
        </button>
      </div>

      {/* 3. Tab Contents */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-20 text-center text-slate-500 shadow-xs">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-2" />
          <p className="text-xs font-medium">Computing institutional analytical reports...</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {/* TAB 1: Department Performance */}
          {activeTab === 'departments' && (
            <>
              {/* Desktop View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/80">
                    <tr>
                      <th className="px-6 py-3.5">Engineering Department</th>
                      <th className="px-4 py-3.5">Total Enrolled</th>
                      <th className="px-4 py-3.5">Placed Students</th>
                      <th className="px-4 py-3.5">Placement Rate</th>
                      <th className="px-6 py-3.5">Outcome Meter</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {departmentReport.map((dept) => (
                      <tr key={dept.department} className="hover:bg-slate-50/60 transition">
                        <td className="px-6 py-4 font-bold text-slate-900">{dept.department}</td>
                        <td className="px-4 py-4">{dept.totalStudents} students</td>
                        <td className="px-4 py-4 font-bold text-emerald-600">{dept.placedStudents} placed</td>
                        <td className="px-4 py-4 font-extrabold text-[#142B4A]">{dept.placementRate}%</td>
                        <td className="px-6 py-4 w-56">
                          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-600 rounded-full"
                              style={{ width: `${Math.min(100, Math.max(0, dept.placementRate))}%` }}
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile View */}
              <div className="block md:hidden divide-y divide-slate-100">
                {departmentReport.map((dept) => (
                  <div key={dept.department} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-bold text-slate-900 text-sm">{dept.department}</h4>
                      <span className="font-extrabold text-[#142B4A] text-sm">{dept.placementRate}%</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{dept.totalStudents} Enrolled</span>
                      <span className="font-semibold text-emerald-600">{dept.placedStudents} Placed</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full"
                        style={{ width: `${Math.min(100, Math.max(0, dept.placementRate))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* TAB 2: Corporate Partners Engagement */}
          {activeTab === 'companies' && (
            <>
              {/* Desktop View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/80">
                    <tr>
                      <th className="px-6 py-3.5">Company Partner</th>
                      <th className="px-4 py-3.5">Industry & Location</th>
                      <th className="px-4 py-3.5">Verification</th>
                      <th className="px-4 py-3.5">Drives Hosted</th>
                      <th className="px-4 py-3.5">Applications</th>
                      <th className="px-6 py-3.5">Offers Released</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {companyReport.map((company) => (
                      <tr key={company.companyId} className="hover:bg-slate-50/60 transition">
                        <td className="px-6 py-4 font-bold text-slate-900">{company.companyName}</td>
                        <td className="px-4 py-4 text-slate-600">
                          {company.industry} • {company.location}
                        </td>
                        <td className="px-4 py-4 capitalize">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            company.verificationStatus === 'verified' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                            company.verificationStatus === 'rejected' ? 'bg-rose-50 text-rose-700 border border-rose-200' :
                            'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                            {company.verificationStatus}
                          </span>
                        </td>
                        <td className="px-4 py-4 font-bold text-slate-800">{company.totalDrives} drives</td>
                        <td className="px-4 py-4">{company.totalApplications} apps</td>
                        <td className="px-6 py-4 font-bold text-emerald-600">{company.selectedCandidates} offers</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile View */}
              <div className="block md:hidden divide-y divide-slate-100">
                {companyReport.map((company) => (
                  <div key={company.companyId} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-bold text-slate-900 text-sm">{company.companyName}</h4>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        company.verificationStatus === 'verified' ? 'bg-emerald-50 text-emerald-700' :
                        company.verificationStatus === 'rejected' ? 'bg-rose-50 text-rose-700' :
                        'bg-amber-50 text-amber-700'
                      }`}>
                        {company.verificationStatus}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {company.industry} • {company.location}
                    </p>
                    <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                      <div className="p-2 bg-slate-50 rounded-lg text-center">
                        <span className="text-[10px] text-slate-400 block font-semibold uppercase">Drives</span>
                        <span className="font-bold text-slate-800">{company.totalDrives}</span>
                      </div>
                      <div className="p-2 bg-slate-50 rounded-lg text-center">
                        <span className="text-[10px] text-slate-400 block font-semibold uppercase">Apps</span>
                        <span className="font-bold text-slate-800">{company.totalApplications}</span>
                      </div>
                      <div className="p-2 bg-slate-50 rounded-lg text-center">
                        <span className="text-[10px] text-slate-400 block font-semibold uppercase">Offers</span>
                        <span className="font-bold text-emerald-600">{company.selectedCandidates}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* TAB 3: Placement Drives Performance */}
          {activeTab === 'drives' && (
            <>
              {/* Desktop View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/80">
                    <tr>
                      <th className="px-6 py-3.5">Drive Role & Company</th>
                      <th className="px-4 py-3.5">Package / Location</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5">Applications</th>
                      <th className="px-4 py-3.5">Shortlisted</th>
                      <th className="px-6 py-3.5">Offers Extended</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {driveReport.map((drive) => (
                      <tr key={drive.driveId} className="hover:bg-slate-50/60 transition">
                        <td className="px-6 py-4">
                          <div className="font-bold text-slate-900">{drive.jobTitle}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{drive.companyName}</div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="font-bold text-slate-800">{drive.package}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{drive.jobLocation}</div>
                        </td>
                        <td className="px-4 py-4 capitalize">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            drive.status === 'active' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                            drive.status === 'draft' ? 'bg-slate-100 text-slate-600 border border-slate-200' :
                            'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                            {drive.status}
                          </span>
                        </td>
                        <td className="px-4 py-4">{drive.totalApplications} submissions</td>
                        <td className="px-4 py-4 font-bold text-amber-600">{drive.shortlistedCount} candidates</td>
                        <td className="px-6 py-4 font-bold text-emerald-600">{drive.selectedCount} offers</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile View */}
              <div className="block md:hidden divide-y divide-slate-100">
                {driveReport.map((drive) => (
                  <div key={drive.driveId} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">{drive.jobTitle}</h4>
                        <p className="text-[11px] text-slate-400">{drive.companyName}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        drive.status === 'active' ? 'bg-emerald-50 text-emerald-700' :
                        drive.status === 'draft' ? 'bg-slate-100 text-slate-600' :
                        'bg-amber-50 text-amber-700'
                      }`}>
                        {drive.status}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                      <div className="p-2 bg-slate-50 rounded-lg text-center">
                        <span className="text-[10px] text-slate-400 block font-semibold uppercase">Applied</span>
                        <span className="font-bold text-slate-800">{drive.totalApplications}</span>
                      </div>
                      <div className="p-2 bg-slate-50 rounded-lg text-center">
                        <span className="text-[10px] text-slate-400 block font-semibold uppercase">Shortlist</span>
                        <span className="font-bold text-amber-600">{drive.shortlistedCount}</span>
                      </div>
                      <div className="p-2 bg-slate-50 rounded-lg text-center">
                        <span className="text-[10px] text-slate-400 block font-semibold uppercase">Offers</span>
                        <span className="font-bold text-emerald-600">{drive.selectedCount}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* TAB 4: Graduation Batch Years */}
          {activeTab === 'years' && (
            <>
              {/* Desktop View */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200/80">
                    <tr>
                      <th className="px-6 py-3.5">Graduation Batch Year</th>
                      <th className="px-4 py-3.5">Registered Candidates</th>
                      <th className="px-4 py-3.5">Placed Candidates</th>
                      <th className="px-4 py-3.5">Placement Rate</th>
                      <th className="px-6 py-3.5">Progress</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {graduationYearReport.map((year) => (
                      <tr key={year.graduationYear} className="hover:bg-slate-50/60 transition">
                        <td className="px-6 py-4 font-bold text-slate-900">Class of {year.graduationYear}</td>
                        <td className="px-4 py-4">{year.totalStudents} students</td>
                        <td className="px-4 py-4 font-bold text-emerald-600">{year.placedStudents} placed</td>
                        <td className="px-4 py-4 font-extrabold text-[#142B4A]">{year.placementRate}%</td>
                        <td className="px-6 py-4 w-56">
                          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-teal-600 rounded-full"
                              style={{ width: `${Math.min(100, Math.max(0, year.placementRate))}%` }}
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile View */}
              <div className="block md:hidden divide-y divide-slate-100">
                {graduationYearReport.map((year) => (
                  <div key={year.graduationYear} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-bold text-slate-900 text-sm">Class of {year.graduationYear}</h4>
                      <span className="font-extrabold text-[#142B4A] text-sm">{year.placementRate}%</span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{year.totalStudents} Registered</span>
                      <span className="font-semibold text-emerald-600">{year.placedStudents} Placed</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-teal-600 rounded-full"
                        style={{ width: `${Math.min(100, Math.max(0, year.placementRate))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default Reports;
