import { createClient } from '@supabase/supabase-js';

const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim() || '';
const rawPublicKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ||
  '';

function isPlaceholder(value) {
  if (!value) return true;
  const lower = value.toLowerCase();
  return (
    lower.includes('your-project-ref') ||
    lower.includes('your-public-anon-key') ||
    lower.includes('your-publishable-key')
  );
}

function isValidHttpUrl(value) {
  if (!value || isPlaceholder(value)) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const RESUME_BUCKET = 'resumes';

export function getResumeStoragePath(userId, resumeId, fileName = 'resume.pdf') {
  const safeName = String(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
  return `${userId}/${resumeId}/${safeName}`;
}

export const envStatus = {
  hasUrl: isValidHttpUrl(rawUrl),
  hasPublicKey: Boolean(rawPublicKey) && !isPlaceholder(rawPublicKey),
};

export const supabaseProjectHost = (() => {
  if (!envStatus.hasUrl) return '';
  try {
    return new URL(rawUrl).hostname;
  } catch {
    return '';
  }
})();

export const isSupabaseConfigured = envStatus.hasUrl && envStatus.hasPublicKey;

export const supabase = isSupabaseConfigured
  ? createClient(rawUrl, rawPublicKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function sanitizeSupabaseErrorText(value) {
  let text = String(value || '').trim();
  if (!text) return '';

  text = text.replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]');
  text = text.replace(
    /eyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}(?:\.[A-Za-z0-9_-]*)?/g,
    '[REDACTED_TOKEN]'
  );
  text = text.replace(/sb_[a-z]+_[A-Za-z0-9_-]+/gi, '[REDACTED_KEY]');
  text = text.replace(
    /\b(apikey|authorization|access_token|refresh_token|password|secret)\b\s*[:=]\s*[^\s,;]+/gi,
    '$1=[REDACTED]'
  );

  return text;
}

export function formatSafeSupabaseError(error, fallbackMessage = 'Supabase request failed.') {
  if (!error) return fallbackMessage;
  const rawMessage = typeof error === 'string' ? error : error.message || fallbackMessage;
  const safeMessage = sanitizeSupabaseErrorText(rawMessage) || fallbackMessage;
  const rawCode = typeof error === 'object' ? error.code : '';
  const safeCode = /^[A-Za-z0-9_]{2,20}$/.test(String(rawCode || '').trim())
    ? String(rawCode).trim()
    : '';
  const rawStatus = typeof error === 'object' ? Number(error.status) : NaN;
  const safeStatus = Number.isInteger(rawStatus) && rawStatus >= 400 ? rawStatus : null;

  if (safeCode && !safeMessage.includes(safeCode)) {
    return `${safeMessage} (code: ${safeCode})`;
  }
  if (safeStatus && !safeMessage.includes(String(safeStatus))) {
    return `${safeMessage} (HTTP ${safeStatus})`;
  }
  return safeMessage;
}

export function toSafeCloudError(error, fallbackMessage = 'Supabase request failed.') {
  const err = new Error(formatSafeSupabaseError(error, fallbackMessage));
  if (error && typeof error === 'object') {
    if (error.code) err.code = String(error.code).trim();
    if (error.status !== undefined) err.status = error.status;
  }
  return err;
}

/**
 * Runs a safe, read-only connection and schema check against Supabase without
 * requiring user authentication or modifying any data.
 */
export async function testSupabaseConnection() {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      status: 'unconfigured',
      schemaReady: false,
      message: 'Supabase credentials not configured — using LocalStorage fallback.',
    };
  }

  try {
    const { data: sessionData, error: authError } = await supabase.auth.getSession();
    if (authError) {
      return {
        ok: false,
        status: 'error',
        schemaReady: false,
        message: formatSafeSupabaseError(authError, 'Supabase auth client error.'),
      };
    }

    const isSignedIn = Boolean(sessionData?.session?.user);

    // Use minimal GET query (.limit(1)) instead of HEAD so PostgREST returns structured error codes
    const { status, error: tableError } = await supabase
      .from('profiles')
      .select('id')
      .limit(1);

    if (tableError) {
      const code = String(tableError.code || '');
      const msg = sanitizeSupabaseErrorText(tableError.message || '');
      if (code === '42P01' || code === 'PGRST205' || msg.includes('Could not find the table')) {
        return {
          ok: true,
          status: 'schema_missing',
          schemaReady: false,
          message: 'Connected to Supabase, but schema tables are not created yet. Run 001_initial_schema.sql.',
        };
      }
      if (
        code === '42501' ||
        status === 401 ||
        status === 403 ||
        msg.toLowerCase().includes('permission denied')
      ) {
        if (isSignedIn) {
          return {
            ok: false,
            status: 'permission_denied',
            schemaReady: false,
            message: formatSafeSupabaseError(
              { ...tableError, status },
              'Authenticated table access denied. Ensure SQL migrations 001–005 are applied.'
            ),
          };
        }
        return {
          ok: true,
          status: 'connected',
          schemaReady: true,
          message: 'Connected to Supabase (RLS and table permissions active on profiles).',
        };
      }
      return {
        ok: false,
        status: 'error',
        schemaReady: false,
        message: formatSafeSupabaseError({ ...tableError, status }, 'Error querying Supabase schema.'),
      };
    }

    return {
      ok: true,
      status: 'connected',
      schemaReady: true,
      message: isSignedIn
        ? 'Connected to Supabase (authenticated & schema ready).'
        : 'Connected to Supabase and schema is ready.',
    };
  } catch (err) {
    return {
      ok: false,
      status: 'error',
      schemaReady: false,
      message: formatSafeSupabaseError(err, 'Unable to reach Supabase.'),
    };
  }
}
