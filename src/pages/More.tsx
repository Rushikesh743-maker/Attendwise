import { Link } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Compass,
  FolderKanban,
  Palmtree,
  Settings,
  Target,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';

const MORE_ITEMS = [
  {
    to: '/recovery',
    title: 'Recovery Planner',
    description: 'Calculate consecutive lectures & dates to recover attendance',
    icon: Target,
    color: 'text-rose-600 dark:text-rose-400 bg-rose-500/12',
  },
  {
    to: '/heatmap',
    title: 'Attendance Heatmap',
    description: 'Semester-wide consistency grid & daily attendance breakdown',
    icon: CalendarDays,
    color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/12',
  },
  {
    to: '/subjects',
    title: 'Subjects',
    description: 'Manage academic subjects, thresholds & non-attendance activities',
    icon: BookOpen,
    color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/12',
  },
  {
    to: '/analytics',
    title: 'Analytics',
    description: 'Trends, monthly breakdowns & semester-end projections',
    icon: BarChart3,
    color: 'text-sky-600 dark:text-sky-400 bg-sky-500/12',
  },
  {
    to: '/holidays',
    title: 'Holidays',
    description: 'Manage college holidays, vacations & SPPU reference dates',
    icon: Palmtree,
    color: 'text-amber-600 dark:text-amber-400 bg-amber-500/12',
  },
  {
    to: '/calendar',
    title: 'Semester Calendar',
    description: 'Full month, week & day view of lectures, holidays & exams',
    icon: CalendarDays,
    color: 'text-violet-600 dark:text-violet-400 bg-violet-500/12',
  },
  {
    to: '/semesters',
    title: 'Semester Management',
    description: 'Switch active semester, archive past terms or start a new one',
    icon: FolderKanban,
    color: 'text-teal-600 dark:text-teal-400 bg-teal-500/12',
  },
  {
    to: '/decision',
    title: 'Should I Go Today?',
    description: 'Detailed daily attendance risk breakdown & recovery plan',
    icon: Compass,
    color: 'text-lime-600 dark:text-lime-400 bg-lime-500/12',
  },
  {
    to: '/settings',
    title: 'Settings & Backups',
    description: 'Theme, thresholds, JSON backup/restore & CSV export',
    icon: Settings,
    color: 'text-slate-600 dark:text-slate-300 bg-slate-500/12',
  },
];

export function More() {
  return (
    <div className="space-y-6 animate-page-enter max-w-3xl mx-auto">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
          More Tools & Settings
        </h2>
        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
          Everything else to keep your semester organized.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {MORE_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.to} to={item.to} className="group block">
              <Card className="p-4 flex items-center justify-between gap-3 hover:border-emerald-500/40 transition-all">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${item.color}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--text-primary)] group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                      {item.title}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mt-0.5">
                      {item.description}
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-[var(--text-secondary)] shrink-0 group-hover:translate-x-0.5 transition-transform" />
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
