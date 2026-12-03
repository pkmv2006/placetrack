import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Edit3,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import { usePlaceTrack } from '../context/PlaceTrackContext';
import { useToast } from '../context/ToastContext';
import { EVENT_TYPE_CONFIG, EVENT_TYPES } from '../data/constants';
import { formatDataSourceLabel, formatDateTime, isValidUrl } from '../utils/helpers';
import Modal from '../components/common/Modal';
import ConfirmDialog from '../components/common/ConfirmDialog';
import EventFormModal from '../components/calendar/EventFormModal';
import CloudFallbackBanner from '../components/common/CloudFallbackBanner';
import CloudLoadingState from '../components/common/CloudLoadingState';

function dateKey(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function Calendar() {
  const {
    applications,
    applicationsLoading,
    applicationsSource,
    events,
    eventsLoading,
    eventsSource,
    eventsError,
    addEvent,
    updateEvent,
    deleteEvent,
    refreshCloudData,
  } = usePlaceTrack();
  const { addToast } = useToast();
  const isLoading =
    eventsLoading ||
    applicationsLoading ||
    eventsSource === 'switching' ||
    applicationsSource === 'switching';

  const [view, setView] = useState('month');
  const [cursorDate, setCursorDate] = useState(() => new Date());

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [defaultDateForNew, setDefaultDateForNew] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [deletingEvent, setDeletingEvent] = useState(null);

  const allEvents = useMemo(() => {
    const merged = [];

    events.forEach((evt) => {
      if (!evt.dateTime) return;
      merged.push({
        ...evt,
        source: 'personal',
        dayKey: dateKey(new Date(evt.dateTime)),
      });
    });

    applications.forEach((app) => {
      if (app.deadline && !['Offer', 'Rejected', 'Withdrawn'].includes(app.status)) {
        const dlDate = new Date(`${app.deadline}T23:59:00`);
        if (!Number.isNaN(dlDate.getTime())) {
          merged.push({
            id: `dl_${app.id}`,
            title: `${app.companyName} Deadline`,
            type: 'Deadline',
            dateTime: dlDate.toISOString(),
            location: app.source || 'Application Portal',
            description: `${app.jobRole} — Status: ${app.status}`,
            source: 'application',
            appId: app.id,
            dayKey: app.deadline,
          });
        }
      }

      (app.rounds || []).forEach((round) => {
        if (!round.dateTime || round.status === 'Cancelled') return;
        const dt = new Date(round.dateTime);
        if (Number.isNaN(dt.getTime())) return;
        const isAssessment = ['Online Assessment', 'Aptitude Test', 'Coding Round'].includes(
          round.roundType
        );
        merged.push({
          id: `rnd_${round.id}`,
          title: `${app.companyName}: ${round.roundName}`,
          type: isAssessment ? 'Assessment' : 'Interview',
          dateTime: round.dateTime,
          location: round.mode,
          meetingLink: round.meetingLink,
          description: `${app.jobRole} • ${round.roundType} (${round.status})`,
          source: 'interview',
          appId: app.id,
          dayKey: dateKey(dt),
        });
      });
    });

    return merged.sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime));
  }, [applications, events]);

  const eventsByDay = useMemo(() => {
    const map = {};
    allEvents.forEach((evt) => {
      if (!map[evt.dayKey]) map[evt.dayKey] = [];
      map[evt.dayKey].push(evt);
    });
    return map;
  }, [allEvents]);

  const upcomingAgenda = useMemo(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    return allEvents.filter((e) => new Date(e.dateTime) >= todayStart).slice(0, 6);
  }, [allEvents]);

  const calendarDays = useMemo(() => {
    if (view === 'month') {
      const year = cursorDate.getFullYear();
      const month = cursorDate.getMonth();
      const firstDay = new Date(year, month, 1);
      const startOffset = firstDay.getDay();
      const start = new Date(year, month, 1 - startOffset);
      const days = [];
      for (let i = 0; i < 42; i += 1) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        days.push({
          date: d,
          key: dateKey(d),
          inMonth: d.getMonth() === month,
        });
      }
      return days;
    }

    const startOfWeek = new Date(cursorDate);
    startOfWeek.setDate(cursorDate.getDate() - cursorDate.getDay());
    const days = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      days.push({
        date: d,
        key: dateKey(d),
        inMonth: true,
      });
    }
    return days;
  }, [cursorDate, view]);

  const todayKey = dateKey(new Date());

  const navigatePeriod = (dir) => {
    const next = new Date(cursorDate);
    if (view === 'month') {
      next.setMonth(next.getMonth() + dir);
    } else {
      next.setDate(next.getDate() + dir * 7);
    }
    setCursorDate(next);
  };

  const periodLabel = useMemo(() => {
    if (view === 'month') {
      return cursorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
    const first = calendarDays[0]?.date;
    const last = calendarDays[6]?.date;
    if (!first || !last) return '';
    return `${first.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${last.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  }, [cursorDate, view, calendarDays]);

  const handleSaveEvent = async (data) => {
    try {
      if (editingEvent) {
        await updateEvent(editingEvent.id, data);
        addToast('Event updated', 'success');
      } else {
        await addEvent(data);
        addToast('Event added to calendar', 'success');
      }
      setEditingEvent(null);
    } catch (err) {
      addToast(err?.message || 'Failed to save calendar event.', 'error');
      throw err;
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Placement Calendar
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Unified view of interviews, assessments, deadlines, and events •{' '}
            {formatDataSourceLabel(eventsSource)}
          </p>
        </div>
        <CloudLoadingState label="Syncing calendar events and interviews..." variant="calendar" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Placement Calendar
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Unified view of interviews, assessments, application deadlines, and personal events •{' '}
            {formatDataSourceLabel(eventsSource)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingEvent(null);
            setDefaultDateForNew(todayKey);
            setFormOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white shadow-xs transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Event
        </button>
      </div>

      <CloudFallbackBanner
        moduleName="Calendar"
        source={eventsSource}
        error={eventsError}
        onRetry={refreshCloudData}
      />

      {/* Calendar Controls & Legend */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigatePeriod(-1)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Previous"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCursorDate(new Date())}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => navigatePeriod(1)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Next"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <h3 className="text-base font-bold text-slate-900 dark:text-white ml-2">{periodLabel}</h3>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setView('month')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                view === 'month'
                  ? 'bg-white dark:bg-[#172033] text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => setView('week')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                view === 'week'
                  ? 'bg-white dark:bg-[#172033] text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Week
            </button>
          </div>
        </div>

        {/* Event Legend */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
          {EVENT_TYPES.map((type) => {
            const cfg = EVENT_TYPE_CONFIG[type] || EVENT_TYPE_CONFIG.Other;
            return (
              <span key={type} className="inline-flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                {type}
              </span>
            );
          })}
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] overflow-hidden shadow-2xs">
        <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <div
              key={day}
              className="py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
          {calendarDays.map(({ date, key, inMonth }) => {
            const dayEvents = eventsByDay[key] || [];
            const isToday = key === todayKey;

            return (
              <div
                key={key}
                className={`group ${
                  view === 'month' ? 'min-h-[96px] sm:min-h-[115px]' : 'min-h-[240px]'
                } p-1.5 sm:p-2 flex flex-col gap-1 transition-colors ${
                  isToday
                    ? 'bg-indigo-50/35 dark:bg-indigo-950/20'
                    : inMonth
                    ? 'bg-white dark:bg-[#172033]'
                    : 'bg-slate-50/60 dark:bg-slate-900/30 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`w-6 h-6 rounded-full text-xs font-semibold flex items-center justify-center tabular-nums ${
                      isToday
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {date.getDate()}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingEvent(null);
                      setDefaultDateForNew(key);
                      setFormOpen(true);
                    }}
                    className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-0.5 rounded text-slate-400 hover:text-indigo-600 transition-opacity"
                    title="Add event on this day"
                    aria-label={`Add event on ${key}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1 mt-0.5 overflow-y-auto">
                  {dayEvents.map((evt) => {
                    const cfg = EVENT_TYPE_CONFIG[evt.type] || EVENT_TYPE_CONFIG.Other;
                    return (
                      <button
                        key={evt.id}
                        type="button"
                        onClick={() => setSelectedEvent(evt)}
                        className={`w-full text-left px-1.5 sm:px-2 py-1 rounded-lg border text-[10px] sm:text-[11px] font-medium truncate flex items-center gap-1.5 hover:opacity-85 transition-opacity ${cfg.badge}`}
                        title={evt.title}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dot}`} />
                        <span className="truncate">{evt.title}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Upcoming Agenda Strip */}
      {upcomingAgenda.length > 0 && (
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 shadow-2xs">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
            Upcoming Schedule
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {upcomingAgenda.map((evt) => {
              const cfg = EVENT_TYPE_CONFIG[evt.type] || EVENT_TYPE_CONFIG.Other;
              return (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => setSelectedEvent(evt)}
                  className="text-left p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700 transition-colors flex items-start gap-2.5"
                >
                  <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${cfg.dot}`} />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {evt.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {formatDateTime(evt.dateTime)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Event Details Modal */}
      <Modal
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.title || 'Event Details'}
        subtitle={selectedEvent?.type}
        size="sm"
        footer={
          selectedEvent?.source === 'personal' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setDeletingEvent(selectedEvent);
                  setSelectedEvent(null);
                }}
                className="px-3.5 py-2 text-sm font-medium rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingEvent(selectedEvent);
                  setSelectedEvent(null);
                  setFormOpen(true);
                }}
                className="px-4 py-2 text-sm font-medium rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white inline-flex items-center gap-1.5 transition-colors"
              >
                <Edit3 className="w-4 h-4" />
                Edit
              </button>
            </>
          ) : (
            <Link
              to={selectedEvent?.source === 'interview' ? `/interviews?app=${selectedEvent?.appId}` : '/applications'}
              onClick={() => setSelectedEvent(null)}
              className="px-4 py-2 text-sm font-medium rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
            >
              Open in {selectedEvent?.source === 'interview' ? 'Interview Tracker' : 'Applications'}
            </Link>
          )
        }
      >
        {selectedEvent && (
          <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-slate-400 shrink-0" />
              <span>{formatDateTime(selectedEvent.dateTime)}</span>
            </div>
            {selectedEvent.location && (
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                <span>{selectedEvent.location}</span>
              </div>
            )}
            {selectedEvent.meetingLink && isValidUrl(selectedEvent.meetingLink) && (
              <div className="flex items-center gap-2.5">
                <CalendarIcon className="w-4 h-4 text-slate-400 shrink-0" />
                <a
                  href={selectedEvent.meetingLink}
                  target="_blank"
                  rel="noreferrer"
                  className="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
                >
                  Open Meeting Link <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}
            {selectedEvent.description && (
              <p className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 text-xs leading-relaxed">
                {selectedEvent.description}
              </p>
            )}
          </div>
        )}
      </Modal>

      <EventFormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingEvent(null);
        }}
        onSave={handleSaveEvent}
        initialData={editingEvent}
        defaultDate={defaultDateForNew}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingEvent)}
        onClose={() => setDeletingEvent(null)}
        onConfirm={async () => {
          try {
            await deleteEvent(deletingEvent.id);
            addToast('Event deleted', 'info');
          } catch (err) {
            addToast(err?.message || 'Failed to delete calendar event.', 'error');
          }
        }}
        title="Delete Event"
        message={`Delete "${deletingEvent?.title}" from your calendar?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
