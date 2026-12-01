import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  Activity,
  CalendarClock,
  Award,
  XCircle,
  TrendingUp,
  ArrowRight,
  Clock,
  BookOpenCheck,
  Plus,
  ExternalLink,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { usePlaceTrack } from '../context/PlaceTrackContext';
import { useTheme } from '../context/ThemeContext';
import { ACTIVE_STATUSES, APPLICATION_STATUSES, STATUS_CONFIG } from '../data/constants';
import { formatDate, formatDateTime, getMonthLabel } from '../utils/helpers';
import StatCard from '../components/dashboard/StatCard';
import CompanyAvatar from '../components/common/CompanyAvatar';
import { StatusBadge } from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';

export default function Dashboard() {
  const { profile, applications, prepTopics, studySessions } = usePlaceTrack();
  const { isDark } = useTheme();

  const stats = useMemo(() => {
    const total = applications.length;
    const active = applications.filter((a) => ACTIVE_STATUSES.includes(a.status)).length;
    const offers = applications.filter((a) => a.status === 'Offer').length;
    const rejected = applications.filter((a) => a.status === 'Rejected').length;

    let scheduledInterviews = 0;
    applications.forEach((app) => {
      (app.rounds || []).forEach((r) => {
        if (r.status === 'Scheduled' || r.status === 'Rescheduled') {
          scheduledInterviews += 1;
        }
      });
    });

    const successRate = total > 0 ? Math.round((offers / total) * 100) : 0;
    return { total, active, scheduledInterviews, offers, rejected, successRate };
  }, [applications]);

  const activityData = useMemo(() => {
    if (applications.length === 0) return [];
    const map = new Map();
    const sorted = [...applications]
      .filter((a) => a.applicationDate)
      .sort((a, b) => new Date(a.applicationDate) - new Date(b.applicationDate));

    sorted.forEach((app) => {
      const label = getMonthLabel(app.applicationDate);
      map.set(label, (map.get(label) || 0) + 1);
    });

    return Array.from(map.entries()).map(([month, count]) => ({ month, applications: count }));
  }, [applications]);

  const statusDistribution = useMemo(() => {
    const counts = {};
    applications.forEach((app) => {
      counts[app.status] = (counts[app.status] || 0) + 1;
    });
    const total = applications.length || 1;
    return APPLICATION_STATUSES.filter((s) => counts[s] > 0).map((status) => ({
      name: status,
      value: counts[status],
      percent: Math.round((counts[status] / total) * 100),
      color: STATUS_CONFIG[status]?.color || '#64748B',
    }));
  }, [applications]);

  const upcomingInterviews = useMemo(() => {
    const now = new Date();
    const list = [];
    applications.forEach((app) => {
      (app.rounds || []).forEach((round) => {
        if (
          (round.status === 'Scheduled' || round.status === 'Rescheduled') &&
          round.dateTime &&
          new Date(round.dateTime) >= now
        ) {
          list.push({
            id: round.id,
            appId: app.id,
            companyName: app.companyName,
            companyLogo: app.companyLogo,
            jobRole: app.jobRole,
            roundName: round.roundName,
            roundType: round.roundType,
            dateTime: round.dateTime,
            mode: round.mode,
            meetingLink: round.meetingLink,
          });
        }
      });
    });
    return list.sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime)).slice(0, 5);
  }, [applications]);

  const recentApplications = useMemo(() => {
    return [...applications]
      .sort((a, b) => new Date(b.applicationDate || 0) - new Date(a.applicationDate || 0))
      .slice(0, 5);
  }, [applications]);

  const upcomingDeadlines = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return applications
      .filter(
        (app) =>
          app.deadline &&
          !['Offer', 'Rejected', 'Withdrawn'].includes(app.status) &&
          new Date(`${app.deadline}T23:59:59`) >= today
      )
      .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
      .slice(0, 5);
  }, [applications]);

  const prepProgress = useMemo(() => {
    const total = prepTopics.length;
    const completed = prepTopics.filter((t) => t.completed).length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    const totalMinutes = studySessions.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
    return { total, completed, percent, totalHours: (totalMinutes / 60).toFixed(1) };
  }, [prepTopics, studySessions]);

  const firstName = profile.fullName?.split(' ')[0] || 'Student';
  const axisColor = isDark ? '#94A3B8' : '#64748B';
  const gridColor = isDark ? '#263248' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: isDark ? '#172033' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '12px',
    color: isDark ? '#F8FAFC' : '#1E293B',
    fontSize: '12px',
    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
  };

  return (
    <div className="space-y-6">
      {/* Header action row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Welcome back, {firstName}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Here is your live placement pipeline, upcoming interviews, and preparation progress.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/preparation"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#172033] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <BookOpenCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Log Prep
          </Link>
          <Link
            to="/applications"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4" />
            Applications
          </Link>
        </div>
      </div>

      {/* 6 Dynamic KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          title="Total Applications"
          value={stats.total}
          subtitle="All tracked roles"
          icon={Briefcase}
          accent="indigo"
        />
        <StatCard
          title="Active Pipeline"
          value={stats.active}
          subtitle="In-progress applications"
          icon={Activity}
          accent="blue"
        />
        <StatCard
          title="Interviews Scheduled"
          value={stats.scheduledInterviews}
          subtitle="Upcoming / rescheduled"
          icon={CalendarClock}
          accent="violet"
        />
        <StatCard
          title="Offers Received"
          value={stats.offers}
          subtitle="Confirmed offers"
          icon={Award}
          accent="emerald"
        />
        <StatCard
          title="Rejected"
          value={stats.rejected}
          subtitle="Closed applications"
          icon={XCircle}
          accent="rose"
        />
        <StatCard
          title="Success Rate"
          value={`${stats.successRate}%`}
          subtitle={stats.total > 0 ? `${stats.offers} of ${stats.total} total` : 'No applications yet'}
          icon={TrendingUp}
          accent="amber"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Application Activity Chart */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Application Activity
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Monthly submission volume based on your logged applications
              </p>
            </div>
            <Link
              to="/analytics"
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
            >
              Deep Analytics <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {activityData.length === 0 ? (
            <EmptyState
              icon={TrendingUp}
              title="No application activity yet"
              description="Add your first application to visualize your submission trend."
            />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activityData} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="dashActivityGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="month" stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="applications"
                    name="Applications"
                    stroke={isDark ? '#818CF8' : '#4F46E5'}
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#dashActivityGrad)"
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Status Distribution Chart */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs flex flex-col">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Status Distribution
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-3">
            Current breakdown across stages
          </p>

          {statusDistribution.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              No application data available.
            </div>
          ) : (
            <>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={46}
                      outerRadius={72}
                      paddingAngle={3}
                      dataKey="value"
                    >
                      {statusDistribution.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(val, name, props) => [`${val} (${props.payload.percent}%)`, name]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                {statusDistribution.map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate">{item.name}</span>
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white ml-1 tabular-nums">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Bottom Grid: Upcoming Interviews, Deadlines, Recent Activity, Prep Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Interviews */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Upcoming Interviews
            </h3>
            <Link
              to="/interviews"
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
            >
              View Tracker <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {upcomingInterviews.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No upcoming interviews"
              description="Schedule interview rounds inside the Interview Tracker to see them here."
            />
          ) : (
            <div className="space-y-2.5">
              {upcomingInterviews.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 hover:border-slate-200 dark:hover:border-slate-700 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CompanyAvatar name={item.companyName} logoUrl={item.companyLogo} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {item.companyName} • {item.roundName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {formatDateTime(item.dateTime)} • {item.mode}
                      </p>
                    </div>
                  </div>
                  {item.meetingLink ? (
                    <a
                      href={item.meetingLink}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25 transition-colors"
                    >
                      Join <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="shrink-0 text-xs font-medium text-slate-400">{item.roundType}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Deadlines */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Upcoming Deadlines
            </h3>
            <Link
              to="/calendar"
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
            >
              Open Calendar <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <EmptyState
              icon={Clock}
              title="No pending deadlines"
              description="Add application deadlines when creating or editing applications."
            />
          ) : (
            <div className="space-y-2.5">
              {upcomingDeadlines.map((app) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 hover:border-slate-200 dark:hover:border-slate-700 transition-colors"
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
                  <div className="text-right shrink-0">
                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      Due {formatDate(app.deadline)}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{app.status}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Application Activity */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Recent Applications
            </h3>
            <Link
              to="/applications"
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentApplications.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title="No applications yet"
              description="Start tracking your placement applications to see recent activity."
            />
          ) : (
            <div className="space-y-2.5">
              {recentApplications.map((app) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CompanyAvatar name={app.companyName} logoUrl={app.companyLogo} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {app.companyName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {app.jobRole} • {formatDate(app.applicationDate)}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={app.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Placement Preparation Progress */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Preparation Progress
              </h3>
              <Link
                to="/preparation"
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
              >
                Open Prep Tracker <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="p-4 sm:p-5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-200 flex items-center gap-2">
                  <BookOpenCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  Overall Syllabus Readiness
                </span>
                <span className="text-xl font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                  {prepProgress.percent}%
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400 transition-all duration-300"
                  style={{ width: `${prepProgress.percent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mt-3 tabular-nums">
                <span>
                  {prepProgress.completed} of {prepProgress.total} topics completed
                </span>
                <span>{prepProgress.totalHours} hrs logged</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Keep logging daily study sessions and mock scores.</span>
            <Link
              to="/preparation"
              className="font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Log Session
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
