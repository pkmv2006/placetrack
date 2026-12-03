import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  Database,
  Download,
  FileText,
  FileWarning,
  HardDrive,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePlaceTrack } from '../../context/PlaceTrackContext';
import { useToast } from '../../context/ToastContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { getResumeBlob } from '../../services/storage';
import { formatFileSize } from '../../utils/helpers';
import {
  MIGRATION_CATEGORIES,
  buildLocalBackupBundle,
  buildMigrationPreview,
  getMigrationStatus,
  retryFailedMigrations,
  runFullMigration,
} from '../../services/migrationService';
import ConfirmDialog from '../common/ConfirmDialog';

const CATEGORY_LABELS = {
  profile_settings: 'Profile & Settings',
  resume: 'Resumes & Files',
  application: 'Applications',
  interview_round: 'Interview Rounds',
  calendar_event: 'Custom Calendar Events',
  preparation_topic: 'Preparation Topics',
  study_session: 'Study Sessions',
  mock_interview: 'Mock Interviews',
};

export default function MigrationSection() {
  const { user, authConfigured } = useAuth();
  const { refreshCloudData } = usePlaceTrack();
  const { addToast } = useToast();
  const userId = user?.id || '';

  const [previewLoading, setPreviewLoading] = useState(false);
  const [preview, setPreview] = useState(null);
  const [status, setStatus] = useState(null);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(null);
  const [summary, setSummary] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [backupDownloadedAt, setBackupDownloadedAt] = useState('');
  const [confirmMode, setConfirmMode] = useState(null); // 'start' | 'retry' | null

  const canAttemptRemote = Boolean(isSupabaseConfigured && authConfigured && userId);

  const loadStatus = useCallback(async () => {
    if (!userId) {
      setStatus(null);
      return;
    }
    try {
      const nextStatus = await getMigrationStatus(userId);
      setStatus(nextStatus);
    } catch {
      // Non-fatal
    }
  }, [userId]);

  // Clear previous account's preview/results immediately when user switches account or signs out
  useEffect(() => {
    setPreview(null);
    setSummary(null);
    setProgress(null);
    setErrorMsg('');
    setBackupDownloadedAt('');
    setConfirmMode(null);
    loadStatus();
  }, [userId, loadStatus]);

  const handlePreview = async () => {
    setErrorMsg('');
    setPreviewLoading(true);
    try {
      const nextPreview = await buildMigrationPreview(user?.id || '');
      setPreview(nextPreview);
      await loadStatus();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to generate migration preview.';
      setErrorMsg(message);
      addToast(message, 'error');
    } finally {
      setPreviewLoading(false);
    }
  };

  const downloadBlobFile = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadBackup = async () => {
    try {
      const bundle = await buildLocalBackupBundle(user?.id || '');
      downloadBlobFile(
        new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' }),
        `placetrack-pre-migration-backup-${new Date().toISOString().slice(0, 10)}.json`
      );
      const ts = new Date().toLocaleTimeString();
      setBackupDownloadedAt(ts);
      addToast(
        'Pre-migration JSON metadata backup downloaded. Resume binaries stay in IndexedDB.',
        'success'
      );
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to create local backup.', 'error');
    }
  };

  const handleDownloadPreviewReport = () => {
    if (!preview) return;
    downloadBlobFile(
      new Blob([JSON.stringify(preview, null, 2)], { type: 'application/json' }),
      `placetrack-migration-preview-${new Date().toISOString().slice(0, 10)}.json`
    );
    addToast('Read-only migration preview report downloaded.', 'success');
  };

  const handleDownloadIndexedDbBinary = async (blobEntry) => {
    try {
      const rec = await getResumeBlob(blobEntry.id);
      if (!rec?.blob) {
        addToast('Binary file was not found in IndexedDB.', 'error');
        return;
      }
      downloadBlobFile(rec.blob, rec.fileName || blobEntry.fileName || `${blobEntry.id}.pdf`);
      addToast(`Downloaded "${rec.fileName || blobEntry.fileName}" from IndexedDB.`, 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Failed to read binary from IndexedDB.', 'error');
    }
  };

  const executeMigration = async (retryFailedOnly = false) => {
    if (!canAttemptRemote || !user?.id) return;
    setErrorMsg('');
    setRunning(true);
    setSummary(null);
    setProgress(null);

    try {
      const runner = retryFailedOnly ? retryFailedMigrations : runFullMigration;
      const runSummary = await runner(user.id, {
        userEmail: user.email || '',
        userFullName: user.user_metadata?.full_name || '',
        onProgress: (snap) => setProgress(snap),
      });
      setSummary(runSummary);
      await loadStatus();
      const updatedPreview = await buildMigrationPreview(user.id);
      setPreview(updatedPreview);
      await refreshCloudData();

      if (runSummary.totalFailed > 0) {
        addToast(
          `Migration completed with ${runSummary.totalFailed} failed item(s). You can retry failed items safely.`,
          'info'
        );
      } else {
        addToast(
          `Migration finished: ${runSummary.totalMigrated} migrated, ${runSummary.totalSkipped} skipped.`,
          'success'
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Migration failed.';
      setErrorMsg(message);
      addToast(message, 'error');
    } finally {
      setRunning(false);
    }
  };

  const hasFailedItems = Boolean(status?.hasFailedItems || summary?.totalFailed > 0);
  const startDisabled =
    !canAttemptRemote ||
    running ||
    previewLoading ||
    !preview ||
    !preview.canMigrate ||
    preview.totals.pendingToMigrate === 0;

  return (
    <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-6 shadow-2xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <CloudUpload className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Migrate Local Data to Supabase Cloud
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Safe, explicit one-time migration of your genuine browser records into your authenticated cloud account.
            Sample demo records are automatically excluded and original localStorage / IndexedDB data is never deleted.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadBackup}
            disabled={running}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export Local Backup
          </button>
          <button
            type="button"
            onClick={handlePreview}
            disabled={previewLoading || running}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 text-white disabled:opacity-50 transition-colors"
          >
            <Database className="w-3.5 h-3.5" />
            {previewLoading ? 'Inspecting...' : 'Preview Migration'}
          </button>
        </div>
      </div>

      {/* Environment / Auth Gate Notice */}
      {!isSupabaseConfigured ? (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Supabase is not configured</p>
            <p className="mt-0.5">
              Cloud migration actions are disabled until <code className="font-mono">VITE_SUPABASE_URL</code> and your
              public key are configured in <code className="font-mono">.env.local</code>. You can still preview your local
              inventory or export a local backup.
            </p>
          </div>
        </div>
      ) : !user?.id ? (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Authentication required</p>
            <p className="mt-0.5">Sign in to your PlaceTrack account to upload eligible local records to Supabase.</p>
          </div>
        </div>
      ) : null}

      {backupDownloadedAt && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/60 dark:bg-emerald-950/25 px-3.5 py-2.5 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            Pre-migration JSON backup downloaded at {backupDownloadedAt}. Resume binaries remain preserved in IndexedDB.
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30 p-3.5 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Read-Only Preview Breakdown */}
      {preview && (
        <div className="space-y-4 pt-1">
          <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-800/60 bg-indigo-50/50 dark:bg-indigo-950/25 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-indigo-800 dark:text-indigo-200">
            <span className="font-medium">
              Read-Only Inspection — Zero Supabase, LocalStorage, or IndexedDB records were modified.
            </span>
            <button
              type="button"
              onClick={handleDownloadPreviewReport}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border border-indigo-200 dark:border-indigo-700 bg-white/80 dark:bg-slate-900/60 hover:bg-white dark:hover:bg-slate-900 transition-colors"
            >
              <Download className="w-3 h-3" />
              Save Preview Report (JSON)
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/60 dark:bg-slate-900/40">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Local Records</p>
              <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                {preview.totals.totalLocal}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/60 dark:bg-slate-900/40">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Existing Cloud</p>
              <p className="text-lg font-bold text-slate-800 dark:text-slate-100 mt-0.5">
                {preview.totals.existingCloud ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/60 dark:bg-slate-900/40">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Eligible / Pending</p>
              <p className="text-lg font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
                {preview.totals.pendingToMigrate}
              </p>
              {(preview.totals.safeMergeUpdatesPending ?? 0) > 0 && (
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {preview.totals.newInsertsPending ?? 0} new · {preview.totals.safeMergeUpdatesPending} safe cloud fill
                </p>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/60 dark:bg-slate-900/40">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Excluded</p>
              <p className="text-lg font-bold text-slate-700 dark:text-slate-200 mt-0.5">
                {preview.totals.excludedTotal ?? preview.totals.sampleExcluded}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/60 dark:bg-slate-900/40">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Duplicates / Synced</p>
              <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                {preview.totals.duplicateCandidates}
              </p>
              {(preview.totals.manualReviewCount ?? 0) > 0 && (
                <p className="text-[10px] text-amber-700 dark:text-amber-300 mt-0.5">
                  {preview.totals.manualReviewCount} field(s) need review
                </p>
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Category</th>
                  <th className="py-2.5 px-3 font-medium text-right">Local</th>
                  <th className="py-2.5 px-3 font-medium text-right">Cloud</th>
                  <th className="py-2.5 px-3 font-medium text-right">Genuine</th>
                  <th className="py-2.5 px-3 font-medium text-right">Pending</th>
                  <th className="py-2.5 px-3 font-medium text-right">Sample</th>
                  <th className="py-2.5 px-3 font-medium text-right">Dup/Sync</th>
                  <th className="py-2.5 px-3 font-medium text-right">Invalid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                {MIGRATION_CATEGORIES.map((cat) => {
                  const row = preview.categorySummary[cat];
                  const progRow = progress?.categories?.[cat] || summary?.categoryStates?.[cat];
                  const profileBadgeClass =
                    row.classification === 'synchronized'
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : row.classification === 'manual_reconciliation'
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                      : row.classification === 'fillable_existing_cloud'
                      ? 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                      : row.classification === 'new_profile_insert'
                      ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
                  return (
                    <tr key={cat} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                      <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-100">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{CATEGORY_LABELS[cat]}</span>
                          {cat === 'profile_settings' && row.classificationLabel && (
                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${profileBadgeClass}`}>
                              {row.classificationLabel}
                            </span>
                          )}
                          {cat === 'profile_settings' && (row.sampleFieldsBlockedCount ?? 0) > 0 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                              {row.sampleFieldsBlockedCount} sample blocked
                            </span>
                          )}
                          {cat === 'resume' && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                              {preview.resumesWithBinaryCount} file / {preview.resumesMissingBinaryCount} missing
                            </span>
                          )}
                          {cat === 'calendar_event' && row.derivedDuplicatesExcluded > 0 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                              {row.derivedDuplicatesExcluded} derived excl.
                            </span>
                          )}
                          {progRow && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                progRow.failed > 0
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                  : progRow.status === 'done'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                              }`}
                            >
                              {progRow.status === 'running'
                                ? 'Migrating...'
                                : `${progRow.migrated} ok · ${progRow.skipped} skip${progRow.failed ? ` · ${progRow.failed} fail` : ''}`}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-300">{row.totalLocal}</td>
                      <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-300">
                        {row.existingCloudCount ?? 0}
                      </td>
                      <td className="py-2 px-3 text-right font-semibold text-slate-800 dark:text-slate-100">
                        {row.genuineEligible}
                      </td>
                      <td className="py-2 px-3 text-right text-indigo-600 dark:text-indigo-400 font-medium">
                        {row.pendingToMigrate}
                        {cat === 'profile_settings' &&
                        row.pendingToMigrate > 0 &&
                        row.newInsertsPending === 0 &&
                        row.safeMergeUpdatesPending > 0 ? (
                          <span className="block text-[9px] text-sky-600 dark:text-sky-400 font-normal">
                            fill blank fields
                          </span>
                        ) : null}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-500 dark:text-slate-400">{row.sampleExcluded}</td>
                      <td className="py-2 px-3 text-right text-emerald-600 dark:text-emerald-400">
                        {row.duplicateCandidates}
                      </td>
                      <td className="py-2 px-3 text-right text-amber-600 dark:text-amber-400">{row.invalidCount}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Profile & Preferences Per-Field Comparison */}
          {preview.profileComparison?.fields?.length > 0 &&
            (preview.categorySummary.profile_settings.totalLocal > 0 ||
              preview.categorySummary.profile_settings.existingCloudCount > 0) && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="bg-slate-50/90 dark:bg-slate-900/60 px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                      Profile & Preferences Field Comparison (Read-Only)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {preview.profileComparison.classificationDescription}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full font-semibold shrink-0 self-start sm:self-center ${
                      preview.profileComparison.classification === 'synchronized'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : preview.profileComparison.classification === 'manual_reconciliation'
                        ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                        : preview.profileComparison.classification === 'fillable_existing_cloud'
                        ? 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300'
                        : preview.profileComparison.classification === 'new_profile_insert'
                        ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {preview.profileComparison.classificationLabel}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-50/60 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400 border-b border-slate-200/80 dark:border-slate-800">
                      <tr>
                        <th className="py-2 px-3 font-medium">Field</th>
                        <th className="py-2 px-3 font-medium">Local Value</th>
                        <th className="py-2 px-3 font-medium">Cloud Value</th>
                        <th className="py-2 px-3 font-medium">Field Classification</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                      {preview.profileComparison.fields.map((field) => {
                        const fieldPillClass =
                          field.status === 'already_in_cloud' || field.status === 'cloud_only'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : field.status === 'missing_in_cloud_genuine'
                            ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                            : field.status === 'sample_default'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : field.status === 'manual_review'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : field.status === 'identity_protected'
                            ? 'bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400';

                        return (
                          <tr key={field.key} className="hover:bg-slate-50/40 dark:hover:bg-slate-800/20">
                            <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-100 align-top whitespace-nowrap">
                              <div>{field.label}</div>
                              <div className="text-[10px] font-normal text-slate-400 dark:text-slate-500">
                                {field.cloudPresence === 'already_in_cloud' ? 'Present in cloud' : 'Missing in cloud'}
                              </div>
                            </td>
                            <td className="py-2 px-3 text-slate-700 dark:text-slate-200 align-top max-w-[200px] break-words">
                              {field.localValue ? (
                                <span>{field.localValue}</span>
                              ) : (
                                <span className="italic text-slate-400">(empty)</span>
                              )}
                              {field.localNature === 'sample_default' && (
                                <span className="ml-1.5 inline-block text-[9px] px-1 py-0.5 rounded bg-amber-100/80 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                                  Sample / Default
                                </span>
                              )}
                              {field.localNature === 'genuine_local' && (
                                <span className="ml-1.5 inline-block text-[9px] px-1 py-0.5 rounded bg-indigo-100/80 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                                  Genuine Local
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-slate-700 dark:text-slate-200 align-top max-w-[200px] break-words">
                              {field.cloudValue ? (
                                <span>{field.cloudValue}</span>
                              ) : (
                                <span className="italic text-slate-400">(missing in cloud)</span>
                              )}
                            </td>
                            <td className="py-2 px-3 align-top">
                              <span className={`inline-block text-[10px] px-2 py-0.5 rounded font-semibold ${fieldPillClass}`}>
                                {field.statusLabel}
                              </span>
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {field.note}
                              </p>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

          {/* LocalStorage Keys & IndexedDB Binary Files (Separate Backup Inspection) */}
          {preview.storageInventory && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/50 dark:bg-slate-900/30 space-y-2">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  LocalStorage Keys Inventory
                </p>
                <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                  {preview.storageInventory.localStorageKeys.map((entry) => (
                    <div
                      key={entry.key}
                      className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-white dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800"
                    >
                      <span className="font-mono text-[10px] text-slate-600 dark:text-slate-300 truncate">
                        {entry.key}
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100 shrink-0">
                        {entry.present ? entry.count : 'absent'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/50 dark:bg-slate-900/30 space-y-2">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  IndexedDB Resume Binaries ({preview.storageInventory.indexedDbStore.dbName}/
                  {preview.storageInventory.indexedDbStore.storeName})
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  JSON backup stores metadata only (not PDF/DOCX bytes). Found{' '}
                  <strong>{preview.storageInventory.indexedDbStore.totalBlobs}</strong> binary file(s) (
                  {formatFileSize(preview.storageInventory.indexedDbStore.totalBytes)}) in IndexedDB
                  {preview.storageInventory.indexedDbStore.orphanedBlobs > 0
                    ? ` — ${preview.storageInventory.indexedDbStore.orphanedBlobs} unlinked`
                    : ''}
                  .
                </p>
                {preview.storageInventory.indexedDbStore.blobs.length > 0 && (
                  <div className="space-y-1.5 max-h-32 overflow-y-auto">
                    {preview.storageInventory.indexedDbStore.blobs.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 text-[11px]"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <FileText className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                            {b.fileName || b.id}
                          </span>
                          <span className="text-slate-400 shrink-0">{formatFileSize(b.size)}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDownloadIndexedDbBinary(b)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0"
                        >
                          <Download className="w-2.5 h-2.5" />
                          Save File
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {preview.localDuplicateWarnings?.length > 0 && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/50 dark:bg-amber-950/20 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Potential Intra-Local Duplicates ({preview.localDuplicateWarnings.length})
              </div>
              <ul className="list-disc pl-5 text-xs text-amber-700 dark:text-amber-300/90 space-y-0.5 max-h-28 overflow-y-auto">
                {preview.localDuplicateWarnings.map((d, idx) => (
                  <li key={`${d.localId}_${idx}`}>{d.reason}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Missing Resume Binary Report */}
          {preview.missingBinaryResumes.length > 0 && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/25 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <FileWarning className="w-4 h-4 shrink-0" />
                Resumes Missing IndexedDB Binary Files ({preview.missingBinaryResumes.length})
              </div>
              <ul className="list-disc pl-5 text-xs text-amber-700 dark:text-amber-300/90 space-y-0.5">
                {preview.missingBinaryResumes.map((m, idx) => (
                  <li key={m.id || idx}>
                    <span className="font-medium">{m.name || m.fileName || m.id}</span> — metadata will not be uploaded
                    without its binary file.
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Critical Validation / Schema / Relationship Errors */}
          {preview.criticalErrors.length > 0 && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                <AlertCircle className="w-4 h-4 shrink-0" />
                Blocking Issues ({preview.criticalErrors.length})
              </div>
              <ul className="list-disc pl-5 text-xs text-rose-700 dark:text-rose-300/90 space-y-0.5">
                {preview.criticalErrors.map((err, idx) => (
                  <li key={`${err.code}_${idx}`}>{err.message}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Warnings */}
          {preview.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/50 dark:bg-amber-950/20 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Validation & Relationship Notices ({preview.warnings.length})
              </div>
              <ul className="list-disc pl-5 text-xs text-amber-700 dark:text-amber-300/90 space-y-0.5 max-h-36 overflow-y-auto">
                {preview.warnings.map((w, idx) => (
                  <li key={`${w.code}_${idx}`}>{w.message}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Real Progress Bar */}
      {running && progress && (
        <div className="rounded-xl border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50/50 dark:bg-indigo-950/25 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-indigo-800 dark:text-indigo-200">
            <span>
              Migrating {CATEGORY_LABELS[progress.currentStep] || progress.currentStep}...
            </span>
            <span>
              {progress.completedItems} / {progress.totalItems} ({progress.percent}%)
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-indigo-100 dark:bg-indigo-900/60 overflow-hidden">
            <div
              className="h-full bg-indigo-600 dark:bg-indigo-400 transition-all duration-200"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
      )}

      {/* Final Migration Summary */}
      {summary && !running && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/40 p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Migration Run Complete ({summary.retryFailedOnly ? 'Retry Failed Items' : 'Full Run'})
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Migrated: <strong>{summary.totalMigrated}</strong> · Skipped (duplicates / cloud-modified protected):{' '}
            <strong>{summary.totalSkipped}</strong> · Failed: <strong>{summary.totalFailed}</strong>
            {summary.missingBinaryResumesCount > 0
              ? ` · Resumes missing binary: ${summary.missingBinaryResumesCount}`
              : ''}
            . Local browser data remains intact.
          </p>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => setConfirmMode('start')}
          disabled={startDisabled}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white shadow-xs transition-colors"
        >
          <CloudUpload className="w-4 h-4" />
          {running ? 'Migrating...' : 'Start Migration'}
        </button>

        {hasFailedItems && (
          <button
            type="button"
            onClick={() => setConfirmMode('retry')}
            disabled={!canAttemptRemote || running || Boolean(preview && !preview.canMigrate)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 disabled:opacity-50 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Retry Failed Items ({status?.counts?.failed ?? summary?.totalFailed ?? 0})
          </button>
        )}
      </div>

      <ConfirmDialog
        isOpen={Boolean(confirmMode)}
        onClose={() => setConfirmMode(null)}
        variant="primary"
        title={confirmMode === 'retry' ? 'Retry Failed Migrations' : 'Confirm Cloud Migration'}
        message={
          confirmMode === 'retry'
            ? `Retry migrating previously failed items into ${user?.email || 'your account'}? Previously migrated and cloud-modified records will not be duplicated or overwritten.`
            : `Apply ${preview?.totals?.pendingToMigrate ?? 0} eligible genuine update(s) (${preview?.totals?.newInsertsPending ?? preview?.totals?.pendingToMigrate ?? 0} new record(s), ${preview?.totals?.safeMergeUpdatesPending ?? 0} safe existing-profile field merge) into ${user?.email || 'your Supabase account'}? Sample defaults are blocked, populated cloud fields are preserved, and local browser data will NOT be deleted.`
        }
        confirmLabel={confirmMode === 'retry' ? 'Retry Failed Items' : 'Confirm & Migrate'}
        onConfirm={() => executeMigration(confirmMode === 'retry')}
      />
    </div>
  );
}
