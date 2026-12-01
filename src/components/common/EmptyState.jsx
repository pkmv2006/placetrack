export default function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-2xl border border-dashed border-slate-300/90 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-900/25">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-500/10 ring-1 ring-indigo-600/10 dark:ring-indigo-400/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4 shadow-2xs">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <h3 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      {description && (
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-md leading-relaxed">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white transition-colors shadow-xs"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
