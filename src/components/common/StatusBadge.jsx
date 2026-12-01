import { ROUND_STATUS_CONFIG, STATUS_CONFIG } from '../../data/constants';

export function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.Applied;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${cfg.badge}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {status}
    </span>
  );
}

export function RoundStatusBadge({ status }) {
  const cls = ROUND_STATUS_CONFIG[status] || ROUND_STATUS_CONFIG['Not Scheduled'];
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${cls}`}>
      {status}
    </span>
  );
}

export function DemoBadge() {
  return (
    <span
      title="Sample demonstration record"
      className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80"
    >
      Demo
    </span>
  );
}

