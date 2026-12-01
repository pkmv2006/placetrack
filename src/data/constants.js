export const APPLICATION_STATUSES = [
  'Interested',
  'Applied',
  'Assessment',
  'Shortlisted',
  'Interview',
  'Offer',
  'Rejected',
  'On Hold',
  'Withdrawn',
];

export const ACTIVE_STATUSES = [
  'Interested',
  'Applied',
  'Assessment',
  'Shortlisted',
  'Interview',
  'On Hold',
];

export const STATUS_CONFIG = {
  Interested: {
    badge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    dot: 'bg-slate-500',
    color: '#64748B',
  },
  Applied: {
    badge: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    dot: 'bg-blue-500',
    color: '#3B82F6',
  },
  Assessment: {
    badge: 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300 border-violet-200 dark:border-violet-800',
    dot: 'bg-violet-500',
    color: '#8B5CF6',
  },
  Shortlisted: {
    badge: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800',
    dot: 'bg-cyan-500',
    color: '#06B6D4',
  },
  Interview: {
    badge: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
    dot: 'bg-indigo-500',
    color: '#4F46E5',
  },
  Offer: {
    badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    dot: 'bg-emerald-500',
    color: '#10B981',
  },
  Rejected: {
    badge: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    dot: 'bg-rose-500',
    color: '#F43F5E',
  },
  'On Hold': {
    badge: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    dot: 'bg-amber-500',
    color: '#F59E0B',
  },
  Withdrawn: {
    badge: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400 border-zinc-200 dark:border-zinc-700',
    dot: 'bg-zinc-500',
    color: '#71717A',
  },
};

export const WORK_MODES = ['On-site', 'Hybrid', 'Remote'];

export const APPLICATION_SOURCES = [
  'Campus Placement',
  'LinkedIn',
  'Company Career Page',
  'Referral',
  'Wellfound',
  'Naukri / Internshala',
  'Other',
];

export const ROUND_TYPES = [
  'Online Assessment',
  'Aptitude Test',
  'Coding Round',
  'Technical Interview',
  'Managerial Interview',
  'HR Interview',
  'Group Discussion',
  'Final Interview',
  'Custom Round',
];

export const ROUND_STATUSES = [
  'Not Scheduled',
  'Scheduled',
  'Completed',
  'Passed',
  'Failed',
  'Rescheduled',
  'Cancelled',
];

export const ROUND_STATUS_CONFIG = {
  'Not Scheduled': 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  Scheduled: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  Completed: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  Passed: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  Failed: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  Rescheduled: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  Cancelled: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400',
};

export const INTERVIEW_MODES = ['Video Call', 'In-Person', 'Phone', 'Online Platform'];

export const PREP_CATEGORIES = [
  'Data Structures and Algorithms',
  'Aptitude',
  'Programming Languages',
  'Database Management Systems',
  'Operating Systems',
  'Computer Networks',
  'Software Engineering',
  'Communication Skills',
  'Mock Interviews',
];

export const EVENT_TYPES = [
  'Interview',
  'Deadline',
  'Assessment',
  'Prep / Study',
  'Career Fair',
  'Other',
];

export const EVENT_TYPE_CONFIG = {
  Interview: {
    badge: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
    dot: 'bg-indigo-500',
  },
  Deadline: {
    badge: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    dot: 'bg-rose-500',
  },
  Assessment: {
    badge: 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300 border-violet-200 dark:border-violet-800',
    dot: 'bg-violet-500',
  },
  'Prep / Study': {
    badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    dot: 'bg-emerald-500',
  },
  'Career Fair': {
    badge: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    dot: 'bg-amber-500',
  },
  Other: {
    badge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    dot: 'bg-slate-500',
  },
};

