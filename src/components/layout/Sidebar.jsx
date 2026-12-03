import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Briefcase,
  MessageSquareCode,
  CalendarDays,
  BookOpenCheck,
  BarChart3,
  FileText,
  Settings,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  GraduationCap,
  X,
  LogOut,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { usePlaceTrack } from '../../context/PlaceTrackContext';
import { getCompanyInitials } from '../../utils/helpers';

export const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/applications', label: 'My Applications', icon: Briefcase },
  { to: '/interviews', label: 'Interview Tracker', icon: MessageSquareCode },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/preparation', label: 'Preparation Tracker', icon: BookOpenCheck },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/resumes', label: 'Resume Manager', icon: FileText },
  { to: '/settings', label: 'Profile & Settings', icon: Settings },
];

export default function Sidebar({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) {
  const { isDark, toggleTheme } = useTheme();
  const { signOut } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const { profile } = usePlaceTrack();

  const renderContent = (isMobile = false) => {
    const isCompact = collapsed && !isMobile;

    return (
      <div className="flex flex-col h-full bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800 transition-all duration-200">
        {/* Brand Header */}
        <div
          className={`flex items-center ${
            isCompact ? 'justify-center px-2' : 'justify-between px-4'
          } h-16 border-b border-slate-200 dark:border-slate-800 shrink-0`}
        >
          <NavLink
            to="/"
            onClick={() => isMobile && setMobileOpen(false)}
            className="flex items-center gap-2.5 min-w-0"
          >
            <div className="w-9 h-9 rounded-xl bg-indigo-600 dark:bg-indigo-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            {!isCompact && (
              <div className="truncate">
                <span className="font-bold text-base tracking-tight text-slate-900 dark:text-white">
                  Place<span className="text-indigo-600 dark:text-indigo-400">Track</span>
                </span>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-none mt-0.5">
                  Placement OS
                </p>
              </div>
            )}
          </NavLink>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            !isCompact && (
              <button
                type="button"
                onClick={() => setCollapsed(true)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )
          )}
        </div>

        {isCompact && (
          <div className="flex justify-center pt-3">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main Navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => isMobile && setMobileOpen(false)}
              title={isCompact ? label : undefined}
              className={({ isActive }) =>
                `group flex items-center ${
                  isCompact ? 'justify-center px-2' : 'px-3'
                } py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/60'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`w-5 h-5 shrink-0 transition-colors ${
                      isActive
                        ? 'text-indigo-600 dark:text-indigo-400'
                        : 'text-slate-400 group-hover:text-slate-600 dark:text-slate-500 dark:group-hover:text-slate-300'
                    }`}
                  />
                  {!isCompact && <span className="ml-3 truncate">{label}</span>}
                  {!isCompact && isActive && (
                    <span className="ml-auto w-1.5 h-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Footer: Theme Toggle + User Profile */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className={`w-full flex items-center ${
              isCompact ? 'justify-center px-2' : 'justify-between px-3'
            } py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors`}
          >
            <span className="flex items-center gap-2.5">
              {isDark ? (
                <Sun className="w-4 h-4 text-amber-400 shrink-0" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-600 shrink-0" />
              )}
              {!isCompact && <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>}
            </span>
            {!isCompact && (
              <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                {isDark ? 'Dark' : 'Light'}
              </span>
            )}
          </button>

          <NavLink
            to="/settings"
            onClick={() => isMobile && setMobileOpen(false)}
            className={`flex items-center ${
              isCompact ? 'justify-center p-1.5' : 'gap-3 p-2'
            } rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors`}
          >
            <div className="w-9 h-9 rounded-full bg-indigo-600/10 dark:bg-indigo-400/15 text-indigo-700 dark:text-indigo-300 font-semibold text-xs flex items-center justify-center shrink-0">
              {getCompanyInitials(profile.fullName || 'Student')}
            </div>
            {!isCompact && (
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                  {profile.fullName || 'Student'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {profile.degree} • {profile.graduationYear}
                </p>
              </div>
            )}
          </NavLink>

          <button
            type="button"
            onClick={async () => {
              if (isMobile) setMobileOpen(false);
              try {
                await signOut();
                addToast('Signed out successfully.', 'info');
              } catch (err) {
                addToast(err?.message || 'Signed out locally.', 'info');
              } finally {
                navigate('/login', { replace: true });
              }
            }}
            title={isCompact ? 'Sign Out' : undefined}
            className={`w-full flex items-center ${
              isCompact ? 'justify-center px-2' : 'gap-2.5 px-3'
            } py-2 rounded-xl text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!isCompact && <span>Sign Out</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">{renderContent(true)}</aside>
        </div>
      )}
    </>
  );
}

