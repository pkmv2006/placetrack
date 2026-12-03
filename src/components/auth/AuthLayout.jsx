import { GraduationCap, Moon, Sun, AlertTriangle } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';

export default function AuthLayout({ title, subtitle, children }) {
  const { isDark, toggleTheme } = useTheme();
  const { authConfigured } = useAuth();

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-10 bg-[#F8FAFC] dark:bg-[#0B1120] text-[#1E293B] dark:text-[#F8FAFC] relative">
      {/* Top-right theme toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Toggle theme"
        className="absolute top-4 right-4 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172033] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-2xs"
      >
        {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
      </button>

      <div className="w-full max-w-md space-y-6">
        {/* Brand */}
        <div className="flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-2xl bg-indigo-600 dark:bg-indigo-500 text-white flex items-center justify-center shadow-md mb-3">
            <GraduationCap className="w-6 h-6" />
          </div>
          <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Place<span className="text-indigo-600 dark:text-indigo-400">Track</span>
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mt-3">
            {title}
          </h1>
          {subtitle && (
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>
          )}
        </div>

        {!authConfigured && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 p-3.5 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span>
              Supabase credentials are not configured in <code>.env.local</code> yet. Add{' '}
              <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to enable live
              authentication.
            </span>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-6 sm:p-7 shadow-sm">
          {children}
        </div>
      </div>
    </div>
  );
}
