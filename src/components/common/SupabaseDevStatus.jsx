import { useCallback, useEffect, useState } from 'react';
import { Database, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { testSupabaseConnection } from '../../lib/supabase';

export default function SupabaseDevStatus() {
  const { user } = useAuth();
  const userId = user?.id || '';
  const [state, setState] = useState({
    status: 'checking',
    message: 'Checking Supabase connection...',
  });
  const [checking, setChecking] = useState(false);

  const runCheck = useCallback(async () => {
    setChecking(true);
    const result = await testSupabaseConnection();
    setState({ status: result.status, message: result.message });
    setChecking(false);
  }, []);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let active = true;
    testSupabaseConnection().then((result) => {
      if (active) setState({ status: result.status, message: result.message });
    });
    return () => {
      active = false;
    };
  }, [userId]);

  if (!import.meta.env.DEV) return null;

  const dotClass =
    state.status === 'connected'
      ? 'bg-emerald-500'
      : state.status === 'unconfigured' || state.status === 'schema_missing'
      ? 'bg-amber-500'
      : state.status === 'checking'
      ? 'bg-indigo-500 animate-pulse'
      : 'bg-rose-500';

  return (
    <div className="px-4 sm:px-6 lg:px-8 pb-4 max-w-[1440px] w-full mx-auto">
      <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-[#172033]/80 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2 min-w-0">
          <Database className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <span className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`} />
          <span className="font-semibold text-slate-800 dark:text-slate-100">DEV</span>
          <span className="truncate">{state.message}</span>
        </div>
        <button
          type="button"
          onClick={runCheck}
          disabled={checking}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 ${checking ? 'animate-spin' : ''}`} />
          Re-test
        </button>
      </div>
    </div>
  );
}
