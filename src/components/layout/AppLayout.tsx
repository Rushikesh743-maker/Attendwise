import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Calendar,
  CalendarCheck2,
  Clock,
  Cloud,
  CloudOff,
  Coffee,
  Grid,
  Home,
  Moon,
  RefreshCw,
  Sun,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import { useAttendWiseStore } from '@/store/useAttendWiseStore';
import { useToastStore } from '@/store/useToastStore';
import { ToastViewport } from '@/components/ui/Toast';
import { APP_NAME } from '@/constants';

const PRIMARY_NAV = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/attendance', label: 'Attendance', icon: CalendarCheck2 },
  { to: '/timetable', label: 'Timetable', icon: Clock },
  { to: '/bunk-planner', label: 'Bunk Planner', icon: Coffee },
  { to: '/more', label: 'More', icon: Grid },
];

const MORE_SUB_ROUTES = new Set([
  '/more',
  '/recovery',
  '/heatmap',
  '/subjects',
  '/analytics',
  '/holidays',
  '/calendar',
  '/semesters',
  '/decision',
  '/settings',
]);

export function AppLayout() {
  const location = useLocation();
  const {
    activeSemester,
    semesters,
    switchSemester,
    settings,
    updateSettings,
    syncStatus,
    flushPendingSync,
  } = useAttendWiseStore();
  const { toasts, dismissToast } = useToastStore();

  const isDark = settings?.theme === 'dark';

  const toggleTheme = () => {
    updateSettings({ theme: isDark ? 'light' : 'dark' });
  };

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Compact Desktop Sidebar */}
      <aside className="hidden md:flex w-60 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] shrink-0">
        <div className="flex h-16 items-center gap-3 px-5 border-b border-[var(--border-subtle)]">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <Calendar className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight">{APP_NAME}</div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              College Companion
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 p-3">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const isMoreActive =
              item.to === '/more' && MORE_SUB_ROUTES.has(location.pathname);

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-all',
                    isActive || isMoreActive
                      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                  )
                }
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border-subtle)] p-3 space-y-2">
          {semesters.length > 0 && (
            <select
              value={activeSemester?.id ?? ''}
              onChange={(e) => switchSemester(e.target.value)}
              aria-label="Active semester"
              className="h-9 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            >
              {semesters
                .filter((s) => !s.isArchived || s.id === activeSemester?.id)
                .map((sem) => (
                  <option key={sem.id} value={sem.id}>
                    {sem.name}
                  </option>
                ))}
            </select>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <span>{isDark ? 'Dark Theme' : 'Warm Light'}</span>
            {isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => flushPendingSync()}
            className="flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-[11px] text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
            title="Cloud sync status"
          >
            <span>
              {syncStatus === 'SYNCING'
                ? 'Syncing...'
                : syncStatus === 'OFFLINE'
                  ? 'Offline (cached)'
                  : syncStatus === 'ERROR'
                    ? 'Sync paused (tap to retry)'
                    : 'Cloud synced'}
            </span>
            {syncStatus === 'SYNCING' ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin text-emerald-500" />
            ) : syncStatus === 'OFFLINE' ? (
              <CloudOff className="h-3.5 w-3.5 text-amber-500" />
            ) : (
              <Cloud className="h-3.5 w-3.5 text-emerald-500" />
            )}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Compact Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex md:hidden h-14 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 px-4 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
              <Calendar className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold tracking-tight">{APP_NAME}</span>
          </div>

          <div className="flex items-center gap-2">
            {semesters.length > 0 && (
              <select
                value={activeSemester?.id ?? ''}
                onChange={(e) => switchSemester(e.target.value)}
                aria-label="Active semester"
                className="h-8 max-w-[140px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 text-xs font-medium text-[var(--text-primary)]"
              >
                {semesters
                  .filter((s) => !s.isArchived || s.id === activeSemester?.id)
                  .map((sem) => (
                    <option key={sem.id} value={sem.id}>
                      {sem.name}
                    </option>
                  ))}
              </select>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]"
              aria-label="Toggle theme"
            >
              {isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 md:p-8 pb-24 md:pb-8 max-w-5xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation (5 Primary Destinations) */}
      <nav
        aria-label="Primary mobile navigation"
        className="fixed bottom-0 inset-x-0 z-40 flex md:hidden items-center justify-around border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md px-1 py-1.5"
      >
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const isMoreActive =
            item.to === '/more' && MORE_SUB_ROUTES.has(location.pathname);

          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center justify-center gap-0.5 rounded-2xl px-3 py-1.5 min-w-[60px] text-[10px] font-medium transition-colors',
                  isActive || isMoreActive
                    ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10'
                    : 'text-[var(--text-secondary)]'
                )
              }
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
