import { Link } from 'react-router-dom';
import {
  MapPin,
  Briefcase,
  Calendar,
  ExternalLink,
  FileText,
  IndianRupee,
  Globe,
  MessageSquareCode,
  Edit3,
} from 'lucide-react';
import Modal from '../common/Modal';
import CompanyAvatar from '../common/CompanyAvatar';
import { DemoBadge, RoundStatusBadge, StatusBadge } from '../common/StatusBadge';
import { formatDate, formatDateTime, isValidUrl } from '../../utils/helpers';

export default function ApplicationDetailModal({ isOpen, onClose, application, onEdit }) {
  if (!application) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={application.companyName}
      subtitle={application.jobRole}
      size="lg"
      footer={
        <>
          <Link
            to={`/interviews?app=${application.id}`}
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium rounded-xl border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors inline-flex items-center gap-2"
          >
            <MessageSquareCode className="w-4 h-4" />
            Manage Interview Rounds ({application.rounds?.length || 0})
          </Link>
          <button
            type="button"
            onClick={() => {
              onClose();
              onEdit(application);
            }}
            className="px-4 py-2 text-sm font-medium rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white inline-flex items-center gap-2 transition-colors"
          >
            <Edit3 className="w-4 h-4" />
            Edit
          </button>
        </>
      }
    >
      <div className="space-y-6">
        {/* Top Summary */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3.5">
            <CompanyAvatar name={application.companyName} logoUrl={application.companyLogo} size="lg" />
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {application.companyName}
                </h3>
                {application.isSample && <DemoBadge />}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">{application.jobRole}</p>
            </div>
          </div>
          <StatusBadge status={application.status} />
        </div>

        {/* Metadata Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
            <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
            <span>
              {application.location || 'Location not specified'} • {application.workMode}
            </span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
            <IndianRupee className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Package: {application.salary || 'Not specified'}</span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
            <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Applied: {formatDate(application.applicationDate)}</span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
            <Briefcase className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Source: {application.source || '—'}</span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
            <FileText className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="truncate">Resume: {application.resumeVersion || 'None attached'}</span>
          </div>
          {application.jobUrl && isValidUrl(application.jobUrl) && (
            <div className="flex items-center gap-2.5">
              <Globe className="w-4 h-4 text-slate-400 shrink-0" />
              <a
                href={application.jobUrl}
                target="_blank"
                rel="noreferrer"
                className="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 truncate"
              >
                Job Posting <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>

        {/* Job Description */}
        {application.jobDescription && (
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Job Description
            </h4>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {application.jobDescription}
            </p>
          </div>
        )}

        {/* Personal Notes */}
        {application.notes && (
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
              Personal Notes
            </h4>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed p-3.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-900/40 whitespace-pre-line">
              {application.notes}
            </p>
          </div>
        )}

        {/* Rounds Summary */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            Interview Rounds ({application.rounds?.length || 0})
          </h4>
          {!application.rounds || application.rounds.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No interview rounds added yet.
            </p>
          ) : (
            <div className="space-y-2">
              {application.rounds.map((r, idx) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {idx + 1}. {r.roundName} ({r.roundType})
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                      {formatDateTime(r.dateTime)}
                    </p>
                  </div>
                  <RoundStatusBadge status={r.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

