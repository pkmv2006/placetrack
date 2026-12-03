import { isSupabaseConfigured, supabase, toSafeCloudError } from '../lib/supabase';

function assertReady(userId, client) {
  if (!userId) {
    throw new Error('You must be signed in to access preparation records.');
  }
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }
}

// ============================================================================
// 1. Preparation Topics
// ============================================================================

export function mapTopicRowToClient(row) {
  return {
    id: row.id,
    userId: row.user_id,
    category: row.category || 'Data Structures and Algorithms',
    title: row.title || '',
    completed: Boolean(row.completed),
    priority: row.priority || 'Medium',
    notes: row.notes || '',
    createdAt: row.created_at || '',
    updatedAt: row.updated_at || '',
    isSample: false,
  };
}

export function mapTopicToRow(topicData, userId) {
  const row = {};
  if (userId) row.user_id = userId;
  if ('category' in topicData) row.category = topicData.category || 'Data Structures and Algorithms';
  if ('title' in topicData) row.title = String(topicData.title || '').trim();
  if ('completed' in topicData) row.completed = Boolean(topicData.completed);
  if ('priority' in topicData) row.priority = topicData.priority || 'Medium';
  if ('notes' in topicData) row.notes = String(topicData.notes || '');
  return row;
}

export async function getPreparationTopics(
  userId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  const { data, error } = await client
    .from('preparation_topics')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw toSafeCloudError(error, 'Failed to fetch preparation topics.');
  return (data || []).map(mapTopicRowToClient);
}

export async function getPreparationTopicById(
  userId,
  topicId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!topicId) throw new Error('Topic ID is required.');

  const { data, error } = await client
    .from('preparation_topics')
    .select('*')
    .eq('id', topicId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw toSafeCloudError(error, 'Failed to fetch preparation topic.');
  return data ? mapTopicRowToClient(data) : null;
}

export async function createPreparationTopicRecord(
  userId,
  topicData,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!topicData?.title?.trim()) throw new Error('Topic title is required.');

  const payload = mapTopicToRow({ ...topicData, completed: Boolean(topicData.completed) }, userId);
  const { data, error } = await client
    .from('preparation_topics')
    .insert(payload)
    .select('*')
    .single();

  if (error) throw toSafeCloudError(error, 'Failed to create preparation topic.');
  return mapTopicRowToClient(data);
}

export async function updatePreparationTopicRecord(
  userId,
  topicId,
  updates,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!topicId) throw new Error('Topic ID is required.');

  const payload = mapTopicToRow(updates);
  const { data, error } = await client
    .from('preparation_topics')
    .update(payload)
    .eq('id', topicId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) throw toSafeCloudError(error, 'Failed to update preparation topic.');
  return mapTopicRowToClient(data);
}

export async function deletePreparationTopicRecord(
  userId,
  topicId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!topicId) throw new Error('Topic ID is required.');

  const { error } = await client
    .from('preparation_topics')
    .delete()
    .eq('id', topicId)
    .eq('user_id', userId);

  if (error) throw toSafeCloudError(error, 'Failed to delete preparation topic.');
  return true;
}

// ============================================================================
// 2. Study Sessions
// ============================================================================

export function mapSessionRowToClient(row) {
  return {
    id: row.id,
    userId: row.user_id,
    category: row.category || 'Data Structures and Algorithms',
    topic: row.topic || '',
    durationMinutes: Number(row.duration_minutes) || 0,
    date: row.session_date || '',
    notes: row.notes || '',
    createdAt: row.created_at || '',
    updatedAt: row.updated_at || '',
    isSample: false,
  };
}

export function mapSessionToRow(sessionData, userId) {
  const row = {};
  if (userId) row.user_id = userId;
  if ('category' in sessionData) row.category = sessionData.category || 'Data Structures and Algorithms';
  if ('topic' in sessionData) row.topic = String(sessionData.topic || '').trim();
  if ('durationMinutes' in sessionData) {
    const mins = Number(sessionData.durationMinutes);
    if (!Number.isFinite(mins) || mins <= 0) {
      throw new Error('Study duration must be a positive number of minutes.');
    }
    row.duration_minutes = Math.round(mins);
  }
  if ('date' in sessionData) {
    if (!sessionData.date || Number.isNaN(new Date(sessionData.date).getTime())) {
      throw new Error('A valid study session date is required.');
    }
    row.session_date = sessionData.date;
  }
  if ('notes' in sessionData) row.notes = String(sessionData.notes || '');
  return row;
}

export async function getStudySessions(
  userId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  const { data, error } = await client
    .from('study_sessions')
    .select('*')
    .eq('user_id', userId)
    .order('session_date', { ascending: false });

  if (error) throw toSafeCloudError(error, 'Failed to fetch study sessions.');
  return (data || []).map(mapSessionRowToClient);
}

export async function createStudySessionRecord(
  userId,
  sessionData,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!sessionData?.topic?.trim()) throw new Error('Study topic is required.');

  const payload = mapSessionToRow(sessionData, userId);
  const { data, error } = await client
    .from('study_sessions')
    .insert(payload)
    .select('*')
    .single();

  if (error) throw toSafeCloudError(error, 'Failed to log study session.');
  return mapSessionRowToClient(data);
}

export async function updateStudySessionRecord(
  userId,
  sessionId,
  updates,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!sessionId) throw new Error('Study session ID is required.');

  const payload = mapSessionToRow(updates);
  const { data, error } = await client
    .from('study_sessions')
    .update(payload)
    .eq('id', sessionId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) throw toSafeCloudError(error, 'Failed to update study session.');
  return mapSessionRowToClient(data);
}

export async function deleteStudySessionRecord(
  userId,
  sessionId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!sessionId) throw new Error('Study session ID is required.');

  const { error } = await client
    .from('study_sessions')
    .delete()
    .eq('id', sessionId)
    .eq('user_id', userId);

  if (error) throw toSafeCloudError(error, 'Failed to delete study session.');
  return true;
}

// ============================================================================
// 3. Mock Interviews
// ============================================================================

export function mapMockRowToClient(row) {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title || '',
    category: row.category || 'Mock Interviews',
    date: row.mock_date || '',
    score: Number(row.score) || 0,
    maxScore: Number(row.max_score) || 100,
    interviewer: row.interviewer || '',
    feedback: row.feedback || '',
    createdAt: row.created_at || '',
    updatedAt: row.updated_at || '',
    isSample: false,
  };
}

export function mapMockToRow(mockData, userId) {
  const row = {};
  if (userId) row.user_id = userId;
  if ('title' in mockData) row.title = String(mockData.title || '').trim();
  if ('category' in mockData) row.category = mockData.category || 'Mock Interviews';
  if ('date' in mockData) {
    if (!mockData.date || Number.isNaN(new Date(mockData.date).getTime())) {
      throw new Error('A valid mock interview date is required.');
    }
    row.mock_date = mockData.date;
  }

  const hasScore = 'score' in mockData;
  const hasMax = 'maxScore' in mockData;
  if (hasScore) {
    const score = Number(mockData.score);
    if (!Number.isFinite(score) || score < 0) {
      throw new Error('Score must be 0 or greater.');
    }
    row.score = score;
  }
  if (hasMax) {
    const maxScore = Number(mockData.maxScore);
    if (!Number.isFinite(maxScore) || maxScore <= 0) {
      throw new Error('Max score must be greater than 0.');
    }
    row.max_score = maxScore;
  }
  if (hasScore && hasMax && Number(mockData.score) > Number(mockData.maxScore)) {
    throw new Error('Score cannot exceed max score.');
  }

  if ('interviewer' in mockData) row.interviewer = String(mockData.interviewer || '').trim();
  if ('feedback' in mockData) row.feedback = String(mockData.feedback || '');
  return row;
}

export async function getMockInterviews(
  userId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  const { data, error } = await client
    .from('mock_interviews')
    .select('*')
    .eq('user_id', userId)
    .order('mock_date', { ascending: false });

  if (error) throw toSafeCloudError(error, 'Failed to fetch mock interviews.');
  return (data || []).map(mapMockRowToClient);
}

export async function createMockInterviewRecord(
  userId,
  mockData,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!mockData?.title?.trim()) throw new Error('Mock interview title is required.');

  const payload = mapMockToRow(mockData, userId);
  const { data, error } = await client
    .from('mock_interviews')
    .insert(payload)
    .select('*')
    .single();

  if (error) throw toSafeCloudError(error, 'Failed to record mock interview.');
  return mapMockRowToClient(data);
}

export async function updateMockInterviewRecord(
  userId,
  mockId,
  updates,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!mockId) throw new Error('Mock interview ID is required.');

  const payload = mapMockToRow(updates);
  const { data, error } = await client
    .from('mock_interviews')
    .update(payload)
    .eq('id', mockId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) throw toSafeCloudError(error, 'Failed to update mock interview.');
  return mapMockRowToClient(data);
}

export async function deleteMockInterviewRecord(
  userId,
  mockId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!mockId) throw new Error('Mock interview ID is required.');

  const { error } = await client
    .from('mock_interviews')
    .delete()
    .eq('id', mockId)
    .eq('user_id', userId);

  if (error) throw toSafeCloudError(error, 'Failed to delete mock interview.');
  return true;
}
