import React, { useState, useEffect } from 'react';
import useAuth from '../../hooks/useAuth';
import studentService from '../../services/student.service';
import {
  accessCandidateResume,
  isProtectedResumeUrl,
  isValidResumeInput
} from '../../utils/resumeAccess';
import {
  FileText,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Save,
  Loader2,
  Info,
  Link as LinkIcon,
  Globe,
  Sparkles,
  Eye,
  Download
} from 'lucide-react';

const Resume = () => {
  const { user, updateUser } = useAuth();
  const profile = user?.studentProfile || {};

  const [resumeUrl, setResumeUrl] = useState(profile.resumeUrl || '');
  const [savedResumeUrl, setSavedResumeUrl] = useState(profile.resumeUrl || '');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [resumeActionBusy, setResumeActionBusy] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  const candidateName = String(profile.fullName || user?.displayName || 'Candidate').trim();
  const fallbackDownloadFilename = `${candidateName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'Candidate'}_Resume.pdf`;

  // Fetch latest profile from backend on mount
  useEffect(() => {
    const fetchLatestProfile = async () => {
      setIsLoading(true);
      try {
        const res = await studentService.getProfile();
        if (res.success && res.data) {
          const latestUrl = res.data.studentProfile?.resumeUrl || '';
          setResumeUrl(latestUrl);
          setSavedResumeUrl(latestUrl);
          updateUser(res.data);
        }
      } catch (err) {
        console.error('Failed to load resume info:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchLatestProfile();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaveError('');
    setSaveSuccess(false);
    setSuccessMessage('');

    const trimmedUrl = resumeUrl.trim();
    if (!trimmedUrl) {
      setSaveError('Please enter a valid resume URL.');
      return;
    }

    if (!isValidResumeInput(trimmedUrl)) {
      setSaveError('Invalid resume URL. The URL must begin with http:// or https://.');
      return;
    }

    setIsSaving(true);

    try {
      const response = await studentService.updateResume(trimmedUrl);

      if (response.success) {
        setSavedResumeUrl(trimmedUrl);
        setSuccessMessage('Resume document link updated successfully!');
        setSaveSuccess(true);
        updateUser({
          studentProfile: {
            ...profile,
            resumeUrl: trimmedUrl
          }
        });
        setTimeout(() => setSaveSuccess(false), 5000);
      } else {
        throw new Error(response.message || 'Failed to update resume link.');
      }
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Failed to update resume link.';
      setSaveError(message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleGenerateResume = async () => {
    setSaveError('');
    setSaveSuccess(false);
    setSuccessMessage('');
    setIsGenerating(true);

    try {
      const response = await studentService.generateResume();
      if (response.success && response.data?.resumeUrl) {
        const generatedUrl = response.data.resumeUrl;
        setResumeUrl(generatedUrl);
        setSavedResumeUrl(generatedUrl);
        setSuccessMessage('ATS PDF resume generated from your saved profile!');
        setSaveSuccess(true);
        updateUser({
          studentProfile: {
            ...profile,
            resumeUrl: generatedUrl
          }
        });
        setTimeout(() => setSaveSuccess(false), 5000);
      } else {
        throw new Error(response.message || 'Failed to generate ATS resume.');
      }
    } catch (err) {
      const message = err.response?.data?.message || err.message || 'Failed to generate ATS resume.';
      setSaveError(message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAccessResume = async (download = false) => {
    if (!savedResumeUrl || resumeActionBusy) return;
    setSaveError('');
    setResumeActionBusy(true);
    try {
      await accessCandidateResume(savedResumeUrl, {
        download,
        fallbackFilename: fallbackDownloadFilename
      });
    } catch (err) {
      setSaveError(err.message || 'Unable to access resume document.');
    } finally {
      setResumeActionBusy(false);
    }
  };

  const isInternalPdf = isProtectedResumeUrl(savedResumeUrl);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-md text-[11px] font-bold uppercase tracking-wider">
              Career Documents
            </span>
            <span className="text-xs text-slate-300">•</span>
            <span className="text-xs text-slate-500 font-medium">Placement Credentials</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">Resume Management</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Generate an ATS-friendly PDF resume from your PlaceTrack profile or link your cloud-hosted document.
          </p>
        </div>
      </div>

      {saveSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3 text-emerald-800 text-xs">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
          <div>
            <p className="font-bold">{successMessage || 'Resume updated successfully!'}</p>
            <p className="text-emerald-700 mt-0.5">Your applications will attach this verified resume for recruiter screening.</p>
          </div>
        </div>
      )}

      {saveError && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-3 text-rose-800 text-xs">
          <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
          <div>
            <p className="font-bold">Resume Action Error</p>
            <p className="text-rose-700 mt-0.5">{saveError}</p>
          </div>
        </div>
      )}

      {/* Generate ATS PDF Card */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 bg-[#142B4A]/5 text-[#142B4A] rounded-xl flex-shrink-0">
            <Sparkles className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-800">Generate PlaceTrack ATS Resume (PDF)</h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Automatically build a clean, single-column ATS PDF directly from your saved academic details, CGPA, and technical skills.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGenerateResume}
          disabled={isGenerating || isLoading}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-[#142B4A] hover:bg-[#1e3d68] rounded-lg shadow-xs transition disabled:opacity-50 cursor-pointer flex-shrink-0 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Generating PDF...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              <span>Generate Resume from Profile</span>
            </>
          )}
        </button>
      </div>

      {/* Active Resume Preview & External Link Card */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-6 shadow-xs space-y-5">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800">Placement Screening Resume</h2>
              <p className="text-xs text-slate-400">
                {isInternalPdf
                  ? 'Active PlaceTrack ATS PDF resume linked to your profile'
                  : 'Publicly accessible external link (Google Drive, Dropbox, OneDrive, or personal portfolio)'}
              </p>
            </div>
          </div>

          {savedResumeUrl && (
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                isInternalPdf
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-blue-50 text-blue-700 border-blue-200'
              }`}
            >
              {isInternalPdf ? 'Generated ATS PDF' : 'External Document URL'}
            </span>
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
              Resume Document URL <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <LinkIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                inputMode="url"
                value={resumeUrl}
                onChange={(e) => {
                  setResumeUrl(e.target.value);
                  setSaveSuccess(false);
                  setSaveError('');
                }}
                disabled={isLoading}
                placeholder="https://drive.google.com/file/d/..."
                className="w-full pl-9 pr-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white font-mono transition"
              />
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">
              Keep your generated PlaceTrack PDF path or paste an external document link set to <strong>"Anyone with the link can view"</strong>.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              {savedResumeUrl ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleAccessResume(false)}
                    disabled={resumeActionBusy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    {resumeActionBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : isInternalPdf ? (
                      <Eye className="w-3.5 h-3.5 text-blue-600" />
                    ) : (
                      <Globe className="w-3.5 h-3.5 text-blue-600" />
                    )}
                    <span>{isInternalPdf ? 'View Resume PDF' : 'Preview Saved Resume'}</span>
                    {!isInternalPdf && <ExternalLink className="w-3 h-3 text-blue-500" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAccessResume(true)}
                    disabled={resumeActionBusy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-600" />
                    <span>Download PDF</span>
                  </button>
                </>
              ) : (
                <span className="text-xs text-slate-400 italic">No resume currently saved.</span>
              )}
            </div>

            <button
              type="submit"
              disabled={isSaving || isLoading}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition disabled:opacity-50 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving Link...</span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Resume Link</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Document Architecture Notice Card */}
      <div className="bg-slate-50 rounded-xl border border-slate-200/80 p-5 space-y-2">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-800 uppercase tracking-wider">
          <Info className="w-4 h-4 text-blue-600" />
          <span>Document Snapshot Architecture</span>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          PlaceTrack supports both generated ATS PDFs stored privately behind role-based access control and verifiable external cloud document links. When you apply to a placement drive, a snapshot of your active resume reference is attached to your submission for recruiter evaluation.
        </p>
      </div>
    </div>
  );
};

export default Resume;
