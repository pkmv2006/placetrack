import { isSupabaseConfigured, supabase, toSafeCloudError } from '../lib/supabase';

export function mapEventRowToClient(row) {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title || '',
    type: row.event_type || 'Prep / Study',
    dateTime: row.date_time || '',
    endTime: row.end_time || '',
    location: row.location || '',
    description: row.description || '',
    createdAt: row.created_at || '',
    updatedAt: row.updated_at || '',
    isSample: false,
  };
}

export function mapEventToRow(eventData, userId) {
  const row = {};
  if (userId) row.user_id = userId;
  if ('title' in eventData) row.title = String(eventData.title || '').trim();
  if ('type' in eventData) row.event_type = eventData.type || 'Prep / Study';
  if ('dateTime' in eventData && eventData.dateTime) {
    row.date_time = new Date(eventData.dateTime).toISOString();
  }
  if ('endTime' in eventData) {
    row.end_time = eventData.endTime ? new Date(eventData.endTime).toISOString() : null;
  }
  if ('location' in eventData) row.location = String(eventData.location || '').trim();
  if ('description' in eventData) row.description = String(eventData.description || '');
  return row;
}

function assertReady(userId, client) {
  if (!userId) {
    throw new Error('You must be signed in to access calendar events.');
  }
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }
}

export async function getCalendarEvents(
  userId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);

  const { data, error } = await client
    .from('calendar_events')
    .select('*')
    .eq('user_id', userId)
    .order('date_time', { ascending: true });

  if (error) {
    throw toSafeCloudError(error, 'Failed to fetch calendar events.');
  }
  return (data || []).map(mapEventRowToClient);
}

export async function getCalendarEventById(
  userId,
  eventId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!eventId) throw new Error('Event ID is required.');

  const { data, error } = await client
    .from('calendar_events')
    .select('*')
    .eq('id', eventId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw toSafeCloudError(error, 'Failed to fetch calendar event.');
  }
  return data ? mapEventRowToClient(data) : null;
}

export async function createCalendarEventRecord(
  userId,
  eventData,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!eventData?.title?.trim()) throw new Error('Event title is required.');
  if (!eventData?.dateTime) throw new Error('Event date and time are required.');

  const payload = mapEventToRow(eventData, userId);
  const { data, error } = await client
    .from('calendar_events')
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    throw toSafeCloudError(error, 'Failed to create calendar event.');
  }
  return mapEventRowToClient(data);
}

export async function updateCalendarEventRecord(
  userId,
  eventId,
  updates,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!eventId) throw new Error('Event ID is required.');

  const payload = mapEventToRow(updates);
  const { data, error } = await client
    .from('calendar_events')
    .update(payload)
    .eq('id', eventId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) {
    throw toSafeCloudError(error, 'Failed to update calendar event.');
  }
  return mapEventRowToClient(data);
}

export async function deleteCalendarEventRecord(
  userId,
  eventId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!eventId) throw new Error('Event ID is required.');

  const { error } = await client
    .from('calendar_events')
    .delete()
    .eq('id', eventId)
    .eq('user_id', userId);

  if (error) {
    throw toSafeCloudError(error, 'Failed to delete calendar event.');
  }
  return true;
}
