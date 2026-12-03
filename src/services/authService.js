import { isSupabaseConfigured, supabase, supabaseProjectHost } from '../lib/supabase';

function resolveAuthClient(options = {}) {
  const configured =
    'isConfigured' in options ? Boolean(options.isConfigured) : isSupabaseConfigured;
  const client = 'client' in options ? options.client : (configured ? supabase : null);
  return { configured: Boolean(configured && client), client };
}

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function maskEmailForLog(email) {
  const normalized = normalizeEmail(email);
  const atIdx = normalized.indexOf('@');
  if (atIdx <= 0) return '(invalid-email)';
  const local = normalized.slice(0, atIdx);
  const domain = normalized.slice(atIdx + 1);
  return `${local[0]}***@${domain}`;
}

export function logAuthDiagnostic(stage, details = {}) {
  if (!import.meta.env?.DEV) return null;
  const safePayload = {
    stage,
    projectHost: supabaseProjectHost || 'unconfigured',
  };
  Object.entries(details).forEach(([key, value]) => {
    const lowerKey = key.toLowerCase();
    if (
      lowerKey.includes('password') ||
      lowerKey.includes('token') ||
      lowerKey.includes('secret') ||
      lowerKey.includes('apikey') ||
      lowerKey.includes('key')
    ) {
      return;
    }
    if (lowerKey === 'email' && value) {
      safePayload[key] = maskEmailForLog(value);
      return;
    }
    safePayload[key] = value;
  });
  console.info('[PlaceTrack Auth]', safePayload);
  return safePayload;
}

export function mapAuthError(error) {
  if (!error) return 'An unexpected authentication error occurred.';
  const code = String(error.code || '').toLowerCase();
  const msg = String(error.message || error);
  const lower = msg.toLowerCase();

  if (code === 'email_not_confirmed' || lower.includes('email not confirmed')) {
    return 'Please verify your email address before signing in. Check your inbox for the confirmation link.';
  }
  if (code === 'invalid_credentials' || lower.includes('invalid login credentials')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (
    code === 'user_already_exists' ||
    lower.includes('user already registered') ||
    lower.includes('already been registered')
  ) {
    return 'An account with this email already exists. Try signing in or resetting your password.';
  }
  if (code === 'weak_password' || lower.includes('password should be at least')) {
    return 'Password must be at least 6 characters long.';
  }
  if (code === 'email_address_invalid' || lower.includes('unable to validate email address')) {
    return 'Please enter a valid email address.';
  }
  if (code === 'signup_disabled' || lower.includes('signups not allowed')) {
    return 'New user signups are currently disabled in Supabase Auth settings.';
  }
  if (
    code === 'over_email_send_rate_limit' ||
    lower.includes('rate limit') ||
    lower.includes('too many requests')
  ) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (
    error.status === 0 ||
    lower.includes('failed to fetch') ||
    lower.includes('network')
  ) {
    return 'Network error while contacting Supabase. Check your internet connection and project URL.';
  }
  return msg;
}

function getRedirectUrl(path) {
  if (typeof window === 'undefined') return undefined;
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  return `${window.location.origin}${normalizedBase}${cleanPath}`;
}

const inflightProfileSync = new Map();

export async function ensureUserProfile(user, extraMeta = {}, clientOptions = {}) {
  const { configured, client } = resolveAuthClient(clientOptions);
  if (!configured || !client || !user?.id) return { ok: false, skipped: true };

  if (inflightProfileSync.has(user.id)) {
    return inflightProfileSync.get(user.id);
  }

  const run = (async () => {
    try {
      const { data: existing, error: selectError } = await client
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .maybeSingle();

      if (selectError) {
        // Gracefully skip if schema isn't migrated yet
        return { ok: false, error: selectError.message };
      }

      if (existing?.id) {
        return { ok: true, created: false };
      }

      const meta = user.user_metadata || {};
      const { error: insertError } = await client.from('profiles').insert({
        id: user.id,
        full_name: extraMeta.fullName || meta.full_name || '',
        email: user.email || '',
        college: extraMeta.college || meta.college || '',
        degree: extraMeta.degree || meta.degree || '',
        department: extraMeta.department || meta.department || '',
        graduation_year: extraMeta.graduationYear || meta.graduation_year || '',
        skills: Array.isArray(meta.skills) ? meta.skills : [],
      });

      if (insertError) {
        return { ok: false, error: insertError.message };
      }
      return { ok: true, created: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Profile sync error' };
    } finally {
      inflightProfileSync.delete(user.id);
    }
  })();

  inflightProfileSync.set(user.id, run);
  return run;
}

export async function signUpWithEmail(
  {
    email,
    password,
    fullName = '',
    college = '',
    degree = '',
    department = '',
    graduationYear = '',
  },
  clientOptions = {}
) {
  const { configured, client } = resolveAuthClient(clientOptions);
  if (!configured || !client) {
    throw new Error('Supabase is not configured. Add your project URL and public key to .env.local.');
  }

  const normalizedEmail = normalizeEmail(email);
  logAuthDiagnostic('signup_attempt', {
    email: maskEmailForLog(normalizedEmail),
    hasPassword: Boolean(password),
  });

  const { data, error } = await client.auth.signUp({
    email: normalizedEmail,
    password,
    options: {
      emailRedirectTo: getRedirectUrl('login'),
      data: {
        full_name: String(fullName || '').trim(),
        college: String(college || '').trim(),
        degree: String(degree || '').trim(),
        department: String(department || '').trim(),
        graduation_year: String(graduationYear || '').trim(),
      },
    },
  });

  if (error) {
    logAuthDiagnostic('signup_error', {
      email: maskEmailForLog(normalizedEmail),
      errorCode: error.code || null,
      errorStatus: error.status || null,
      errorMessage: error.message || '',
    });
    throw new Error(mapAuthError(error));
  }

  // Supabase returns an empty identities array for existing accounts when email enum protection is on
  if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    logAuthDiagnostic('signup_existing_user_obfuscated', {
      email: maskEmailForLog(normalizedEmail),
      identitiesCount: 0,
    });
    throw new Error('An account with this email already exists. Please sign in instead.');
  }

  if (!data?.user) {
    throw new Error('Signup did not return a user account. Please check Supabase Auth configuration.');
  }

  logAuthDiagnostic('signup_result', {
    email: maskEmailForLog(data.user.email || normalizedEmail),
    hasUser: Boolean(data.user?.id),
    hasSession: Boolean(data.session?.access_token),
    identitiesCount: Array.isArray(data.user?.identities) ? data.user.identities.length : null,
    emailConfirmed: Boolean(data.user?.email_confirmed_at || data.user?.confirmed_at),
  });

  if (data?.session && data?.user) {
    await ensureUserProfile(
      data.user,
      {
        fullName,
        college,
        degree,
        department,
        graduationYear,
      },
      clientOptions
    );
  }

  return {
    user: data?.user || null,
    session: data?.session || null,
    needsEmailVerification: Boolean(data?.user && !data?.session),
  };
}

export async function signInWithEmail({ email, password }, clientOptions = {}) {
  const { configured, client } = resolveAuthClient(clientOptions);
  if (!configured || !client) {
    throw new Error('Supabase is not configured. Add your project URL and public key to .env.local.');
  }

  const normalizedEmail = normalizeEmail(email);
  logAuthDiagnostic('signin_attempt', {
    email: maskEmailForLog(normalizedEmail),
    hasPassword: Boolean(password),
  });

  const { data, error } = await client.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  });

  if (error) {
    logAuthDiagnostic('signin_error', {
      email: maskEmailForLog(normalizedEmail),
      errorCode: error.code || null,
      errorStatus: error.status || null,
      errorName: error.name || '',
      errorMessage: error.message || '',
    });
    throw new Error(mapAuthError(error));
  }

  logAuthDiagnostic('signin_success', {
    email: maskEmailForLog(data?.user?.email || normalizedEmail),
    hasUser: Boolean(data?.user?.id),
    hasSession: Boolean(data?.session?.access_token),
  });

  if (data?.user) {
    await ensureUserProfile(data.user, {}, clientOptions);
  }

  return data;
}

export async function signOutUser(clientOptions = {}) {
  const { configured, client } = resolveAuthClient(clientOptions);
  if (!configured || !client) return;
  logAuthDiagnostic('signout_attempt', {});
  const { error } = await client.auth.signOut();
  if (error) {
    logAuthDiagnostic('signout_global_error_fallback_local', {
      errorCode: error.code || null,
      errorStatus: error.status || null,
      errorMessage: error.message || '',
    });
    await client.auth.signOut({ scope: 'local' }).catch(() => {});
    throw new Error(mapAuthError(error));
  }
  logAuthDiagnostic('signout_success', {});
}

export async function requestPasswordReset(email, clientOptions = {}) {
  const { configured, client } = resolveAuthClient(clientOptions);
  if (!configured || !client) {
    throw new Error('Supabase is not configured. Add your project URL and public key to .env.local.');
  }

  const normalizedEmail = normalizeEmail(email);
  const { error } = await client.auth.resetPasswordForEmail(normalizedEmail, {
    redirectTo: getRedirectUrl('reset-password'),
  });

  if (error) {
    throw new Error(mapAuthError(error));
  }
  return true;
}

export async function updateUserPassword(newPassword, clientOptions = {}) {
  const { configured, client } = resolveAuthClient(clientOptions);
  if (!configured || !client) {
    throw new Error('Supabase is not configured. Add your project URL and public key to .env.local.');
  }

  const { data, error } = await client.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    throw new Error(mapAuthError(error));
  }
  return data;
}
