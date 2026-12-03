import { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Upload,
  Download,
  Trash2,
  Link2,
  ExternalLink,
  Check,
  Briefcase,
  HardDrive,
} from 'lucide-react';
import { usePlaceTrack } from '../context/PlaceTrackContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatFileSize, isValidUrl } from '../utils/helpers';
import { DemoBadge } from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import CloudFallbackBanner from '../components/common/CloudFallbackBanner';

export default function Resumes() {
  const {
    resumes,
    resumesSource,
    resumesError,
    applications,
    profile,
    updateProfile,
    addResume,
    downloadResume,
    deleteResume,
    refreshCloudData,
  } = usePlaceTrack();
  const { addToast } = useToast();

  const [name, setName] = useState('');
  const [version, setVersion] = useState('v1.0');
  const [targetRole, setTargetRole] = useState('');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [deletingResume, setDeletingResume] = useState(null);

  const [linksForm, setLinksForm] = useState({
    linkedinUrl: profile.linkedinUrl || '',
    githubUrl: profile.githubUrl || '',
    portfolioUrl: profile.portfolioUrl || '',
  });
  const [savingLinks, setSavingLinks] = useState(false);

  useEffect(() => {
    setLinksForm({
      linkedinUrl: profile.linkedinUrl || '',
      githubUrl: profile.githubUrl || '',
      portfolioUrl: profile.portfolioUrl || '',
    });
  }, [profile]);

  const usageMap = useMemo(() => {
    const map = {};
    applications.forEach((app) => {
      if (app.resumeId) {
        if (!map[app.resumeId]) map[app.resumeId] = [];
        map[app.resumeId].push(app.companyName);
      }
    });
    return map;
  }, [applications]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      addToast('Please enter a resume name.', 'error');
      return;
    }
    if (!file) {
      addToast('Please select a PDF or DOCX file to upload.', 'error');
      return;
    }
    setUploading(true);
    try {
      await addResume({ name, version, targetRole, file });
      setName('');
      setVersion('v1.0');
      setTargetRole('');
      setFile(null);
      const fileInput = document.getElementById('resume-file-input');
      if (fileInput) fileInput.value = '';
      addToast(
        resumesSource === 'supabase'
          ? 'Resume uploaded to private Supabase Storage.'
          : 'Resume saved securely in browser IndexedDB.',
        'success'
      );
    } catch (err) {
      addToast(err?.message || 'Failed to store resume file.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (resume) => {
    try {
      const ok = await downloadResume(resume);
      if (!ok) {
        addToast(
          resume.isSample
            ? 'This is a sample demo entry without a binary file. Upload your own PDF to test downloads.'
            : 'Binary file not found in browser IndexedDB (JSON backups only store metadata). Re-upload the file to download.',
          'info'
        );
      }
    } catch (err) {
      addToast(err?.message || 'Failed to download resume.', 'error');
    }
  };

  const handleSaveLinks = async (e) => {
    e.preventDefault();
    if (
      !isValidUrl(linksForm.linkedinUrl) ||
      !isValidUrl(linksForm.githubUrl) ||
      !isValidUrl(linksForm.portfolioUrl)
    ) {
      addToast('Please enter valid http(s) URLs.', 'error');
      return;
    }
    setSavingLinks(true);
    try {
      await updateProfile(linksForm);
      addToast('Portfolio and social links updated.', 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to save portfolio links.', 'error');
    } finally {
      setSavingLinks(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Resume Manager
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {resumesSource === 'supabase'
              ? 'Store tailored resume versions in Private Supabase Storage and manage your portfolio & LinkedIn links.'
              : resumesSource === 'switching'
              ? 'Syncing tailored resume versions with Private Supabase Storage...'
              : 'Store tailored resume versions in IndexedDB and manage your portfolio & LinkedIn links.'}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 self-start sm:self-auto">
          <HardDrive className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          {resumesSource === 'supabase'
            ? 'Private Supabase Storage'
            : resumesSource === 'switching'
            ? 'Syncing with Cloud...'
            : 'Stored locally in IndexedDB'}
        </span>
      </div>

      <CloudFallbackBanner
        moduleName="Resume Manager"
        source={resumesSource}
        error={resumesError}
        fallbackStorage="local IndexedDB & LocalStorage"
        onRetry={refreshCloudData}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload New Resume & Links */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
              <Upload className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              Upload Resume Version
            </h3>
            <form onSubmit={handleUpload} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Resume Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., SDE Backend Resume"
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Version
                  </label>
                  <input
                    type="text"
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    placeholder="v1.0"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Target Role
                  </label>
                  <input
                    type="text"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    placeholder="e.g., Backend SDE"
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Resume File (PDF / DOCX) *
                </label>
                <label
                  htmlFor="resume-file-input"
                  className="flex flex-col items-center justify-center p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 hover:border-indigo-400 dark:hover:border-indigo-500 cursor-pointer transition-colors text-center"
                >
                  <Upload className="w-5 h-5 text-indigo-600 dark:text-indigo-400 mb-1.5" />
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                    {file ? file.name : 'Click to choose PDF, DOC, or DOCX'}
                  </span>
                  {file && (
                    <span className="text-[11px] text-slate-400 mt-0.5">
                      {formatFileSize(file.size)}
                    </span>
                  )}
                  <input
                    id="resume-file-input"
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={uploading}
                className="w-full py-2.5 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white shadow-xs transition-colors"
              >
                {uploading ? 'Saving...' : 'Upload & Save Resume'}
              </button>
            </form>
          </div>

          {/* Portfolio & LinkedIn Links */}
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
              <Link2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              Portfolio & Profile Links
            </h3>
            <form onSubmit={handleSaveLinks} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  LinkedIn URL
                </label>
                <input
                  type="url"
                  value={linksForm.linkedinUrl}
                  onChange={(e) => setLinksForm((p) => ({ ...p, linkedinUrl: e.target.value }))}
                  placeholder="https://linkedin.com/in/..."
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  GitHub URL
                </label>
                <input
                  type="url"
                  value={linksForm.githubUrl}
                  onChange={(e) => setLinksForm((p) => ({ ...p, githubUrl: e.target.value }))}
                  placeholder="https://github.com/..."
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Portfolio Website URL
                </label>
                <input
                  type="url"
                  value={linksForm.portfolioUrl}
                  onChange={(e) => setLinksForm((p) => ({ ...p, portfolioUrl: e.target.value }))}
                  placeholder="https://yourportfolio.dev"
                  className={inputCls}
                />
              </div>
              <button
                type="submit"
                disabled={savingLinks}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-sm font-medium border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 disabled:opacity-50 transition-colors"
              >
                <Check className="w-4 h-4" />
                {savingLinks ? 'Saving...' : 'Save Links'}
              </button>
            </form>
          </div>
        </div>

        {/* Stored Resumes List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Stored Resumes ({resumes.length})
            </h3>
            {linksForm.portfolioUrl && isValidUrl(linksForm.portfolioUrl) && (
              <a
                href={linksForm.portfolioUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
              >
                Open Portfolio <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {resumes.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No resumes uploaded"
              description="Upload your resume versions on the left to associate them with job applications."
            />
          ) : (
            <div className="space-y-3">
              {resumes.map((res) => {
                const usedBy = usageMap[res.id] || [];
                return (
                  <div
                    key={res.id}
                    className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-4 sm:p-5 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {res.name}
                          </h4>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {res.version}
                          </span>
                          {res.isSample && <DemoBadge />}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
                          {res.fileName} • {formatFileSize(res.fileSize)} • Uploaded{' '}
                          {formatDate(res.uploadedAt)}
                        </p>
                        {usedBy.length > 0 && (
                          <p className="text-[11px] text-indigo-600 dark:text-indigo-400 mt-1.5 flex items-center gap-1 font-medium">
                            <Briefcase className="w-3 h-3" />
                            Used in: {usedBy.join(', ')}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => handleDownload(res)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingResume(res)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                        aria-label={`Delete ${res.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(deletingResume)}
        onClose={() => setDeletingResume(null)}
        onConfirm={async () => {
          try {
            await deleteResume(deletingResume.id);
            addToast(`Deleted "${deletingResume.name}"`, 'info');
          } catch (err) {
            addToast(err?.message || 'Failed to delete resume.', 'error');
          }
        }}
        title="Delete Resume"
        message={`Are you sure you want to remove "${deletingResume?.name} (${deletingResume?.version})"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
