import { useEffect, useMemo, useState } from 'react';
import {
  BookOpenCheck,
  CheckSquare,
  Square,
  Plus,
  Trash2,
  Clock,
  Award,
  Target,
  Loader2,
} from 'lucide-react';
import { usePlaceTrack } from '../context/PlaceTrackContext';
import { useToast } from '../context/ToastContext';
import { PREP_CATEGORIES } from '../data/constants';
import { formatDataSourceLabel, formatDate, toDateInputValue } from '../utils/helpers';
import { computePrepSummary } from '../utils/analyticsSelectors';
import { useGuardedSubmit } from '../hooks/useGuardedSubmit';
import EmptyState from '../components/common/EmptyState';
import CloudFallbackBanner from '../components/common/CloudFallbackBanner';
import CloudLoadingState from '../components/common/CloudLoadingState';

const PRIORITY_BADGE = {
  High: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  Medium: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  Low: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
};

export default function Preparation() {
  const {
    prepTopics,
    studySessions,
    mockInterviews,
    prepLoading,
    prepSource,
    prepError,
    profileLoading,
    profileSource,
    settings,
    updateSettings,
    addPrepTopic,
    togglePrepTopic,
    deletePrepTopic,
    addStudySession,
    deleteStudySession,
    addMockInterview,
    deleteMockInterview,
    refreshCloudData,
  } = usePlaceTrack();
  const { addToast } = useToast();
  const isLoading =
    prepLoading ||
    profileLoading ||
    prepSource === 'switching' ||
    profileSource === 'switching';

  const topicSubmit = useGuardedSubmit({ fallbackError: 'Failed to add topic.' });
  const sessionSubmit = useGuardedSubmit({ fallbackError: 'Failed to log study session.' });
  const mockSubmit = useGuardedSubmit({ fallbackError: 'Failed to record mock interview.' });
  const goalSubmit = useGuardedSubmit({ fallbackError: 'Failed to update daily study goal.' });

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicCategory, setNewTopicCategory] = useState(PREP_CATEGORIES[0]);
  const [newTopicPriority, setNewTopicPriority] = useState('High');

  const [sessionForm, setSessionForm] = useState(() => ({
    category: PREP_CATEGORIES[0],
    topic: '',
    durationMinutes: 60,
    date: toDateInputValue(new Date()),
    notes: '',
  }));

  const [mockForm, setMockForm] = useState(() => ({
    title: '',
    date: toDateInputValue(new Date()),
    score: 80,
    maxScore: 100,
    interviewer: '',
    feedback: '',
  }));

  const [goalInput, setGoalInput] = useState(settings.dailyStudyGoalMinutes || 120);

  useEffect(() => {
    setGoalInput(settings.dailyStudyGoalMinutes || 120);
  }, [settings.dailyStudyGoalMinutes]);

  const overallStats = useMemo(
    () =>
      computePrepSummary(
        prepTopics,
        studySessions,
        mockInterviews,
        settings.dailyStudyGoalMinutes
      ),
    [prepTopics, studySessions, mockInterviews, settings.dailyStudyGoalMinutes]
  );

  const categoryProgress = useMemo(() => {
    return PREP_CATEGORIES.map((cat) => {
      const items = prepTopics.filter((t) => t.category === cat);
      const done = items.filter((t) => t.completed).length;
      const pct = items.length > 0 ? Math.round((done / items.length) * 100) : 0;
      return { category: cat, total: items.length, done, pct };
    });
  }, [prepTopics]);

  const filteredTopics = useMemo(() => {
    if (selectedCategory === 'All') return prepTopics;
    return prepTopics.filter((t) => t.category === selectedCategory);
  }, [prepTopics, selectedCategory]);

  const handleAddTopic = async (e) => {
    e.preventDefault();
    if (topicSubmit.isSubmitting) return;
    if (!newTopicTitle.trim()) {
      addToast('Please enter a topic title.', 'error');
      return;
    }
    await topicSubmit.run(
      () =>
        addPrepTopic({
          title: newTopicTitle.trim(),
          category: newTopicCategory,
          priority: newTopicPriority,
          notes: '',
        }),
      {
        onSuccess: () => {
          setNewTopicTitle('');
          addToast('Preparation topic added', 'success');
        },
        onError: (msg) => addToast(msg, 'error'),
      }
    );
  };

  const handleAddSession = async (e) => {
    e.preventDefault();
    if (sessionSubmit.isSubmitting) return;
    if (!sessionForm.topic.trim()) {
      addToast('Please enter what you studied.', 'error');
      return;
    }
    const mins = Number(sessionForm.durationMinutes);
    if (!Number.isFinite(mins) || mins <= 0) {
      addToast('Study duration must be greater than 0 minutes.', 'error');
      return;
    }
    await sessionSubmit.run(
      () =>
        addStudySession({
          ...sessionForm,
          durationMinutes: Math.round(mins),
        }),
      {
        onSuccess: () => {
          setSessionForm((prev) => ({ ...prev, topic: '', notes: '' }));
          addToast('Study session logged', 'success');
        },
        onError: (msg) => addToast(msg, 'error'),
      }
    );
  };

  const handleAddMock = async (e) => {
    e.preventDefault();
    if (mockSubmit.isSubmitting) return;
    if (!mockForm.title.trim()) {
      addToast('Please enter a mock interview title.', 'error');
      return;
    }
    const score = Number(mockForm.score);
    const maxScore = Number(mockForm.maxScore);
    if (!Number.isFinite(score) || score < 0 || !Number.isFinite(maxScore) || maxScore <= 0) {
      addToast('Please enter valid score and max score values.', 'error');
      return;
    }
    if (score > maxScore) {
      addToast('Score cannot exceed max score.', 'error');
      return;
    }
    await mockSubmit.run(
      () =>
        addMockInterview({
          ...mockForm,
          category: 'Mock Interviews',
          score,
          maxScore,
        }),
      {
        onSuccess: () => {
          setMockForm((prev) => ({ ...prev, title: '', interviewer: '', feedback: '' }));
          addToast('Mock interview score recorded', 'success');
        },
        onError: (msg) => addToast(msg, 'error'),
      }
    );
  };

  const inputCls =
    'w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40';

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Preparation Tracker
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Master core CS subjects, track daily study goals, and log mock interview performance •{' '}
            {formatDataSourceLabel(prepSource)}
          </p>
        </div>
        <CloudLoadingState
          label="Loading preparation topics, study sessions, and goals..."
          variant="preparation"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Preparation Tracker
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Master core CS subjects, track daily study goals, and log mock interview performance •{' '}
          {formatDataSourceLabel(prepSource)}
        </p>
      </div>

      <CloudFallbackBanner
        moduleName="Preparation Tracker"
        source={prepSource}
        error={prepError}
        onRetry={refreshCloudData}
      />

      {/* Top Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Overall Progress
            </span>
            <BookOpenCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {overallStats.percent}%
          </p>
          <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 mt-3 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400 transition-all duration-300"
              style={{ width: `${overallStats.percent}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2.5 tabular-nums">
            {overallStats.completed} of {overallStats.total} topics completed
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Daily Study Goal
            </span>
            <Target className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {overallStats.todayMinutes}{' '}
            <span className="text-base font-normal text-slate-500">/ {overallStats.goal} min</span>
          </p>
          <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 mt-3 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${overallStats.goalPercent}%` }}
            />
          </div>
          <div className="flex items-center gap-2 mt-2.5">
            <input
              type="number"
              min={15}
              max={720}
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              className="w-20 px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 tabular-nums"
            />
            <button
              type="button"
              disabled={goalSubmit.isSubmitting}
              onClick={async () => {
                if (goalSubmit.isSubmitting) return;
                const parsedGoal = Number(goalInput);
                if (!Number.isFinite(parsedGoal) || parsedGoal < 1) {
                  addToast('Daily study goal must be at least 1 minute.', 'error');
                  return;
                }
                await goalSubmit.run(
                  async () => await updateSettings({ dailyStudyGoalMinutes: Math.round(parsedGoal) }),
                  {
                    onSuccess: () => addToast('Daily study goal updated', 'success'),
                    onError: (msg) => addToast(msg, 'error'),
                  }
                );
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline disabled:opacity-50 disabled:pointer-events-none"
            >
              {goalSubmit.isSubmitting && <Loader2 className="w-3 h-3 animate-spin" />}
              {goalSubmit.isSubmitting ? 'Saving...' : 'Update Goal (min/day)'}
            </button>
          </div>
          {goalSubmit.submitError && (
            <p role="alert" className="text-[11px] text-rose-600 dark:text-rose-400 mt-1.5">
              {goalSubmit.submitError}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Mock Interview Avg
            </span>
            <Award className="w-5 h-5 text-amber-500" />
          </div>
          <p className="text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {mockInterviews.length > 0 ? `${overallStats.avgMock}%` : '—'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 tabular-nums">
            {mockInterviews.length} mock interview{mockInterviews.length === 1 ? '' : 's'} recorded
          </p>
        </div>
      </div>

      {/* Category Progress Grid */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
          Category-wise Progress
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {categoryProgress.map((cat) => (
            <button
              key={cat.category}
              type="button"
              onClick={() =>
                setSelectedCategory((prev) => (prev === cat.category ? 'All' : cat.category))
              }
              className={`text-left p-4 rounded-xl border transition-all ${
                selectedCategory === cat.category
                  ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30 shadow-2xs'
                  : 'border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-medium mb-2.5">
                <span className="text-slate-800 dark:text-slate-200 truncate font-semibold">
                  {cat.category}
                </span>
                <span
                  className={`font-semibold shrink-0 tabular-nums ${
                    cat.pct === 100 && cat.total > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-indigo-600 dark:text-indigo-400'
                  }`}
                >
                  {cat.done}/{cat.total} ({cat.pct}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    cat.pct === 100 && cat.total > 0
                      ? 'bg-emerald-500'
                      : 'bg-indigo-600 dark:bg-indigo-400'
                  }`}
                  style={{ width: `${cat.pct}%` }}
                />
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Topics Checklist + Add Topic */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Preparation Topics {selectedCategory !== 'All' && `• ${selectedCategory}`}
          </h3>
          {selectedCategory !== 'All' && (
            <button
              type="button"
              onClick={() => setSelectedCategory('All')}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Show All Categories
            </button>
          )}
        </div>

        <form onSubmit={handleAddTopic} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            value={newTopicTitle}
            onChange={(e) => setNewTopicTitle(e.target.value)}
            placeholder="Add a topic (e.g., Binary Search on Answers)..."
            className={`${inputCls} sm:col-span-5`}
          />
          <select
            value={newTopicCategory}
            onChange={(e) => setNewTopicCategory(e.target.value)}
            className={`${inputCls} sm:col-span-4`}
          >
            {PREP_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={newTopicPriority}
            onChange={(e) => setNewTopicPriority(e.target.value)}
            className={`${inputCls} sm:col-span-1`}
          >
            <option value="High">High</option>
            <option value="Medium">Med</option>
            <option value="Low">Low</option>
          </select>
          <button
            type="submit"
            disabled={topicSubmit.isSubmitting}
            className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 disabled:pointer-events-none text-white shadow-xs transition-colors"
          >
            {topicSubmit.isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            {topicSubmit.isSubmitting ? 'Saving...' : 'Add'}
          </button>
        </form>
        {topicSubmit.submitError && (
          <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
            {topicSubmit.submitError}
          </p>
        )}

        {filteredTopics.length === 0 ? (
          <EmptyState
            icon={BookOpenCheck}
            title="No topics in this category"
            description="Add topics above to track your preparation progress."
          />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredTopics.map((topic) => (
              <div
                key={topic.id}
                className="py-3 flex items-center justify-between gap-3 group hover:bg-slate-50/60 dark:hover:bg-slate-800/25 px-2 -mx-2 rounded-xl transition-colors"
              >
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await togglePrepTopic(topic.id);
                    } catch (err) {
                      addToast(err?.message || 'Failed to update topic.', 'error');
                    }
                  }}
                  className="flex items-start gap-3 text-left flex-1 min-w-0"
                >
                  {topic.completed ? (
                    <CheckSquare className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-5 h-5 text-slate-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-medium ${
                        topic.completed
                          ? 'line-through text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {topic.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {topic.category}
                    </p>
                  </div>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                      PRIORITY_BADGE[topic.priority] || PRIORITY_BADGE.Medium
                    }`}
                  >
                    {topic.priority}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await deletePrepTopic(topic.id);
                        addToast('Topic removed', 'info');
                      } catch (err) {
                        addToast(err?.message || 'Failed to delete topic.', 'error');
                      }
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                    aria-label="Delete topic"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Grid: Study Sessions & Mock Interview Scores */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Study Sessions */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Study Sessions
          </h3>

          <form onSubmit={handleAddSession} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={sessionForm.category}
                onChange={(e) => setSessionForm((p) => ({ ...p, category: e.target.value }))}
                className={inputCls}
              >
                {PREP_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={5}
                max={600}
                value={sessionForm.durationMinutes}
                onChange={(e) =>
                  setSessionForm((p) => ({ ...p, durationMinutes: e.target.value }))
                }
                placeholder="Minutes"
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={sessionForm.topic}
                onChange={(e) => setSessionForm((p) => ({ ...p, topic: e.target.value }))}
                placeholder="What did you study?"
                className={`${inputCls} sm:col-span-2`}
              />
              <input
                type="date"
                value={sessionForm.date}
                onChange={(e) => setSessionForm((p) => ({ ...p, date: e.target.value }))}
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              disabled={sessionSubmit.isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 disabled:pointer-events-none text-white shadow-xs transition-colors"
            >
              {sessionSubmit.isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {sessionSubmit.isSubmitting ? 'Saving...' : 'Log Study Session'}
            </button>
            {sessionSubmit.submitError && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {sessionSubmit.submitError}
              </p>
            )}
          </form>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {studySessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-white truncate">{s.topic}</p>
                  <p className="text-slate-500 dark:text-slate-400 tabular-nums">
                    {s.category} • {s.durationMinutes} min • {formatDate(s.date)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteStudySession(s.id);
                      addToast('Study session removed', 'info');
                    } catch (err) {
                      addToast(err?.message || 'Failed to delete study session.', 'error');
                    }
                  }}
                  className="p-1 text-slate-400 hover:text-rose-500 transition-colors"
                  aria-label="Delete session"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Mock Interview Scores */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-500" />
            Mock Interview Scores
          </h3>

          <form onSubmit={handleAddMock} className="space-y-3">
            <input
              type="text"
              value={mockForm.title}
              onChange={(e) => setMockForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="Mock title (e.g., System Design Mock #2)"
              className={inputCls}
            />
            <div className="grid grid-cols-3 gap-2.5">
              <input
                type="number"
                min={0}
                value={mockForm.score}
                onChange={(e) => setMockForm((p) => ({ ...p, score: e.target.value }))}
                placeholder="Score"
                className={inputCls}
              />
              <input
                type="number"
                min={1}
                value={mockForm.maxScore}
                onChange={(e) => setMockForm((p) => ({ ...p, maxScore: e.target.value }))}
                placeholder="Max"
                className={inputCls}
              />
              <input
                type="date"
                value={mockForm.date}
                onChange={(e) => setMockForm((p) => ({ ...p, date: e.target.value }))}
                className={inputCls}
              />
            </div>
            <input
              type="text"
              value={mockForm.feedback}
              onChange={(e) => setMockForm((p) => ({ ...p, feedback: e.target.value }))}
              placeholder="Key takeaway / feedback"
              className={inputCls}
            />
            <button
              type="submit"
              disabled={mockSubmit.isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 disabled:pointer-events-none text-white shadow-xs transition-colors"
            >
              {mockSubmit.isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {mockSubmit.isSubmitting ? 'Saving...' : 'Record Mock Score'}
            </button>
            {mockSubmit.submitError && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {mockSubmit.submitError}
              </p>
            )}
          </form>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {mockInterviews.map((m) => (
              <div
                key={m.id}
                className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-white truncate">{m.title}</p>
                  <p className="text-slate-500 dark:text-slate-400 tabular-nums">
                    Score:{' '}
                    <strong className="text-indigo-600 dark:text-indigo-400">
                      {m.score}/{m.maxScore}
                    </strong>{' '}
                    • {formatDate(m.date)}
                  </p>
                  {m.feedback && (
                    <p className="text-slate-600 dark:text-slate-300 mt-1">{m.feedback}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await deleteMockInterview(m.id);
                      addToast('Mock interview removed', 'info');
                    } catch (err) {
                      addToast(err?.message || 'Failed to delete mock interview.', 'error');
                    }
                  }}
                  className="p-1 text-slate-400 hover:text-rose-500 transition-colors"
                  aria-label="Delete mock interview"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
