import { isSupabaseConfigured, supabase, toSafeCloudError } from '../lib/supabase';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value) {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function mapRoundRowToClient(row) {
  return {
    id: row.id,
    roundName: row.round_name || '',
    roundType: row.round_type || 'Technical Interview',
    dateTime: row.date_time || '',
    mode: row.mode || 'Video Call',
    meetingLink: row.meeting_link || '',
    status: row.status || 'Not Scheduled',
    interviewer: row.interviewer || '',
    feedback: row.feedback || '',
    notes: row.notes || '',
    roundOrder: row.round_order ?? 0,
  };
}

export function mapRowToApplication(row) {
  const rounds = Array.isArray(row.interview_rounds)
    ? [...row.interview_rounds]
        .sort((a, b) => (a.round_order ?? 0) - (b.round_order ?? 0))
        .map(mapRoundRowToClient)
    : [];

  return {
    id: row.id,
    userId: row.user_id,
    companyName: row.company_name || '',
    companyLogo: row.company_logo || '',
    jobRole: row.job_role || '',
    jobDescription: row.job_description || '',
    location: row.location || '',
    workMode: row.work_mode || 'Hybrid',
    salary: row.salary || '',
    applicationDate: row.application_date || '',
    deadline: row.deadline || '',
    source: row.source || 'Campus Placement',
    jobUrl: row.job_url || '',
    resumeId: row.resume_id || '',
    resumeVersion: row.resume_version || '',
    status: row.status || 'Applied',
    notes: row.notes || '',
    createdAt: row.created_at || '',
    updatedAt: row.updated_at || '',
    isSample: false,
    rounds,
  };
}

export function mapApplicationToRow(appData, userId) {
  const row = {};
  if (userId) row.user_id = userId;
  if ('companyName' in appData) row.company_name = String(appData.companyName || '').trim();
  if ('companyLogo' in appData) row.company_logo = String(appData.companyLogo || '').trim();
  if ('jobRole' in appData) row.job_role = String(appData.jobRole || '').trim();
  if ('jobDescription' in appData) row.job_description = String(appData.jobDescription || '');
  if ('location' in appData) row.location = String(appData.location || '').trim();
  if ('workMode' in appData) row.work_mode = appData.workMode || 'Hybrid';
  if ('salary' in appData) row.salary = String(appData.salary || '').trim();
  if ('applicationDate' in appData && appData.applicationDate) {
    row.application_date = appData.applicationDate;
  }
  if ('deadline' in appData) row.deadline = appData.deadline || null;
  if ('source' in appData) row.source = appData.source || 'Campus Placement';
  if ('jobUrl' in appData) row.job_url = String(appData.jobUrl || '').trim();
  if ('resumeId' in appData) {
    row.resume_id = isUuid(appData.resumeId) ? appData.resumeId : null;
  }
  if ('resumeVersion' in appData) row.resume_version = String(appData.resumeVersion || '');
  if ('status' in appData) row.status = appData.status || 'Applied';
  if ('notes' in appData) row.notes = String(appData.notes || '');
  return row;
}

function assertReady(userId, client) {
  if (!userId) {
    throw new Error('You must be signed in to access cloud applications.');
  }
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }
}

export async function getApplications(userId, client = isSupabaseConfigured ? supabase : null) {
  assertReady(userId, client);
  const { data, error } = await client
    .from('applications')
    .select('*, interview_rounds(*)')
    .eq('user_id', userId)
    .order('application_date', { ascending: false });

  if (error) {
    throw toSafeCloudError(error, 'Supabase application error.');
  }
  return (data || []).map(mapRowToApplication);
}

export async function getApplicationById(id, userId, client = isSupabaseConfigured ? supabase : null) {
  assertReady(userId, client);
  if (!id) throw new Error('Application ID is required.');

  const { data, error } = await client
    .from('applications')
    .select('*, interview_rounds(*)')
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw toSafeCloudError(error, 'Supabase application error.');
  }
  return data ? mapRowToApplication(data) : null;
}

export async function createApplicationRecord(
  appData,
  userId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!appData?.companyName?.trim() || !appData?.jobRole?.trim()) {
    throw new Error('Company name and job role are required.');
  }

  const payload = mapApplicationToRow(appData, userId);
  const { data, error } = await client
    .from('applications')
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    throw toSafeCloudError(error, 'Supabase application error.');
  }
  return mapRowToApplication({ ...data, interview_rounds: [] });
}

export async function updateApplicationRecord(
  id,
  updates,
  userId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!id) throw new Error('Application ID is required.');

  const payload = mapApplicationToRow(updates);
  const { data, error } = await client
    .from('applications')
    .update(payload)
    .eq('id', id)
    .eq('user_id', userId)
    .select('*, interview_rounds(*)')
    .single();

  if (error) {
    throw toSafeCloudError(error, 'Supabase application error.');
  }
  return mapRowToApplication(data);
}

export async function deleteApplicationRecord(
  id,
  userId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!id) throw new Error('Application ID is required.');

  const { error } = await client
    .from('applications')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);

  if (error) {
    throw toSafeCloudError(error, 'Supabase application error.');
  }
  return true;
}
