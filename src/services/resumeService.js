import {
  RESUME_BUCKET,
  getResumeStoragePath,
  isSupabaseConfigured,
  supabase,
  toSafeCloudError,
} from '../lib/supabase';

export const MAX_RESUME_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_RESUME_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

export const ALLOWED_RESUME_EXTENSIONS = ['.pdf', '.doc', '.docx'];

function assertReady(userId, client) {
  if (!userId) {
    throw new Error('You must be signed in to access resumes.');
  }
  if (!client) {
    throw new Error('Supabase client is not configured.');
  }
}

export function validateResumeFile(file) {
  if (!file) {
    throw new Error('Please select a resume file to upload.');
  }
  const fileName = String(file.name || '').toLowerCase();
  const hasAllowedExt = ALLOWED_RESUME_EXTENSIONS.some((ext) => fileName.endsWith(ext));
  const hasAllowedMime = !file.type || ALLOWED_RESUME_MIME_TYPES.includes(file.type);

  if (!hasAllowedExt && !ALLOWED_RESUME_MIME_TYPES.includes(file.type)) {
    throw new Error('Only PDF, DOC, and DOCX files are supported.');
  }
  if (file.type && !hasAllowedMime && !hasAllowedExt) {
    throw new Error('Unsupported file format. Please upload a PDF, DOC, or DOCX file.');
  }
  if (typeof file.size !== 'number' || file.size <= 0) {
    throw new Error('The selected file appears to be empty.');
  }
  if (file.size > MAX_RESUME_SIZE_BYTES) {
    throw new Error('Resume file size must be 10 MB or less.');
  }
}

export function mapResumeRowToClient(row) {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name || '',
    version: row.version || 'v1.0',
    targetRole: row.target_role || 'General',
    fileName: row.file_name || '',
    fileSize: Number(row.file_size) || 0,
    mimeType: row.mime_type || 'application/pdf',
    storagePath: row.storage_path || '',
    hasFileInDB: false,
    uploadedAt: row.uploaded_at || row.created_at || '',
    createdAt: row.created_at || '',
    updatedAt: row.updated_at || '',
    isSample: false,
  };
}

export async function getResumes(
  userId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  const { data, error } = await client
    .from('resumes')
    .select('*')
    .eq('user_id', userId)
    .order('uploaded_at', { ascending: false });

  if (error) throw toSafeCloudError(error, 'Failed to fetch resumes.');
  return (data || []).map(mapResumeRowToClient);
}

export async function getResumeById(
  userId,
  resumeId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!resumeId) throw new Error('Resume ID is required.');

  const { data, error } = await client
    .from('resumes')
    .select('*')
    .eq('id', resumeId)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw toSafeCloudError(error, 'Failed to fetch resume.');
  return data ? mapResumeRowToClient(data) : null;
}

export async function uploadResumeRecord(
  userId,
  file,
  metadata = {},
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!metadata?.name?.trim()) {
    throw new Error('Resume name is required.');
  }
  validateResumeFile(file);

  const resumeId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now().toString(16).padStart(12, '0')}-0000-4000-8000-000000000000`;

  const storagePath = getResumeStoragePath(userId, resumeId, file.name);

  const { error: uploadError } = await client.storage
    .from(RESUME_BUCKET)
    .upload(storagePath, file, {
      contentType: file.type || 'application/pdf',
      upsert: false,
    });

  if (uploadError) {
    throw toSafeCloudError(uploadError, 'Failed to upload resume file to storage.');
  }

  const rowPayload = {
    id: resumeId,
    user_id: userId,
    name: metadata.name.trim(),
    version: String(metadata.version || 'v1.0').trim() || 'v1.0',
    target_role: String(metadata.targetRole || 'General').trim() || 'General',
    file_name: file.name,
    file_size: file.size,
    mime_type: file.type || 'application/pdf',
    storage_path: storagePath,
    uploaded_at: new Date().toISOString(),
  };

  const { data, error: insertError } = await client
    .from('resumes')
    .insert(rowPayload)
    .select('*')
    .single();

  if (insertError) {
    // Clean up orphaned storage object if metadata insert fails
    await client.storage.from(RESUME_BUCKET).remove([storagePath]).catch(() => {});
    throw toSafeCloudError(insertError, 'Failed to save resume metadata.');
  }

  return mapResumeRowToClient(data);
}

export async function downloadResumeFile(
  userId,
  resumeId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  const resume = await getResumeById(userId, resumeId, client);
  if (!resume) {
    throw new Error('Resume not found.');
  }
  if (!resume.storagePath) {
    throw new Error('No cloud file path associated with this resume.');
  }
  if (!resume.storagePath.startsWith(`${userId}/`)) {
    throw new Error('Access denied: resume storage path does not match authenticated user.');
  }

  const { data, error } = await client.storage
    .from(RESUME_BUCKET)
    .createSignedUrl(resume.storagePath, 60);

  if (error || !data?.signedUrl) {
    throw toSafeCloudError(error, 'Failed to create private download link.');
  }

  return {
    signedUrl: data.signedUrl,
    fileName: resume.fileName || `${resume.name}.pdf`,
  };
}

export async function updateResumeMetadata(
  userId,
  resumeId,
  updates,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!resumeId) throw new Error('Resume ID is required.');

  const payload = {};
  if ('name' in updates) payload.name = String(updates.name || '').trim();
  if ('version' in updates) payload.version = String(updates.version || 'v1.0').trim();
  if ('targetRole' in updates) payload.target_role = String(updates.targetRole || 'General').trim();

  const { data, error } = await client
    .from('resumes')
    .update(payload)
    .eq('id', resumeId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) throw toSafeCloudError(error, 'Failed to update resume metadata.');
  return mapResumeRowToClient(data);
}

export async function deleteResumeRecord(
  userId,
  resumeId,
  client = isSupabaseConfigured ? supabase : null
) {
  assertReady(userId, client);
  if (!resumeId) throw new Error('Resume ID is required.');

  const existing = await getResumeById(userId, resumeId, client);
  if (!existing) {
    throw new Error('Resume not found or access denied.');
  }
  if (existing.storagePath && !existing.storagePath.startsWith(`${userId}/`)) {
    throw new Error('Access denied: storage path does not match authenticated user.');
  }

  // Delete metadata first; do not delete Storage object if DB deletion fails
  const { error: dbError } = await client
    .from('resumes')
    .delete()
    .eq('id', resumeId)
    .eq('user_id', userId);

  if (dbError) {
    throw toSafeCloudError(dbError, 'Failed to delete resume metadata.');
  }

  if (existing.storagePath) {
    const { error: storageError } = await client.storage
      .from(RESUME_BUCKET)
      .remove([existing.storagePath]);
    if (storageError) {
      throw toSafeCloudError(storageError, 'Resume deleted, but storage cleanup failed.');
    }
  }

  return true;
}
