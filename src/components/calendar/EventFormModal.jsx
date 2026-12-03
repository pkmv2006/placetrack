import { useEffect, useState } from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import Modal from '../common/Modal';
import { EVENT_TYPES } from '../../data/constants';
import { toDateTimeInputValue } from '../../utils/helpers';
import { useGuardedSubmit } from '../../hooks/useGuardedSubmit';

const INITIAL_EVENT = {
  title: '',
  type: 'Prep / Study',
  dateTime: '',
  location: '',
  description: '',
};

export default function EventFormModal({ isOpen, onClose, onSave, initialData = null, defaultDate = '' }) {
  const [form, setForm] = useState(INITIAL_EVENT);
  const [errors, setErrors] = useState({});
  const { isSubmitting, submitError, clearError, reset, run } = useGuardedSubmit({
    fallbackError: 'Failed to save calendar event.',
  });

  useEffect(() => {
    if (isOpen) {
      reset();
      if (initialData) {
        setForm({
          ...INITIAL_EVENT,
          ...initialData,
          dateTime: toDateTimeInputValue(initialData.dateTime),
        });
      } else {
        setForm({
          ...INITIAL_EVENT,
          dateTime: defaultDate ? `${defaultDate}T10:00` : toDateTimeInputValue(new Date().toISOString()),
        });
      }
      setErrors({});
    }
  }, [isOpen, initialData, defaultDate, reset]);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
    if (submitError) clearError();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    const nextErrors = {};
    if (!form.title.trim()) nextErrors.title = 'Event title is required.';
    if (!form.dateTime) nextErrors.dateTime = 'Date and time are required.';
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    await run(
      () =>
        onSave({
          ...form,
          dateTime: new Date(form.dateTime).toISOString(),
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
      title={initialData ? 'Edit Placement Event' : 'Add Placement Event'}
      subtitle="Schedule mock interviews, career fairs, study blocks, or reminders."
      size="md"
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
            form="event-form"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 disabled:pointer-events-none text-white shadow-xs transition-colors"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {isSubmitting ? 'Saving...' : initialData ? 'Save Event' : 'Create Event'}
          </button>
        </>
      }
    >
      <form id="event-form" onSubmit={handleSubmit} className="space-y-4">
        {submitError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/40 p-3 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-200"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Event Title *
          </label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => handleChange('title', e.target.value)}
            placeholder="e.g., Campus Pre-Placement Talk"
            className={inputCls}
          />
          {errors.title && <p className="text-xs text-rose-500 mt-1">{errors.title}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Event Type
            </label>
            <select
              value={form.type}
              onChange={(e) => handleChange('type', e.target.value)}
              className={inputCls}
            >
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Date & Time *
            </label>
            <input
              type="datetime-local"
              value={form.dateTime}
              onChange={(e) => handleChange('dateTime', e.target.value)}
              className={inputCls}
            />
            {errors.dateTime && <p className="text-xs text-rose-500 mt-1">{errors.dateTime}</p>}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Location / Link
          </label>
          <input
            type="text"
            value={form.location}
            onChange={(e) => handleChange('location', e.target.value)}
            placeholder="e.g., Main Auditorium or Zoom link"
            className={inputCls}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Description
          </label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => handleChange('description', e.target.value)}
            placeholder="Agenda, notes, or preparation checklist..."
            className={inputCls}
          />
        </div>
      </form>
    </Modal>
  );
}

