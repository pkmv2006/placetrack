import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import Modal from '../common/Modal';
import {
  APPLICATION_SOURCES,
  APPLICATION_STATUSES,
  WORK_MODES,
} from '../../data/constants';
import { isValidUrl, toDateInputValue } from '../../utils/helpers';
import { useGuardedSubmit } from '../../hooks/useGuardedSubmit';

const INITIAL_FORM = {
  companyName: '',
  companyLogo: '',
  jobRole: '',
  jobDescription: '',
  location: '',
  workMode: 'Hybrid',
  salary: '',
  applicationDate: '',
  deadline: '',
  source: 'Campus Placement',
  jobUrl: '',
  resumeId: '',
  resumeVersion: '',
  status: 'Applied',
  notes: '',
};

export default function ApplicationFormModal({
  isOpen,
  onClose,
  onSave,
  initialData = null,
  resumes = [],
}) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});
  const wasOpenRef = useRef(false);
  const { isSubmitting, submitError, clearError, reset, run } = useGuardedSubmit({
    fallbackError: 'Failed to save application.',
  });

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;

    if (justOpened) {
      reset();
      if (initialData) {
        setForm({
          ...INITIAL_FORM,
          ...initialData,
        });
      } else {
        setForm({
          ...INITIAL_FORM,
          applicationDate: toDateInputValue(new Date()),
          resumeId: resumes[0]?.id || '',
          resumeVersion: resumes[0] ? `${resumes[0].name} (${resumes[0].version})` : '',
        });
      }
      setErrors({});
    }
  }, [isOpen, initialData, resumes, reset]);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
    if (submitError) clearError();
  };

  const handleResumeSelect = (resumeId) => {
    const found = resumes.find((r) => r.id === resumeId);
    setForm((prev) => ({
      ...prev,
      resumeId,
      resumeVersion: found ? `${found.name} (${found.version})` : prev.resumeVersion,
    }));
    if (submitError) clearError();
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.companyName.trim()) nextErrors.companyName = 'Company name is required.';
    if (!form.jobRole.trim()) nextErrors.jobRole = 'Job role is required.';
    if (!form.applicationDate) nextErrors.applicationDate = 'Application date is required.';
    if (form.jobUrl && !isValidUrl(form.jobUrl)) {
      nextErrors.jobUrl = 'Please enter a valid http(s) URL.';
    }
    if (form.companyLogo && !isValidUrl(form.companyLogo)) {
      nextErrors.companyLogo = 'Please enter a valid http(s) image URL.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || !validate()) return;
    await run(() => onSave(form), {
      onSuccess: () => onClose(),
    });
  };

  const inputCls =
    'w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      disableClose={isSubmitting}
      title={initialData ? 'Edit Application' : 'Add New Application'}
      subtitle="Track company details, compensation, status, and resume used."
      size="xl"
      footer={
        <>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 disabled:pointer-events-none transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="application-form"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 disabled:opacity-60 disabled:pointer-events-none text-white shadow-xs transition-colors"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {isSubmitting ? 'Saving...' : initialData ? 'Save Changes' : 'Add Application'}
          </button>
        </>
      }
    >
      <form id="application-form" onSubmit={handleSubmit} className="space-y-4">
        {submitError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 p-3 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-200"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Company Name *
            </label>
            <input
              type="text"
              value={form.companyName}
              onChange={(e) => handleChange('companyName', e.target.value)}
              placeholder="e.g., Atlassian"
              className={inputCls}
            />
            {errors.companyName && <p className="text-xs text-rose-500 mt-1">{errors.companyName}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Job Role *
            </label>
            <input
              type="text"
              value={form.jobRole}
              onChange={(e) => handleChange('jobRole', e.target.value)}
              placeholder="e.g., Software Engineer — New Grad"
              className={inputCls}
            />
            {errors.jobRole && <p className="text-xs text-rose-500 mt-1">{errors.jobRole}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Current Status
            </label>
            <select
              value={form.status}
              onChange={(e) => handleChange('status', e.target.value)}
              className={inputCls}
            >
              {APPLICATION_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Work Mode
            </label>
            <select
              value={form.workMode}
              onChange={(e) => handleChange('workMode', e.target.value)}
              className={inputCls}
            >
              {WORK_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Job Location
            </label>
            <input
              type="text"
              value={form.location}
              onChange={(e) => handleChange('location', e.target.value)}
              placeholder="e.g., Bengaluru, India"
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Salary / Package
            </label>
            <input
              type="text"
              value={form.salary}
              onChange={(e) => handleChange('salary', e.target.value)}
              placeholder="e.g., 24 LPA or $120k"
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Application Date *
            </label>
            <input
              type="date"
              value={form.applicationDate}
              onChange={(e) => handleChange('applicationDate', e.target.value)}
              className={inputCls}
            />
            {errors.applicationDate && (
              <p className="text-xs text-rose-500 mt-1">{errors.applicationDate}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Application / OA Deadline
            </label>
            <input
              type="date"
              value={form.deadline}
              onChange={(e) => handleChange('deadline', e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Application Source
            </label>
            <select
              value={form.source}
              onChange={(e) => handleChange('source', e.target.value)}
              className={inputCls}
            >
              {APPLICATION_SOURCES.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Resume Version Used
            </label>
            {resumes.length > 0 ? (
              <select
                value={form.resumeId}
                onChange={(e) => handleResumeSelect(e.target.value)}
                className={inputCls}
              >
                <option value="">Select saved resume...</option>
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.version})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                value={form.resumeVersion}
                onChange={(e) => handleChange('resumeVersion', e.target.value)}
                placeholder="e.g., SDE_Resume_v2.pdf"
                className={inputCls}
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Job Posting URL
            </label>
            <input
              type="url"
              value={form.jobUrl}
              onChange={(e) => handleChange('jobUrl', e.target.value)}
              placeholder="https://company.com/careers/role"
              className={inputCls}
            />
            {errors.jobUrl && <p className="text-xs text-rose-500 mt-1">{errors.jobUrl}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Company Logo URL (optional)
            </label>
            <input
              type="url"
              value={form.companyLogo}
              onChange={(e) => handleChange('companyLogo', e.target.value)}
              placeholder="https://... (leave blank for initials)"
              className={inputCls}
            />
            {errors.companyLogo && (
              <p className="text-xs text-rose-500 mt-1">{errors.companyLogo}</p>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Job Description
          </label>
          <textarea
            rows={2}
            value={form.jobDescription}
            onChange={(e) => handleChange('jobDescription', e.target.value)}
            placeholder="Key responsibilities, tech stack, or eligibility criteria..."
            className={inputCls}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Personal Notes
          </label>
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => handleChange('notes', e.target.value)}
            placeholder="Referral details, recruiter contact, preparation reminders..."
            className={inputCls}
          />
        </div>
      </form>
    </Modal>
  );
}

