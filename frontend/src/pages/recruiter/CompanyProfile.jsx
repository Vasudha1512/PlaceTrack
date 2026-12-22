import React, { useState, useEffect } from 'react';
import useAuth from '../../hooks/useAuth';
import companyService from '../../services/company.service';
import { 
  Building2, 
  Globe, 
  MapPin, 
  Briefcase, 
  FileText, 
  Image as ImageIcon, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  Save, 
  Loader2, 
  ShieldCheck, 
  RefreshCw,
  ExternalLink,
  Info,
  RotateCcw,
  Mail,
  UserCheck
} from 'lucide-react';

const CompanyProfile = () => {
  const { user } = useAuth();
  const [company, setCompany] = useState(null);
  const [isExisting, setIsExisting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Form State
  const initialForm = {
    companyName: '',
    website: '',
    industry: '',
    location: '',
    description: '',
    logo: ''
  };
  const [formData, setFormData] = useState(initialForm);
  const [savedData, setSavedData] = useState(initialForm);

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [validationErrors, setValidationErrors] = useState({});

  const fetchCompanyProfile = async () => {
    setIsLoading(true);
    setSaveError('');
    try {
      const res = await companyService.getMyCompany();
      if (res?.success && res.data) {
        const c = res.data;
        setCompany(c);
        setIsExisting(true);
        const data = {
          companyName: c.companyName || '',
          website: c.website || '',
          industry: c.industry || '',
          location: c.location || '',
          description: c.description || '',
          logo: c.logo || ''
        };
        setFormData(data);
        setSavedData(data);
      } else {
        // Pre-fill from recruiter profile registered during signup
        setIsExisting(false);
        const rp = user?.recruiterProfile || {};
        const data = {
          ...initialForm,
          companyName: rp.companyName || '',
          website: rp.companyWebsite || ''
        };
        setFormData(data);
        setSavedData(data);
      }
    } catch (err) {
      console.error('Failed to load company profile:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanyProfile();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setSaveSuccess(false);
    setSaveError('');
    if (validationErrors[name]) {
      setValidationErrors(prev => ({ ...prev, [name]: null }));
    }
  };

  const handleReset = () => {
    setFormData(savedData);
    setValidationErrors({});
    setSaveError('');
  };

  const validate = () => {
    const errors = {};

    if (!formData.companyName || !formData.companyName.trim()) {
      errors.companyName = 'Company name is required.';
    }

    if (formData.website && formData.website.trim()) {
      try {
        const parsed = new URL(formData.website.trim());
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          errors.website = 'Website must start with http:// or https://';
        }
      } catch {
        errors.website = 'Please enter a valid website URL.';
      }
    }

    if (formData.logo && formData.logo.trim()) {
      try {
        const parsed = new URL(formData.logo.trim());
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          errors.logo = 'Logo URL must start with http:// or https://';
        }
      } catch {
        errors.logo = 'Please enter a valid image URL.';
      }
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaveSuccess(false);
    setSaveError('');

    if (!validate()) return;

    setIsSaving(true);
    try {
      const payload = {
        companyName: formData.companyName.trim(),
        website: formData.website.trim(),
        industry: formData.industry.trim(),
        location: formData.location.trim(),
        description: formData.description.trim(),
        logo: formData.logo.trim()
      };

      let res;
      if (isExisting && company?._id) {
        res = await companyService.updateCompany(company._id, payload);
      } else {
        res = await companyService.createCompany(payload);
      }

      if (res?.success && res.data) {
        setCompany(res.data);
        setIsExisting(true);
        const updated = {
          companyName: res.data.companyName || '',
          website: res.data.website || '',
          industry: res.data.industry || '',
          location: res.data.location || '',
          description: res.data.description || '',
          logo: res.data.logo || ''
        };
        setFormData(updated);
        setSavedData(updated);
        setSaveSuccess(true);
        // Notify parent layout and portal components of updated company
        window.dispatchEvent(new CustomEvent('company-profile-updated', { detail: res.data }));
        setTimeout(() => setSaveSuccess(false), 5000);
      } else {
        throw new Error(res.message || 'Failed to save company profile.');
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to save company profile.';
      setSaveError(msg);
    } finally {
      setIsSaving(false);
    }
  };

  // The Company document is the single source of truth for company verification.
  // When no Company document exists, the status is strictly 'not_submitted'.
  const verificationStatus = (isExisting && company) ? (company.verificationStatus || 'pending') : 'not_submitted';

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto py-20 flex flex-col items-center justify-center text-slate-500">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600 mb-3" />
        <p className="text-xs font-medium">Loading organization credentials...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* 1. Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-[#142B4A] text-white font-extrabold text-xl flex items-center justify-center shadow-xs flex-shrink-0">
            {formData.logo ? (
              <img
                src={formData.logo}
                alt="Logo"
                className="w-full h-full object-contain rounded-xl p-1 bg-white"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            ) : formData.companyName ? (
              formData.companyName[0].toUpperCase()
            ) : (
              'C'
            )}
          </div>
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <span className="px-2 py-0.5 bg-[#142B4A] text-white rounded text-[10px] font-bold uppercase tracking-wider">
                Company Profile
              </span>
              <span className="text-xs text-slate-400">•</span>
              <span className="text-xs text-slate-500 font-medium">
                {isExisting ? 'Registered Partner' : 'New Setup'}
              </span>
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              {formData.companyName || 'Corporate Partner Profile'}
            </h1>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              Corporate Account: {user?.email}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchCompanyProfile}
            disabled={isLoading || isSaving}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition disabled:opacity-50"
            title="Reload from server"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Reload</span>
          </button>
        </div>
      </div>

      {/* 2. Feedback Banners */}
      {saveSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3 text-emerald-800 text-xs shadow-2xs">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          <div>
            <p className="font-bold">Company profile saved successfully!</p>
            <p className="text-emerald-700 mt-0.5">
              {isExisting 
                ? 'Your organization details have been updated in the campus placement registry.'
                : 'Company registered. Profile is queued for TPO verification.'}
            </p>
          </div>
        </div>
      )}

      {saveError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-3 text-rose-800 text-xs shadow-2xs">
          <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
          <div>
            <p className="font-bold">Error saving company profile</p>
            <p className="text-rose-700 mt-0.5">{saveError}</p>
          </div>
        </div>
      )}

      {/* 3. Company Verification Status Card */}
      {verificationStatus === 'not_submitted' ? (
        <div className="p-5 rounded-xl border border-amber-200 bg-amber-50/70 text-xs text-amber-950 leading-relaxed">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="space-y-1.5 flex-1">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-bold text-sm">
                  Organization Profile: Setup Required
                </span>
                <span className="inline-flex items-center gap-1 font-bold px-2.5 py-0.5 rounded-full text-[11px] uppercase border bg-amber-100 text-amber-800 border-amber-300">
                  Not Submitted
                </span>
              </div>
              <p className="text-slate-700">
                Please complete your company profile details below and save to submit your organization for Training & Placement Office (TPO) review and verification. Once submitted, your profile will be queued for institutional approval.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className={`p-5 rounded-xl border text-xs leading-relaxed ${
          verificationStatus === 'verified'
            ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
            : verificationStatus === 'rejected'
              ? 'bg-rose-50/70 border-rose-200 text-rose-950'
              : 'bg-amber-50/70 border-amber-200 text-amber-950'
        }`}>
          <div className="flex items-start gap-3">
            {verificationStatus === 'verified' ? (
              <ShieldCheck className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
            ) : verificationStatus === 'rejected' ? (
              <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0 mt-0.5" />
            ) : (
              <Clock className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            )}

            <div className="space-y-1.5 flex-1">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-bold text-sm">
                  {verificationStatus === 'verified'
                    ? 'Official Institutional Verification: Approved'
                    : verificationStatus === 'rejected'
                      ? 'Official Institutional Verification: Rejected'
                      : 'Official Institutional Verification: Pending Review'}
                </span>
                <span className={`inline-flex items-center gap-1 font-bold px-2.5 py-0.5 rounded-full text-[11px] uppercase border ${
                  verificationStatus === 'verified'
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                    : verificationStatus === 'rejected'
                      ? 'bg-rose-100 text-rose-800 border-rose-300'
                      : 'bg-amber-100 text-amber-800 border-amber-300'
                }`}>
                  {verificationStatus === 'verified' ? 'Verified' : verificationStatus === 'rejected' ? 'Rejected' : 'Pending Review'}
                </span>
              </div>

              <p className="text-slate-700">
                {verificationStatus === 'verified'
                  ? 'Your organization has been officially verified by the Training & Placement Office. You are authorized to create placement drives and receive campus applications.'
                  : verificationStatus === 'rejected'
                    ? 'Your company profile was reviewed by the TPO and rejected. Drive publication is disabled. Please review the reason below or contact the placement cell.'
                    : 'Company verification is managed strictly by the TPO / Admin Office. Once your profile is reviewed and approved, you can publish campus placement drives.'}
              </p>

              {/* Rejection Reason Alert if applicable */}
              {verificationStatus === 'rejected' && company?.rejectionReason && (
                <div className="mt-2 p-3 bg-white/80 rounded-lg border border-rose-200 text-rose-900 font-medium">
                  <span className="font-bold block text-[11px] uppercase tracking-wider text-rose-700 mb-0.5">
                    TPO Rejection Remarks:
                  </span>
                  "{company.rejectionReason}"
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. Form Container */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section A: Company Identity and Basic Information */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-600" />
              <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Company Identity & Basic Information
              </h2>
            </div>
            <span className="text-[11px] text-slate-400 font-medium">Required fields marked with *</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Official Company Name <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  name="companyName"
                  value={formData.companyName}
                  onChange={handleChange}
                  placeholder="e.g. Acme Technologies Inc."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                />
              </div>
              {validationErrors.companyName && (
                <p className="text-[11px] text-rose-600 mt-1">{validationErrors.companyName}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Brand Logo URL
              </label>
              <div className="relative">
                <ImageIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="url"
                  name="logo"
                  value={formData.logo}
                  onChange={handleChange}
                  placeholder="https://example.com/logo.png"
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                />
              </div>
              {validationErrors.logo && (
                <p className="text-[11px] text-rose-600 mt-1">{validationErrors.logo}</p>
              )}
            </div>
          </div>
        </div>

        {/* Section B: Industry and Company Description */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="pb-3 border-b border-slate-100 flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-blue-600" />
            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Industry & Company Description
            </h2>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Industry Domain
              </label>
              <div className="relative">
                <Briefcase className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  name="industry"
                  value={formData.industry}
                  onChange={handleChange}
                  placeholder="e.g. Information Technology, Financial Services, Automotive"
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Company Overview & Culture
              </label>
              <textarea
                name="description"
                rows="4"
                value={formData.description}
                onChange={handleChange}
                placeholder="Briefly describe your company, technology stack, mission, and work culture..."
                className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
              />
            </div>
          </div>
        </div>

        {/* Section C: Website & Contact Details (Distinguishing Editable vs Read-Only) */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-blue-600" />
              <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Website & Contact Details
              </h2>
            </div>
            <span className="text-[11px] text-slate-400 font-medium">Editable and Read-Only Info</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Official Company Website
              </label>
              <div className="relative">
                <Globe className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="url"
                  name="website"
                  value={formData.website}
                  onChange={handleChange}
                  placeholder="https://www.example.com"
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                />
              </div>
              {validationErrors.website && (
                <p className="text-[11px] text-rose-600 mt-1">{validationErrors.website}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Corporate Headquarters / Location
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  name="location"
                  value={formData.location}
                  onChange={handleChange}
                  placeholder="e.g. Bengaluru, India / San Jose, CA"
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                />
              </div>
            </div>

            {/* Read-Only Account Contact Email */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Recruiter Contact Email
                </label>
                <span className="text-[10px] uppercase font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                  Read-Only
                </span>
              </div>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  readOnly
                  disabled
                  value={user?.email || ''}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-100 border border-slate-200 rounded-lg text-slate-500 cursor-not-allowed select-none"
                />
              </div>
            </div>

            {/* Read-Only Recruiter Designation */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Registered Designation
                </label>
                <span className="text-[10px] uppercase font-bold text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                  Read-Only
                </span>
              </div>
              <div className="relative">
                <UserCheck className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  readOnly
                  disabled
                  value={user?.recruiterProfile?.designation || 'Corporate Recruiter'}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-100 border border-slate-200 rounded-lg text-slate-500 cursor-not-allowed select-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* 5. Form Actions: Reset & Save */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={handleReset}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-600 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Changes</span>
          </button>

          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving Profile...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{isExisting ? 'Update Company Details' : 'Register Company Profile'}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CompanyProfile;
