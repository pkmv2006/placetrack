import { ACTIVE_STATUSES, APPLICATION_STATUSES, STATUS_CONFIG } from '../data/constants.js';
import { getMonthLabel, parseSafeDate, parseSalaryValue, toDateInputValue } from './helpers.js';

export function computeDashboardStats(applications = []) {
  const apps = Array.isArray(applications) ? applications : [];
  const total = apps.length;
  const active = apps.filter((a) => ACTIVE_STATUSES.includes(a.status)).length;
  const applied = apps.filter((a) => a.status === 'Applied').length;
  const offers = apps.filter((a) => a.status === 'Offer').length;
  const rejected = apps.filter((a) => a.status === 'Rejected').length;

  // Deduplicate scheduled/rescheduled rounds by round ID so no round is double-counted
  const scheduledRoundIds = new Set();
  let anonymousCount = 0;
  apps.forEach((app) => {
    (app.rounds || []).forEach((r) => {
      if (r.status === 'Scheduled' || r.status === 'Rescheduled') {
        if (r.id) scheduledRoundIds.add(r.id);
        else anonymousCount += 1;
      }
    });
  });

  const scheduledInterviews = scheduledRoundIds.size + anonymousCount;
  const successRate = total > 0 ? Math.round((offers / total) * 100) : 0;

  return { total, active, applied, scheduledInterviews, offers, rejected, successRate };
}

export function computeMonthlyActivity(applications = []) {
  const apps = Array.isArray(applications) ? applications : [];
  const dated = apps
    .map((app) => ({ app, dateObj: parseSafeDate(app.applicationDate) }))
    .filter((item) => item.dateObj !== null)
    .sort((a, b) => a.dateObj - b.dateObj);

  if (dated.length === 0) return [];

  const map = new Map();
  let cumulative = 0;

  dated.forEach(({ dateObj }) => {
    const label = getMonthLabel(dateObj);
    cumulative += 1;
    const entry = map.get(label) || { month: label, applications: 0, monthly: 0, cumulative: 0 };
    entry.applications += 1;
    entry.monthly += 1;
    entry.cumulative = cumulative;
    map.set(label, entry);
  });

  return Array.from(map.values());
}

export function computeStatusDistribution(applications = []) {
  const apps = Array.isArray(applications) ? applications : [];
  const total = apps.length;
  if (total === 0) return [];

  const counts = {};
  apps.forEach((app) => {
    counts[app.status] = (counts[app.status] || 0) + 1;
  });

  return APPLICATION_STATUSES.filter((s) => counts[s] > 0).map((status) => ({
    name: status,
    value: counts[status],
    count: counts[status],
    percent: Math.round((counts[status] / total) * 100),
    color: STATUS_CONFIG[status]?.color || '#64748B',
  }));
}

export function computeUpcomingInterviews(applications = [], now = new Date(), limit = 5) {
  const apps = Array.isArray(applications) ? applications : [];
  const seenRoundIds = new Set();
  const list = [];

  apps.forEach((app) => {
    (app.rounds || []).forEach((round) => {
      if (round.status !== 'Scheduled' && round.status !== 'Rescheduled') return;
      if (round.id && seenRoundIds.has(round.id)) return;
      const dt = parseSafeDate(round.dateTime);
      if (!dt || dt < now) return;

      if (round.id) seenRoundIds.add(round.id);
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
    });
  });

  list.sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime));
  return typeof limit === 'number' ? list.slice(0, limit) : list;
}

export function computeUpcomingDeadlines(applications = [], now = new Date(), limit = 5) {
  const apps = Array.isArray(applications) ? applications : [];
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  return apps
    .filter((app) => {
      if (!app.deadline || ['Offer', 'Rejected', 'Withdrawn'].includes(app.status)) return false;
      const dl = parseSafeDate(app.deadline);
      if (!dl) return false;
      const dlEnd = new Date(dl.getFullYear(), dl.getMonth(), dl.getDate(), 23, 59, 59, 999);
      return dlEnd >= todayStart;
    })
    .sort((a, b) => parseSafeDate(a.deadline) - parseSafeDate(b.deadline))
    .slice(0, limit);
}

export function computeRecentApplications(applications = [], limit = 5) {
  const apps = Array.isArray(applications) ? applications : [];
  return [...apps]
    .sort((a, b) => {
      const dA = parseSafeDate(a.applicationDate)?.getTime() || 0;
      const dB = parseSafeDate(b.applicationDate)?.getTime() || 0;
      return dB - dA;
    })
    .slice(0, limit);
}

export function computePrepSummary(
  prepTopics = [],
  studySessions = [],
  mockInterviews = [],
  dailyGoalMinutes = 120,
  now = new Date()
) {
  const topics = Array.isArray(prepTopics) ? prepTopics : [];
  const sessions = Array.isArray(studySessions) ? studySessions : [];
  const mocks = Array.isArray(mockInterviews) ? mockInterviews : [];

  const total = topics.length;
  const completed = topics.filter((t) => Boolean(t.completed)).length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  const totalMinutes = sessions.reduce((sum, s) => sum + Math.max(0, Number(s.durationMinutes) || 0), 0);
  const totalHours = (totalMinutes / 60).toFixed(1);

  const todayStr = toDateInputValue(now);
  const todayMinutes = sessions
    .filter((s) => s.date === todayStr)
    .reduce((sum, s) => sum + Math.max(0, Number(s.durationMinutes) || 0), 0);
  const goal = Math.max(1, Number(dailyGoalMinutes) || 120);
  const goalPercent = Math.min(100, Math.round((todayMinutes / goal) * 100));

  const avgMock =
    mocks.length > 0
      ? Math.round(
          mocks.reduce((sum, m) => {
            const max = Number(m.maxScore) || 100;
            const score = Math.max(0, Number(m.score) || 0);
            return sum + (max > 0 ? (score / max) * 100 : 0);
          }, 0) / mocks.length
        )
      : 0;

  return {
    total,
    completed,
    percent,
    totalMinutes,
    totalHours,
    todayMinutes,
    goal,
    goalPercent,
    avgMock,
  };
}

export function computeAnalyticsMetrics(applications = []) {
  const apps = Array.isArray(applications) ? applications : [];
  const total = apps.length;

  if (total === 0) {
    return {
      total: 0,
      interviewConversionRate: 0,
      offerConversionRate: 0,
      avgRoundsPerApp: '0.0',
      offers: [],
      companyData: [],
      offerSalaryData: [],
    };
  }

  const reachedInterview = apps.filter(
    (a) =>
      ['Interview', 'Offer'].includes(a.status) ||
      (a.rounds &&
        a.rounds.some((r) => ['Scheduled', 'Completed', 'Passed', 'Failed'].includes(r.status)))
  ).length;

  const offers = apps.filter((a) => a.status === 'Offer');
  const totalRounds = apps.reduce((sum, a) => sum + (a.rounds?.length || 0), 0);

  const companyCounts = {};
  apps.forEach((a) => {
    const name = a.companyName || 'Unknown';
    companyCounts[name] = (companyCounts[name] || 0) + 1;
  });

  const companyData = Object.entries(companyCounts)
    .map(([company, count]) => ({ company, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  const offerSalaryData = offers
    .map((o) => ({
      company: o.companyName,
      role: o.jobRole,
      salaryText: o.salary || 'Not specified',
      numeric: parseSalaryValue(o.salary),
    }))
    .filter((o) => o.numeric !== null);

  return {
    total,
    interviewConversionRate: Math.round((reachedInterview / total) * 100),
    offerConversionRate: Math.round((offers.length / total) * 100),
    avgRoundsPerApp: (totalRounds / total).toFixed(1),
    offers,
    companyData,
    offerSalaryData,
  };
}

export function computeUpcomingNotifications(
  applications = [],
  notifSettings = {},
  now = new Date()
) {
  const apps = Array.isArray(applications) ? applications : [];
  const items = [];
  const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  if (notifSettings?.interviewReminders !== false) {
    apps.forEach((app) => {
      (app.rounds || []).forEach((round) => {
        if (
          (round.status === 'Scheduled' || round.status === 'Rescheduled') &&
          round.dateTime
        ) {
          const dt = parseSafeDate(round.dateTime);
          if (dt && dt >= now && dt <= inSevenDays) {
            items.push({
              id: `notif_rnd_${round.id}`,
              kind: 'interview',
              title: `${app.companyName}: ${round.roundName}`,
              dateTime: round.dateTime,
              route: '/interviews',
            });
          }
        }
      });
    });
  }

  if (notifSettings?.deadlineAlerts !== false) {
    apps.forEach((app) => {
      if (app.deadline && !['Offer', 'Rejected', 'Withdrawn'].includes(app.status)) {
        const dt = new Date(`${app.deadline}T23:59:59`);
        if (!Number.isNaN(dt.getTime()) && dt >= now && dt <= inSevenDays) {
          items.push({
            id: `notif_dl_${app.id}`,
            kind: 'deadline',
            title: `${app.companyName} application deadline`,
            dateTime: app.deadline,
            route: '/applications',
          });
        }
      }
    });
  }

  return items.sort((a, b) => new Date(a.dateTime) - new Date(b.dateTime));
}
