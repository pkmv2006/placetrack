import { useMemo } from 'react';
import { BarChart3, Award, TrendingUp, Layers, IndianRupee } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { usePlaceTrack } from '../context/PlaceTrackContext';
import { useTheme } from '../context/ThemeContext';
import { APPLICATION_STATUSES, STATUS_CONFIG } from '../data/constants';
import { getMonthLabel, parseSalaryValue } from '../utils/helpers';
import StatCard from '../components/dashboard/StatCard';
import EmptyState from '../components/common/EmptyState';

export default function Analytics() {
  const { applications } = usePlaceTrack();
  const { isDark } = useTheme();

  const metrics = useMemo(() => {
    const total = applications.length;
    if (total === 0) {
      return {
        total: 0,
        interviewConversionRate: 0,
        offerConversionRate: 0,
        avgRoundsPerApp: '0.0',
        offers: [],
      };
    }

    const reachedInterview = applications.filter(
      (a) =>
        ['Interview', 'Offer'].includes(a.status) ||
        (a.rounds &&
          a.rounds.some((r) => ['Scheduled', 'Completed', 'Passed', 'Failed'].includes(r.status)))
    ).length;

    const offers = applications.filter((a) => a.status === 'Offer');
    const totalRounds = applications.reduce((sum, a) => sum + (a.rounds?.length || 0), 0);

    return {
      total,
      interviewConversionRate: Math.round((reachedInterview / total) * 100),
      offerConversionRate: Math.round((offers.length / total) * 100),
      avgRoundsPerApp: (totalRounds / total).toFixed(1),
      offers,
    };
  }, [applications]);

  const timelineData = useMemo(() => {
    const map = new Map();
    const sorted = [...applications]
      .filter((a) => a.applicationDate)
      .sort((a, b) => new Date(a.applicationDate) - new Date(b.applicationDate));

    let cumulative = 0;
    sorted.forEach((app) => {
      const label = getMonthLabel(app.applicationDate);
      cumulative += 1;
      const existing = map.get(label) || { month: label, monthly: 0, cumulative: 0 };
      existing.monthly += 1;
      existing.cumulative = cumulative;
      map.set(label, existing);
    });

    return Array.from(map.values());
  }, [applications]);

  const statusData = useMemo(() => {
    const counts = {};
    applications.forEach((a) => {
      counts[a.status] = (counts[a.status] || 0) + 1;
    });
    return APPLICATION_STATUSES.filter((s) => counts[s] > 0).map((s) => ({
      name: s,
      count: counts[s],
      color: STATUS_CONFIG[s]?.color || '#64748B',
    }));
  }, [applications]);

  const companyData = useMemo(() => {
    const counts = {};
    applications.forEach((a) => {
      const name = a.companyName || 'Unknown';
      counts[name] = (counts[name] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([company, count]) => ({ company, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [applications]);

  const offerSalaryData = useMemo(() => {
    return metrics.offers
      .map((o) => ({
        company: o.companyName,
        role: o.jobRole,
        salaryText: o.salary || 'Not specified',
        numeric: parseSalaryValue(o.salary),
      }))
      .filter((o) => o.numeric !== null);
  }, [metrics.offers]);

  if (applications.length === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No analytics data yet"
        description="Add your placement applications to unlock conversion rates, monthly activity charts, and offer insights."
      />
    );
  }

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
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Placement Analytics
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
          Real-time insights derived from your {metrics.total} tracked applications.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Interview Conversion"
          value={`${metrics.interviewConversionRate}%`}
          subtitle="Reached interview / round stage"
          icon={TrendingUp}
          accent="indigo"
        />
        <StatCard
          title="Offer Conversion"
          value={`${metrics.offerConversionRate}%`}
          subtitle={`${metrics.offers.length} offer${metrics.offers.length === 1 ? '' : 's'} received`}
          icon={Award}
          accent="emerald"
        />
        <StatCard
          title="Avg Rounds / App"
          value={metrics.avgRoundsPerApp}
          subtitle="Across all applications"
          icon={Layers}
          accent="violet"
        />
        <StatCard
          title="Total Offers"
          value={metrics.offers.length}
          subtitle="Confirmed placements"
          icon={IndianRupee}
          accent="amber"
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Total Applications Over Time */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            Total Applications Over Time
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Cumulative growth of your placement pipeline
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timelineData} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="cumulative"
                  name="Total Applications"
                  stroke={isDark ? '#818CF8' : '#4F46E5'}
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Placement Activity */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            Monthly Placement Activity
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Applications submitted each month
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timelineData} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="month" stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  dataKey="monthly"
                  name="Applications"
                  fill={isDark ? '#818CF8' : '#4F46E5'}
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Applications by Status */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            Applications by Status
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Pipeline distribution across all stages
          </p>
          <div className="h-64 flex flex-col sm:flex-row items-center gap-4">
            <div className="w-full sm:w-1/2 h-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {statusData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} stroke="none" />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="w-full sm:w-1/2 space-y-2">
              {statusData.map((s) => (
                <div key={s.name} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                    {s.name}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                    {s.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Company-wise Distribution */}
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            Company-wise Applications
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Top companies in your tracker
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={companyData}
                layout="vertical"
                margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis type="number" stroke={axisColor} fontSize={12} allowDecimals={false} axisLine={false} />
                <YAxis
                  type="category"
                  dataKey="company"
                  stroke={axisColor}
                  fontSize={12}
                  width={90}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" name="Roles" fill="#10B981" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Salary / Package Overview for Offers */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
          Offer Package Overview
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Compensation breakdown for applications with Offer status
        </p>

        {metrics.offers.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
            No offers recorded yet. Once an application reaches the Offer stage, its package details
            will appear here.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-center">
            <div className="space-y-2.5">
              {metrics.offers.map((offer) => (
                <div
                  key={offer.id}
                  className="flex items-center justify-between p-4 rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {offer.companyName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{offer.jobRole}</p>
                  </div>
                  <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {offer.salary || 'Not specified'}
                  </span>
                </div>
              ))}
            </div>

            {offerSalaryData.length > 0 && (
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={offerSalaryData}
                    margin={{ top: 10, right: 16, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                    <XAxis dataKey="company" stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke={axisColor} fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="numeric" name="Package" fill="#10B981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
