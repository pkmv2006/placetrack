import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatSafeSupabaseError } from '../../lib/supabase';

/**
 * Displays a clear, redacted warning banner when an authenticated user's module
 * falls back to LocalStorage or IndexedDB due to a Supabase cloud error.
 */
export default function CloudFallbackBanner({
  moduleName,
  source,
  error,
  fallbackStorage = 'LocalStorage',
  onRetry,
}) {
  const { user, authConfigured } = useAuth();

  if (!authConfigured || !user?.id || source !== 'local' || !error) {
    return null;
  }

  const safeError = formatSafeSupabaseError(error, 'Unable to sync with Supabase cloud.');

  return (
    <div
      role="alert"
      className="rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/85 dark:bg-amber-950/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
        <div className="min-w-0">
          <p className="font-semibold">
            {moduleName} fell back to {fallbackStorage} while signed in
          </p>
          <p className="text-amber-800 dark:text-amber-300/90 mt-0.5 break-words">{safeError}</p>
        </div>
      </div>
      {typeof onRetry === 'function' && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-medium border border-amber-300 dark:border-amber-700 bg-white/70 dark:bg-slate-900/50 hover:bg-white dark:hover:bg-slate-900 text-amber-900 dark:text-amber-100 shrink-0 self-start sm:self-center transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry Cloud Sync
        </button>
      )}
    </div>
  );
}
