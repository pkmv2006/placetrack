import { isSupabaseConfigured, supabase, toSafeCloudError } from '../lib/supabase';
import { mapRoundRowToClient } from './applicationService';

export function computeNextRoundOrder(rounds = []) {
  if (!Array.isArray(rounds) || rounds.length === 0) return 0;
  const highest = rounds.reduce((max, round, idx) => {
    const val =
      typeof round?.roundOrder === 'number' && Number.isFinite(round.roundOrder)
        ? round.roundOrder
        : idx;
    return Math.max(max, val);
  }, -1);
  return highest + 1;
}

export function applyReorderedRounds(rounds = [], fromIndex, toIndex) {
  if (!Array.isArray(rounds)) return [];
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= rounds.length ||
    toIndex >= rounds.length ||
    fromIndex === toIndex
  ) {
    return rounds.map((r, index) => ({ ...r, roundOrder: index }));
  }
  const copy = [...rounds];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy.map((round, index) => ({ ...round, roundOrder: index }));
}

export function mapRoundToRow(roundData, userId, applicationId, roundOrder) {
  const row = {};
  if (userId) row.user_id = userId;
  if (applicationId) row.application_id = applicationId;
  if (typeof roundOrder === 'number') row.round_order = roundOrder;
  if ('roundName' in roundData) row.round_name = String(roundData.roundName || '').trim();
  if ('roundType' in roundData) row.round_type = roundData.roundType || 'Technical Interview';
  if ('dateTime' in roundData) row.date_time = roundData.dateTime || null;
  if ('mode' in roundData) row.mode = roundData.mode || 'Video Call';
  if ('meetingLink' in roundData) row.meeting_link = String(roundData.meetingLink || '').trim();
  if ('status' in roundData) row.status = roundData.status || 'Not Scheduled';
  if ('interviewer' in roundData) row.interviewer = String(roundData.interviewer || '').trim();
  if ('feedback' in roundData) row.feedback = String(roundData.feedback || '');
  if ('notes' in roundData) row.notes = String(roundData.notes || '');
  return row;
}

function assertReady(userId, client) {
  if (!userId) {
    throw new Error('You must be signed in to access interview rounds.');
  }
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }
}

export async function getInterviewRounds(
  applicationId,
  userId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!applicationId) throw new Error('Application ID is required.');

  const { data, error } = await client
    .from('interview_rounds')
    .select('*')
    .eq('application_id', applicationId)
    .eq('user_id', userId)
    .order('round_order', { ascending: true });

  if (error) throw toSafeCloudError(error, 'Failed to fetch interview rounds.');
  return (data || []).map(mapRoundRowToClient);
}

export async function getAllInterviewRounds(
  userId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);

  const { data, error } = await client
    .from('interview_rounds')
    .select('*')
    .eq('user_id', userId)
    .order('date_time', { ascending: true });

  if (error) throw toSafeCloudError(error, 'Failed to fetch all interview rounds.');
  return (data || []).map((row) => ({
    ...mapRoundRowToClient(row),
    applicationId: row.application_id,
  }));
}

export async function getInterviewRoundById(
  roundId,
  userId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!roundId) throw new Error('Round ID is required.');

  const { data, error } = await client
    .from('interview_rounds')
    .select('*')
    .eq('id', roundId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw toSafeCloudError(error, 'Failed to fetch interview round.');
  return data ? { ...mapRoundRowToClient(data), applicationId: data.application_id } : null;
}

export async function createInterviewRoundRecord(
  applicationId,
  roundData,
  userId,
  roundOrder = 0,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!applicationId) throw new Error('Application ID is required.');
  if (!roundData?.roundName?.trim()) throw new Error('Round name is required.');

  const payload = mapRoundToRow(roundData, userId, applicationId, roundOrder);
  const { data, error } = await client
    .from('interview_rounds')
    .insert(payload)
    .select('*')
    .single();

  if (error) throw toSafeCloudError(error, 'Failed to create interview round.');
  return mapRoundRowToClient(data);
}

export async function updateInterviewRoundRecord(
  roundId,
  updates,
  userId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!roundId) throw new Error('Round ID is required.');

  const payload = mapRoundToRow(updates);
  const { data, error } = await client
    .from('interview_rounds')
    .update(payload)
    .eq('id', roundId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) throw toSafeCloudError(error, 'Failed to update interview round.');
  return mapRoundRowToClient(data);
}

export async function deleteInterviewRoundRecord(
  roundId,
  userId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!roundId) throw new Error('Round ID is required.');

  const { error } = await client
    .from('interview_rounds')
    .delete()
    .eq('id', roundId)
    .eq('user_id', userId);

  if (error) throw toSafeCloudError(error, 'Failed to delete interview round.');
  return true;
}

export async function updateInterviewRoundOrder(
  applicationId,
  orderedRounds,
  userId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!applicationId) throw new Error('Application ID is required.');
  if (!Array.isArray(orderedRounds)) throw new Error('Ordered rounds must be an array.');

  await Promise.all(
    orderedRounds.map(async (round, index) => {
      const { error } = await client
        .from('interview_rounds')
        .update({ round_order: index })
        .eq('id', round.id)
        .eq('application_id', applicationId)
        .eq('user_id', userId);
      if (error) {
        throw toSafeCloudError(error, 'Failed to persist interview round order.');
      }
    })
  );

  return true;
}
