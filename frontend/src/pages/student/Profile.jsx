import React, { useState, useEffect } from 'react';
import useAuth from '../../hooks/useAuth';
import studentService from '../../services/student.service';
import { calculateProfileCompletion } from '../../utils/formatters';
import { isValidResumeInput } from '../../utils/resumeAccess';
import { 
  User as UserIcon, 
  Mail, 
  Phone, 
  BookOpen, 
  Hash, 
  Calendar, 
  Award, 
  FileText, 
  CheckCircle2, 
  AlertCircle,
  Save,
  RotateCcw,
  Loader2,
  ShieldCheck,
  RefreshCw,
  Sparkles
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

const Profile = () => {
  const { user, updateUser } = useAuth();
  
  const [formData, setFormData] = useState({
    fullName: '',
    rollNumber: '',
    department: 'Computer Science & Engineering',
    graduationYear: new Date().getFullYear(),
    CGPA: '',
    backlogs: 0,
    skills: '',
    resumeUrl: '',
    phoneNumber: ''
  });

  const [initialData, setInitialData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [validationErrors, setValidationErrors] = useState({});

  // 1. Fetch fresh profile from backend API
  const fetchProfile = async () => {
    setIsLoading(true);
    setSaveError('');
    try {
      const response = await studentService.getProfile();
      if (response.success && response.data) {
        const student = response.data;
        const p = student.studentProfile || {};
        const parsed = {
          fullName: p.fullName || '',
          rollNumber: p.rollNumber || '',
          department: p.department || 'Computer Science & Engineering',
          graduationYear: p.graduationYear || new Date().getFullYear(),
          CGPA: p.CGPA !== undefined ? p.CGPA : '',
          backlogs: p.backlogs !== undefined ? p.backlogs : 0,
          skills: Array.isArray(p.skills) ? p.skills.join(', ') : '',
          resumeUrl: p.resumeUrl || '',
          phoneNumber: p.phoneNumber || ''
        };
        setFormData(parsed);
        setInitialData(parsed);
        updateUser(student);
      }
    } catch (err) {
      console.error('Failed to load profile:', err);
      // Fallback to cached auth context if offline
      const p = user?.studentProfile || {};
      const parsed = {
        fullName: p.fullName || '',
        rollNumber: p.rollNumber || '',
        department: p.department || 'Computer Science & Engineering',
        graduationYear: p.graduationYear || new Date().getFullYear(),
        CGPA: p.CGPA !== undefined ? p.CGPA : '',
        backlogs: p.backlogs !== undefined ? p.backlogs : 0,
        skills: Array.isArray(p.skills) ? p.skills.join(', ') : '',
        resumeUrl: p.resumeUrl || '',
        phoneNumber: p.phoneNumber || ''
      };
      setFormData(parsed);
      setInitialData(parsed);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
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

  const handleCancel = () => {
    if (initialData) {
      setFormData(initialData);
    }
    setValidationErrors({});
    setSaveError('');
    setSaveSuccess(false);
  };

  const validate = () => {
    const errors = {};

    if (formData.fullName && formData.fullName.trim().length > 100) {
      errors.fullName = 'Full name cannot exceed 100 characters.';
    }

    if (formData.CGPA !== '' && formData.CGPA !== null) {
      const numCGPA = Number(formData.CGPA);
      if (isNaN(numCGPA) || numCGPA < 0 || numCGPA > 10) {
        errors.CGPA = 'CGPA must be a valid number between 0.0 and 10.0.';
      }
    }

    if (formData.backlogs !== '' && formData.backlogs !== null) {
      const numBacklogs = Number(formData.backlogs);
      if (!Number.isInteger(numBacklogs) || numBacklogs < 0) {
        errors.backlogs = 'Backlogs must be a non-negative integer.';
      }
    }

    if (formData.graduationYear) {
      const year = Number(formData.graduationYear);
      if (isNaN(year) || year < 2000 || year > 2100) {
        errors.graduationYear = 'Graduation year must be between 2000 and 2100.';
      }
    }

    if (formData.resumeUrl && formData.resumeUrl.trim()) {
      if (!isValidResumeInput(formData.resumeUrl.trim())) {
        errors.resumeUrl = 'Please provide a valid http:// or https:// URL or PlaceTrack resume path.';
      }
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaveError('');
    setSaveSuccess(false);

    if (!validate()) {
      return;
    }

    setIsSaving(true);

    try {
      const skillsArray = formData.skills
        ? formData.skills.split(',').map(s => s.trim()).filter(Boolean)
        : [];

      const payload = {
        fullName: formData.fullName.trim(),
        rollNumber: formData.rollNumber.trim(),
        department: formData.department,
        graduationYear: Number(formData.graduationYear),
        CGPA: formData.CGPA !== '' ? Number(formData.CGPA) : 0,
        backlogs: formData.backlogs !== '' ? Number(formData.backlogs) : 0,
        skills: skillsArray,
        resumeUrl: formData.resumeUrl.trim(),
        phoneNumber: formData.phoneNumber.trim()
      };

      const response = await studentService.updateProfile(payload);

      if (response.success && response.data) {
        updateUser(response.data);
        setInitialData(formData);
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 5000);
      } else {
        throw new Error(response.message || 'Failed to update profile.');
      }
    } catch (err) {
      const errMsg = err.response?.data?.message || err.message || 'Failed to update profile.';
      setSaveError(errMsg);
    } finally {
      setIsSaving(false);
    }
  };

  const currentProfileData = {
    fullName: formData.fullName,
    rollNumber: formData.rollNumber,
    department: formData.department,
    graduationYear: formData.graduationYear,
    CGPA: formData.CGPA,
    skills: formData.skills ? formData.skills.split(',').map(s => s.trim()).filter(Boolean) : [],
    resumeUrl: formData.resumeUrl,
    phoneNumber: formData.phoneNumber
  };
  const completion = calculateProfileCompletion(currentProfileData, user?.email);

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto py-20 flex flex-col items-center justify-center text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-3" />
        <p className="text-xs font-medium">Loading student profile from server...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-blue-600 text-white font-extrabold text-xl flex items-center justify-center shadow-xs flex-shrink-0">
            {formData.fullName ? formData.fullName[0].toUpperCase() : user?.email ? user.email[0].toUpperCase() : 'S'}
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{formData.fullName || 'Student Profile'}</h1>
            <p className="text-xs text-slate-500 font-mono mt-0.5">{user?.email}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Verified Student Account
              </span>
              <span className="text-xs text-slate-300">•</span>
              <span className="text-xs text-slate-500 font-medium">Batch of {formData.graduationYear || '2026'}</span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchProfile}
          disabled={isLoading || isSaving}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Reload</span>
        </button>
      </div>

      {/* Profile Readiness Bar */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Profile Completeness</span>
          </div>
          <span className="text-xs font-extrabold text-blue-600">{completion}%</span>
        </div>
        <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
          <div
            className={`h-2 rounded-full transition-all duration-500 ${
              completion >= 80 ? 'bg-emerald-500' : completion >= 50 ? 'bg-blue-600' : 'bg-amber-500'
            }`}
            style={{ width: `${completion}%` }}
          />
        </div>
      </div>

      {saveSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3 text-emerald-800 text-xs">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          <div>
            <p className="font-bold">Profile updated successfully!</p>
            <p className="text-emerald-700 mt-0.5">Your updated details are now synchronized with recruiter screening filters.</p>
          </div>
        </div>
      )}

      {saveError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-3 text-rose-800 text-xs">
          <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
          <div>
            <p className="font-bold">Error updating profile</p>
            <p className="text-rose-700 mt-0.5">{saveError}</p>
          </div>
        </div>
      )}

      {/* Profile Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Personal Details */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <UserIcon className="w-4 h-4 text-blue-600" />
            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Personal Information
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  name="fullName"
                  value={formData.fullName}
                  onChange={handleChange}
                  placeholder="e.g. Sarah Connor"
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                />
              </div>
              {validationErrors.fullName && (
                <p className="text-[11px] text-rose-600 mt-1">{validationErrors.fullName}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Phone Number
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  name="phoneNumber"
                  value={formData.phoneNumber}
                  onChange={handleChange}
                  placeholder="e.g. +91 9876543210"
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address (Account Identifier)
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  value={user?.email || ''}
                  disabled
                  title="Account email address cannot be modified"
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-100 border border-slate-200 rounded-lg text-slate-500 cursor-not-allowed font-mono"
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Managed via institutional university credentials.</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Role & Permission
              </label>
              <input
                type="text"
                value="student (Verified Candidate)"
                disabled
                className="w-full px-3 py-2 text-xs bg-slate-100 border border-slate-200 rounded-lg text-slate-500 cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Academic Credentials */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <BookOpen className="w-4 h-4 text-blue-600" />
            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Academic & Placement Credentials
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                University Roll Number <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Hash className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  name="rollNumber"
                  value={formData.rollNumber}
                  onChange={handleChange}
                  placeholder="e.g. CS2022-042"
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white font-mono transition"
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Must be unique across the institutional registry.</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Department / Program <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <BookOpen className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <select
                  name="department"
                  value={formData.department}
                  onChange={handleChange}
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition cursor-pointer"
                >
                  {STANDARD_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Graduation Year <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="number"
                  name="graduationYear"
                  value={formData.graduationYear}
                  onChange={handleChange}
                  min="2000"
                  max="2100"
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                />
              </div>
              {validationErrors.graduationYear && (
                <p className="text-[11px] text-rose-600 mt-1">{validationErrors.graduationYear}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Current CGPA (0.00 – 10.00)
              </label>
              <div className="relative">
                <Award className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="10"
                  name="CGPA"
                  value={formData.CGPA}
                  onChange={handleChange}
                  placeholder="e.g. 8.75"
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                />
              </div>
              {validationErrors.CGPA && (
                <p className="text-[11px] text-rose-600 mt-1">{validationErrors.CGPA}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Active Backlogs (0 or positive)
              </label>
              <input
                type="number"
                min="0"
                step="1"
                name="backlogs"
                value={formData.backlogs}
                onChange={handleChange}
                placeholder="0"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
              />
              {validationErrors.backlogs && (
                <p className="text-[11px] text-rose-600 mt-1">{validationErrors.backlogs}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Online Resume Document URL
              </label>
              <div className="relative">
                <FileText className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  inputMode="url"
                  name="resumeUrl"
                  value={formData.resumeUrl}
                  onChange={handleChange}
                  placeholder="https://drive.google.com/file/d/..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
                />
              </div>
              {validationErrors.resumeUrl && (
                <p className="text-[11px] text-rose-600 mt-1">{validationErrors.resumeUrl}</p>
              )}
            </div>
          </div>
        </div>

        {/* Section 3: Technical Skills */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Award className="w-4 h-4 text-blue-600" />
            <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Technical & Professional Skills
            </h2>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Skills (Comma-separated)
            </label>
            <input
              type="text"
              name="skills"
              value={formData.skills}
              onChange={handleChange}
              placeholder="e.g. React, Node.js, Python, Docker, MongoDB"
              className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition"
            />
            <p className="text-[11px] text-slate-400 mt-1.5">
              These skills are checked case-insensitively by the Eligibility Engine during placement drive screening.
            </p>

            {formData.skills && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {formData.skills.split(',').map(s => s.trim()).filter(Boolean).map((skill, idx) => (
                  <span key={idx} className="px-2.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-md text-xs font-medium">
                    {skill}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Action Controls: Cancel & Save */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={handleCancel}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Cancel</span>
          </button>

          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition cursor-pointer disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving Profile...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save Profile</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default Profile;