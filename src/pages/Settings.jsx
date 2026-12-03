import { useEffect, useState } from 'react';
import {
  User,
  Bell,
  Download,
  Upload,
  RotateCcw,
  Trash2,
  Sun,
  Moon,
  Plus,
  X,
  Save,
  GraduationCap,
} from 'lucide-react';
import { usePlaceTrack } from '../context/PlaceTrackContext';
import { DEFAULT_PROFILE } from '../data/sampleData';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { getCompanyInitials, isValidUrl } from '../utils/helpers';
import ConfirmDialog from '../components/common/ConfirmDialog';
import MigrationSection from '../components/settings/MigrationSection';
import CloudFallbackBanner from '../components/common/CloudFallbackBanner';

export default function Settings() {
  const {
    profile,
    profileSource,
    profileError,
    applicationsSource,
    settings,
    updateProfile,
    updateSettings,
    exportAllData,
    importAllData,
    resetToSampleData,
    clearAllData,
    refreshCloudData,
  } = usePlaceTrack();
  const isCloudSession = profileSource === 'supabase' || applicationsSource === 'supabase';
  const { isDark, toggleTheme } = useTheme();
  const { addToast } = useToast();

  const [form, setForm] = useState({
    fullName: profile.fullName || '',
    email: profile.email || '',
    college: profile.college || '',
    degree: profile.degree || '',
    department: profile.department || '',
    graduationYear: profile.graduationYear || '',
    linkedinUrl: profile.linkedinUrl || '',
    githubUrl: profile.githubUrl || '',
    portfolioUrl: profile.portfolioUrl || '',
    skills: profile.skills || [],
  });
  const [skillInput, setSkillInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  useEffect(() => {
    setForm({
      fullName: profile.fullName || '',
      email: profile.email || '',
      college: profile.college || '',
      degree: profile.degree || '',
      department: profile.department || '',
      graduationYear: profile.graduationYear || '',
      linkedinUrl: profile.linkedinUrl || '',
      githubUrl: profile.githubUrl || '',
      portfolioUrl: profile.portfolioUrl || '',
      skills: profile.skills || [],
    });
  }, [profile]);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      addToast('Full name is required.', 'error');
      return;
    }
    if (
      !isValidUrl(form.linkedinUrl) ||
      !isValidUrl(form.githubUrl) ||
      !isValidUrl(form.portfolioUrl)
    ) {
      addToast('One or more URLs are invalid. Include http:// or https://.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateProfile(form);
      addToast('Student profile updated successfully.', 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const addSkill = () => {
    const trimmed = skillInput.trim();
    if (!trimmed) return;
    if (form.skills.includes(trimmed)) {
      setSkillInput('');
      return;
    }
    setForm((prev) => ({ ...prev, skills: [...prev.skills, trimmed] }));
    setSkillInput('');
  };

  const removeSkill = (skill) => {
    setForm((prev) => ({ ...prev, skills: prev.skills.filter((s) => s !== skill) }));
  };

  const handleExport = () => {
    const bundle = exportAllData();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `placetrack-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    addToast('Backup exported as JSON.', 'success');
  };

  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      importAllData(parsed);
      if (parsed?.data?.profile) {
        setForm({
          ...parsed.data.profile,
          skills: parsed.data.profile.skills || [],
        });
      }
      addToast('Backup restored successfully!', 'success');
    } catch (err) {
      addToast(err.message || 'Invalid backup file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const toggleNotif = async (key) => {
    try {
      await updateSettings({
        notifications: {
          ...settings.notifications,
          [key]: !settings.notifications?.[key],
        },
      });
      addToast('Notification preference saved.', 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to save notification preference.', 'error');
    }
  };

  const handleThemeSwitch = async () => {
    const nextTheme = isDark ? 'light' : 'dark';
    toggleTheme();
    try {
      await updateSettings({ themePreference: nextTheme });
    } catch (err) {
      addToast(err?.message || 'Saved locally, but failed to sync theme to cloud.', 'warning');
    }
  };

  const inputCls =
    'w-full px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40';

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Profile & Settings
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Manage your student profile, theme, notifications, and data backups •{' '}
          {profileSource === 'supabase'
            ? 'Supabase Cloud'
            : profileSource === 'switching'
            ? 'Syncing with Cloud...'
            : 'LocalStorage'}
        </p>
      </div>

      <CloudFallbackBanner
        moduleName="Profile & Settings"
        source={profileSource}
        error={profileError}
        onRetry={refreshCloudData}
      />

      {/* Profile Header Summary Card */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-indigo-600/10 dark:bg-indigo-400/15 text-indigo-700 dark:text-indigo-300 font-bold text-lg flex items-center justify-center shrink-0">
            {getCompanyInitials(form.fullName || 'Student')}
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {form.fullName || 'Student Name'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
              <GraduationCap className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>
                {form.degree || 'Degree'} • {form.department || 'Department'} • Class of{' '}
                {form.graduationYear || '2027'}
              </span>
            </p>
          </div>
        </div>
        <span className="text-xs font-medium px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 self-start sm:self-center">
          {form.college || 'University'}
        </span>
      </div>

      {/* Student Profile Form */}
      <form
        onSubmit={handleProfileSave}
        className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-6 shadow-2xs space-y-5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <User className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Student Profile Details
          </h3>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white shadow-xs transition-colors"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Full Name *
            </label>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Email
            </label>
            <input
              type="email"
              value={form.email}
              disabled={profileSource === 'supabase'}
              title={profileSource === 'supabase' ? 'Email is managed by Supabase Auth' : undefined}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              className={`${inputCls} ${profileSource === 'supabase' ? 'opacity-65 cursor-not-allowed' : ''}`}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              College / University
            </label>
            <input
              type="text"
              value={form.college}
              onChange={(e) => setForm((p) => ({ ...p, college: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Degree
            </label>
            <input
              type="text"
              value={form.degree}
              onChange={(e) => setForm((p) => ({ ...p, degree: e.target.value }))}
              placeholder="e.g., B.Tech / B.E. / MCA"
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Department
            </label>
            <input
              type="text"
              value={form.department}
              onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Graduation Year
            </label>
            <input
              type="text"
              value={form.graduationYear}
              onChange={(e) => setForm((p) => ({ ...p, graduationYear: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              LinkedIn URL
            </label>
            <input
              type="url"
              value={form.linkedinUrl}
              onChange={(e) => setForm((p) => ({ ...p, linkedinUrl: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              GitHub URL
            </label>
            <input
              type="url"
              value={form.githubUrl}
              onChange={(e) => setForm((p) => ({ ...p, githubUrl: e.target.value }))}
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Portfolio URL
            </label>
            <input
              type="url"
              value={form.portfolioUrl}
              onChange={(e) => setForm((p) => ({ ...p, portfolioUrl: e.target.value }))}
              className={inputCls}
            />
          </div>
        </div>

        {/* Skills */}
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Skills
          </label>
          <div className="flex flex-wrap gap-2 mb-2.5">
            {form.skills.map((skill) => (
              <span
                key={skill}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
              >
                {skill}
                <button
                  type="button"
                  onClick={() => removeSkill(skill)}
                  className="hover:text-rose-500 transition-colors"
                  aria-label={`Remove ${skill}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2 max-w-sm">
            <input
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addSkill();
                }
              }}
              placeholder="Add a skill..."
              className={inputCls}
            />
            <button
              type="button"
              onClick={addSkill}
              className="px-3.5 py-2 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>
      </form>

      {/* Appearance & Notification Preferences */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-6 shadow-2xs space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">Appearance</h3>
          <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3">
              {isDark ? (
                <Moon className="w-5 h-5 text-indigo-400" />
              ) : (
                <Sun className="w-5 h-5 text-amber-500" />
              )}
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">Theme Mode</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Currently using {isDark ? 'Dark' : 'Light'} theme
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleThemeSwitch}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
            >
              Switch to {isDark ? 'Light' : 'Dark'}
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-6 shadow-2xs space-y-3">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Notifications
          </h3>
          {[
            { key: 'interviewReminders', label: 'Upcoming interview reminders (7 days)' },
            { key: 'deadlineAlerts', label: 'Application deadline alerts' },
            { key: 'dailyPrepNudge', label: 'Daily preparation reminders' },
          ].map((item) => {
            const enabled = settings.notifications?.[item.key] !== false;
            return (
              <div
                key={item.key}
                className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
              >
                <span className="text-sm text-slate-700 dark:text-slate-200">{item.label}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => toggleNotif(item.key)}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                    enabled ? 'bg-indigo-600 dark:bg-indigo-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition duration-200 ${
                      enabled ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* One-Time Safe Cloud Migration */}
      <MigrationSection />

      {/* Data Backup & Restore */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-6 shadow-2xs space-y-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Data Backup, Restore & Reset
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isCloudSession
              ? 'Export your active data as JSON anytime. Local reset and JSON restore actions are disabled while signed into Supabase Cloud to protect cloud state.'
              : 'All data is stored locally in your browser. Export a JSON backup anytime.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors"
          >
            <Download className="w-4 h-4" />
            Export Data (JSON)
          </button>

          <label
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 transition-colors ${
              isCloudSession
                ? 'opacity-50 cursor-not-allowed'
                : 'hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer'
            }`}
          >
            <Upload className="w-4 h-4" />
            Import Backup
            <input
              type="file"
              accept=".json"
              disabled={isCloudSession}
              onChange={handleImport}
              className="hidden"
            />
          </label>

          <button
            type="button"
            disabled={isCloudSession}
            onClick={() => setConfirmAction('reset')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Reset to Demo Data
          </button>

          <button
            type="button"
            disabled={isCloudSession}
            onClick={() => setConfirmAction('clearAll')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Clear All Data
          </button>
        </div>
      </div>

      <ConfirmDialog
        isOpen={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={async () => {
          if (confirmAction === 'reset') {
            await resetToSampleData();
            setForm({ ...DEFAULT_PROFILE, skills: DEFAULT_PROFILE.skills || [] });
            addToast('Demo data restored.', 'success');
          } else {
            await clearAllData();
            addToast('All placement records cleared.', 'info');
          }
        }}
        title={confirmAction === 'reset' ? 'Reset to Demo Data' : 'Clear All Data'}
        message={
          confirmAction === 'reset'
            ? 'This will replace your current records with the initial PlaceTrack demonstration dataset.'
            : 'This will permanently delete all your applications, interviews, events, preparation logs, and stored resumes.'
        }
        confirmLabel={confirmAction === 'reset' ? 'Reset Data' : 'Delete Everything'}
      />
    </div>
  );
}
