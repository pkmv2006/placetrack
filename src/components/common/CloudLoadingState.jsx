import { Loader2 } from 'lucide-react';

function SkeletonBlock({ className = '' }) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-800/80 ${className}`}
      aria-hidden="true"
    />
  );
}

/**
 * Consistent cloud loading skeleton / indicator shown during initial hydration
 * and account switches so neither zero stats nor stale empty states flash.
 */
export default function CloudLoadingState({
  label = 'Syncing workspace data from cloud...',
  variant = 'default',
}) {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] px-5 py-4 shadow-2xs flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
        <Loader2 className="w-4 h-4 animate-spin text-indigo-600 dark:text-indigo-400 shrink-0" />
        <span className="font-medium">{label}</span>
      </div>

      {variant === 'dashboard' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 space-y-3"
              >
                <SkeletonBlock className="h-3.5 w-24" />
                <SkeletonBlock className="h-8 w-16" />
                <SkeletonBlock className="h-3 w-28" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-6 space-y-4">
              <SkeletonBlock className="h-5 w-40" />
              <SkeletonBlock className="h-64 w-full" />
            </div>
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-6 space-y-4">
              <SkeletonBlock className="h-5 w-36" />
              <SkeletonBlock className="h-56 w-full" />
            </div>
          </div>
        </>
      )}

      {variant === 'analytics' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 space-y-3"
              >
                <SkeletonBlock className="h-3.5 w-28" />
                <SkeletonBlock className="h-8 w-20" />
                <SkeletonBlock className="h-3 w-32" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-6 space-y-4"
              >
                <SkeletonBlock className="h-5 w-44" />
                <SkeletonBlock className="h-60 w-full" />
              </div>
            ))}
          </div>
        </>
      )}

      {variant === 'interviews' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2.5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-4 space-y-2"
              >
                <SkeletonBlock className="h-4 w-36" />
                <SkeletonBlock className="h-3 w-28" />
              </div>
            ))}
          </div>
          <div className="lg:col-span-8 space-y-4">
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 space-y-3">
              <SkeletonBlock className="h-5 w-48" />
              <SkeletonBlock className="h-3.5 w-64" />
            </div>
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-6 space-y-3">
              <SkeletonBlock className="h-4 w-32" />
              <SkeletonBlock className="h-24 w-full" />
            </div>
          </div>
        </div>
      )}

      {variant === 'calendar' && (
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <SkeletonBlock className="h-8 w-44" />
            <SkeletonBlock className="h-8 w-32" />
          </div>
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 35 }).map((_, idx) => (
              <SkeletonBlock key={idx} className="h-20 w-full" />
            ))}
          </div>
        </div>
      )}

      {variant === 'preparation' && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 space-y-3"
              >
                <SkeletonBlock className="h-3.5 w-32" />
                <SkeletonBlock className="h-8 w-24" />
                <SkeletonBlock className="h-2.5 w-full" />
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-6 space-y-4">
            <SkeletonBlock className="h-5 w-44" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {Array.from({ length: 6 }).map((_, idx) => (
                <SkeletonBlock key={idx} className="h-20 w-full" />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
