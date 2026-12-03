import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sparkles, Trash2 } from 'lucide-react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { usePlaceTrack } from '../../context/PlaceTrackContext';
import { useToast } from '../../context/ToastContext';
import ConfirmDialog from '../common/ConfirmDialog';
import SupabaseDevStatus from '../common/SupabaseDevStatus';

export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const { hasSampleData, clearSampleData } = usePlaceTrack();
  const { addToast } = useToast();

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0B1120] text-[#1E293B] dark:text-[#F8FAFC]">
      <Sidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Topbar onOpenMobileMenu={() => setMobileOpen(true)} />

        {hasSampleData && (
          <div className="bg-amber-50/90 dark:bg-amber-950/30 border-b border-amber-200/80 dark:border-amber-800/50 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200">
              <Sparkles className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                Demo data is active (marked with <strong>Demo</strong> badges) so you can explore PlaceTrack.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-medium bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-900/50 dark:hover:bg-amber-900 dark:text-amber-100 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Demo Data
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>

        <SupabaseDevStatus />
      </div>

      <ConfirmDialog
        isOpen={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          clearSampleData();
          addToast('Demo records cleared. Your personal records were kept.', 'success');
        }}
        title="Clear Demo Data"
        message="This will remove all sample demonstration records while keeping any applications, events, or resumes you added yourself."
        confirmLabel="Clear Demo Data"
      />
    </div>
  );
}

