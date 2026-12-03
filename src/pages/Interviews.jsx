import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  ArrowUp,
  ArrowDown,
  Edit3,
  Trash2,
  ExternalLink,
  CalendarClock,
  CheckCircle2,
  Clock,
  User,
  MessageSquareCode,
} from 'lucide-react';
import { usePlaceTrack } from '../context/PlaceTrackContext';
import { useToast } from '../context/ToastContext';
import { formatDataSourceLabel, formatDateTime } from '../utils/helpers';
import CompanyAvatar from '../components/common/CompanyAvatar';
import { RoundStatusBadge, StatusBadge } from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import RoundFormModal from '../components/interviews/RoundFormModal';
import CloudFallbackBanner from '../components/common/CloudFallbackBanner';
import CloudLoadingState from '../components/common/CloudLoadingState';

const UPCOMING_STATUSES = ['Scheduled', 'Rescheduled'];
const COMPLETED_STATUSES = ['Completed', 'Passed', 'Failed', 'Cancelled'];
const PENDING_STATUSES = ['Not Scheduled'];

export default function Interviews() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    applications,
    applicationsLoading,
    applicationsSource,
    applicationsError,
    addInterviewRound,
    updateInterviewRound,
    deleteInterviewRound,
    reorderInterviewRounds,
    refreshCloudData,
  } = usePlaceTrack();
  const { addToast } = useToast();
  const isLoading = applicationsLoading || applicationsSource === 'switching';

  const initialAppId = searchParams.get('app') || applications[0]?.id || '';
  const [selectedAppId, setSelectedAppId] = useState(initialAppId);
  const [roundModalOpen, setRoundModalOpen] = useState(false);
  const [editingRound, setEditingRound] = useState(null);
  const [deletingRound, setDeletingRound] = useState(null);

  useEffect(() => {
    const paramId = searchParams.get('app');
    if (paramId && applications.some((a) => a.id === paramId)) {
      setSelectedAppId(paramId);
    } else if (!applications.some((a) => a.id === selectedAppId)) {
      setSelectedAppId(applications[0]?.id || '');
    }
  }, [applications, searchParams, selectedAppId]);

  const selectedApp = useMemo(
    () => applications.find((a) => a.id === selectedAppId) || null,
    [applications, selectedAppId]
  );

  const rounds = useMemo(() => selectedApp?.rounds || [], [selectedApp]);

  const groupedRounds = useMemo(() => {
    const upcoming = [];
    const pending = [];
    const completed = [];

    rounds.forEach((round, index) => {
      const item = { ...round, orderIndex: index };
      if (UPCOMING_STATUSES.includes(round.status)) upcoming.push(item);
      else if (PENDING_STATUSES.includes(round.status)) pending.push(item);
      else if (COMPLETED_STATUSES.includes(round.status)) completed.push(item);
      else pending.push(item);
    });

    return { upcoming, pending, completed };
  }, [rounds]);

  const handleSaveRound = async (roundData) => {
    if (!selectedApp) return;
    try {
      if (editingRound) {
        await updateInterviewRound(selectedApp.id, editingRound.id, roundData);
        addToast(`Updated round "${roundData.roundName}"`, 'success');
      } else {
        await addInterviewRound(selectedApp.id, roundData);
        addToast(`Added round "${roundData.roundName}"`, 'success');
      }
      setEditingRound(null);
    } catch (err) {
      addToast(err?.message || 'Failed to save interview round.', 'error');
      throw err;
    }
  };

  const handleReorder = async (fromIndex, toIndex) => {
    if (!selectedApp) return;
    try {
      await reorderInterviewRounds(selectedApp.id, fromIndex, toIndex);
    } catch (err) {
      addToast(err?.message || 'Failed to reorder interview rounds.', 'error');
    }
  };

  const getDotColor = (status) => {
    if (status === 'Passed') return 'bg-emerald-500 ring-emerald-500/20';
    if (status === 'Failed') return 'bg-rose-500 ring-rose-500/20';
    if (UPCOMING_STATUSES.includes(status)) return 'bg-indigo-600 dark:bg-indigo-400 ring-indigo-500/20';
    return 'bg-slate-400 dark:bg-slate-500 ring-slate-400/20';
  };

  const renderRoundSection = (title, icon, list, emptyMsg) => {
    const SectionIcon = icon;
    return (
      <div className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SectionIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h4>
          </div>
          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
            {list.length}
          </span>
        </div>

        {list.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 pl-6 py-1">{emptyMsg}</p>
        ) : (
          <div className="relative pl-7 border-l-2 border-slate-200 dark:border-slate-800 space-y-4 ml-2.5">
            {list.map((round) => (
              <div
                key={round.id}
                className="relative rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-4 sm:p-5 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-all"
              >
                {/* Timeline dot */}
                <span
                  className={`absolute -left-[36px] top-5 w-3.5 h-3.5 rounded-full ring-4 ${getDotColor(
                    round.status
                  )}`}
                />

                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
                        Round {round.orderIndex + 1}
                      </span>
                      <h5 className="text-base font-bold text-slate-900 dark:text-white">
                        {round.roundName}
                      </h5>
                      <RoundStatusBadge status={round.status} />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
                      {round.roundType} • {round.mode} • {formatDateTime(round.dateTime)}
                    </p>
                  </div>

                  {/* Round Controls: Reorder, Edit, Delete */}
                  <div className="flex items-center gap-1 self-end sm:self-auto">
                    <button
                      type="button"
                      disabled={round.orderIndex === 0}
                      onClick={() => handleReorder(round.orderIndex, round.orderIndex - 1)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                      title="Move round up"
                      aria-label="Move round up"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={round.orderIndex === rounds.length - 1}
                      onClick={() => handleReorder(round.orderIndex, round.orderIndex + 1)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                      title="Move round down"
                      aria-label="Move round down"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRound(round);
                        setRoundModalOpen(true);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors"
                      title="Edit round"
                      aria-label="Edit round"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingRound(round)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                      title="Delete round"
                      aria-label="Delete round"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {(round.interviewer || round.meetingLink) && (
                  <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                    {round.interviewer && (
                      <span className="inline-flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        {round.interviewer}
                      </span>
                    )}
                    {round.meetingLink && (
                      <a
                        href={round.meetingLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
                      >
                        Join Meeting Link <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                )}

                {(round.feedback || round.notes) && (
                  <div className="mt-3.5 pt-3.5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    {round.feedback && (
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800/80">
                        <span className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                          Feedback
                        </span>
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                          {round.feedback}
                        </p>
                      </div>
                    )}
                    {round.notes && (
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800/80">
                        <span className="font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                          Notes
                        </span>
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                          {round.notes}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Interview Tracker
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Flexible, company-specific interview rounds • {formatDataSourceLabel(applicationsSource)}
          </p>
        </div>
        <CloudLoadingState
          label="Loading interview rounds from Supabase Cloud..."
          variant="interviews"
        />
      </div>
    );
  }

  if (applications.length === 0) {
    return (
      <div className="space-y-6">
        <CloudFallbackBanner
          moduleName="Interview Tracker"
          source={applicationsSource}
          error={applicationsError}
          onRetry={refreshCloudData}
        />
        <EmptyState
          icon={MessageSquareCode}
          title="No applications to track interviews for"
          description="Add an application in My Applications first, then build its custom interview timeline here."
          actionLabel="Go to My Applications"
          onAction={() => navigate('/applications')}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Interview Tracker
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Flexible, company-specific interview rounds — add, reorder, schedule, and record feedback •{' '}
            {formatDataSourceLabel(applicationsSource)}
          </p>
        </div>
        {selectedApp && (
          <button
            type="button"
            onClick={() => {
              setEditingRound(null);
              setRoundModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Interview Round
          </button>
        )}
      </div>

      <CloudFallbackBanner
        moduleName="Interview Tracker"
        source={applicationsSource}
        error={applicationsError}
        onRetry={refreshCloudData}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Application Selector */}
        <div className="lg:col-span-4 space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
            Select Application ({applications.length})
          </p>
          <div className="flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-x-visible lg:max-h-[68vh] lg:overflow-y-auto pb-2 lg:pb-0 lg:pr-1">
            {applications.map((app) => {
              const isSelected = app.id === selectedApp?.id;
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => {
                    setSelectedAppId(app.id);
                    setSearchParams({ app: app.id });
                  }}
                  className={`min-w-[240px] lg:min-w-0 lg:w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30 dark:border-indigo-500 shadow-2xs'
                      : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CompanyAvatar name={app.companyName} logoUrl={app.companyLogo} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {app.companyName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {app.jobRole}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0 tabular-nums">
                    {app.rounds?.length || 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Vertical Timeline */}
        <div className="lg:col-span-8 space-y-6">
          {selectedApp && (
            <>
              <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <CompanyAvatar name={selectedApp.companyName} logoUrl={selectedApp.companyLogo} />
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {selectedApp.companyName}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {selectedApp.jobRole} • {rounds.length} total rounds
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={selectedApp.status} />
                  <Link
                    to="/applications"
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    View App
                  </Link>
                </div>
              </div>

              {rounds.length === 0 ? (
                <EmptyState
                  icon={MessageSquareCode}
                  title="No interview rounds yet"
                  description={`Add your first round for ${selectedApp.companyName} — whether it's an Online Assessment, Coding Round, or HR Chat.`}
                  actionLabel="Add First Round"
                  onAction={() => {
                    setEditingRound(null);
                    setRoundModalOpen(true);
                  }}
                />
              ) : (
                <div className="space-y-8">
                  {renderRoundSection(
                    'Upcoming Rounds',
                    CalendarClock,
                    groupedRounds.upcoming,
                    'No upcoming scheduled or rescheduled rounds.'
                  )}
                  {renderRoundSection(
                    'Pending / Not Scheduled',
                    Clock,
                    groupedRounds.pending,
                    'No pending unscheduled rounds.'
                  )}
                  {renderRoundSection(
                    'Completed Rounds',
                    CheckCircle2,
                    groupedRounds.completed,
                    'No completed rounds recorded yet.'
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <RoundFormModal
        isOpen={roundModalOpen}
        onClose={() => {
          setRoundModalOpen(false);
          setEditingRound(null);
        }}
        onSave={handleSaveRound}
        initialData={editingRound}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingRound)}
        onClose={() => setDeletingRound(null)}
        onConfirm={async () => {
          try {
            await deleteInterviewRound(selectedApp.id, deletingRound.id);
            addToast(`Removed round "${deletingRound.roundName}"`, 'info');
          } catch (err) {
            addToast(err?.message || 'Failed to delete interview round.', 'error');
          }
        }}
        title="Delete Interview Round"
        message={`Are you sure you want to delete "${deletingRound?.roundName}" from ${selectedApp?.companyName}?`}
        confirmLabel="Delete Round"
      />
    </div>
  );
}
