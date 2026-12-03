import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  LayoutGrid,
  Table as TableIcon,
  ArrowUpDown,
  Eye,
  Edit3,
  Trash2,
  ExternalLink,
  MapPin,
  Briefcase,
  FileText,
  Loader2,
} from 'lucide-react';
import { usePlaceTrack } from '../context/PlaceTrackContext';
import { useToast } from '../context/ToastContext';
import { APPLICATION_STATUSES, WORK_MODES } from '../data/constants';
import { formatDataSourceLabel, formatDate } from '../utils/helpers';
import CompanyAvatar from '../components/common/CompanyAvatar';
import { DemoBadge, StatusBadge } from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import ApplicationFormModal from '../components/applications/ApplicationFormModal';
import ApplicationDetailModal from '../components/applications/ApplicationDetailModal';
import CloudFallbackBanner from '../components/common/CloudFallbackBanner';

export default function Applications() {
  const {
    applications,
    applicationsLoading,
    applicationsSource,
    applicationsError,
    resumes,
    addApplication,
    updateApplication,
    deleteApplication,
    refreshCloudData,
  } = usePlaceTrack();
  const { addToast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [workModeFilter, setWorkModeFilter] = useState('All');
  const [sortBy, setSortBy] = useState('date_desc');
  const [viewMode, setViewMode] = useState('table');

  const [formOpen, setFormOpen] = useState(false);
  const [editingApp, setEditingApp] = useState(null);
  const [viewingApp, setViewingApp] = useState(null);
  const [deletingApp, setDeletingApp] = useState(null);

  const statusCounts = useMemo(() => {
    const counts = { All: applications.length };
    applications.forEach((app) => {
      counts[app.status] = (counts[app.status] || 0) + 1;
    });
    return counts;
  }, [applications]);

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications
      .filter((app) => {
        const matchesQuery =
          !q ||
          app.companyName.toLowerCase().includes(q) ||
          app.jobRole.toLowerCase().includes(q) ||
          (app.location || '').toLowerCase().includes(q);
        const matchesStatus = statusFilter === 'All' || app.status === statusFilter;
        const matchesMode = workModeFilter === 'All' || app.workMode === workModeFilter;
        return matchesQuery && matchesStatus && matchesMode;
      })
      .sort((a, b) => {
        if (sortBy === 'company_asc') {
          return (a.companyName || '').localeCompare(b.companyName || '');
        }
        if (sortBy === 'role_asc') {
          return (a.jobRole || '').localeCompare(b.jobRole || '');
        }
        if (sortBy === 'status_asc') {
          return (a.status || '').localeCompare(b.status || '');
        }
        const dA = new Date(a.applicationDate || 0).getTime();
        const dB = new Date(b.applicationDate || 0).getTime();
        return sortBy === 'date_asc' ? dA - dB : dB - dA;
      });
  }, [applications, search, statusFilter, workModeFilter, sortBy]);

  const handleSave = async (formData) => {
    try {
      if (editingApp) {
        await updateApplication(editingApp.id, formData);
        addToast(`Updated application for ${formData.companyName}`, 'success');
      } else {
        await addApplication(formData);
        addToast(`Added ${formData.companyName} to your applications`, 'success');
      }
      setEditingApp(null);
    } catch (err) {
      addToast(err?.message || 'Failed to save application.', 'error');
      throw err;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            My Applications
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {applications.length} total tracked • {filteredApps.length} shown •{' '}
            {formatDataSourceLabel(applicationsSource)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingApp(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white shadow-xs transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Application
        </button>
      </div>

      <CloudFallbackBanner
        moduleName="My Applications"
        source={applicationsSource}
        error={applicationsError}
        onRetry={refreshCloudData}
      />

      {/* Quick Status Pills */}
      {applications.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {['All', ...APPLICATION_STATUSES.filter((s) => statusCounts[s] > 0)].map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition-all ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-indigo-500 dark:border-indigo-500 shadow-2xs'
                    : 'bg-white dark:bg-[#172033] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <span>{status}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {statusCounts[status] || 0}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Controls Bar */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-4 shadow-2xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by company, role, or location..."
              className="w-full pl-9 pr-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
          >
            <option value="All">All Statuses</option>
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={workModeFilter}
            onChange={(e) => setWorkModeFilter(e.target.value)}
            aria-label="Filter by work mode"
            className="px-3.5 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
          >
            <option value="All">All Modes</option>
            {WORK_MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70">
            <ArrowUpDown className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort applications"
              className="bg-transparent text-slate-800 dark:text-slate-100 text-sm focus:outline-none"
            >
              <option value="date_desc">Date: Newest First</option>
              <option value="date_asc">Date: Oldest First</option>
              <option value="company_asc">Company: A → Z</option>
              <option value="role_asc">Role: A → Z</option>
              <option value="status_asc">Status: A → Z</option>
            </select>
          </div>
        </div>

        {/* View Toggle */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 self-end lg:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              viewMode === 'table'
                ? 'bg-white dark:bg-[#172033] text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <TableIcon className="w-3.5 h-3.5" />
            Table
          </button>
          <button
            type="button"
            onClick={() => setViewMode('card')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              viewMode === 'card'
                ? 'bg-white dark:bg-[#172033] text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Cards
          </button>
        </div>
      </div>

      {/* Loading or Empty State */}
      {applicationsLoading ? (
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-12 flex flex-col items-center justify-center gap-3 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600 dark:text-indigo-400" />
          <span>Loading your applications...</span>
        </div>
      ) : filteredApps.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title={applications.length === 0 ? 'No applications tracked yet' : 'No matching applications'}
          description={
            applications.length === 0
              ? 'Add your first placement application to start tracking rounds, deadlines, and offers.'
              : 'Try adjusting your search query, status filter, or work mode.'
          }
          actionLabel={applications.length === 0 ? 'Add First Application' : undefined}
          onAction={
            applications.length === 0
              ? () => {
                  setEditingApp(null);
                  setFormOpen(true);
                }
              : undefined
          }
        />
      ) : viewMode === 'table' ? (
        /* Table View */
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-5">Company & Role</th>
                  <th className="py-3.5 px-4">Location / Mode</th>
                  <th className="py-3.5 px-4">Package</th>
                  <th className="py-3.5 px-4">Applied</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {filteredApps.map((app) => (
                  <tr
                    key={app.id}
                    className="group hover:bg-slate-50/80 dark:hover:bg-slate-800/35 transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <CompanyAvatar name={app.companyName} logoUrl={app.companyLogo} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setViewingApp(app)}
                              className="font-semibold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 truncate text-left transition-colors"
                            >
                              {app.companyName}
                            </button>
                            {app.isSample && <DemoBadge />}
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                            {app.jobRole}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                      <p className="truncate max-w-[160px] font-medium">{app.location || '—'}</p>
                      <p className="text-slate-400">{app.workMode}</p>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap tabular-nums">
                      {app.salary || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                      {formatDate(app.applicationDate)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusBadge status={app.status} />
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingApp(app)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors"
                          title="View details"
                          aria-label={`View ${app.companyName}`}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingApp(app);
                            setFormOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors"
                          title="Edit application"
                          aria-label={`Edit ${app.companyName}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingApp(app)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                          title="Delete application"
                          aria-label={`Delete ${app.companyName}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Card View */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredApps.map((app) => (
            <div
              key={app.id}
              className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#172033] p-5 flex flex-col justify-between gap-4 hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 hover:-translate-y-0.5 transition-all duration-200"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <CompanyAvatar name={app.companyName} logoUrl={app.companyLogo} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingApp(app)}
                          className="font-bold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 truncate text-left"
                        >
                          {app.companyName}
                        </button>
                        {app.isSample && <DemoBadge />}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {app.jobRole}
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={app.status} />
                </div>

                <div className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">
                      {app.location || 'Remote'} • {app.workMode}
                    </span>
                  </div>
                  {app.resumeVersion && (
                    <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                      <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{app.resumeVersion}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-1.5 tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">
                      Applied {formatDate(app.applicationDate)}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {app.salary || '—'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setViewingApp(app)}
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    View Details
                  </button>
                  {app.jobUrl && (
                    <a
                      href={app.jobUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-slate-400 hover:text-indigo-600 transition-colors"
                      title="Open job posting"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingApp(app);
                      setFormOpen(true);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors"
                    aria-label="Edit"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingApp(app)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                    aria-label="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modals */}
      <ApplicationFormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingApp(null);
        }}
        onSave={handleSave}
        initialData={editingApp}
        resumes={resumes}
      />

      <ApplicationDetailModal
        isOpen={Boolean(viewingApp)}
        onClose={() => setViewingApp(null)}
        application={viewingApp}
        onEdit={(app) => {
          setEditingApp(app);
          setFormOpen(true);
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingApp)}
        onClose={() => setDeletingApp(null)}
        onConfirm={async () => {
          try {
            await deleteApplication(deletingApp.id);
            addToast(`Deleted application for ${deletingApp.companyName}`, 'info');
          } catch (err) {
            addToast(err?.message || 'Failed to delete application.', 'error');
          }
        }}
        title="Delete Application"
        message={`Are you sure you want to delete your application for ${deletingApp?.companyName} (${deletingApp?.jobRole})? All associated interview rounds will also be removed.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
