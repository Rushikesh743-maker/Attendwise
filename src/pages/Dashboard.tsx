import * as React from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck2, Clock, Coffee, Palmtree, Target } from 'lucide-react';
import { useAttendWiseStore } from '@/store/useAttendWiseStore';
import { useToastStore } from '@/store/useToastStore';
import {
  calculateOverallMetrics,
  formatPercentage,
  isAcademicSubject,
} from '@/utils/attendanceCalculations';
import {
  formatDateDisplay,
  formatTimeDisplay,
  getApprovedHolidayForDate,
  getTodayLocalStr,
} from '@/utils/dateUtils';
import { HOLIDAY_CATEGORIES } from '@/constants';
import type { HolidayCategory } from '@/types';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';

import {
  analyzeAttendanceContext,
  getDashboardInsight,
  getFreeDayMessage,
  getGreetingMessage,
  getHolidayBannerMessage,
} from '@/services/personalityEngine';

export function Dashboard() {
  const {
    profile,
    activeSemester,
    subjects,
    sessions,
    holidays,
    settings,
    addHoliday,
    deleteHoliday,
  } = useAttendWiseStore();
  const personalityMode = settings?.personalityMode ?? 'BESTIE';
  const { showToast } = useToastStore();
  const today = getTodayLocalStr();

  const [holidayModalOpen, setHolidayModalOpen] = React.useState(false);
  const [holidayTitle, setHolidayTitle] = React.useState('College Closed');
  const [holidayCategory, setHolidayCategory] =
    React.useState<HolidayCategory>('COLLEGE_CLOSED');
  const [holidayError, setHolidayError] = React.useState<string | null>(null);

  const overall = React.useMemo(() => {
    if (!activeSemester) return null;
    return calculateOverallMetrics(
      subjects,
      sessions,
      activeSemester.minAttendancePercent,
      settings?.safetyMarginPercent ?? 2,
      holidays
    );
  }, [activeSemester, subjects, sessions, settings?.safetyMarginPercent, holidays]);

  const subjectMap = React.useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );

  const todayHoliday = React.useMemo(
    () => getApprovedHolidayForDate(today, holidays),
    [today, holidays]
  );

  const todaySessions = React.useMemo(
    () =>
      sessions
        .filter((s) => s.date === today)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [sessions, today]
  );

  const todayAcademicSessions = React.useMemo(
    () => todaySessions.filter((s) => isAcademicSubject(subjectMap.get(s.subjectId))),
    [todaySessions, subjectMap]
  );

  const todayRecordedCount = React.useMemo(
    () =>
      todayAcademicSessions.filter(
        (s) => s.status === 'PRESENT' || s.status === 'ABSENT'
      ).length,
    [todayAcademicSessions]
  );

  const handleConfirmTodayHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    setHolidayError(null);
    try {
      await addHoliday({
        title: holidayTitle.trim() || 'College Closed',
        startDate: today,
        endDate: today,
        category: holidayCategory,
        source: 'MANUAL',
        verificationStatus: 'APPROVED',
      });
      setHolidayModalOpen(false);
      showToast('Marked today as a holiday. Scheduled lectures excluded!');
    } catch (err) {
      setHolidayError(
        err instanceof Error ? err.message : 'Could not mark holiday.'
      );
    }
  };

  if (!activeSemester || !overall) {
    return (
      <EmptyState
        icon={CalendarCheck2}
        title="No Active Semester Yet"
        description="Set up or select an active semester in More → Semester Management."
        action={
          <Link to="/semesters">
            <Button>Go to Semester Management</Button>
          </Link>
        }
      />
    );
  }

  const target = activeSemester.minAttendancePercent;
  const pct = overall.currentPercentage;

  const attendanceCtx = analyzeAttendanceContext({
    semester: activeSemester,
    subjects,
    sessions,
    holidays,
    todayStr: today,
  });
  const insightObj = getDashboardInsight(attendanceCtx, today, personalityMode);

  const progressColor =
    pct === null
      ? 'bg-slate-400'
      : pct < target
        ? 'bg-rose-500'
        : pct < target + (settings?.safetyMarginPercent ?? 2)
          ? 'bg-amber-500'
          : 'bg-emerald-500';

  return (
    <div className="space-y-6 animate-page-enter max-w-3xl mx-auto">
      {/* Time-Based Greeting */}
      <div className="space-y-1">
        <p className="text-xs font-medium text-[var(--text-secondary)]">
          {formatDateDisplay(today, 'EEEE, dd MMMM yyyy')}
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          {getGreetingMessage(new Date().getHours(), personalityMode, profile?.name)}
        </h1>
      </div>

      {/* Compact Attendance Overview */}
      <Card>
        <CardContent className="p-5 sm:p-6 space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[var(--text-secondary)]">
                Overall Attendance
              </div>
              <div className="mt-1 flex items-baseline gap-2.5">
                <span className="text-3xl font-bold tracking-tight text-[var(--text-primary)]">
                  {formatPercentage(pct)}
                </span>
                <span className="text-xs text-[var(--text-secondary)]">
                  Target {target}%
                </span>
              </div>
            </div>
            <Badge
              variant={
                pct === null
                  ? 'slate'
                  : pct < target
                    ? 'red'
                    : pct < target + (settings?.safetyMarginPercent ?? 2)
                      ? 'amber'
                      : 'emerald'
              }
            >
              {overall.totalAttended}/{overall.totalConducted} conducted
            </Badge>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
            <div
              className={`h-full rounded-full transition-all duration-500 ${progressColor}`}
              style={{ width: `${Math.min(100, Math.max(0, pct ?? 0))}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {insightObj.primary}
              </p>
              {insightObj.secondary && (
                <p className="text-xs text-[var(--text-secondary)]">
                  {insightObj.secondary}
                </p>
              )}
            </div>
            {overall.subjectsAtRisk > 0 && (
              <Link
                to="/recovery"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                <Target className="h-3.5 w-3.5" />
                Recovery Plan ({overall.subjectsAtRisk} subject
                {overall.subjectsAtRisk > 1 ? 's' : ''})
              </Link>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Three Quick Actions */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <Link to="/attendance" className="block">
          <Button className="w-full h-11 sm:h-12 text-xs sm:text-sm" size="md">
            <CalendarCheck2 className="h-4 w-4 shrink-0" />
            <span className="truncate">Mark Attendance</span>
          </Button>
        </Link>
        <Link to="/timetable" className="block">
          <Button
            variant="secondary"
            className="w-full h-11 sm:h-12 text-xs sm:text-sm"
            size="md"
          >
            <Clock className="h-4 w-4 shrink-0" />
            <span className="truncate">View Timetable</span>
          </Button>
        </Link>
        <Link to="/bunk-planner" className="block">
          <Button
            variant="outline"
            className="w-full h-11 sm:h-12 text-xs sm:text-sm"
            size="md"
          >
            <Coffee className="h-4 w-4 shrink-0" />
            <span className="truncate">Plan My Day</span>
          </Button>
        </Link>
      </div>

      {/* Today's College Plan — Vertical Timeline */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Today’s College Plan
          </h2>
          <span className="text-xs text-[var(--text-secondary)]">
            {todayHoliday
              ? 'Holiday'
              : `${todaySessions.length} ${todaySessions.length === 1 ? 'item' : 'items'}`}
          </span>
        </div>

        {/* Compact Holiday Quick Toggle */}
        <Card className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
          {todayHoliday ? (
            <>
              <div className="flex items-center gap-2.5 text-xs">
                <Palmtree className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>
                  Marked as holiday: <strong>{todayHoliday.title}</strong>
                </span>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={async () => {
                  await deleteHoliday(todayHoliday.id);
                  showToast('Holiday removed and attendance restored.');
                }}
              >
                Remove Holiday
              </Button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <Palmtree className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>College closed today?</span>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setHolidayError(null);
                  setHolidayTitle('College Closed');
                  setHolidayModalOpen(true);
                }}
              >
                Mark Today as Holiday
              </Button>
            </>
          )}
        </Card>

        {todayHoliday ? (
          <Card>
            <CardContent className="py-8 text-center space-y-1">
              <p className="text-base font-medium text-[var(--text-primary)]">
                {getHolidayBannerMessage(todayHoliday.title, today, personalityMode)}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                {todayAcademicSessions.length} scheduled academic lecture(s) are excluded from attendance today.
              </p>
            </CardContent>
          </Card>
        ) : todaySessions.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center">
              <p className="text-base font-medium text-[var(--text-primary)]">
                {getFreeDayMessage(personalityMode)}
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Kick back, catch up on personal projects, or plan your week ahead.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="relative space-y-3 pl-5 before:absolute before:left-[7px] before:top-3 before:bottom-3 before:w-[2px] before:bg-[var(--border-subtle)]">
            {todaySessions.map((sess) => {
              const sub = subjectMap.get(sess.subjectId);
              const isAcademic = isAcademicSubject(sub);
              const color = sub?.color ?? '#10b981';

              return (
                <div key={sess.id} className="relative">
                  <span
                    className="absolute -left-5 top-4 h-3.5 w-3.5 rounded-full border-2 border-[var(--bg-canvas)]"
                    style={{ backgroundColor: color }}
                  />
                  <Card className="p-4 flex items-center justify-between gap-3 hover:border-emerald-500/30">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {sub?.name ?? 'Unknown Subject'}
                        </span>
                        {!isAcademic && (
                          <Badge variant="slate">Non-attendance</Badge>
                        )}
                      </div>
                      <div className="mt-1 text-xs text-[var(--text-secondary)]">
                        {formatTimeDisplay(sess.startTime)} –{' '}
                        {formatTimeDisplay(sess.endTime)}
                        {sess.room ? ` • ${sess.room}` : ''}
                        {sess.batch ? ` • Batch ${sess.batch}` : ''}
                      </div>
                    </div>

                    {isAcademic ? (
                      <Badge
                        variant={
                          sess.status === 'PRESENT'
                            ? 'emerald'
                            : sess.status === 'ABSENT'
                              ? 'red'
                              : sess.status === 'CANCELLED'
                                ? 'slate'
                                : 'amber'
                        }
                      >
                        {sess.status === 'PENDING'
                          ? 'Upcoming'
                          : sess.status.charAt(0) + sess.status.slice(1).toLowerCase()}
                      </Badge>
                    ) : (
                      <Badge variant="default">Activity</Badge>
                    )}
                  </Card>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Mark Today as Holiday Confirmation Modal */}
      <Modal
        open={holidayModalOpen}
        onClose={() => setHolidayModalOpen(false)}
        title="Mark Today as Holiday?"
        description={`Date: ${formatDateDisplay(today, 'EEEE, dd MMM yyyy')}`}
      >
        <form onSubmit={handleConfirmTodayHoliday} className="space-y-4">
          {holidayError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
              {holidayError}
            </div>
          )}

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-secondary)]">
            Scheduled academic lectures today:{' '}
            <strong className="text-[var(--text-primary)]">
              {todayAcademicSessions.length}
            </strong>
            . All of them will be excluded from attendance calculations.
          </div>

          {todayRecordedCount > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
              Heads up: {todayRecordedCount} lecture(s) today already have Present/Absent marks. They will be excluded while the holiday is active and preserved so they restore automatically if you remove this holiday.
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs text-[var(--text-secondary)]">
              Holiday Reason / Name
            </label>
            <Input
              value={holidayTitle}
              onChange={(e) => setHolidayTitle(e.target.value)}
              placeholder="e.g. College Closed / Local Holiday"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-[var(--text-secondary)]">Category</label>
            <Select
              value={holidayCategory}
              onChange={(e) =>
                setHolidayCategory(e.target.value as HolidayCategory)
              }
            >
              {HOLIDAY_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setHolidayModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Confirm Holiday</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
