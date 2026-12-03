import {
  APPLICATION_STATUSES,
  EVENT_TYPES,
  INTERVIEW_MODES,
  PREP_CATEGORIES,
  ROUND_STATUSES,
  ROUND_TYPES,
  WORK_MODES,
} from '../data/constants';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from '../data/sampleData';
import { RESUME_BUCKET, isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  createApplicationRecord,
  getApplications,
  isUuid,
  updateApplicationRecord,
} from './applicationService';
import {
  createCalendarEventRecord,
  getCalendarEvents,
  updateCalendarEventRecord,
} from './calendarService';
import {
  createInterviewRoundRecord,
  getAllInterviewRounds,
  updateInterviewRoundRecord,
} from './interviewService';
import {
  createMockInterviewRecord,
  createPreparationTopicRecord,
  createStudySessionRecord,
  getMockInterviews,
  getPreparationTopics,
  getStudySessions,
  updateMockInterviewRecord,
  updatePreparationTopicRecord,
  updateStudySessionRecord,
} from './preparationService';
import {
  createUserProfile,
  getUserProfile,
  updateUserProfile,
  updateUserSettings,
} from './profileService';
import { getResumes, uploadResumeRecord, validateResumeFile } from './resumeService';
import { STORAGE_KEYS, getAllResumeBlobs, getResumeBlob } from './storage';

const MIGRATION_LEDGER_PREFIX = 'placetrack_migration_ledger_';

const SAMPLE_RESUME_IDS = new Set(['res_sample_1', 'res_sample_2']);
const SAMPLE_APP_IDS = new Set([
  'app_sample_1',
  'app_sample_2',
  'app_sample_3',
  'app_sample_4',
  'app_sample_5',
  'app_sample_6',
  'app_sample_7',
]);
const SAMPLE_EVENT_IDS = new Set(['evt_sample_1', 'evt_sample_2', 'evt_sample_3']);
const SAMPLE_PREP_IDS = new Set([
  'prep_1',
  'prep_2',
  'prep_3',
  'prep_4',
  'prep_5',
  'prep_6',
  'prep_7',
  'prep_8',
  'prep_9',
  'prep_10',
  'prep_11',
]);
const SAMPLE_SESSION_IDS = new Set(['sess_1', 'sess_2', 'sess_3']);
const SAMPLE_MOCK_IDS = new Set(['mock_1', 'mock_2']);

const PRIORITIES = new Set(['High', 'Medium', 'Low']);

const REQUIRED_CORE_TABLES = [
  'profiles',
  'resumes',
  'applications',
  'interview_rounds',
  'calendar_events',
  'preparation_topics',
  'study_sessions',
  'mock_interviews',
];

export const MIGRATION_CATEGORIES = [
  'profile_settings',
  'resume',
  'application',
  'interview_round',
  'calendar_event',
  'preparation_topic',
  'study_session',
  'mock_interview',
];

function resolveClient(options = {}) {
  if ('client' in options) {
    return options.client || null;
  }
  return isSupabaseConfigured ? supabase : null;
}

function resolveStorage(options = {}) {
  if ('storage' in options) {
    return options.storage || null;
  }
  return typeof localStorage !== 'undefined' ? localStorage : null;
}

function resolveGetResumeBlob(options = {}) {
  if ('getResumeBlob' in options) {
    return options.getResumeBlob;
  }
  return getResumeBlob;
}

function resolveGetAllResumeBlobs(options = {}) {
  if ('getAllResumeBlobs' in options) {
    return options.getAllResumeBlobs;
  }
  if ('getResumeBlob' in options) {
    return null;
  }
  return getAllResumeBlobs;
}

function readJson(storage, key, fallback) {
  if (!storage || typeof storage.getItem !== 'function') return fallback;
  try {
    const raw = storage.getItem(key);
    if (raw === null || raw === undefined) return fallback;
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch {
    return fallback;
  }
}

function writeJson(storage, key, value) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function normalizeStr(val) {
  return String(val || '').trim().toLowerCase();
}

function stableHash(value) {
  const str = JSON.stringify(value ?? '');
  let hash = 5381;
  for (let i = 0; i < str.length; i += 1) {
    hash = ((hash << 5) + hash + str.charCodeAt(i)) | 0;
  }
  return (hash >>> 0).toString(16);
}

function isValidDateString(value) {
  if (!value) return false;
  const d = new Date(value);
  return !Number.isNaN(d.getTime());
}

function toDayKey(dateStr) {
  if (!dateStr) return '';
  const str = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toDayKeys(dateStr) {
  if (!dateStr) return [];
  const str = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return [str];
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return [];
  const localDay = toDayKey(str);
  const utcDay = d.toISOString().slice(0, 10);
  return localDay === utcDay ? [localDay] : [localDay, utcDay];
}

function extractMissingTableError(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('could not find the table') ||
    msg.includes('does not exist')
  );
}

function extractPermissionError(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return code === '42501' || msg.includes('permission denied') || msg.includes('policy');
}

function isForeignRecord(record, userId) {
  if (!record || typeof record !== 'object' || !userId) return false;
  const recUserId = record.userId || record.user_id || record.ownerId;
  if (recUserId && recUserId !== userId) return true;
  return false;
}

function isForeignProfile(profile, userId) {
  if (!profile || typeof profile !== 'object' || !userId) return false;
  if (profile.userId && profile.userId !== userId) return true;
  if (profile.user_id && profile.user_id !== userId) return true;
  if (profile.id && isUuid(profile.id) && profile.id !== userId) return true;
  return false;
}

export function isSampleRecord(category, record) {
  if (!record || typeof record !== 'object') return false;
  if (record.isSample === true) return true;

  if (category === 'profile') {
    if (record.isSample === false) return false;
    return (
      normalizeStr(record.email) === normalizeStr(DEFAULT_PROFILE.email) &&
      normalizeStr(record.fullName) === normalizeStr(DEFAULT_PROFILE.fullName)
    );
  }

  if (record.isSample === false) return false;

  const id = String(record.id || '').trim();
  switch (category) {
    case 'resume':
      return SAMPLE_RESUME_IDS.has(id) || /^res_sample_/i.test(id);
    case 'application':
      return SAMPLE_APP_IDS.has(id) || /^app_sample_/i.test(id);
    case 'interview_round':
      return /^rnd_s\d+_/i.test(id);
    case 'calendar_event':
      return SAMPLE_EVENT_IDS.has(id) || /^evt_sample_/i.test(id);
    case 'preparation_topic':
      return SAMPLE_PREP_IDS.has(id);
    case 'study_session':
      return SAMPLE_SESSION_IDS.has(id);
    case 'mock_interview':
      return SAMPLE_MOCK_IDS.has(id);
    default:
      return false;
  }
}

function areSettingsCustomized(settings, theme) {
  const s = settings || {};
  const notif = s.notifications || {};
  const goalChanged =
    s.dailyStudyGoalMinutes !== undefined &&
    Number(s.dailyStudyGoalMinutes) !== Number(DEFAULT_SETTINGS.dailyStudyGoalMinutes);
  const notifChanged =
    notif.interviewReminders === false ||
    notif.deadlineAlerts === false ||
    notif.dailyPrepNudge === false;
  const themeChanged = theme === 'light' || theme === 'dark';
  return goalChanged || notifChanged || themeChanged;
}

const DEFAULT_PROFILE_SKILLS_KEY = DEFAULT_PROFILE.skills.map(normalizeStr).join('|');

const PROFILE_FIELD_SPECS = [
  { key: 'fullName', label: 'Full Name', kind: 'text', category: 'profile' },
  {
    key: 'email',
    label: 'Email (Auth Identity)',
    kind: 'email',
    category: 'profile',
    identityProtected: true,
  },
  { key: 'college', label: 'College / University', kind: 'text', category: 'profile' },
  { key: 'degree', label: 'Degree', kind: 'text', category: 'profile' },
  { key: 'department', label: 'Department / Branch', kind: 'text', category: 'profile' },
  { key: 'graduationYear', label: 'Graduation Year', kind: 'text', category: 'profile' },
  { key: 'skills', label: 'Skills', kind: 'array', category: 'profile' },
  { key: 'linkedinUrl', label: 'LinkedIn URL', kind: 'url', category: 'profile' },
  { key: 'githubUrl', label: 'GitHub URL', kind: 'url', category: 'profile' },
  { key: 'portfolioUrl', label: 'Portfolio URL', kind: 'url', category: 'profile' },
];

function normalizeProfileUrl(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/+$/, '');
}

function hasStrongSampleProfileMarkers(profile = {}) {
  if (!profile || typeof profile !== 'object') return false;
  if (normalizeStr(profile.fullName) === normalizeStr(DEFAULT_PROFILE.fullName)) return true;
  if (normalizeStr(profile.email) === normalizeStr(DEFAULT_PROFILE.email)) return true;
  if (normalizeProfileUrl(profile.linkedinUrl) === normalizeProfileUrl(DEFAULT_PROFILE.linkedinUrl)) return true;
  if (normalizeProfileUrl(profile.githubUrl) === normalizeProfileUrl(DEFAULT_PROFILE.githubUrl)) return true;
  if (normalizeProfileUrl(profile.portfolioUrl) === normalizeProfileUrl(DEFAULT_PROFILE.portfolioUrl)) return true;
  if (normalizeStr(profile.college) === normalizeStr(DEFAULT_PROFILE.college)) return true;
  if (normalizeStr(profile.department) === normalizeStr(DEFAULT_PROFILE.department)) return true;
  if (
    Array.isArray(profile.skills) &&
    profile.skills.length === DEFAULT_PROFILE.skills.length &&
    profile.skills.map(normalizeStr).join('|') === DEFAULT_PROFILE_SKILLS_KEY
  ) {
    return true;
  }
  return false;
}

export function isSampleProfileFieldValue(field, value, profileContext = {}) {
  if (field === 'skills') {
    if (!Array.isArray(value) || value.length !== DEFAULT_PROFILE.skills.length) return false;
    return value.map(normalizeStr).join('|') === DEFAULT_PROFILE_SKILLS_KEY;
  }
  const str = String(value || '').trim();
  if (!str) return false;

  if (field === 'linkedinUrl' || field === 'githubUrl' || field === 'portfolioUrl') {
    const defUrl = normalizeProfileUrl(DEFAULT_PROFILE[field]);
    return Boolean(defUrl && normalizeProfileUrl(str) === defUrl);
  }
  if (field === 'fullName' || field === 'email' || field === 'college' || field === 'department') {
    const defVal = normalizeStr(DEFAULT_PROFILE[field]);
    return Boolean(defVal && normalizeStr(str) === defVal);
  }
  if (field === 'degree' || field === 'graduationYear') {
    const defVal = normalizeStr(DEFAULT_PROFILE[field]);
    if (!defVal || normalizeStr(str) !== defVal) return false;
    return Boolean(profileContext?.isSample === true || hasStrongSampleProfileMarkers(profileContext));
  }
  return false;
}

function formatProfileFieldDisplay(spec, val) {
  if (spec.kind === 'array') {
    return Array.isArray(val) && val.length > 0 ? val.join(', ') : '';
  }
  return String(val || '').trim();
}

function hasProfileFieldValue(spec, val) {
  if (spec.kind === 'array') {
    return Array.isArray(val) && val.length > 0;
  }
  return Boolean(String(val || '').trim());
}

function profileFieldValuesMatch(spec, localVal, cloudVal) {
  if (spec.kind === 'array') {
    const a = Array.isArray(localVal) ? [...localVal].map(normalizeStr).filter(Boolean).sort() : [];
    const b = Array.isArray(cloudVal) ? [...cloudVal].map(normalizeStr).filter(Boolean).sort() : [];
    return a.length === b.length && a.join('|') === b.join('|');
  }
  if (spec.kind === 'url') {
    return normalizeProfileUrl(localVal) === normalizeProfileUrl(cloudVal);
  }
  return normalizeStr(localVal) === normalizeStr(cloudVal);
}

function formatNotifDisplay(notif) {
  if (!notif || typeof notif !== 'object') return '';
  const merged = { ...DEFAULT_SETTINGS.notifications, ...notif };
  return [
    `Reminders: ${merged.interviewReminders ? 'on' : 'off'}`,
    `Deadlines: ${merged.deadlineAlerts ? 'on' : 'off'}`,
    `Nudge: ${merged.dailyPrepNudge ? 'on' : 'off'}`,
  ].join(', ');
}

function notificationsEqual(a, b) {
  const ma = { ...DEFAULT_SETTINGS.notifications, ...(a || {}) };
  const mb = { ...DEFAULT_SETTINGS.notifications, ...(b || {}) };
  return (
    Boolean(ma.interviewReminders) === Boolean(mb.interviewReminders) &&
    Boolean(ma.deadlineAlerts) === Boolean(mb.deadlineAlerts) &&
    Boolean(ma.dailyPrepNudge) === Boolean(mb.dailyPrepNudge)
  );
}

function buildComparisonFieldRow({
  key,
  label,
  category,
  localValue,
  cloudValue,
  rawLocalValue,
  rawCloudValue,
  hasLocalValue,
  hasCloudValue,
  isSampleLocal,
  identityProtected,
  status,
  willAutoMigrate,
  cloudProfileExists,
}) {
  const cloudPresence = cloudProfileExists && hasCloudValue ? 'already_in_cloud' : 'missing_in_cloud';
  const localNature = !hasLocalValue ? 'empty' : isSampleLocal ? 'sample_default' : 'genuine_local';

  const statusMeta = {
    already_in_cloud: {
      statusLabel: 'Already in Cloud',
      note: identityProtected
        ? 'Matches authenticated cloud email (identity protected).'
        : 'Matches existing cloud value.',
    },
    cloud_only: {
      statusLabel: 'Already in Cloud',
      note: 'Present in cloud (no local value set).',
    },
    missing_in_cloud_genuine: {
      statusLabel: cloudProfileExists ? 'Missing in Cloud · Genuine Local' : 'Genuine Local · Eligible',
      note: cloudProfileExists
        ? 'Blank or default in cloud; safe to fill from genuine local value without overwriting populated fields.'
        : 'No cloud profile exists yet; genuine local value is eligible for initial upload.',
    },
    sample_default: {
      statusLabel: 'Sample / Default (Blocked)',
      note: hasCloudValue
        ? 'Known sample/default local value blocked; existing cloud value preserved.'
        : 'Known sample/default local value blocked; will never auto-fill even a blank cloud field.',
    },
    manual_review: {
      statusLabel: 'Manual Review Required',
      note: 'Local and populated cloud values differ; existing cloud value is preserved.',
    },
    identity_protected: {
      statusLabel: 'Auth Identity Protected',
      note: 'Authenticated Supabase email/identity is preserved; local email never overwrites auth identity.',
    },
    both_empty: {
      statusLabel: 'Empty in Both',
      note: 'No value set locally or in cloud.',
    },
  };

  const meta = statusMeta[status] || statusMeta.both_empty;

  return {
    key,
    label,
    category,
    localValue,
    cloudValue,
    rawLocalValue,
    rawCloudValue,
    hasLocalValue,
    hasCloudValue,
    isSampleLocal: Boolean(isSampleLocal),
    identityProtected: Boolean(identityProtected),
    cloudPresence,
    localNature,
    status,
    statusLabel: meta.statusLabel,
    note: meta.note,
    willAutoMigrate: Boolean(willAutoMigrate),
  };
}

export function analyzeProfileComparison(
  rawProfile,
  rawSettings,
  rawTheme,
  cloudProfileData = null,
  profMapping = null,
  options = {}
) {
  const cloudProfile = cloudProfileData?.profile || null;
  const cloudSettings = cloudProfileData?.settings || null;
  const cloudProfileExists = Boolean(cloudProfile?.id);
  const existingCloudCount = cloudProfileExists ? 1 : 0;
  const profileErrors = options.profileErrors || [];

  const cloudModifiedProtected = Boolean(
    cloudProfileExists &&
      profMapping?.status === 'migrated' &&
      profMapping.cloudUpdatedAt &&
      cloudProfile.updatedAt &&
      cloudProfile.updatedAt !== profMapping.cloudUpdatedAt
  );

  const profilePatch = {};
  const settingsPatch = {};
  const fields = [];

  PROFILE_FIELD_SPECS.forEach((spec) => {
    const rawLocal = rawProfile ? rawProfile[spec.key] : undefined;
    const rawCloud = cloudProfile ? cloudProfile[spec.key] : undefined;
    const hasLocal = hasProfileFieldValue(spec, rawLocal);
    const hasCloud = Boolean(cloudProfileExists && hasProfileFieldValue(spec, rawCloud));
    const isSample = hasLocal ? isSampleProfileFieldValue(spec.key, rawLocal, rawProfile || {}) : false;

    let status;
    let willAutoMigrate = false;

    if (!hasLocal) {
      status = hasCloud ? 'cloud_only' : 'both_empty';
    } else if (isSample) {
      status = 'sample_default';
    } else if (spec.identityProtected) {
      status = hasCloud && profileFieldValuesMatch(spec, rawLocal, rawCloud)
        ? 'already_in_cloud'
        : 'identity_protected';
    } else if (!cloudProfileExists) {
      status = 'missing_in_cloud_genuine';
      willAutoMigrate = true;
      profilePatch[spec.key] = spec.kind === 'array' ? [...rawLocal] : String(rawLocal).trim();
    } else if (!hasCloud) {
      status = 'missing_in_cloud_genuine';
      if (!cloudModifiedProtected) {
        willAutoMigrate = true;
        profilePatch[spec.key] = spec.kind === 'array' ? [...rawLocal] : String(rawLocal).trim();
      }
    } else if (profileFieldValuesMatch(spec, rawLocal, rawCloud)) {
      status = 'already_in_cloud';
    } else {
      status = 'manual_review';
    }

    fields.push(
      buildComparisonFieldRow({
        key: spec.key,
        label: spec.label,
        category: 'profile',
        localValue: formatProfileFieldDisplay(spec, rawLocal),
        cloudValue: cloudProfileExists ? formatProfileFieldDisplay(spec, rawCloud) : '',
        rawLocalValue: rawLocal ?? null,
        rawCloudValue: cloudProfileExists ? rawCloud ?? null : null,
        hasLocalValue: hasLocal,
        hasCloudValue: hasCloud,
        isSampleLocal: isSample,
        identityProtected: Boolean(spec.identityProtected),
        status,
        willAutoMigrate,
        cloudProfileExists,
      })
    );
  });

  // Preferences & Theme fields
  const rawGoal = rawSettings?.dailyStudyGoalMinutes;
  const hasLocalGoal = rawGoal !== undefined && rawGoal !== null && Number.isFinite(Number(rawGoal));
  const isDefaultGoal = hasLocalGoal && Number(rawGoal) === Number(DEFAULT_SETTINGS.dailyStudyGoalMinutes);
  const cloudGoal = cloudSettings?.dailyStudyGoalMinutes;
  const hasCloudGoal = cloudProfileExists && Number.isFinite(Number(cloudGoal));
  let goalStatus = 'both_empty';
  let goalAuto = false;
  if (!hasLocalGoal) {
    goalStatus = hasCloudGoal ? 'cloud_only' : 'both_empty';
  } else if (isDefaultGoal) {
    goalStatus = 'sample_default';
  } else if (!cloudProfileExists) {
    goalStatus = 'missing_in_cloud_genuine';
    goalAuto = true;
    settingsPatch.dailyStudyGoalMinutes = Number(rawGoal);
  } else if (Number(cloudGoal) === Number(rawGoal)) {
    goalStatus = 'already_in_cloud';
  } else if (Number(cloudGoal) === Number(DEFAULT_SETTINGS.dailyStudyGoalMinutes)) {
    goalStatus = 'missing_in_cloud_genuine';
    if (!cloudModifiedProtected) {
      goalAuto = true;
      settingsPatch.dailyStudyGoalMinutes = Number(rawGoal);
    }
  } else {
    goalStatus = 'manual_review';
  }
  fields.push(
    buildComparisonFieldRow({
      key: 'dailyStudyGoalMinutes',
      label: 'Daily Study Goal',
      category: 'settings',
      localValue: hasLocalGoal ? `${Number(rawGoal)} mins/day` : '',
      cloudValue: hasCloudGoal ? `${Number(cloudGoal)} mins/day` : '',
      rawLocalValue: hasLocalGoal ? Number(rawGoal) : null,
      rawCloudValue: hasCloudGoal ? Number(cloudGoal) : null,
      hasLocalValue: hasLocalGoal,
      hasCloudValue: hasCloudGoal,
      isSampleLocal: isDefaultGoal,
      identityProtected: false,
      status: goalStatus,
      willAutoMigrate: goalAuto,
      cloudProfileExists,
    })
  );

  const rawNotif = rawSettings?.notifications;
  const hasLocalNotif = Boolean(rawNotif && typeof rawNotif === 'object');
  const localNotifDefault =
    hasLocalNotif && notificationsEqual(rawNotif, DEFAULT_SETTINGS.notifications);
  const cloudNotif = cloudSettings?.notifications;
  const hasCloudNotif = Boolean(cloudProfileExists && cloudNotif && typeof cloudNotif === 'object');
  let notifStatus = 'both_empty';
  let notifAuto = false;
  if (!hasLocalNotif) {
    notifStatus = hasCloudNotif ? 'cloud_only' : 'both_empty';
  } else if (localNotifDefault) {
    notifStatus = 'sample_default';
  } else if (!cloudProfileExists) {
    notifStatus = 'missing_in_cloud_genuine';
    notifAuto = true;
    settingsPatch.notifications = { ...DEFAULT_SETTINGS.notifications, ...rawNotif };
  } else if (notificationsEqual(rawNotif, cloudNotif)) {
    notifStatus = 'already_in_cloud';
  } else if (notificationsEqual(cloudNotif, DEFAULT_SETTINGS.notifications)) {
    notifStatus = 'missing_in_cloud_genuine';
    if (!cloudModifiedProtected) {
      notifAuto = true;
      settingsPatch.notifications = { ...DEFAULT_SETTINGS.notifications, ...rawNotif };
    }
  } else {
    notifStatus = 'manual_review';
  }
  fields.push(
    buildComparisonFieldRow({
      key: 'notifications',
      label: 'Notification Preferences',
      category: 'settings',
      localValue: hasLocalNotif ? formatNotifDisplay(rawNotif) : '',
      cloudValue: hasCloudNotif ? formatNotifDisplay(cloudNotif) : '',
      rawLocalValue: hasLocalNotif ? rawNotif : null,
      rawCloudValue: hasCloudNotif ? cloudNotif : null,
      hasLocalValue: hasLocalNotif,
      hasCloudValue: hasCloudNotif,
      isSampleLocal: localNotifDefault,
      identityProtected: false,
      status: notifStatus,
      willAutoMigrate: notifAuto,
      cloudProfileExists,
    })
  );

  const normalizedLocalTheme = String(rawTheme || '').trim().toLowerCase();
  const hasLocalTheme = Boolean(normalizedLocalTheme);
  const isCustomLocalTheme = normalizedLocalTheme === 'light' || normalizedLocalTheme === 'dark';
  const cloudTheme = cloudProfileExists ? String(cloudSettings?.themePreference || 'system').trim().toLowerCase() : '';
  const hasCloudTheme = Boolean(cloudProfileExists && cloudTheme);
  let themeStatus = 'both_empty';
  let themeAuto = false;
  if (!hasLocalTheme) {
    themeStatus = hasCloudTheme && cloudTheme !== 'system' ? 'cloud_only' : 'both_empty';
  } else if (!isCustomLocalTheme) {
    themeStatus = 'sample_default';
  } else if (!cloudProfileExists) {
    themeStatus = 'missing_in_cloud_genuine';
    themeAuto = true;
    settingsPatch.themePreference = normalizedLocalTheme;
  } else if (cloudTheme === normalizedLocalTheme) {
    themeStatus = 'already_in_cloud';
  } else if (!cloudTheme || cloudTheme === 'system') {
    themeStatus = 'missing_in_cloud_genuine';
    if (!cloudModifiedProtected) {
      themeAuto = true;
      settingsPatch.themePreference = normalizedLocalTheme;
    }
  } else {
    themeStatus = 'manual_review';
  }
  fields.push(
    buildComparisonFieldRow({
      key: 'themePreference',
      label: 'Theme Preference',
      category: 'settings',
      localValue: hasLocalTheme ? normalizedLocalTheme : '',
      cloudValue: hasCloudTheme ? cloudTheme : '',
      rawLocalValue: hasLocalTheme ? normalizedLocalTheme : null,
      rawCloudValue: hasCloudTheme ? cloudTheme : null,
      hasLocalValue: hasLocalTheme,
      hasCloudValue: hasCloudTheme,
      isSampleLocal: hasLocalTheme && !isCustomLocalTheme,
      identityProtected: false,
      status: themeStatus,
      willAutoMigrate: themeAuto,
      cloudProfileExists,
    })
  );

  const fillableFields = fields.filter((f) => f.status === 'missing_in_cloud_genuine');
  const effectiveFillableFields = cloudModifiedProtected ? [] : fillableFields;
  const sampleFields = fields.filter((f) => f.status === 'sample_default');
  const manualReviewFields = fields.filter((f) => f.status === 'manual_review');
  const identityProtectedFields = fields.filter((f) => f.status === 'identity_protected');
  const synchronizedFields = fields.filter((f) => f.status === 'already_in_cloud');
  const hasGenuineLocalValues = fields.some((f) => f.localNature === 'genuine_local');
  const hasAnyLocalRecord = Boolean(rawProfile || rawSettings || hasLocalTheme);

  let classification = 'no_local_data';
  let classificationLabel = 'No Local Profile';
  let classificationDescription = 'No local profile or customized settings found in this browser.';
  let newInsertsPending = 0;
  let safeMergeUpdatesPending = 0;
  let pendingToMigrate = 0;
  let duplicateCandidates = 0;
  let alreadyMigrated = 0;
  let alreadySynchronized = 0;
  const requiresManualReview = Boolean(
    cloudModifiedProtected || manualReviewFields.length > 0
  );

  if (!hasAnyLocalRecord) {
    if (cloudProfileExists) {
      classification = 'existing_cloud_only';
      classificationLabel = 'Existing Cloud Profile (No Local Data)';
      classificationDescription =
        'Cloud profile already exists and no local profile/settings data was found.';
    }
  } else if (profileErrors.length > 0) {
    classification = 'invalid_local_profile';
    classificationLabel = 'Invalid Local Profile';
    classificationDescription =
      'Local profile has validation issues that prevent migration.';
  } else if (!hasGenuineLocalValues) {
    classification = 'sample_defaults_only';
    classificationLabel = 'Sample / Default Values Only';
    classificationDescription = cloudProfileExists
      ? 'Existing cloud profile preserved. Local storage holds only sample/default values, which are automatically excluded.'
      : 'Local storage holds only sample/default values, which are automatically excluded.';
  } else if (!cloudProfileExists) {
    classification = 'new_profile_insert';
    classificationLabel = 'New Cloud Profile (Eligible)';
    classificationDescription =
      'No cloud profile exists yet. Genuine non-sample local values can be uploaded.';
    newInsertsPending = 1;
    pendingToMigrate = 1;
  } else if (cloudModifiedProtected || (effectiveFillableFields.length === 0 && manualReviewFields.length > 0)) {
    classification = 'manual_reconciliation';
    classificationLabel = 'Manual Reconciliation Required';
    classificationDescription = cloudModifiedProtected
      ? 'Cloud profile already exists and was edited after an earlier migration. Cloud fields are preserved; review local differences manually.'
      : 'Cloud profile already exists and populated cloud fields differ from genuine local values. Existing cloud values are preserved without overwriting.';
    duplicateCandidates = 1;
    alreadyMigrated = profMapping?.status === 'migrated' ? 1 : 0;
  } else if (effectiveFillableFields.length > 0) {
    classification = 'fillable_existing_cloud';
    classificationLabel =
      manualReviewFields.length > 0
        ? 'Safe Field Merge + Manual Review'
        : 'Safe Field Merge (Cloud Exists)';
    classificationDescription =
      manualReviewFields.length > 0
        ? 'Cloud profile already exists (not counted as a new insert). Blank/default cloud fields can be safely filled with genuine local values while populated differing fields stay preserved for manual review.'
        : 'Cloud profile already exists (not counted as a new insert). Only missing/default cloud fields will be filled with genuine non-sample local values.';
    safeMergeUpdatesPending = 1;
    pendingToMigrate = 1;
  } else {
    classification = 'synchronized';
    classificationLabel = 'Already Synchronized';
    classificationDescription =
      sampleFields.length > 0
        ? 'Genuine local values already match your cloud profile. Remaining sample/default local fields are blocked from automatic migration.'
        : 'Local profile and preferences are already synchronized with your cloud profile.';
    duplicateCandidates = 1;
    alreadyMigrated = profMapping?.status === 'migrated' ? 1 : 0;
    alreadySynchronized = 1;
  }

  return {
    classification,
    classificationLabel,
    classificationDescription,
    cloudProfileExists,
    existingCloudCount,
    newInsertsPending,
    safeMergeUpdatesPending,
    pendingToMigrate,
    duplicateCandidates,
    alreadyMigrated,
    alreadySynchronized,
    cloudModifiedProtected: cloudModifiedProtected ? 1 : 0,
    requiresManualReview,
    hasGenuineLocalValues,
    fillableFields,
    sampleFields,
    manualReviewFields,
    identityProtectedFields,
    synchronizedFields,
    profilePatch,
    settingsPatch,
    fields,
  };
}

function validateProfileRecord(profile, settings, theme) {
  const reasons = [];
  if (profile && !isSampleRecord('profile', profile) && profile.isSample === false) {
    if (!String(profile.fullName || '').trim()) {
      reasons.push('Profile full name is required.');
    }
  }
  const mins = settings?.dailyStudyGoalMinutes;
  if (mins !== undefined && (!Number.isFinite(Number(mins)) || Number(mins) < 0)) {
    reasons.push('Daily study goal must be 0 or greater.');
  }
  if (theme !== null && theme !== undefined && !['light', 'dark', 'system'].includes(theme)) {
    reasons.push('Invalid local theme preference.');
  }
  return reasons;
}

function validateResumeMetaAndBinary(resume, binaryRecord, binaryLookupError) {
  const reasons = [];
  if (!String(resume.name || '').trim()) {
    reasons.push('Resume name is required.');
  }
  if (!String(resume.fileName || '').trim() && !binaryRecord?.fileName) {
    reasons.push('Resume file name is missing.');
  }
  if (binaryLookupError) {
    reasons.push(`IndexedDB read error: ${binaryLookupError}`);
  }
  if (binaryRecord) {
    try {
      const size =
        typeof binaryRecord.size === 'number'
          ? binaryRecord.size
          : binaryRecord.blob?.size ?? binaryRecord.data?.byteLength ?? 0;
      const mimeType = binaryRecord.mimeType || binaryRecord.blob?.type || resume.mimeType || '';
      const fileName = binaryRecord.fileName || resume.fileName || '';
      validateResumeFile({ name: fileName, type: mimeType, size });
    } catch (err) {
      reasons.push(err instanceof Error ? err.message : 'Invalid resume binary file.');
    }
  }
  return reasons;
}

function validateApplicationRecord(app) {
  const reasons = [];
  if (!String(app.companyName || '').trim()) reasons.push('Company name is required.');
  if (!String(app.jobRole || '').trim()) reasons.push('Job role is required.');
  if (app.workMode && !WORK_MODES.includes(app.workMode)) {
    reasons.push(`Unsupported work mode "${app.workMode}".`);
  }
  if (app.status && !APPLICATION_STATUSES.includes(app.status)) {
    reasons.push(`Unsupported status "${app.status}".`);
  }
  if (app.applicationDate && !isValidDateString(app.applicationDate)) {
    reasons.push('Invalid application date.');
  }
  if (app.deadline && !isValidDateString(app.deadline)) {
    reasons.push('Invalid application deadline date.');
  }
  return reasons;
}

function validateRoundRecord(round) {
  const reasons = [];
  if (!String(round.roundName || '').trim()) reasons.push('Interview round name is required.');
  if (round.roundType && !ROUND_TYPES.includes(round.roundType)) {
    reasons.push(`Unsupported round type "${round.roundType}".`);
  }
  if (round.mode && !INTERVIEW_MODES.includes(round.mode)) {
    reasons.push(`Unsupported interview mode "${round.mode}".`);
  }
  if (round.status && !ROUND_STATUSES.includes(round.status)) {
    reasons.push(`Unsupported round status "${round.status}".`);
  }
  if (round.dateTime && !isValidDateString(round.dateTime)) {
    reasons.push('Invalid interview date/time.');
  }
  return reasons;
}

function validateCalendarEventRecord(evt) {
  const reasons = [];
  if (!String(evt.title || '').trim()) reasons.push('Event title is required.');
  if (!evt.dateTime || !isValidDateString(evt.dateTime)) {
    reasons.push('Valid event date and time is required.');
  }
  if (evt.endTime) {
    if (!isValidDateString(evt.endTime)) {
      reasons.push('Invalid event end time.');
    } else if (evt.dateTime && new Date(evt.endTime) < new Date(evt.dateTime)) {
      reasons.push('Event end time cannot precede start time.');
    }
  }
  if (evt.type && !EVENT_TYPES.includes(evt.type)) {
    reasons.push(`Unsupported event type "${evt.type}".`);
  }
  return reasons;
}

function validatePrepTopicRecord(topic) {
  const reasons = [];
  if (!String(topic.title || '').trim()) reasons.push('Topic title is required.');
  if (!topic.category || !PREP_CATEGORIES.includes(topic.category)) {
    reasons.push(`Unsupported preparation category "${topic.category || ''}".`);
  }
  if (topic.priority && !PRIORITIES.has(topic.priority)) {
    reasons.push(`Unsupported priority "${topic.priority}".`);
  }
  return reasons;
}

function validateStudySessionRecord(session) {
  const reasons = [];
  if (!String(session.topic || '').trim()) reasons.push('Study topic is required.');
  if (!session.category || !PREP_CATEGORIES.includes(session.category)) {
    reasons.push(`Unsupported preparation category "${session.category || ''}".`);
  }
  const mins = Number(session.durationMinutes);
  if (!Number.isFinite(mins) || mins <= 0) {
    reasons.push('Study duration must be a positive number of minutes.');
  }
  if (!session.date || !isValidDateString(session.date)) {
    reasons.push('Valid study session date is required.');
  }
  return reasons;
}

function validateMockInterviewRecord(mock) {
  const reasons = [];
  if (!String(mock.title || '').trim()) reasons.push('Mock interview title is required.');
  if (!mock.date || !isValidDateString(mock.date)) {
    reasons.push('Valid mock interview date is required.');
  }
  const score = Number(mock.score);
  const maxScore = Number(mock.maxScore);
  if (!Number.isFinite(score) || score < 0) reasons.push('Score must be 0 or greater.');
  if (!Number.isFinite(maxScore) || maxScore <= 0) {
    reasons.push('Max score must be greater than 0.');
  }
  if (Number.isFinite(score) && Number.isFinite(maxScore) && score > maxScore) {
    reasons.push('Score cannot exceed max score.');
  }
  return reasons;
}

function isDerivedCalendarEvent(evt, allApps) {
  const id = String(evt.id || '');
  if (id.startsWith('dl_') || id.startsWith('rnd_')) {
    return 'Derived from an application deadline or interview round.';
  }
  if (evt.source === 'application' || evt.source === 'interview') {
    return 'Marked as a derived application or interview calendar event.';
  }

  const evtTitle = normalizeStr(evt.title);
  const evtDays = toDayKeys(evt.dateTime);

  for (const app of allApps) {
    const company = normalizeStr(app.companyName);
    if (
      evt.type === 'Deadline' &&
      app.deadline &&
      toDayKeys(app.deadline).some((d) => evtDays.includes(d)) &&
      company &&
      evtTitle.includes(company)
    ) {
      return `Duplicates derived deadline for "${app.companyName}".`;
    }
    for (const round of app.rounds || []) {
      if (!round.dateTime) continue;
      const roundDays = toDayKeys(round.dateTime);
      const roundName = normalizeStr(round.roundName);
      if (
        (evt.type === 'Interview' || evt.type === 'Assessment') &&
        roundDays.some((d) => evtDays.includes(d)) &&
        company &&
        roundName &&
        evtTitle.includes(company) &&
        evtTitle.includes(roundName)
      ) {
        return `Duplicates derived interview round "${app.companyName}: ${round.roundName}".`;
      }
    }
  }
  return null;
}

function buildUploadableResumeFile(resumeMeta, blobRecord) {
  const fileName =
    blobRecord.fileName ||
    resumeMeta.fileName ||
    `${String(resumeMeta.name || 'resume').replace(/\s+/g, '_')}.pdf`;
  const mimeType = blobRecord.mimeType || resumeMeta.mimeType || 'application/pdf';
  const sourceBlob =
    blobRecord.blob ||
    (blobRecord.data
      ? new Blob([blobRecord.data], { type: mimeType })
      : null);

  if (!sourceBlob) {
    throw new Error('Resume binary data is unreadable.');
  }

  if (typeof File !== 'undefined') {
    return new File([sourceBlob], fileName, { type: mimeType });
  }
  const fallbackBlob = sourceBlob;
  fallbackBlob.name = fileName;
  return fallbackBlob;
}

// ============================================================================
// Local + Remote Migration Ledger Helpers
// ============================================================================

function getLedgerKey(userId) {
  return `${MIGRATION_LEDGER_PREFIX}${userId}`;
}

function emptyLedger(userId) {
  return {
    version: 1,
    userId,
    updatedAt: null,
    lastRunAt: null,
    lastStep: null,
    backupExportedAt: null,
    mappings: {
      profile_settings: {},
      resume: {},
      application: {},
      interview_round: {},
      calendar_event: {},
      preparation_topic: {},
      study_session: {},
      mock_interview: {},
    },
  };
}

function readLocalLedger(userId, storage) {
  if (!userId || !storage) return emptyLedger(userId || '');
  const saved = readJson(storage, getLedgerKey(userId), null);
  if (!saved || typeof saved !== 'object' || (saved.userId && saved.userId !== userId)) {
    return emptyLedger(userId);
  }
  const base = emptyLedger(userId);
  return {
    ...base,
    ...saved,
    mappings: {
      ...base.mappings,
      ...(saved.mappings || {}),
    },
  };
}

function saveLocalLedger(userId, ledger, storage) {
  if (!userId || !storage) return false;
  return writeJson(storage, getLedgerKey(userId), {
    ...ledger,
    userId,
    updatedAt: new Date().toISOString(),
  });
}

async function fetchRemoteMappings(userId, client) {
  if (!userId || !client) return { available: false, mapByCategory: {} };
  try {
    const { data, error } = await client
      .from('migration_mappings')
      .select('*')
      .eq('user_id', userId);

    if (error) {
      return {
        available: false,
        error: error.message || 'Unable to query migration_mappings.',
        mapByCategory: {},
      };
    }

    const mapByCategory = {};
    MIGRATION_CATEGORIES.forEach((c) => {
      mapByCategory[c] = {};
    });

    (data || []).forEach((row) => {
      if (!mapByCategory[row.entity_type]) {
        mapByCategory[row.entity_type] = {};
      }
      mapByCategory[row.entity_type][row.local_id] = {
        entityType: row.entity_type,
        localId: row.local_id,
        cloudId: row.cloud_id || null,
        storagePath: row.storage_path || '',
        status: row.status || 'migrated',
        errorMessage: row.error_message || '',
        sourceHash: row.source_hash || '',
        cloudUpdatedAt: row.cloud_updated_at || '',
        lastAttemptedAt: row.last_attempted_at || row.updated_at || '',
      };
    });

    return { available: true, mapByCategory };
  } catch (err) {
    return {
      available: false,
      error: err instanceof Error ? err.message : 'Unable to read migration_mappings.',
      mapByCategory: {},
    };
  }
}

async function loadCombinedMappings(userId, client, storage) {
  const localLedger = readLocalLedger(userId, storage);
  const remote = await fetchRemoteMappings(userId, client);
  const merged = {};

  MIGRATION_CATEGORIES.forEach((cat) => {
    merged[cat] = {
      ...(localLedger.mappings?.[cat] || {}),
      ...(remote.mapByCategory?.[cat] || {}),
    };
  });

  return {
    localLedger,
    remoteTrackingAvailable: remote.available,
    remoteTrackingError: remote.error || '',
    mappings: merged,
  };
}

async function persistMappingRecord({
  userId,
  client,
  storage,
  ledger,
  entityType,
  localId,
  cloudId = null,
  storagePath = '',
  status = 'migrated',
  errorMessage = '',
  sourceHash = '',
  cloudUpdatedAt = null,
}) {
  const entry = {
    entityType,
    localId: String(localId),
    cloudId: cloudId || null,
    storagePath: storagePath || '',
    status,
    errorMessage: errorMessage || '',
    sourceHash: sourceHash || '',
    cloudUpdatedAt: cloudUpdatedAt || null,
    lastAttemptedAt: new Date().toISOString(),
  };

  if (!ledger.mappings[entityType]) {
    ledger.mappings[entityType] = {};
  }
  ledger.mappings[entityType][String(localId)] = entry;
  ledger.lastRunAt = entry.lastAttemptedAt;
  ledger.lastStep = entityType;
  saveLocalLedger(userId, ledger, storage);

  if (client && userId) {
    try {
      const payload = {
        user_id: userId,
        entity_type: entityType,
        local_id: String(localId),
        cloud_id: isUuid(cloudId) ? cloudId : null,
        storage_path: storagePath || '',
        status,
        error_message: errorMessage || '',
        source_hash: sourceHash || '',
        cloud_updated_at: cloudUpdatedAt || null,
        last_attempted_at: entry.lastAttemptedAt,
      };
      const { error } = await client
        .from('migration_mappings')
        .upsert(payload, { onConflict: 'user_id,entity_type,local_id' });
      if (error && !extractMissingTableError(error)) {
        return { savedRemote: false, error: error.message };
      }
      return { savedRemote: !error };
    } catch (err) {
      return { savedRemote: false, error: err instanceof Error ? err.message : 'Mapping save error' };
    }
  }

  return { savedRemote: false };
}

// ============================================================================
// 1. Read-Only Local Inventory Inspection
// ============================================================================

export async function inspectLocalData(userId, options = {}) {
  const storage = resolveStorage(options);
  const getBlobFn = resolveGetResumeBlob(options);
  const getAllBlobsFn = resolveGetAllResumeBlobs(options);

  const rawProfile = readJson(storage, STORAGE_KEYS.PROFILE, null);
  const rawSettings = readJson(storage, STORAGE_KEYS.SETTINGS, null);
  const rawTheme = readJson(storage, STORAGE_KEYS.THEME, null);
  const rawResumes = readJson(storage, STORAGE_KEYS.RESUMES, []);
  const rawApps = readJson(storage, STORAGE_KEYS.APPLICATIONS, []);
  const rawEvents = readJson(storage, STORAGE_KEYS.EVENTS, []);
  const rawTopics = readJson(storage, STORAGE_KEYS.PREP_TOPICS, []);
  const rawSessions = readJson(storage, STORAGE_KEYS.STUDY_SESSIONS, []);
  const rawMocks = readJson(storage, STORAGE_KEYS.MOCK_INTERVIEWS, []);
  const rawStrayRounds = readJson(storage, 'placetrack_interview_rounds', null);

  const safeResumes = Array.isArray(rawResumes) ? rawResumes : [];
  const safeApps = Array.isArray(rawApps) ? rawApps : [];
  const safeEvents = Array.isArray(rawEvents) ? rawEvents : [];
  const safeTopics = Array.isArray(rawTopics) ? rawTopics : [];
  const safeSessions = Array.isArray(rawSessions) ? rawSessions : [];
  const safeMocks = Array.isArray(rawMocks) ? rawMocks : [];

  const foreignUserRecords = [];
  const duplicateIdErrors = [];
  const relationshipErrors = [];
  const relationshipWarnings = [];
  const localDuplicateWarnings = [];
  const sampleProfileFields = [];

  if (Array.isArray(rawStrayRounds) && rawStrayRounds.length > 0) {
    const knownAppIds = new Set(safeApps.map((a) => String(a?.id || '')).filter(Boolean));
    rawStrayRounds.forEach((rnd, idx) => {
      const parentId = String(rnd?.applicationId || rnd?.application_id || '');
      if (!parentId || !knownAppIds.has(parentId)) {
        relationshipErrors.push({
          category: 'interview_round',
          localId: String(rnd?.id || `stray_round_${idx}`),
          reason: `Stray local interview round "${rnd?.roundName || idx}" in placetrack_interview_rounds has no matching local application.`,
        });
      }
    });
  }

  // 1a. Profile & Settings
  const profileForeign = isForeignProfile(rawProfile, userId);
  if (profileForeign) {
    foreignUserRecords.push({
      category: 'profile_settings',
      localId: rawProfile?.id || 'local_profile',
      ownerUserId: rawProfile?.id || rawProfile?.userId || rawProfile?.user_id,
      reason: 'Local profile belongs to another authenticated user.',
    });
  }
  const profileIsFlaggedSample = rawProfile ? isSampleRecord('profile', rawProfile) : true;
  const genuineProfileFields = [];
  if (rawProfile && !profileForeign) {
    PROFILE_FIELD_SPECS.forEach((spec) => {
      const val = rawProfile[spec.key];
      if (!hasProfileFieldValue(spec, val)) return;
      if (profileIsFlaggedSample || isSampleProfileFieldValue(spec.key, val, rawProfile)) {
        sampleProfileFields.push({ field: spec.key, value: val });
      } else {
        genuineProfileFields.push(spec.key);
      }
    });
  }
  const profileIsSample = !rawProfile || profileIsFlaggedSample || genuineProfileFields.length === 0;
  const settingsCustomized = areSettingsCustomized(rawSettings, rawTheme);
  const hasGenuineProfileOrSettings =
    !profileForeign &&
    ((rawProfile && !profileIsSample) || settingsCustomized);
  const profileErrors =
    hasGenuineProfileOrSettings
      ? validateProfileRecord(rawProfile, rawSettings, rawTheme)
      : [];

  if (hasGenuineProfileOrSettings && sampleProfileFields.length > 0) {
    relationshipWarnings.push({
      category: 'profile_settings',
      localId: 'profile_settings',
      reason: `Local profile contains sample default value(s) (${sampleProfileFields
        .map((s) => s.field)
        .join(', ')}) matching Aarav Sharma demo defaults; these sample fields are blocked from automatic migration.`,
    });
  }

  // 1b. Resumes + IndexedDB Binary Verification (read-only)
  let indexedDbAvailable = true;
  const resumesTotal = safeResumes.length;
  const resumesSample = [];
  const resumesInvalid = [];
  const resumesEligibleWithBinary = [];
  const resumesMissingBinary = [];
  const resumeIdMapMeta = new Map();
  const seenResumeIds = new Set();

  for (const res of safeResumes) {
    const id = String(res?.id || '');
    if (isForeignRecord(res, userId)) {
      foreignUserRecords.push({
        category: 'resume',
        localId: id || '(unknown)',
        ownerUserId: res.userId || res.user_id,
        reason: `Resume "${res.name || id}" belongs to another user.`,
      });
      continue;
    }
    if (isSampleRecord('resume', res)) {
      resumesSample.push(res);
      resumeIdMapMeta.set(id, { kind: 'sample', record: res });
      continue;
    }
    if (!id) {
      resumesInvalid.push({ record: res, reasons: ['Resume is missing a local ID.'] });
      continue;
    }
    if (seenResumeIds.has(id)) {
      duplicateIdErrors.push({
        category: 'resume',
        localId: id,
        reason: `Duplicate local resume ID "${id}".`,
      });
    }
    seenResumeIds.add(id);

    let binaryRecord = null;
    let binaryError = '';
    if (typeof getBlobFn === 'function') {
      try {
        binaryRecord = await getBlobFn(id);
      } catch (err) {
        indexedDbAvailable = false;
        binaryError = err instanceof Error ? err.message : 'IndexedDB read failed.';
      }
    } else {
      indexedDbAvailable = false;
      binaryError = 'IndexedDB reader is unavailable in this environment.';
    }

    const validationReasons = validateResumeMetaAndBinary(res, binaryRecord, binaryError);
    if (!binaryRecord) {
      resumesMissingBinary.push({
        record: res,
        reasons: [
          ...(validationReasons.length ? validationReasons : []),
          'Binary file is missing from browser IndexedDB; metadata will not be uploaded without its file.',
        ],
      });
      resumeIdMapMeta.set(id, { kind: 'missing_binary', record: res });
    } else if (validationReasons.length > 0) {
      resumesInvalid.push({ record: res, reasons: validationReasons });
      resumeIdMapMeta.set(id, { kind: 'invalid', record: res });
    } else {
      resumesEligibleWithBinary.push({
        ...res,
        binaryRecord,
        hasBinaryFile: true,
        sourceHash: stableHash({
          name: res.name,
          version: res.version,
          targetRole: res.targetRole,
          fileName: binaryRecord.fileName || res.fileName,
          size: binaryRecord.size || res.fileSize,
        }),
      });
      resumeIdMapMeta.set(id, { kind: 'eligible', record: res });
    }
  }

  // 1c. Applications & Embedded Interview Rounds
  const appsSample = [];
  const appsInvalid = [];
  const appsEligible = [];
  const roundsSample = [];
  const roundsInvalid = [];
  const roundsEligible = [];
  const seenAppIds = new Set();
  const seenRoundIds = new Set();

  for (const app of safeApps) {
    const appId = String(app?.id || '');
    if (isForeignRecord(app, userId)) {
      foreignUserRecords.push({
        category: 'application',
        localId: appId || '(unknown)',
        ownerUserId: app.userId || app.user_id,
        reason: `Application "${app.companyName || appId}" belongs to another user.`,
      });
      continue;
    }

    const appIsSample = isSampleRecord('application', app);
    const rawRounds = Array.isArray(app?.rounds) ? app.rounds : [];

    if (appIsSample) {
      appsSample.push(app);
      rawRounds.forEach((rnd) => roundsSample.push({ ...rnd, parentLocalAppId: appId }));
      continue;
    }

    if (!appId) {
      appsInvalid.push({ record: app, reasons: ['Application is missing a local ID.'] });
      if (rawRounds.length > 0) {
        relationshipErrors.push({
          category: 'interview_round',
          localId: rawRounds.map((r) => r.id).join(', '),
          reason: `Interview rounds belong to an application ("${app.companyName || 'Unnamed'}") that has no ID.`,
        });
      }
      continue;
    }

    if (seenAppIds.has(appId)) {
      duplicateIdErrors.push({
        category: 'application',
        localId: appId,
        reason: `Duplicate local application ID "${appId}".`,
      });
    }
    seenAppIds.add(appId);

    const appReasons = validateApplicationRecord(app);
    if (appReasons.length > 0) {
      appsInvalid.push({ record: app, reasons: appReasons });
      if (rawRounds.length > 0) {
        relationshipErrors.push({
          category: 'interview_round',
          localId: appId,
          reason: `${rawRounds.length} interview round(s) cannot migrate because parent application "${app.companyName || appId}" has invalid fields (${appReasons.join(' ')}).`,
        });
      }
      continue;
    }

    // Check resume reference integrity
    let effectiveResumeId = app.resumeId || '';
    if (effectiveResumeId) {
      const targetResume = resumeIdMapMeta.get(String(effectiveResumeId));
      if (!targetResume) {
        relationshipWarnings.push({
          category: 'application',
          localId: appId,
          reason: `Application "${app.companyName} — ${app.jobRole}" references missing resume ID "${effectiveResumeId}". Historical label "${app.resumeVersion || ''}" will be preserved and link cleared.`,
        });
        effectiveResumeId = '';
      } else if (targetResume.kind === 'sample') {
        relationshipWarnings.push({
          category: 'application',
          localId: appId,
          reason: `Application "${app.companyName}" references sample resume "${targetResume.record.name}". Sample resumes are not migrated; version label will be preserved.`,
        });
        effectiveResumeId = '';
      } else if (targetResume.kind !== 'eligible') {
        relationshipWarnings.push({
          category: 'application',
          localId: appId,
          reason: `Application "${app.companyName}" references resume "${targetResume.record.name}" which cannot be uploaded (missing binary or invalid). Version label will be preserved.`,
        });
        effectiveResumeId = '';
      }
    }

    appsEligible.push({
      ...app,
      resumeId: effectiveResumeId,
      originalResumeId: app.resumeId || '',
      sourceHash: stableHash({
        companyName: app.companyName,
        jobRole: app.jobRole,
        status: app.status,
        workMode: app.workMode,
        applicationDate: app.applicationDate,
        deadline: app.deadline,
        salary: app.salary,
        resumeId: effectiveResumeId,
        notes: app.notes,
      }),
    });

    // Extract embedded interview rounds (strictly once per application)
    rawRounds.forEach((round, roundOrder) => {
      const roundId = String(round?.id || '');
      if (isForeignRecord(round, userId)) {
        foreignUserRecords.push({
          category: 'interview_round',
          localId: roundId || '(unknown)',
          ownerUserId: round.userId || round.user_id,
          reason: `Interview round "${round.roundName || roundId}" belongs to another user.`,
        });
        return;
      }
      if (isSampleRecord('interview_round', round)) {
        roundsSample.push({ ...round, parentLocalAppId: appId });
        return;
      }
      if (!roundId) {
        roundsInvalid.push({
          record: { ...round, parentLocalAppId: appId },
          reasons: ['Interview round is missing a local ID.'],
        });
        return;
      }
      if (round.applicationId && round.applicationId !== appId) {
        relationshipErrors.push({
          category: 'interview_round',
          localId: roundId,
          reason: `Round "${round.roundName}" references applicationId "${round.applicationId}" while embedded inside "${appId}".`,
        });
        return;
      }
      if (seenRoundIds.has(roundId)) {
        duplicateIdErrors.push({
          category: 'interview_round',
          localId: roundId,
          reason: `Duplicate local interview round ID "${roundId}".`,
        });
        return;
      }
      seenRoundIds.add(roundId);

      const roundReasons = validateRoundRecord(round);
      if (roundReasons.length > 0) {
        roundsInvalid.push({
          record: { ...round, parentLocalAppId: appId },
          reasons: roundReasons,
        });
        return;
      }

      roundsEligible.push({
        ...round,
        parentLocalAppId: appId,
        parentCompanyName: app.companyName,
        roundOrder,
        sourceHash: stableHash({
          parentLocalAppId: appId,
          roundName: round.roundName,
          roundType: round.roundType,
          dateTime: round.dateTime,
          mode: round.mode,
          status: round.status,
          roundOrder,
          notes: round.notes,
        }),
      });
    });
  }

  // 1d. Custom Calendar Events (skip sample + skip derived app deadline / round duplicates)
  const eventsSample = [];
  const eventsDerivedDuplicates = [];
  const eventsInvalid = [];
  const eventsEligible = [];
  const seenEventIds = new Set();

  for (const evt of safeEvents) {
    const id = String(evt?.id || '');
    if (isForeignRecord(evt, userId)) {
      foreignUserRecords.push({
        category: 'calendar_event',
        localId: id || '(unknown)',
        ownerUserId: evt.userId || evt.user_id,
        reason: `Calendar event "${evt.title || id}" belongs to another user.`,
      });
      continue;
    }
    if (isSampleRecord('calendar_event', evt)) {
      eventsSample.push(evt);
      continue;
    }
    if (!id) {
      eventsInvalid.push({ record: evt, reasons: ['Calendar event is missing a local ID.'] });
      continue;
    }
    if (seenEventIds.has(id)) {
      duplicateIdErrors.push({
        category: 'calendar_event',
        localId: id,
        reason: `Duplicate local calendar event ID "${id}".`,
      });
    }
    seenEventIds.add(id);

    const derivedReason = isDerivedCalendarEvent(evt, safeApps);
    if (derivedReason) {
      eventsDerivedDuplicates.push({ record: evt, reason: derivedReason });
      continue;
    }

    const evtReasons = validateCalendarEventRecord(evt);
    if (evtReasons.length > 0) {
      eventsInvalid.push({ record: evt, reasons: evtReasons });
      continue;
    }

    eventsEligible.push({
      ...evt,
      sourceHash: stableHash({
        title: evt.title,
        type: evt.type,
        dateTime: evt.dateTime,
        endTime: evt.endTime,
        location: evt.location,
        description: evt.description,
      }),
    });
  }

  // 1e. Preparation Topics
  const topicsSample = [];
  const topicsInvalid = [];
  const topicsEligible = [];
  const seenTopicIds = new Set();

  for (const topic of safeTopics) {
    const id = String(topic?.id || '');
    if (isForeignRecord(topic, userId)) {
      foreignUserRecords.push({
        category: 'preparation_topic',
        localId: id || '(unknown)',
        ownerUserId: topic.userId || topic.user_id,
        reason: `Preparation topic "${topic.title || id}" belongs to another user.`,
      });
      continue;
    }
    if (isSampleRecord('preparation_topic', topic)) {
      topicsSample.push(topic);
      continue;
    }
    if (!id) {
      topicsInvalid.push({ record: topic, reasons: ['Preparation topic is missing a local ID.'] });
      continue;
    }
    if (seenTopicIds.has(id)) {
      duplicateIdErrors.push({
        category: 'preparation_topic',
        localId: id,
        reason: `Duplicate local preparation topic ID "${id}".`,
      });
    }
    seenTopicIds.add(id);

    const topicReasons = validatePrepTopicRecord(topic);
    if (topicReasons.length > 0) {
      topicsInvalid.push({ record: topic, reasons: topicReasons });
      continue;
    }

    topicsEligible.push({
      ...topic,
      sourceHash: stableHash({
        category: topic.category,
        title: topic.title,
        completed: Boolean(topic.completed),
        priority: topic.priority,
        notes: topic.notes,
      }),
    });
  }

  // 1f. Study Sessions
  const sessionsSample = [];
  const sessionsInvalid = [];
  const sessionsEligible = [];
  const seenSessionIds = new Set();

  for (const sess of safeSessions) {
    const id = String(sess?.id || '');
    if (isForeignRecord(sess, userId)) {
      foreignUserRecords.push({
        category: 'study_session',
        localId: id || '(unknown)',
        ownerUserId: sess.userId || sess.user_id,
        reason: `Study session "${sess.topic || id}" belongs to another user.`,
      });
      continue;
    }
    if (isSampleRecord('study_session', sess)) {
      sessionsSample.push(sess);
      continue;
    }
    if (!id) {
      sessionsInvalid.push({ record: sess, reasons: ['Study session is missing a local ID.'] });
      continue;
    }
    if (seenSessionIds.has(id)) {
      duplicateIdErrors.push({
        category: 'study_session',
        localId: id,
        reason: `Duplicate local study session ID "${id}".`,
      });
    }
    seenSessionIds.add(id);

    const sessReasons = validateStudySessionRecord(sess);
    if (sessReasons.length > 0) {
      sessionsInvalid.push({ record: sess, reasons: sessReasons });
      continue;
    }

    sessionsEligible.push({
      ...sess,
      sourceHash: stableHash({
        category: sess.category,
        topic: sess.topic,
        durationMinutes: Number(sess.durationMinutes),
        date: sess.date,
        notes: sess.notes,
      }),
    });
  }

  // 1g. Mock Interviews
  const mocksSample = [];
  const mocksInvalid = [];
  const mocksEligible = [];
  const seenMockIds = new Set();

  for (const mock of safeMocks) {
    const id = String(mock?.id || '');
    if (isForeignRecord(mock, userId)) {
      foreignUserRecords.push({
        category: 'mock_interview',
        localId: id || '(unknown)',
        ownerUserId: mock.userId || mock.user_id,
        reason: `Mock interview "${mock.title || id}" belongs to another user.`,
      });
      continue;
    }
    if (isSampleRecord('mock_interview', mock)) {
      mocksSample.push(mock);
      continue;
    }
    if (!id) {
      mocksInvalid.push({ record: mock, reasons: ['Mock interview is missing a local ID.'] });
      continue;
    }
    if (seenMockIds.has(id)) {
      duplicateIdErrors.push({
        category: 'mock_interview',
        localId: id,
        reason: `Duplicate local mock interview ID "${id}".`,
      });
    }
    seenMockIds.add(id);

    const mockReasons = validateMockInterviewRecord(mock);
    if (mockReasons.length > 0) {
      mocksInvalid.push({ record: mock, reasons: mockReasons });
      continue;
    }

    mocksEligible.push({
      ...mock,
      sourceHash: stableHash({
        title: mock.title,
        category: mock.category,
        date: mock.date,
        score: Number(mock.score),
        maxScore: Number(mock.maxScore),
        interviewer: mock.interviewer,
        feedback: mock.feedback,
      }),
    });
  }

  const profileItem = hasGenuineProfileOrSettings && profileErrors.length === 0
    ? {
        id: 'profile_settings',
        profile: profileIsSample ? null : rawProfile,
        settings: settingsCustomized ? rawSettings : null,
        theme: rawTheme,
        sourceHash: stableHash({
          profile: profileIsSample ? null : rawProfile,
          settings: settingsCustomized ? rawSettings : null,
          theme: rawTheme,
        }),
      }
    : null;

  // Detect intra-local duplicates across eligible records
  const trackIntraLocalDuplicates = (cat, list, keyFn, labelFn) => {
    const seen = new Map();
    list.forEach((item) => {
      const k = keyFn(item);
      if (!k) return;
      if (seen.has(k)) {
        localDuplicateWarnings.push({
          category: cat,
          localId: String(item.id || ''),
          duplicateOfLocalId: seen.get(k),
          reason: `Potential local duplicate in ${cat.replace('_', ' ')}: "${labelFn(item)}" matches another local record (${seen.get(k)}).`,
        });
      } else {
        seen.set(k, String(item.id || ''));
      }
    });
  };
  trackIntraLocalDuplicates(
    'resume',
    resumesEligibleWithBinary,
    (r) => `${normalizeStr(r.name)}|${normalizeStr(r.version)}|${normalizeStr(r.fileName)}`,
    (r) => `${r.name} (${r.version})`
  );
  trackIntraLocalDuplicates(
    'application',
    appsEligible,
    (a) => `${normalizeStr(a.companyName)}|${normalizeStr(a.jobRole)}|${String(a.applicationDate || '')}`,
    (a) => `${a.companyName} — ${a.jobRole}`
  );
  trackIntraLocalDuplicates(
    'calendar_event',
    eventsEligible,
    (e) => `${normalizeStr(e.title)}|${normalizeStr(e.type)}|${toDayKeys(e.dateTime)[0] || ''}`,
    (e) => e.title
  );
  trackIntraLocalDuplicates(
    'preparation_topic',
    topicsEligible,
    (t) => `${normalizeStr(t.category)}|${normalizeStr(t.title)}`,
    (t) => `${t.category}: ${t.title}`
  );
  trackIntraLocalDuplicates(
    'study_session',
    sessionsEligible,
    (s) => `${normalizeStr(s.category)}|${normalizeStr(s.topic)}|${String(s.date || '')}|${Number(s.durationMinutes)}`,
    (s) => s.topic
  );
  trackIntraLocalDuplicates(
    'mock_interview',
    mocksEligible,
    (m) => `${normalizeStr(m.title)}|${String(m.date || '')}|${Number(m.score)}`,
    (m) => m.title
  );

  // Inspect IndexedDB binary store holistically (including any orphaned blobs)
  let rawAllBlobs = null;
  if (typeof getAllBlobsFn === 'function') {
    try {
      rawAllBlobs = await getAllBlobsFn();
    } catch {
      indexedDbAvailable = false;
    }
  }
  const resumeMetaIds = new Set(safeResumes.map((r) => String(r?.id || '')).filter(Boolean));
  const indexedDbBlobsList = Array.isArray(rawAllBlobs)
    ? rawAllBlobs.map((b) => {
        const bId = String(b.id || '');
        const matchedMeta = safeResumes.find((r) => String(r?.id || '') === bId);
        return {
          id: bId,
          fileName: b.fileName || matchedMeta?.fileName || '',
          mimeType: b.mimeType || matchedMeta?.mimeType || 'application/pdf',
          size: Number(b.size) || 0,
          updatedAt: b.updatedAt || '',
          hasMetadataMatch: resumeMetaIds.has(bId),
          isSample: matchedMeta ? isSampleRecord('resume', matchedMeta) : false,
        };
      })
    : resumesEligibleWithBinary.map((r) => ({
        id: String(r.id),
        fileName: r.binaryRecord?.fileName || r.fileName || '',
        mimeType: r.binaryRecord?.mimeType || r.mimeType || 'application/pdf',
        size: Number(r.binaryRecord?.size ?? r.fileSize) || 0,
        updatedAt: r.binaryRecord?.updatedAt || '',
        hasMetadataMatch: true,
        isSample: false,
      }));
  const orphanedBlobs = indexedDbBlobsList.filter((b) => !b.hasMetadataMatch);
  if (orphanedBlobs.length > 0) {
    relationshipWarnings.push({
      category: 'resume_binary',
      localId: orphanedBlobs.map((b) => b.id).join(', '),
      reason: `${orphanedBlobs.length} binary file(s) in IndexedDB (PlaceTrackDB/resumes) have no matching LocalStorage metadata in placetrack_resumes.`,
    });
  }

  const localStorageKeys = Object.entries(STORAGE_KEYS).map(([label, key]) => {
    const rawVal = storage && typeof storage.getItem === 'function' ? storage.getItem(key) : null;
    const parsedVal = rawVal !== null ? readJson(storage, key, null) : null;
    const count =
      rawVal === null
        ? 0
        : Array.isArray(parsedVal)
        ? parsedVal.length
        : parsedVal !== null && parsedVal !== undefined
        ? 1
        : 0;
    return { label, key, present: rawVal !== null, count };
  });

  const storageInventory = {
    localStorageKeys,
    indexedDbStore: {
      dbName: 'PlaceTrackDB',
      storeName: 'resumes',
      available: indexedDbAvailable,
      totalBlobs: indexedDbBlobsList.length,
      matchedBlobs: indexedDbBlobsList.filter((b) => b.hasMetadataMatch).length,
      orphanedBlobs: orphanedBlobs.length,
      totalBytes: indexedDbBlobsList.reduce((acc, b) => acc + (Number(b.size) || 0), 0),
      blobs: indexedDbBlobsList,
    },
  };

  return {
    inspectedAt: new Date().toISOString(),
    userId: userId || '',
    indexedDbAvailable,
    storageKeysPresent: localStorageKeys.filter((k) => k.present).map((k) => k.key),
    storageInventory,
    raw: {
      profile: rawProfile,
      settings: rawSettings,
      theme: rawTheme,
      resumes: safeResumes,
      applications: safeApps,
      events: safeEvents,
      prepTopics: safeTopics,
      studySessions: safeSessions,
      mockInterviews: safeMocks,
    },
    categories: {
      profile_settings: {
        total: rawProfile || rawSettings ? 1 : 0,
        eligible: profileItem ? [profileItem] : [],
        sample: !hasGenuineProfileOrSettings && (rawProfile || rawSettings) ? [rawProfile || DEFAULT_PROFILE] : [],
        invalid: profileErrors.length ? [{ record: rawProfile, reasons: profileErrors }] : [],
      },
      resume: {
        total: resumesTotal,
        eligible: resumesEligibleWithBinary,
        sample: resumesSample,
        invalid: resumesInvalid,
        missingBinary: resumesMissingBinary,
      },
      application: {
        total: safeApps.length,
        eligible: appsEligible,
        sample: appsSample,
        invalid: appsInvalid,
      },
      interview_round: {
        total: safeApps.reduce((acc, a) => acc + (Array.isArray(a?.rounds) ? a.rounds.length : 0), 0),
        eligible: roundsEligible,
        sample: roundsSample,
        invalid: roundsInvalid,
      },
      calendar_event: {
        total: safeEvents.length,
        eligible: eventsEligible,
        sample: eventsSample,
        invalid: eventsInvalid,
        derivedDuplicates: eventsDerivedDuplicates,
      },
      preparation_topic: {
        total: safeTopics.length,
        eligible: topicsEligible,
        sample: topicsSample,
        invalid: topicsInvalid,
      },
      study_session: {
        total: safeSessions.length,
        eligible: sessionsEligible,
        sample: sessionsSample,
        invalid: sessionsInvalid,
      },
      mock_interview: {
        total: safeMocks.length,
        eligible: mocksEligible,
        sample: mocksSample,
        invalid: mocksInvalid,
      },
    },
    foreignUserRecords,
    duplicateIdErrors,
    localDuplicateWarnings,
    sampleProfileFields,
    relationshipErrors,
    relationshipWarnings,
  };
}

// ============================================================================
// 2. Remote Schema, Policies & Validation Checks
// ============================================================================

export async function checkRemoteMigrationReadiness(userId, client = isSupabaseConfigured ? supabase : null) {
  if (!client) {
    return {
      ready: false,
      configured: false,
      authenticated: Boolean(userId),
      missingTables: REQUIRED_CORE_TABLES,
      migrationTrackingReady: false,
      storageReady: false,
      errors: ['Supabase credentials are not configured.'],
    };
  }
  if (!userId) {
    return {
      ready: false,
      configured: true,
      authenticated: false,
      missingTables: [],
      migrationTrackingReady: false,
      storageReady: false,
      errors: ['Sign in to your account before running cloud migration.'],
    };
  }

  const missingTables = [];
  const errors = [];

  for (const table of REQUIRED_CORE_TABLES) {
    try {
      const col = table === 'profiles' ? 'id' : 'user_id';
      const { error } = await client
        .from(table)
        .select('id')
        .eq(col, userId)
        .limit(1);

      if (error) {
        if (extractMissingTableError(error)) {
          missingTables.push(table);
        } else if (extractPermissionError(error)) {
          errors.push(`RLS policy check failed on table "${table}": ${error.message}`);
        } else {
          errors.push(`Table "${table}" error: ${error.message}`);
        }
      }
    } catch (err) {
      errors.push(`Unable to reach table "${table}": ${err instanceof Error ? err.message : 'Network error'}`);
    }
  }

  let migrationTrackingReady = true;
  try {
    const { error: mapErr } = await client
      .from('migration_mappings')
      .select('id')
      .eq('user_id', userId)
      .limit(1);
    if (mapErr) {
      migrationTrackingReady = false;
      if (extractMissingTableError(mapErr)) {
        missingTables.push('migration_mappings');
      } else {
        errors.push(`Table "migration_mappings" unavailable: ${mapErr.message}`);
      }
    }
  } catch (err) {
    migrationTrackingReady = false;
    errors.push(err instanceof Error ? err.message : 'Unable to check migration_mappings table.');
  }

  let storageReady = true;
  if (client.storage && typeof client.storage.from === 'function') {
    try {
      const { error: storageError } = await client.storage
        .from(RESUME_BUCKET)
        .list(userId, { limit: 1 });
      if (storageError) {
        storageReady = false;
        errors.push(
          `Private Storage bucket "${RESUME_BUCKET}" or its policies are unavailable: ${storageError.message}`
        );
      }
    } catch (err) {
      storageReady = false;
      errors.push(err instanceof Error ? err.message : 'Unable to verify private resume storage.');
    }
  } else {
    storageReady = false;
    errors.push('Supabase Storage client is unavailable.');
  }

  if (missingTables.length > 0) {
    errors.unshift(
      `Missing remote schema table(s): ${missingTables.join(', ')}. Run the SQL migrations in Supabase SQL Editor first.`
    );
  }

  return {
    ready: missingTables.length === 0 && storageReady && errors.length === 0,
    configured: true,
    authenticated: true,
    missingTables,
    migrationTrackingReady,
    storageReady,
    errors,
  };
}

export async function validateMigrationData(userId, options = {}) {
  const client = resolveClient(options);
  const storage = resolveStorage(options);
  const inventory = options.inventory || (await inspectLocalData(userId, { storage, ...options }));
  const checkRemote = options.checkRemote !== false;

  const criticalErrors = [];
  const warnings = [];

  if (!client) {
    criticalErrors.push({
      code: 'SUPABASE_UNCONFIGURED',
      message: 'Supabase is not configured. Add VITE_SUPABASE_URL and public key first.',
    });
  }
  if (!userId) {
    criticalErrors.push({
      code: 'UNAUTHENTICATED',
      message: 'You must be signed in to validate and run cloud migration.',
    });
  }

  inventory.foreignUserRecords.forEach((item) => {
    criticalErrors.push({
      code: 'CROSS_USER_CONFLICT',
      category: item.category,
      localId: item.localId,
      message: item.reason,
    });
  });

  inventory.duplicateIdErrors.forEach((item) => {
    criticalErrors.push({
      code: 'DUPLICATE_LOCAL_ID',
      category: item.category,
      localId: item.localId,
      message: item.reason,
    });
  });

  inventory.relationshipErrors.forEach((item) => {
    criticalErrors.push({
      code: 'RELATIONSHIP_ERROR',
      category: item.category,
      localId: item.localId,
      message: item.reason,
    });
  });

  inventory.relationshipWarnings.forEach((item) => {
    warnings.push({
      code: 'RELATIONSHIP_WARNING',
      category: item.category,
      localId: item.localId,
      message: item.reason,
    });
  });

  inventory.categories.resume.missingBinary.forEach((item) => {
    warnings.push({
      code: 'MISSING_RESUME_BINARY',
      category: 'resume',
      localId: item.record?.id || '',
      message: `Resume "${item.record?.name || 'Untitled'}" is missing its IndexedDB binary file and will not be uploaded.`,
    });
  });

  Object.entries(inventory.categories).forEach(([cat, info]) => {
    (info.invalid || []).forEach((item) => {
      warnings.push({
        code: 'INVALID_FIELDS',
        category: cat,
        localId: item.record?.id || '',
        message: `Skipped invalid ${cat.replace('_', ' ')}: ${(item.reasons || []).join(' ')}`,
      });
    });
  });

  (inventory.categories.calendar_event.derivedDuplicates || []).forEach((item) => {
    warnings.push({
      code: 'DERIVED_CALENDAR_DUPLICATE',
      category: 'calendar_event',
      localId: item.record?.id || '',
      message: item.reason,
    });
  });

  let remoteReadiness = null;
  if (checkRemote && client && userId) {
    remoteReadiness = await checkRemoteMigrationReadiness(userId, client);
    if (!remoteReadiness.ready) {
      remoteReadiness.errors.forEach((errMsg) => {
        criticalErrors.push({
          code: 'REMOTE_SCHEMA_UNAVAILABLE',
          message: errMsg,
        });
      });
    }
  }

  return {
    canMigrate: criticalErrors.length === 0,
    criticalErrors,
    warnings,
    inventory,
    remoteReadiness,
  };
}

// ============================================================================
// 3. Read-Only Migration Preview Builder
// ============================================================================

function findNaturalDuplicateInCloud(category, record, cloudList, contextIds = {}) {
  switch (category) {
    case 'resume':
      return cloudList.find(
        (c) =>
          normalizeStr(c.name) === normalizeStr(record.name) &&
          normalizeStr(c.version) === normalizeStr(record.version) &&
          normalizeStr(c.fileName) === normalizeStr(record.fileName || record.binaryRecord?.fileName)
      );
    case 'application':
      return cloudList.find(
        (c) =>
          normalizeStr(c.companyName) === normalizeStr(record.companyName) &&
          normalizeStr(c.jobRole) === normalizeStr(record.jobRole) &&
          String(c.applicationDate || '') === String(record.applicationDate || '')
      );
    case 'interview_round': {
      const targetCloudAppId = contextIds.appIdMap?.[record.parentLocalAppId];
      if (!targetCloudAppId) return null;
      return cloudList.find(
        (c) =>
          c.applicationId === targetCloudAppId &&
          normalizeStr(c.roundName) === normalizeStr(record.roundName) &&
          String(c.dateTime || '') === String(record.dateTime || '')
      );
    }
    case 'calendar_event':
      return cloudList.find(
        (c) =>
          normalizeStr(c.title) === normalizeStr(record.title) &&
          normalizeStr(c.type) === normalizeStr(record.type) &&
          toDayKeys(c.dateTime).some((d) => toDayKeys(record.dateTime).includes(d))
      );
    case 'preparation_topic':
      return cloudList.find(
        (c) =>
          normalizeStr(c.category) === normalizeStr(record.category) &&
          normalizeStr(c.title) === normalizeStr(record.title)
      );
    case 'study_session':
      return cloudList.find(
        (c) =>
          normalizeStr(c.category) === normalizeStr(record.category) &&
          normalizeStr(c.topic) === normalizeStr(record.topic) &&
          String(c.date || '') === String(record.date || '') &&
          Number(c.durationMinutes) === Number(record.durationMinutes)
      );
    case 'mock_interview':
      return cloudList.find(
        (c) =>
          normalizeStr(c.title) === normalizeStr(record.title) &&
          String(c.date || '') === String(record.date || '') &&
          Number(c.score) === Number(record.score)
      );
    default:
      return null;
  }
}

export async function buildMigrationPreview(userId, options = {}) {
  const client = resolveClient(options);
  const storage = resolveStorage(options);
  const validation = await validateMigrationData(userId, { ...options, client, storage });
  const { inventory, remoteReadiness } = validation;

  const { mappings, remoteTrackingAvailable } = await loadCombinedMappings(
    userId,
    remoteReadiness?.migrationTrackingReady ? client : null,
    storage
  );

  let cloudResumes = [];
  let cloudApps = [];
  let cloudRounds = [];
  let cloudEvents = [];
  let cloudTopics = [];
  let cloudSessions = [];
  let cloudMocks = [];
  let cloudProfileData = null;

  if (client && userId && remoteReadiness?.ready !== false) {
    const safeFetch = async (fn, fallback) => {
      try {
        return await fn();
      } catch {
        return fallback;
      }
    };
    [
      cloudProfileData,
      cloudResumes,
      cloudApps,
      cloudRounds,
      cloudEvents,
      cloudTopics,
      cloudSessions,
      cloudMocks,
    ] = await Promise.all([
      safeFetch(() => getUserProfile(userId, client), null),
      safeFetch(() => getResumes(userId, client), []),
      safeFetch(() => getApplications(userId, client), []),
      safeFetch(() => getAllInterviewRounds(userId, client), []),
      safeFetch(() => getCalendarEvents(userId, client), []),
      safeFetch(() => getPreparationTopics(userId, client), []),
      safeFetch(() => getStudySessions(userId, client), []),
      safeFetch(() => getMockInterviews(userId, client), []),
    ]);
  }

  const appIdMapPreview = {};
  Object.entries(mappings.application || {}).forEach(([locId, m]) => {
    if (m.cloudId) appIdMapPreview[locId] = m.cloudId;
  });

  const analyzeCategory = (cat, items, cloudList, extras = {}) => {
    let duplicateCandidates = 0;
    let alreadyMigrated = 0;
    let cloudModifiedCount = 0;
    let pendingUpload = 0;
    let failedPreviously = 0;

    items.forEach((item) => {
      const localId = String(item.id);
      const mapEntry = mappings[cat]?.[localId];
      if (mapEntry?.status === 'failed') {
        failedPreviously += 1;
        pendingUpload += 1;
        return;
      }
      if (mapEntry?.status === 'migrated' && mapEntry.cloudId) {
        alreadyMigrated += 1;
        duplicateCandidates += 1;
        const cloudRow = cloudList.find((c) => c.id === mapEntry.cloudId);
        if (cloudRow && mapEntry.cloudUpdatedAt && cloudRow.updatedAt !== mapEntry.cloudUpdatedAt) {
          cloudModifiedCount += 1;
        }
        return;
      }
      const naturalMatch = findNaturalDuplicateInCloud(cat, item, cloudList, {
        appIdMap: appIdMapPreview,
      });
      if (naturalMatch) {
        duplicateCandidates += 1;
        if (cat === 'application') appIdMapPreview[localId] = naturalMatch.id;
        return;
      }
      pendingUpload += 1;
    });

    const catRaw = inventory.categories[cat];
    const derivedExcludedCount = cat === 'calendar_event' ? (catRaw.derivedDuplicates || []).length : 0;
    const missingBinaryExcludedCount = cat === 'resume' ? (catRaw.missingBinary || []).length : 0;
    const excludedCount =
      catRaw.sample.length + catRaw.invalid.length + derivedExcludedCount + missingBinaryExcludedCount;

    return {
      category: cat,
      totalLocal: catRaw.total,
      existingCloudCount: cloudList.length,
      genuineEligible: items.length,
      pendingToMigrate: pendingUpload,
      newInsertsPending: pendingUpload,
      safeMergeUpdatesPending: 0,
      sampleExcluded: catRaw.sample.length,
      invalidCount: catRaw.invalid.length,
      excludedCount,
      duplicateCandidates,
      alreadyMigrated,
      cloudModifiedProtected: cloudModifiedCount,
      failedPreviously,
      ...extras,
    };
  };

  // Profile & settings preview
  const profEligible = inventory.categories.profile_settings.eligible;
  const profMapping = mappings.profile_settings?.profile_settings;
  const rawProfSnapshot = inventory.raw || {};
  const profAnalysis = analyzeProfileComparison(
    rawProfSnapshot.profile || null,
    rawProfSnapshot.settings || null,
    rawProfSnapshot.theme ?? null,
    cloudProfileData,
    profMapping,
    {
      profileErrors: inventory.categories.profile_settings.invalid?.[0]?.reasons || [],
    }
  );

  const previewWarnings = [...validation.warnings];
  if (profAnalysis.manualReviewFields.length > 0) {
    previewWarnings.push({
      code: 'PROFILE_MANUAL_RECONCILIATION',
      category: 'profile_settings',
      localId: 'profile_settings',
      message: `Cloud profile already has populated value(s) (${profAnalysis.manualReviewFields
        .map((f) => f.label)
        .join(', ')}) that differ from your local profile. Existing cloud values will be preserved.`,
    });
  }

  const categorySummary = {
    profile_settings: {
      category: 'profile_settings',
      totalLocal: inventory.categories.profile_settings.total,
      existingCloudCount: profAnalysis.existingCloudCount,
      genuineEligible: profEligible.length,
      pendingToMigrate: profAnalysis.pendingToMigrate,
      newInsertsPending: profAnalysis.newInsertsPending,
      safeMergeUpdatesPending: profAnalysis.safeMergeUpdatesPending,
      sampleExcluded: inventory.categories.profile_settings.sample.length,
      sampleFieldsBlockedCount: profAnalysis.sampleFields.length,
      invalidCount: inventory.categories.profile_settings.invalid.length,
      excludedCount:
        inventory.categories.profile_settings.sample.length +
        inventory.categories.profile_settings.invalid.length,
      duplicateCandidates: profAnalysis.duplicateCandidates,
      alreadyMigrated: profAnalysis.alreadyMigrated,
      alreadySynchronized: profAnalysis.alreadySynchronized,
      cloudModifiedProtected: profAnalysis.cloudModifiedProtected,
      requiresManualReview: profAnalysis.requiresManualReview,
      manualReviewCount: profAnalysis.manualReviewFields.length,
      classification: profAnalysis.classification,
      classificationLabel: profAnalysis.classificationLabel,
      failedPreviously: profMapping?.status === 'failed' ? 1 : 0,
    },
    resume: analyzeCategory('resume', inventory.categories.resume.eligible, cloudResumes, {
      resumesWithBinary: inventory.categories.resume.eligible.length,
      resumesMissingBinary: inventory.categories.resume.missingBinary.length,
    }),
    application: analyzeCategory('application', inventory.categories.application.eligible, cloudApps),
    interview_round: analyzeCategory(
      'interview_round',
      inventory.categories.interview_round.eligible,
      cloudRounds
    ),
    calendar_event: analyzeCategory(
      'calendar_event',
      inventory.categories.calendar_event.eligible,
      cloudEvents,
      {
        derivedDuplicatesExcluded: inventory.categories.calendar_event.derivedDuplicates.length,
      }
    ),
    preparation_topic: analyzeCategory(
      'preparation_topic',
      inventory.categories.preparation_topic.eligible,
      cloudTopics
    ),
    study_session: analyzeCategory(
      'study_session',
      inventory.categories.study_session.eligible,
      cloudSessions
    ),
    mock_interview: analyzeCategory(
      'mock_interview',
      inventory.categories.mock_interview.eligible,
      cloudMocks
    ),
  };

  const totals = Object.values(categorySummary).reduce(
    (acc, c) => ({
      totalLocal: acc.totalLocal + c.totalLocal,
      existingCloud: acc.existingCloud + c.existingCloudCount,
      genuineEligible: acc.genuineEligible + c.genuineEligible,
      pendingToMigrate: acc.pendingToMigrate + c.pendingToMigrate,
      newInsertsPending: acc.newInsertsPending + (c.newInsertsPending || 0),
      safeMergeUpdatesPending: acc.safeMergeUpdatesPending + (c.safeMergeUpdatesPending || 0),
      sampleExcluded: acc.sampleExcluded + c.sampleExcluded,
      invalidCount: acc.invalidCount + c.invalidCount,
      excludedTotal: acc.excludedTotal + c.excludedCount,
      duplicateCandidates: acc.duplicateCandidates + c.duplicateCandidates,
      alreadyMigrated: acc.alreadyMigrated + c.alreadyMigrated,
      manualReviewCount: acc.manualReviewCount + (c.manualReviewCount || 0),
      failedPreviously: acc.failedPreviously + c.failedPreviously,
    }),
    {
      totalLocal: 0,
      existingCloud: 0,
      genuineEligible: 0,
      pendingToMigrate: 0,
      newInsertsPending: 0,
      safeMergeUpdatesPending: 0,
      sampleExcluded: 0,
      invalidCount: 0,
      excludedTotal: 0,
      duplicateCandidates: 0,
      alreadyMigrated: 0,
      manualReviewCount: 0,
      failedPreviously: 0,
    }
  );

  const indexedDbStore = inventory.storageInventory?.indexedDbStore || {
    dbName: 'PlaceTrackDB',
    storeName: 'resumes',
    available: inventory.indexedDbAvailable,
    totalBlobs: inventory.categories.resume.eligible.length,
    matchedBlobs: inventory.categories.resume.eligible.length,
    orphanedBlobs: 0,
    totalBytes: 0,
    blobs: [],
  };

  return {
    generatedAt: new Date().toISOString(),
    userId: userId || '',
    readOnly: true,
    canMigrate: validation.canMigrate,
    remoteTrackingAvailable,
    remoteReadiness,
    criticalErrors: validation.criticalErrors,
    warnings: previewWarnings,
    potentialRelationshipProblems: [
      ...inventory.relationshipErrors,
      ...inventory.duplicateIdErrors,
      ...inventory.foreignUserRecords,
      ...inventory.relationshipWarnings,
    ],
    localDuplicateWarnings: inventory.localDuplicateWarnings || [],
    sampleProfileFields: inventory.sampleProfileFields || [],
    profileComparison: {
      classification: profAnalysis.classification,
      classificationLabel: profAnalysis.classificationLabel,
      classificationDescription: profAnalysis.classificationDescription,
      cloudProfileExists: profAnalysis.cloudProfileExists,
      existingCloudCount: profAnalysis.existingCloudCount,
      newInsertsPending: profAnalysis.newInsertsPending,
      safeMergeUpdatesPending: profAnalysis.safeMergeUpdatesPending,
      pendingToMigrate: profAnalysis.pendingToMigrate,
      duplicateCandidates: profAnalysis.duplicateCandidates,
      alreadyMigrated: profAnalysis.alreadyMigrated,
      alreadySynchronized: profAnalysis.alreadySynchronized,
      cloudModifiedProtected: profAnalysis.cloudModifiedProtected,
      requiresManualReview: profAnalysis.requiresManualReview,
      hasGenuineLocalValues: profAnalysis.hasGenuineLocalValues,
      hasSampleDefaults: profAnalysis.sampleFields.length > 0,
      fillableFields: profAnalysis.fillableFields,
      sampleFields: profAnalysis.sampleFields,
      manualReviewFields: profAnalysis.manualReviewFields,
      identityProtectedFields: profAnalysis.identityProtectedFields,
      synchronizedFields: profAnalysis.synchronizedFields,
      fields: profAnalysis.fields,
    },
    storageInventory: inventory.storageInventory,
    resumeBinarySummary: {
      ...indexedDbStore,
      missingBinaryCount: inventory.categories.resume.missingBinary.length,
      backupGuidance:
        'JSON backups store metadata, IDs, and relationships only — NOT binary resume files. Download original PDF/DOC/DOCX blobs individually or keep your original files on disk before migrating.',
    },
    resumesWithBinaryCount: inventory.categories.resume.eligible.length,
    resumesMissingBinaryCount: inventory.categories.resume.missingBinary.length,
    missingBinaryResumes: inventory.categories.resume.missingBinary.map((m) => ({
      id: m.record?.id,
      name: m.record?.name,
      fileName: m.record?.fileName,
      reasons: m.reasons,
    })),
    derivedCalendarDuplicatesCount: inventory.categories.calendar_event.derivedDuplicates.length,
    categorySummary,
    totals,
  };
}

// ============================================================================
// 4. Backup Bundle Builder (Read-Only)
// ============================================================================

export async function buildLocalBackupBundle(userId, options = {}) {
  const inventory = options.inventory || (await inspectLocalData(userId, options));
  const eligible = {
    profile: inventory.categories.profile_settings.eligible[0]?.profile || null,
    settings: inventory.categories.profile_settings.eligible[0]?.settings || null,
    theme: inventory.categories.profile_settings.eligible[0]?.theme || null,
    resumes: inventory.categories.resume.eligible.map((r) => {
      const { binaryRecord: _b, ...metaOnly } = r;
      return {
        ...metaOnly,
        hasIndexedDbBinary: true,
        binaryPreservedLocallyInIndexedDB: true,
      };
    }),
    resumesMissingBinary: inventory.categories.resume.missingBinary.map((m) => m.record),
    applications: inventory.categories.application.eligible,
    events: inventory.categories.calendar_event.eligible,
    prepTopics: inventory.categories.preparation_topic.eligible,
    studySessions: inventory.categories.study_session.eligible,
    mockInterviews: inventory.categories.mock_interview.eligible,
  };

  return {
    app: 'PlaceTrack',
    backupType: 'pre_migration_local_backup',
    version: 2,
    exportedAt: new Date().toISOString(),
    userId: userId || null,
    containsResumeBinaries: false,
    note: 'JSON backup preserves all LocalStorage metadata, original local IDs, and relationships. IndexedDB binary resume files (PlaceTrackDB/resumes) are NOT included inside this JSON and remain untouched in your browser.',
    binaryBackupGuidance:
      'To back up binary resume files (PDF/DOC/DOCX) separately before migration, download each local resume blob from Resume Manager or the Migration Preview IndexedDB Binary Inspector, or keep your original source files from disk.',
    eligible,
    indexedDbBinaryInventory: inventory.storageInventory?.indexedDbStore || null,
    rawLocalSnapshot: {
      profile: inventory.raw.profile,
      settings: inventory.raw.settings,
      theme: inventory.raw.theme,
      resumes: (inventory.raw.resumes || []).map((r) => ({ ...r })),
      applications: (inventory.raw.applications || []).map((a) => ({ ...a })),
      events: (inventory.raw.events || []).map((e) => ({ ...e })),
      prepTopics: (inventory.raw.prepTopics || []).map((p) => ({ ...p })),
      studySessions: (inventory.raw.studySessions || []).map((s) => ({ ...s })),
      mockInterviews: (inventory.raw.mockInterviews || []).map((m) => ({ ...m })),
      resumesCount: inventory.categories.resume.total,
      applicationsCount: inventory.categories.application.total,
      eventsCount: inventory.categories.calendar_event.total,
      prepTopicsCount: inventory.categories.preparation_topic.total,
      studySessionsCount: inventory.categories.study_session.total,
      mockInterviewsCount: inventory.categories.mock_interview.total,
    },
  };
}

// ============================================================================
// 5. Category Migrators (In Dependency Order, Idempotent & Resumable)
// ============================================================================

function initCategoryResult(category) {
  return {
    category,
    attempted: 0,
    migrated: [],
    skipped: [],
    failed: [],
    missingBinary: [],
    idMap: {},
  };
}

async function prepareMigratorContext(userId, options = {}) {
  const client = resolveClient(options);
  const storage = resolveStorage(options);
  if (!userId) throw new Error('You must be signed in to run migration.');
  if (!client) throw new Error('Supabase client is not configured.');

  const validation =
    options.validation ||
    (await validateMigrationData(userId, { ...options, client, storage }));

  if (!validation.canMigrate) {
    const firstMsg = validation.criticalErrors[0]?.message || 'Critical validation errors block migration.';
    throw new Error(firstMsg);
  }

  const combined = options._combinedMappings || (await loadCombinedMappings(userId, client, storage));
  return {
    client,
    storage,
    validation,
    inventory: validation.inventory,
    ledger: combined.localLedger,
    mappings: combined.mappings,
    retryFailedOnly: Boolean(options.retryFailedOnly),
  };
}

export async function migrateProfileSettings(userId, options = {}) {
  const ctx = await prepareMigratorContext(userId, options);
  const { client, storage, inventory, ledger, mappings, retryFailedOnly } = ctx;
  const result = initCategoryResult('profile_settings');
  const item = inventory.categories.profile_settings.eligible[0];
  if (!item) return result;

  const mapEntry = mappings.profile_settings?.profile_settings;
  if (retryFailedOnly && mapEntry && mapEntry.status !== 'failed') {
    result.skipped.push({ localId: 'profile_settings', reason: 'Already handled.' });
    return result;
  }

  result.attempted = 1;
  try {
    let cloudData = await getUserProfile(userId, client);
    let createdNewCloudProfile = false;
    if (!cloudData) {
      const fullNameSample = isSampleProfileFieldValue(
        'fullName',
        item.profile?.fullName,
        item.profile || {}
      );
      const emailSample = isSampleProfileFieldValue(
        'email',
        item.profile?.email,
        item.profile || {}
      );
      const safeCreateName =
        (!fullNameSample ? String(item.profile?.fullName || '').trim() : '') ||
        String(options.userFullName || '').trim();
      const safeCreateEmail =
        String(options.userEmail || '').trim() ||
        (!emailSample ? String(item.profile?.email || '').trim() : '');
      cloudData = await createUserProfile(
        userId,
        {
          email: safeCreateEmail,
          fullName: safeCreateName,
        },
        client
      );
      createdNewCloudProfile = true;
    }

    const cloudProfile = cloudData.profile;

    if (
      mapEntry?.status === 'migrated' &&
      mapEntry.cloudUpdatedAt &&
      cloudProfile.updatedAt &&
      cloudProfile.updatedAt !== mapEntry.cloudUpdatedAt
    ) {
      result.skipped.push({
        localId: 'profile_settings',
        cloudId: userId,
        reason: 'Cloud profile modified by user since last migration; preserved without overwriting.',
      });
      options.onItemComplete?.('profile_settings', 'skipped');
      return result;
    }

    const comparison = analyzeProfileComparison(
      item.profile,
      item.settings,
      item.theme,
      cloudData,
      mapEntry
    );

    // Strict defense-in-depth guard: never auto-write auth email, user id, or sample values
    const safeProfilePatch = { ...comparison.profilePatch };
    delete safeProfilePatch.email;
    delete safeProfilePatch.id;
    Object.keys(safeProfilePatch).forEach((field) => {
      if (isSampleProfileFieldValue(field, safeProfilePatch[field], item.profile || {})) {
        delete safeProfilePatch[field];
      }
    });

    const safeSettingsPatch = { ...comparison.settingsPatch };

    if (
      mapEntry?.status === 'migrated' &&
      mapEntry.sourceHash === item.sourceHash &&
      Object.keys(safeProfilePatch).length === 0 &&
      Object.keys(safeSettingsPatch).length === 0
    ) {
      result.skipped.push({
        localId: 'profile_settings',
        cloudId: userId,
        reason: 'Profile and settings already migrated.',
      });
      options.onItemComplete?.('profile_settings', 'skipped');
      return result;
    }

    if (
      !createdNewCloudProfile &&
      Object.keys(safeProfilePatch).length === 0 &&
      Object.keys(safeSettingsPatch).length === 0 &&
      comparison.manualReviewFields.length > 0
    ) {
      result.skipped.push({
        localId: 'profile_settings',
        cloudId: userId,
        reason: `Existing cloud profile preserved without overwriting (${comparison.manualReviewFields.length} differing field(s) require manual review).`,
      });
      options.onItemComplete?.('profile_settings', 'skipped');
      return result;
    }

    let latestUpdatedAt = cloudProfile.updatedAt || null;
    if (Object.keys(safeProfilePatch).length > 0) {
      const updatedProf = await updateUserProfile(userId, safeProfilePatch, client);
      latestUpdatedAt = updatedProf.updatedAt || latestUpdatedAt;
    }

    if (Object.keys(safeSettingsPatch).length > 0) {
      await updateUserSettings(userId, safeSettingsPatch, client);
      const refetched = await getUserProfile(userId, client);
      latestUpdatedAt = refetched?.profile?.updatedAt || latestUpdatedAt;
    }

    await persistMappingRecord({
      userId,
      client,
      storage,
      ledger,
      entityType: 'profile_settings',
      localId: 'profile_settings',
      cloudId: userId,
      status: 'migrated',
      sourceHash: item.sourceHash,
      cloudUpdatedAt: latestUpdatedAt,
    });

    result.idMap.profile_settings = userId;
    if (
      !createdNewCloudProfile &&
      Object.keys(safeProfilePatch).length === 0 &&
      Object.keys(safeSettingsPatch).length === 0
    ) {
      result.skipped.push({
        localId: 'profile_settings',
        cloudId: userId,
        reason: 'Cloud profile already populated or only blocked sample defaults remained; nothing overwritten.',
      });
      options.onItemComplete?.('profile_settings', 'skipped');
    } else {
      result.migrated.push({ localId: 'profile_settings', cloudId: userId });
      options.onItemComplete?.('profile_settings', 'migrated');
    }
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Failed to migrate profile settings.';
    await persistMappingRecord({
      userId,
      client,
      storage,
      ledger,
      entityType: 'profile_settings',
      localId: 'profile_settings',
      status: 'failed',
      errorMessage: reason,
    });
    result.failed.push({ localId: 'profile_settings', reason });
    options.onItemComplete?.('profile_settings', 'failed');
  }

  return result;
}

export async function migrateResumes(userId, options = {}) {
  const ctx = await prepareMigratorContext(userId, options);
  const { client, storage, inventory, ledger, mappings, retryFailedOnly } = ctx;
  const result = initCategoryResult('resume');

  // Pre-seed idMap from already persisted mappings
  Object.entries(mappings.resume || {}).forEach(([locId, m]) => {
    if (m.cloudId) result.idMap[locId] = m.cloudId;
  });

  // Report missing binaries separately — never upload broken metadata
  inventory.categories.resume.missingBinary.forEach((m) => {
    result.missingBinary.push({
      localId: m.record?.id || '',
      name: m.record?.name || '',
      fileName: m.record?.fileName || '',
      reason: m.reasons[0] || 'Binary file missing in IndexedDB.',
    });
  });

  const eligible = inventory.categories.resume.eligible;
  if (eligible.length === 0) return result;

  const cloudResumes = await getResumes(userId, client);

  for (const res of eligible) {
    const localId = String(res.id);
    const mapEntry = mappings.resume?.[localId];

    if (retryFailedOnly && mapEntry && mapEntry.status !== 'failed') {
      if (mapEntry.cloudId) result.idMap[localId] = mapEntry.cloudId;
      continue;
    }

    result.attempted += 1;
    try {
      if (mapEntry?.status === 'migrated' && mapEntry.cloudId) {
        const cloudRow = cloudResumes.find((c) => c.id === mapEntry.cloudId);
        if (cloudRow) {
          result.idMap[localId] = cloudRow.id;
          result.skipped.push({
            localId,
            cloudId: cloudRow.id,
            reason:
              mapEntry.cloudUpdatedAt && cloudRow.updatedAt !== mapEntry.cloudUpdatedAt
                ? 'Cloud resume modified since last migration; preserved.'
                : 'Resume already migrated; skipped duplicate file upload.',
          });
          options.onItemComplete?.('resume', 'skipped');
          continue;
        }
        result.skipped.push({
          localId,
          reason: 'Previously migrated resume was removed from cloud; skipped.',
        });
        options.onItemComplete?.('resume', 'skipped');
        continue;
      }

      const duplicateCloud = findNaturalDuplicateInCloud('resume', res, cloudResumes);
      if (duplicateCloud) {
        result.idMap[localId] = duplicateCloud.id;
        await persistMappingRecord({
          userId,
          client,
          storage,
          ledger,
          entityType: 'resume',
          localId,
          cloudId: duplicateCloud.id,
          storagePath: duplicateCloud.storagePath || '',
          status: 'migrated',
          sourceHash: res.sourceHash,
          cloudUpdatedAt: duplicateCloud.updatedAt || null,
        });
        result.skipped.push({
          localId,
          cloudId: duplicateCloud.id,
          reason: 'Matching resume already exists in Supabase; linked without duplicate upload.',
        });
        options.onItemComplete?.('resume', 'skipped');
        continue;
      }

      const uploadFile = buildUploadableResumeFile(res, res.binaryRecord);
      const created = await uploadResumeRecord(
        userId,
        uploadFile,
        {
          name: res.name,
          version: res.version || 'v1.0',
          targetRole: res.targetRole || 'General',
        },
        client
      );
      cloudResumes.push(created);
      result.idMap[localId] = created.id;

      await persistMappingRecord({
        userId,
        client,
        storage,
        ledger,
        entityType: 'resume',
        localId,
        cloudId: created.id,
        storagePath: created.storagePath || '',
        status: 'migrated',
        sourceHash: res.sourceHash,
        cloudUpdatedAt: created.updatedAt || null,
      });

      result.migrated.push({
        localId,
        cloudId: created.id,
        storagePath: created.storagePath,
        name: res.name,
      });
      options.onItemComplete?.('resume', 'migrated');
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Failed to migrate resume.';
      await persistMappingRecord({
        userId,
        client,
        storage,
        ledger,
        entityType: 'resume',
        localId,
        status: 'failed',
        errorMessage: reason,
        sourceHash: res.sourceHash,
      });
      result.failed.push({ localId, name: res.name, reason });
      options.onItemComplete?.('resume', 'failed');
    }
  }

  return result;
}

export async function migrateApplications(userId, options = {}) {
  const ctx = await prepareMigratorContext(userId, options);
  const { client, storage, inventory, ledger, mappings, retryFailedOnly } = ctx;
  const result = initCategoryResult('application');

  const resumeIdMap = { ...(options.resumeIdMap || {}) };
  Object.entries(mappings.resume || {}).forEach(([locId, m]) => {
    if (m.cloudId) resumeIdMap[locId] = m.cloudId;
  });

  Object.entries(mappings.application || {}).forEach(([locId, m]) => {
    if (m.cloudId) result.idMap[locId] = m.cloudId;
  });

  const eligible = inventory.categories.application.eligible;
  if (eligible.length === 0) return result;

  const cloudApps = await getApplications(userId, client);

  for (const app of eligible) {
    const localId = String(app.id);
    const mapEntry = mappings.application?.[localId];

    if (retryFailedOnly && mapEntry && mapEntry.status !== 'failed') {
      if (mapEntry.cloudId) result.idMap[localId] = mapEntry.cloudId;
      continue;
    }

    result.attempted += 1;
    try {
      const mappedResumeId = app.resumeId ? resumeIdMap[String(app.resumeId)] || null : null;

      if (mapEntry?.status === 'migrated' && mapEntry.cloudId) {
        const cloudRow = cloudApps.find((c) => c.id === mapEntry.cloudId);
        if (cloudRow) {
          result.idMap[localId] = cloudRow.id;
          if (mapEntry.cloudUpdatedAt && cloudRow.updatedAt !== mapEntry.cloudUpdatedAt) {
            result.skipped.push({
              localId,
              cloudId: cloudRow.id,
              reason: 'Cloud application modified since last migration; preserved.',
            });
            options.onItemComplete?.('application', 'skipped');
            continue;
          }
          if (mapEntry.sourceHash === app.sourceHash) {
            result.skipped.push({
              localId,
              cloudId: cloudRow.id,
              reason: 'Application already migrated.',
            });
            options.onItemComplete?.('application', 'skipped');
            continue;
          }
          const updated = await updateApplicationRecord(
            cloudRow.id,
            { ...app, resumeId: mappedResumeId || '' },
            userId,
            client
          );
          await persistMappingRecord({
            userId,
            client,
            storage,
            ledger,
            entityType: 'application',
            localId,
            cloudId: updated.id,
            status: 'migrated',
            sourceHash: app.sourceHash,
            cloudUpdatedAt: updated.updatedAt || null,
          });
          result.migrated.push({ localId, cloudId: updated.id, updated: true });
          options.onItemComplete?.('application', 'migrated');
          continue;
        }
        result.skipped.push({
          localId,
          reason: 'Previously migrated application was deleted from cloud; skipped.',
        });
        options.onItemComplete?.('application', 'skipped');
        continue;
      }

      const duplicateCloud = findNaturalDuplicateInCloud('application', app, cloudApps);
      if (duplicateCloud) {
        result.idMap[localId] = duplicateCloud.id;
        await persistMappingRecord({
          userId,
          client,
          storage,
          ledger,
          entityType: 'application',
          localId,
          cloudId: duplicateCloud.id,
          status: 'migrated',
          sourceHash: app.sourceHash,
          cloudUpdatedAt: duplicateCloud.updatedAt || null,
        });
        result.skipped.push({
          localId,
          cloudId: duplicateCloud.id,
          reason: 'Matching application already exists in cloud; linked without duplicating.',
        });
        options.onItemComplete?.('application', 'skipped');
        continue;
      }

      const payload = {
        ...app,
        resumeId: mappedResumeId || '',
      };
      const created = await createApplicationRecord(payload, userId, client);
      cloudApps.push(created);
      result.idMap[localId] = created.id;

      await persistMappingRecord({
        userId,
        client,
        storage,
        ledger,
        entityType: 'application',
        localId,
        cloudId: created.id,
        status: 'migrated',
        sourceHash: app.sourceHash,
        cloudUpdatedAt: created.updatedAt || null,
      });

      result.migrated.push({
        localId,
        cloudId: created.id,
        companyName: app.companyName,
      });
      options.onItemComplete?.('application', 'migrated');
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Failed to migrate application.';
      await persistMappingRecord({
        userId,
        client,
        storage,
        ledger,
        entityType: 'application',
        localId,
        status: 'failed',
        errorMessage: reason,
        sourceHash: app.sourceHash,
      });
      result.failed.push({ localId, companyName: app.companyName, reason });
      options.onItemComplete?.('application', 'failed');
    }
  }

  return result;
}

export async function migrateInterviewRounds(userId, options = {}) {
  const ctx = await prepareMigratorContext(userId, options);
  const { client, storage, inventory, ledger, mappings, retryFailedOnly } = ctx;
  const result = initCategoryResult('interview_round');

  const appIdMap = { ...(options.appIdMap || {}) };
  Object.entries(mappings.application || {}).forEach(([locId, m]) => {
    if (m.cloudId) appIdMap[locId] = m.cloudId;
  });

  Object.entries(mappings.interview_round || {}).forEach(([locId, m]) => {
    if (m.cloudId) result.idMap[locId] = m.cloudId;
  });

  const eligible = inventory.categories.interview_round.eligible;
  if (eligible.length === 0) return result;

  const cloudRounds = await getAllInterviewRounds(userId, client);

  for (const round of eligible) {
    const localId = String(round.id);
    const mapEntry = mappings.interview_round?.[localId];

    if (retryFailedOnly && mapEntry && mapEntry.status !== 'failed') {
      if (mapEntry.cloudId) result.idMap[localId] = mapEntry.cloudId;
      continue;
    }

    result.attempted += 1;
    try {
      const cloudAppId = appIdMap[String(round.parentLocalAppId)];
      if (!cloudAppId) {
        throw new Error(
          `Parent application "${round.parentCompanyName || round.parentLocalAppId}" has not been migrated yet.`
        );
      }

      if (mapEntry?.status === 'migrated' && mapEntry.cloudId) {
        const cloudRow = cloudRounds.find((c) => c.id === mapEntry.cloudId);
        if (cloudRow) {
          result.idMap[localId] = cloudRow.id;
          if (mapEntry.cloudUpdatedAt && cloudRow.updatedAt !== mapEntry.cloudUpdatedAt) {
            result.skipped.push({
              localId,
              cloudId: cloudRow.id,
              reason: 'Cloud interview round modified since last migration; preserved.',
            });
            options.onItemComplete?.('interview_round', 'skipped');
            continue;
          }
          if (mapEntry.sourceHash === round.sourceHash) {
            result.skipped.push({
              localId,
              cloudId: cloudRow.id,
              reason: 'Interview round already migrated.',
            });
            options.onItemComplete?.('interview_round', 'skipped');
            continue;
          }
          const updated = await updateInterviewRoundRecord(
            cloudRow.id,
            round,
            userId,
            client
          );
          await persistMappingRecord({
            userId,
            client,
            storage,
            ledger,
            entityType: 'interview_round',
            localId,
            cloudId: updated.id,
            status: 'migrated',
            sourceHash: round.sourceHash,
            cloudUpdatedAt: updated.updatedAt || null,
          });
          result.migrated.push({ localId, cloudId: updated.id, updated: true });
          options.onItemComplete?.('interview_round', 'migrated');
          continue;
        }
        result.skipped.push({
          localId,
          reason: 'Previously migrated interview round was deleted from cloud; skipped.',
        });
        options.onItemComplete?.('interview_round', 'skipped');
        continue;
      }

      const duplicateCloud = findNaturalDuplicateInCloud('interview_round', round, cloudRounds, {
        appIdMap,
      });
      if (duplicateCloud) {
        result.idMap[localId] = duplicateCloud.id;
        await persistMappingRecord({
          userId,
          client,
          storage,
          ledger,
          entityType: 'interview_round',
          localId,
          cloudId: duplicateCloud.id,
          status: 'migrated',
          sourceHash: round.sourceHash,
          cloudUpdatedAt: duplicateCloud.updatedAt || null,
        });
        result.skipped.push({
          localId,
          cloudId: duplicateCloud.id,
          reason: 'Matching interview round already exists in cloud; linked without duplicating.',
        });
        options.onItemComplete?.('interview_round', 'skipped');
        continue;
      }

      const created = await createInterviewRoundRecord(
        cloudAppId,
        round,
        userId,
        round.roundOrder ?? 0,
        client
      );
      cloudRounds.push({ ...created, applicationId: cloudAppId });
      result.idMap[localId] = created.id;

      await persistMappingRecord({
        userId,
        client,
        storage,
        ledger,
        entityType: 'interview_round',
        localId,
        cloudId: created.id,
        status: 'migrated',
        sourceHash: round.sourceHash,
        cloudUpdatedAt: created.updatedAt || null,
      });

      result.migrated.push({
        localId,
        cloudId: created.id,
        applicationId: cloudAppId,
        roundName: round.roundName,
      });
      options.onItemComplete?.('interview_round', 'migrated');
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Failed to migrate interview round.';
      await persistMappingRecord({
        userId,
        client,
        storage,
        ledger,
        entityType: 'interview_round',
        localId,
        status: 'failed',
        errorMessage: reason,
        sourceHash: round.sourceHash,
      });
      result.failed.push({ localId, roundName: round.roundName, reason });
      options.onItemComplete?.('interview_round', 'failed');
    }
  }

  return result;
}

async function migrateStandardList({
  userId,
  options,
  entityType,
  fetchCloud,
  createCloud,
  updateCloud,
  getLabel,
}) {
  const ctx = await prepareMigratorContext(userId, options);
  const { client, storage, inventory, ledger, mappings, retryFailedOnly } = ctx;
  const result = initCategoryResult(entityType);

  Object.entries(mappings[entityType] || {}).forEach(([locId, m]) => {
    if (m.cloudId) result.idMap[locId] = m.cloudId;
  });

  const eligible = inventory.categories[entityType].eligible;
  if (eligible.length === 0) return result;

  const cloudList = await fetchCloud(userId, client);

  for (const item of eligible) {
    const localId = String(item.id);
    const mapEntry = mappings[entityType]?.[localId];

    if (retryFailedOnly && mapEntry && mapEntry.status !== 'failed') {
      if (mapEntry.cloudId) result.idMap[localId] = mapEntry.cloudId;
      continue;
    }

    result.attempted += 1;
    try {
      if (mapEntry?.status === 'migrated' && mapEntry.cloudId) {
        const cloudRow = cloudList.find((c) => c.id === mapEntry.cloudId);
        if (cloudRow) {
          result.idMap[localId] = cloudRow.id;
          if (mapEntry.cloudUpdatedAt && cloudRow.updatedAt !== mapEntry.cloudUpdatedAt) {
            result.skipped.push({
              localId,
              cloudId: cloudRow.id,
              reason: `Cloud ${entityType.replace('_', ' ')} modified since last migration; preserved.`,
            });
            options.onItemComplete?.(entityType, 'skipped');
            continue;
          }
          if (mapEntry.sourceHash === item.sourceHash) {
            result.skipped.push({
              localId,
              cloudId: cloudRow.id,
              reason: 'Record already migrated.',
            });
            options.onItemComplete?.(entityType, 'skipped');
            continue;
          }
          const updated = await updateCloud(userId, cloudRow.id, item, client);
          await persistMappingRecord({
            userId,
            client,
            storage,
            ledger,
            entityType,
            localId,
            cloudId: updated.id,
            status: 'migrated',
            sourceHash: item.sourceHash,
            cloudUpdatedAt: updated.updatedAt || null,
          });
          result.migrated.push({ localId, cloudId: updated.id, updated: true });
          options.onItemComplete?.(entityType, 'migrated');
          continue;
        }
        result.skipped.push({
          localId,
          reason: 'Previously migrated record was deleted from cloud; skipped.',
        });
        options.onItemComplete?.(entityType, 'skipped');
        continue;
      }

      const duplicateCloud = findNaturalDuplicateInCloud(entityType, item, cloudList);
      if (duplicateCloud) {
        result.idMap[localId] = duplicateCloud.id;
        await persistMappingRecord({
          userId,
          client,
          storage,
          ledger,
          entityType,
          localId,
          cloudId: duplicateCloud.id,
          status: 'migrated',
          sourceHash: item.sourceHash,
          cloudUpdatedAt: duplicateCloud.updatedAt || null,
        });
        result.skipped.push({
          localId,
          cloudId: duplicateCloud.id,
          reason: 'Matching record already exists in cloud; linked without duplicating.',
        });
        options.onItemComplete?.(entityType, 'skipped');
        continue;
      }

      const created = await createCloud(userId, item, client);
      cloudList.push(created);
      result.idMap[localId] = created.id;

      await persistMappingRecord({
        userId,
        client,
        storage,
        ledger,
        entityType,
        localId,
        cloudId: created.id,
        status: 'migrated',
        sourceHash: item.sourceHash,
        cloudUpdatedAt: created.updatedAt || null,
      });

      result.migrated.push({
        localId,
        cloudId: created.id,
        label: getLabel(item),
      });
      options.onItemComplete?.(entityType, 'migrated');
    } catch (err) {
      const reason = err instanceof Error ? err.message : `Failed to migrate ${entityType}.`;
      await persistMappingRecord({
        userId,
        client,
        storage,
        ledger,
        entityType,
        localId,
        status: 'failed',
        errorMessage: reason,
        sourceHash: item.sourceHash,
      });
      result.failed.push({ localId, label: getLabel(item), reason });
      options.onItemComplete?.(entityType, 'failed');
    }
  }

  return result;
}

export async function migrateCalendarEvents(userId, options = {}) {
  return migrateStandardList({
    userId,
    options,
    entityType: 'calendar_event',
    fetchCloud: getCalendarEvents,
    createCloud: createCalendarEventRecord,
    updateCloud: updateCalendarEventRecord,
    getLabel: (e) => e.title,
  });
}

export async function migratePreparationTopics(userId, options = {}) {
  return migrateStandardList({
    userId,
    options,
    entityType: 'preparation_topic',
    fetchCloud: getPreparationTopics,
    createCloud: createPreparationTopicRecord,
    updateCloud: updatePreparationTopicRecord,
    getLabel: (t) => t.title,
  });
}

export async function migrateStudySessions(userId, options = {}) {
  return migrateStandardList({
    userId,
    options,
    entityType: 'study_session',
    fetchCloud: getStudySessions,
    createCloud: createStudySessionRecord,
    updateCloud: updateStudySessionRecord,
    getLabel: (s) => s.topic,
  });
}

export async function migrateMockInterviews(userId, options = {}) {
  return migrateStandardList({
    userId,
    options,
    entityType: 'mock_interview',
    fetchCloud: getMockInterviews,
    createCloud: createMockInterviewRecord,
    updateCloud: updateMockInterviewRecord,
    getLabel: (m) => m.title,
  });
}

// ============================================================================
// 6. Status Query & Full / Retry Orchestration
// ============================================================================

export async function getMigrationStatus(userId, options = {}) {
  const client = resolveClient(options);
  const storage = resolveStorage(options);
  if (!userId) {
    return {
      userId: '',
      remoteTrackingAvailable: false,
      lastRunAt: null,
      lastStep: null,
      hasFailedItems: false,
      hasMigratedItems: false,
      counts: { migrated: 0, skipped: 0, failed: 0 },
      failedItems: [],
      byCategory: {},
    };
  }

  const { localLedger, remoteTrackingAvailable, mappings } = await loadCombinedMappings(
    userId,
    client,
    storage
  );

  let totalMigrated = 0;
  let totalSkipped = 0;
  let totalFailed = 0;
  const failedItems = [];
  const byCategory = {};

  MIGRATION_CATEGORIES.forEach((cat) => {
    const entries = Object.values(mappings[cat] || {});
    const migrated = entries.filter((e) => e.status === 'migrated').length;
    const skipped = entries.filter((e) => e.status === 'skipped').length;
    const failed = entries.filter((e) => e.status === 'failed');
    totalMigrated += migrated;
    totalSkipped += skipped;
    totalFailed += failed.length;
    failed.forEach((f) =>
      failedItems.push({
        category: cat,
        localId: f.localId,
        reason: f.errorMessage || 'Migration failed.',
        lastAttemptedAt: f.lastAttemptedAt,
      })
    );
    byCategory[cat] = { migrated, skipped, failed: failed.length, totalRecorded: entries.length };
  });

  return {
    userId,
    remoteTrackingAvailable,
    lastRunAt: localLedger.lastRunAt,
    lastStep: localLedger.lastStep,
    hasFailedItems: totalFailed > 0,
    hasMigratedItems: totalMigrated > 0,
    counts: { migrated: totalMigrated, skipped: totalSkipped, failed: totalFailed },
    failedItems,
    byCategory,
  };
}

export async function runFullMigration(userId, options = {}) {
  const client = resolveClient(options);
  const storage = resolveStorage(options);
  const retryFailedOnly = Boolean(options.retryFailedOnly);

  const validation = await validateMigrationData(userId, { ...options, client, storage });
  if (!validation.canMigrate) {
    const errMsg =
      validation.criticalErrors[0]?.message || 'Critical validation errors prevent migration.';
    throw new Error(errMsg);
  }

  const combined = await loadCombinedMappings(userId, client, storage);
  const { inventory } = validation;

  const eligibleCounts = {
    profile_settings: inventory.categories.profile_settings.eligible.length,
    resume: inventory.categories.resume.eligible.length,
    application: inventory.categories.application.eligible.length,
    interview_round: inventory.categories.interview_round.eligible.length,
    calendar_event: inventory.categories.calendar_event.eligible.length,
    preparation_topic: inventory.categories.preparation_topic.eligible.length,
    study_session: inventory.categories.study_session.eligible.length,
    mock_interview: inventory.categories.mock_interview.eligible.length,
  };

  let totalItems = 0;
  if (retryFailedOnly) {
    MIGRATION_CATEGORIES.forEach((cat) => {
      inventory.categories[cat].eligible.forEach((item) => {
        const localId = String(item.id || cat);
        const entry = combined.mappings[cat]?.[localId];
        if (!entry || entry.status === 'failed') {
          totalItems += 1;
        }
      });
    });
  } else {
    totalItems = Object.values(eligibleCounts).reduce((sum, n) => sum + n, 0);
  }

  let completedItems = 0;
  const categoryStates = {};
  MIGRATION_CATEGORIES.forEach((cat) => {
    categoryStates[cat] = {
      status: 'pending',
      migrated: 0,
      skipped: 0,
      failed: 0,
      total: eligibleCounts[cat],
    };
  });

  const emitProgress = (currentStep) => {
    options.onProgress?.({
      currentStep,
      completedItems,
      totalItems,
      percent: totalItems > 0 ? Math.min(100, Math.round((completedItems / totalItems) * 100)) : 100,
      categories: { ...categoryStates },
    });
  };

  const makeItemCb = (cat) => (_, outcome) => {
    completedItems += 1;
    categoryStates[cat][outcome] = (categoryStates[cat][outcome] || 0) + 1;
    emitProgress(cat);
  };

  const sharedOpts = {
    ...options,
    client,
    storage,
    validation,
    _combinedMappings: combined,
    retryFailedOnly,
  };

  emitProgress('profile_settings');

  // Strict dependency order 1..8
  const steps = [
    { key: 'profile_settings', fn: migrateProfileSettings },
    { key: 'resume', fn: migrateResumes },
    { key: 'application', fn: migrateApplications },
    { key: 'interview_round', fn: migrateInterviewRounds },
    { key: 'calendar_event', fn: migrateCalendarEvents },
    { key: 'preparation_topic', fn: migratePreparationTopics },
    { key: 'study_session', fn: migrateStudySessions },
    { key: 'mock_interview', fn: migrateMockInterviews },
  ];

  const results = {};
  let resumeIdMap = {};
  let appIdMap = {};

  for (const step of steps) {
    categoryStates[step.key].status = 'running';
    emitProgress(step.key);

    const stepResult = await step.fn(userId, {
      ...sharedOpts,
      resumeIdMap,
      appIdMap,
      onItemComplete: makeItemCb(step.key),
    });

    if (step.key === 'resume') {
      resumeIdMap = { ...resumeIdMap, ...stepResult.idMap };
    }
    if (step.key === 'application') {
      appIdMap = { ...appIdMap, ...stepResult.idMap };
    }

    categoryStates[step.key] = {
      status: stepResult.failed.length > 0 ? 'partial' : 'done',
      migrated: stepResult.migrated.length,
      skipped: stepResult.skipped.length,
      failed: stepResult.failed.length,
      missingBinary: stepResult.missingBinary.length,
      total: eligibleCounts[step.key],
    };
    results[step.key] = stepResult;
    emitProgress(step.key);
  }

  const summary = {
    completedAt: new Date().toISOString(),
    retryFailedOnly,
    totalMigrated: Object.values(results).reduce((s, r) => s + r.migrated.length, 0),
    totalSkipped: Object.values(results).reduce((s, r) => s + r.skipped.length, 0),
    totalFailed: Object.values(results).reduce((s, r) => s + r.failed.length, 0),
    missingBinaryResumesCount: results.resume?.missingBinary?.length || 0,
    results,
    categoryStates,
  };

  return summary;
}

export async function retryFailedMigrations(userId, options = {}) {
  return runFullMigration(userId, {
    ...options,
    retryFailedOnly: true,
  });
}
