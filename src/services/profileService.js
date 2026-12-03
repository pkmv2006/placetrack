import { isSupabaseConfigured, supabase, toSafeCloudError } from '../lib/supabase';

const DEFAULT_NOTIFICATIONS = {
  interviewReminders: true,
  deadlineAlerts: true,
  dailyPrepNudge: true,
};

function assertReady(userId, client) {
  if (!userId) {
    throw new Error('You must be signed in to access profile and settings.');
  }
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }
}

export function mapProfileRowToClient(row) {
  return {
    id: row.id,
    fullName: row.full_name || '',
    email: row.email || '',
    college: row.college || '',
    degree: row.degree || '',
    department: row.department || '',
    graduationYear: row.graduation_year || '',
    skills: Array.isArray(row.skills) ? row.skills : [],
    linkedinUrl: row.linkedin_url || '',
    githubUrl: row.github_url || '',
    portfolioUrl: row.portfolio_url || '',
    createdAt: row.created_at || '',
    updatedAt: row.updated_at || '',
    isSample: false,
  };
}

export function mapSettingsRowToClient(row) {
  const notif =
    row.notification_preferences && typeof row.notification_preferences === 'object'
      ? { ...DEFAULT_NOTIFICATIONS, ...row.notification_preferences }
      : { ...DEFAULT_NOTIFICATIONS };

  return {
    dailyStudyGoalMinutes: Number(row.daily_study_goal_minutes) || 120,
    notifications: notif,
    themePreference: row.theme_preference || 'system',
  };
}

export function mapProfileUpdatesToRow(updates) {
  const row = {};
  if ('fullName' in updates) row.full_name = String(updates.fullName || '').trim();
  if ('college' in updates) row.college = String(updates.college || '').trim();
  if ('degree' in updates) row.degree = String(updates.degree || '').trim();
  if ('department' in updates) row.department = String(updates.department || '').trim();
  if ('graduationYear' in updates) row.graduation_year = String(updates.graduationYear || '').trim();
  if ('skills' in updates) {
    row.skills = Array.isArray(updates.skills) ? updates.skills : [];
  }
  if ('linkedinUrl' in updates) row.linkedin_url = String(updates.linkedinUrl || '').trim();
  if ('githubUrl' in updates) row.github_url = String(updates.githubUrl || '').trim();
  if ('portfolioUrl' in updates) row.portfolio_url = String(updates.portfolioUrl || '').trim();
  return row;
}

export async function getUserProfile(
  userId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw toSafeCloudError(error, 'Failed to fetch user profile.');
  if (!data) return null;

  return {
    profile: mapProfileRowToClient(data),
    settings: mapSettingsRowToClient(data),
  };
}

export async function createUserProfile(
  userId,
  profileData = {},
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);

  const existing = await getUserProfile(userId, client);
  if (existing) {
    return existing;
  }

  const payload = {
    id: userId,
    email: String(profileData.email || '').trim(),
    ...mapProfileUpdatesToRow({
      fullName: profileData.fullName ?? '',
      college: profileData.college ?? '',
      degree: profileData.degree ?? '',
      department: profileData.department ?? '',
      graduationYear: profileData.graduationYear ?? '',
      skills: profileData.skills ?? [],
      linkedinUrl: profileData.linkedinUrl ?? '',
      githubUrl: profileData.githubUrl ?? '',
      portfolioUrl: profileData.portfolioUrl ?? '',
    }),
  };

  const { data, error } = await client
    .from('profiles')
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      const concurrent = await getUserProfile(userId, client);
      if (concurrent) return concurrent;
    }
    throw toSafeCloudError(error, 'Failed to create user profile.');
  }
  return {
    profile: mapProfileRowToClient(data),
    settings: mapSettingsRowToClient(data),
  };
}

export async function updateUserProfile(
  userId,
  updates = {},
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if ('fullName' in updates && !String(updates.fullName || '').trim()) {
    throw new Error('Full name is required.');
  }

  const payload = mapProfileUpdatesToRow(updates);
  if (Object.keys(payload).length === 0) {
    return getUserProfile(userId, client);
  }

  const { data, error } = await client
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select('*')
    .single();

  if (error) throw toSafeCloudError(error, 'Failed to update profile.');
  return mapProfileRowToClient(data);
}

export async function getUserSettings(
  userId,
  client = isSupabaseConfigured ? supabase : null
) {
  const res = await getUserProfile(userId, client);
  return res ? res.settings : null;
}

export async function updateUserSettings(
  userId,
  updates = {},
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);

  const payload = {};
  if ('dailyStudyGoalMinutes' in updates) {
    const mins = Number(updates.dailyStudyGoalMinutes);
    if (!Number.isFinite(mins) || mins < 0) {
      throw new Error('Daily study goal must be 0 or greater.');
    }
    payload.daily_study_goal_minutes = Math.round(mins);
  }
  if ('notifications' in updates && updates.notifications && typeof updates.notifications === 'object') {
    payload.notification_preferences = {
      ...DEFAULT_NOTIFICATIONS,
      ...updates.notifications,
    };
  }
  if ('themePreference' in updates) {
    const theme = updates.themePreference;
    if (!['light', 'dark', 'system'].includes(theme)) {
      throw new Error('Invalid theme preference.');
    }
    payload.theme_preference = theme;
  }

  if (Object.keys(payload).length === 0) {
    return getUserSettings(userId, client);
  }

  let { data, error } = await client
    .from('profiles')
    .update(payload)
    .eq('id', userId)
    .select('*')
    .single();

  // Fallback if 002_profile_theme_preference.sql has not been applied remotely yet
  if (error && 'theme_preference' in payload && /theme_preference/i.test(error.message || '')) {
    const rest = { ...payload };
    delete rest.theme_preference;
    if (Object.keys(rest).length === 0) {
      return { themePreference: payload.theme_preference };
    }
    const retry = await client
      .from('profiles')
      .update(rest)
      .eq('id', userId)
      .select('*')
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error) throw toSafeCloudError(error, 'Failed to update settings.');
  return mapSettingsRowToClient(data);
}
