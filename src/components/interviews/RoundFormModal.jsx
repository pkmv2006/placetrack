import { useEffect, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import Modal from '../common/Modal';
import { INTERVIEW_MODES, ROUND_STATUSES, ROUND_TYPES } from '../../data/constants';
import { isValidUrl, toDateTimeInputValue } from '../../utils/helpers';
import { useGuardedSubmit } from '../../hooks/useGuardedSubmit';

const INITIAL_ROUND = {
  roundName: '',
  roundType: 'Technical Interview',
  dateTime: '',
  mode: 'Video Call',
  meetingLink: '',
  status: 'Not Scheduled',
  interviewer: '',
  feedback: '',
  notes: '',
};

export default function RoundFormModal({ isOpen, onClose, onSave, initialData = null }) {
  const [form, setForm] = useState(INITIAL_ROUND);
  const [errors, setErrors] = useState({});
  const { isSubmitting, submitError, clearError, reset, run } = useGuardedSubmit({
    fallbackError: 'Failed to save interview round.',
  });

  useEffect(() => {
    if (isOpen) {
      reset();
      if (initialData) {
        setForm({
          ...INITIAL_ROUND,
          ...initialData,
          dateTime: toDateTimeInputValue(initialData.dateTime),
        });
      } else {
        setForm(INITIAL_ROUND);
      }
      setErrors({});
    }
  }, [isOpen, initialData, reset]);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
    if (submitError) clearError();
  };

  const validate = () => {
    const nextErrors = {};
    if (!form.roundName.trim()) nextErrors.roundName = 'Round name is required.';
    if (form.meetingLink && !isValidUrl(form.meetingLink)) {
      nextErrors.meetingLink = 'Please enter a valid http(s) meeting link.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || !validate()) return;
    await run(
      () =>
        onSave({
          ...form,
          dateTime: form.dateTime ? new Date(form.dateTime).toISOString() : '',
        }),
      {
        onSuccess: () => onClose(),
      }
    );
  };

  const inputCls =
    'w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 transition-all';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      disableClose={isSubmitting}
      title={initialData ? 'Edit Interview Round' : 'Add Interview Round'}
      subtitle="Configure round schedule, interviewer details, feedback, and notes."
      size="lg"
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
            form="round-form"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium rounded-xl bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 disabled:opacity-60 disabled:pointer-events-none text-white shadow-xs transition-colors"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {isSubmitting ? 'Saving...' : initialData ? 'Save Round' : 'Add Round'}
          </button>
        </>
      }
    >
      <form id="round-form" onSubmit={handleSubmit} className="space-y-4">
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
              Round Name *
            </label>
            <input
              type="text"
              value={form.roundName}
              onChange={(e) => handleChange('roundName', e.target.value)}
              placeholder="e.g., Technical Round 1"
              className={inputCls}
            />
            {errors.roundName && <p className="text-xs text-rose-500 mt-1">{errors.roundName}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Round Type
            </label>
            <select
              value={form.roundType}
              onChange={(e) => handleChange('roundType', e.target.value)}
              className={inputCls}
            >
              {ROUND_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Status
            </label>
            <select
              value={form.status}
              onChange={(e) => handleChange('status', e.target.value)}
              className={inputCls}
            >
              {ROUND_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Date & Time
            </label>
            <input
              type="datetime-local"
              value={form.dateTime}
              onChange={(e) => handleChange('dateTime', e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Interview Mode
            </label>
            <select
              value={form.mode}
              onChange={(e) => handleChange('mode', e.target.value)}
              className={inputCls}
            >
              {INTERVIEW_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Interviewer Details
            </label>
            <input
              type="text"
              value={form.interviewer}
              onChange={(e) => handleChange('interviewer', e.target.value)}
              placeholder="e.g., Priya Nair (Staff Engineer)"
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Meeting / Assessment Link
          </label>
          <input
            type="url"
            value={form.meetingLink}
            onChange={(e) => handleChange('meetingLink', e.target.value)}
            placeholder="https://meet.google.com/..."
            className={inputCls}
          />
          {errors.meetingLink && <p className="text-xs text-rose-500 mt-1">{errors.meetingLink}</p>}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Interview Feedback
          </label>
          <textarea
            rows={2}
            value={form.feedback}
            onChange={(e) => handleChange('feedback', e.target.value)}
            placeholder="How did the round go? Questions asked or interviewer feedback..."
            className={inputCls}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Preparation / Personal Notes
          </label>
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => handleChange('notes', e.target.value)}
            placeholder="Topics to revise, follow-up items..."
            className={inputCls}
          />
        </div>
      </form>
    </Modal>
  );
}

