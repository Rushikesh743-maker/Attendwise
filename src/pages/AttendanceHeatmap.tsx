import * as React from 'react';
import { CalendarDays, Palmtree } from 'lucide-react';
import { useAttendWiseStore } from '@/store/useAttendWiseStore';
import {
  buildSemesterHeatmap,
  type HeatmapDayDetail,
  type HeatmapDayState,
} from '@/services/heatmapService';
import { formatDateDisplay, formatTimeDisplay, getTodayLocalStr } from '@/utils/dateUtils';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Select } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';

const STATE_STYLES: Record<
  HeatmapDayState,
  { bg: string; label: string }
> = {
  COMPLETE: {
    bg: 'bg-emerald-500 hover:bg-emerald-400 text-white',
    label: 'Complete Attendance',
  },
  PARTIAL: {
    bg: 'bg-amber-400 hover:bg-amber-300 text-zinc-900',
    label: 'Partial Attendance',
  },
  MISSED: {
    bg: 'bg-rose-500 hover:bg-rose-400 text-white',
    label: 'Missed Attendance',
  },
  HOLIDAY: {
    bg: 'bg-sky-500/25 border border-sky-500/60 text-sky-700 dark:text-sky-300',
    label: 'College Holiday',
  },
  FUTURE: {
    bg: 'bg-emerald-500/15 border border-dashed border-emerald-500/40 text-emerald-700 dark:text-emerald-300',
    label: 'Upcoming Lectures',
  },
  PENDING_PAST: {
    bg: 'bg-[var(--bg-elevated)] border border-amber-500/40 text-[var(--text-secondary)]',
    label: 'Pending Past',
  },
  NO_CLASSES: {
    bg: 'bg-[var(--bg-elevated)] text-[var(--text-secondary)]',
    label: 'No Lectures',
  },
};

export function AttendanceHeatmap() {
  const { activeSemester, subjects, sessions, holidays } = useAttendWiseStore();
  const today = getTodayLocalStr();
  const [monthFilter, setMonthFilter] = React.useState<string>('ALL');
  const [selectedDay, setSelectedDay] = React.useState<HeatmapDayDetail | null>(null);

  const heatmap = React.useMemo(() => {
    if (!activeSemester) return null;
    return buildSemesterHeatmap({
      semester: activeSemester,
      subjects,
      sessions,
      holidays,
      todayStr: today,
    });
  }, [activeSemester, subjects, sessions, holidays, today]);

  const months = React.useMemo(() => {
    if (!heatmap) return [];
    const set = new Set<string>();
    for (const d of heatmap.days) {
      set.add(d.date.slice(0, 7));
    }
    return Array.from(set).sort();
  }, [heatmap]);

  const visibleDays = React.useMemo(() => {
    if (!heatmap) return [];
    if (monthFilter === 'ALL') return heatmap.days;
    return heatmap.days.filter((d) => d.date.startsWith(monthFilter));
  }, [heatmap, monthFilter]);

  const subjectMap = React.useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );

  // Group visibleDays into week columns (Mon=1 .. Sun=0) for contribution grid
  const weeks = React.useMemo(() => {
    if (visibleDays.length === 0) return [];
    const cols: (HeatmapDayDetail | null)[][] = [];
    let currentCol: (HeatmapDayDetail | null)[] = Array(7).fill(null);

    const weekdayToRow = (wd: number) => (wd === 0 ? 6 : wd - 1);

    for (const day of visibleDays) {
      const row = weekdayToRow(day.weekday);
      if (row === 0 && currentCol.some((c) => c !== null)) {
        cols.push(currentCol);
        currentCol = Array(7).fill(null);
      }
      currentCol[row] = day;
    }
    if (currentCol.some((c) => c !== null)) {
      cols.push(currentCol);
    }
    return cols;
  }, [visibleDays]);

  if (!activeSemester || !heatmap) {
    return (
      <EmptyState
        icon={CalendarDays}
        title="No Active Semester"
        description="Create or select an active semester to view your attendance heatmap."
      />
    );
  }

  return (
    <div className="space-y-6 animate-page-enter max-w-5xl mx-auto">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            Attendance Heatmap
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Tap any day to inspect lectures, holidays, and attendance details.
          </p>
        </div>

        <Select
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="w-48"
          aria-label="Filter heatmap by month"
        >
          <option value="ALL">Complete Semester</option>
          {months.map((m) => (
            <option key={m} value={m}>
              {formatDateDisplay(`${m}-01`, 'MMMM yyyy')}
            </option>
          ))}
        </Select>
      </div>

      {/* Compact Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <Card className="p-3.5">
          <div className="text-[11px] text-[var(--text-secondary)]">Active Days</div>
          <div className="text-lg font-bold text-[var(--text-primary)]">
            {heatmap.summary.totalActiveLectureDays}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[var(--text-secondary)]">Complete</div>
          <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400">
            {heatmap.summary.completeDays}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[var(--text-secondary)]">Partial</div>
          <div className="text-lg font-bold text-amber-600 dark:text-amber-400">
            {heatmap.summary.partialDays}
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[var(--text-secondary)]">Missed</div>
          <div className="text-lg font-bold text-rose-600 dark:text-rose-400">
            {heatmap.summary.missedDays}
          </div>
        </Card>
        <Card className="p-3.5 col-span-2 sm:col-span-1">
          <div className="text-[11px] text-[var(--text-secondary)]">Holidays</div>
          <div className="text-lg font-bold text-sky-600 dark:text-sky-400">
            {heatmap.summary.holidayDays}
          </div>
        </Card>
      </div>

      {/* Contribution Grid */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">{activeSemester.name}</CardTitle>
          <CardDescription>
            {formatDateDisplay(activeSemester.startDate)} –{' '}
            {formatDateDisplay(activeSemester.endDate)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto pb-2">
            <div className="inline-flex gap-1.5">
              {/* Weekday labels */}
              <div className="flex flex-col gap-1.5 pr-2 text-[10px] font-medium text-[var(--text-secondary)] justify-between py-0.5">
                <span>Mon</span>
                <span>Tue</span>
                <span>Wed</span>
                <span>Thu</span>
                <span>Fri</span>
                <span>Sat</span>
                <span>Sun</span>
              </div>

              {weeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-1.5">
                  {week.map((day, rIdx) => {
                    if (!day) {
                      return <div key={rIdx} className="h-4 w-4 sm:h-5 sm:w-5" />;
                    }
                    const isSelected = selectedDay?.date === day.date;
                    return (
                      <button
                        key={day.date}
                        type="button"
                        onClick={() => setSelectedDay(day)}
                        title={`${formatDateDisplay(day.date, 'EEE, dd MMM')}: ${day.summary}`}
                        className={`h-4 w-4 sm:h-5 sm:w-5 rounded-[5px] transition-transform cursor-pointer ${
                          STATE_STYLES[day.state].bg
                        } ${isSelected ? 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-[var(--bg-surface)] scale-110' : ''}`}
                        aria-label={`${day.date} ${STATE_STYLES[day.state].label}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--text-secondary)] pt-1 border-t border-[var(--border-subtle)]">
            {(['COMPLETE', 'PARTIAL', 'MISSED', 'HOLIDAY', 'FUTURE', 'NO_CLASSES'] as HeatmapDayState[]).map(
              (st) => (
                <div key={st} className="flex items-center gap-1.5">
                  <span
                    className={`h-3 w-3 rounded-[3px] inline-block ${STATE_STYLES[st].bg}`}
                  />
                  <span>{STATE_STYLES[st].label}</span>
                </div>
              )
            )}
          </div>
        </CardContent>
      </Card>

      {/* Date Detail Panel */}
      {selectedDay && (
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-2">
            <div>
              <CardTitle className="text-base">
                {formatDateDisplay(selectedDay.date, 'EEEE, dd MMMM yyyy')}
              </CardTitle>
              <CardDescription>{selectedDay.summary}</CardDescription>
            </div>
            <Badge
              variant={
                selectedDay.state === 'COMPLETE'
                  ? 'emerald'
                  : selectedDay.state === 'PARTIAL'
                    ? 'amber'
                    : selectedDay.state === 'MISSED'
                      ? 'red'
                      : selectedDay.state === 'HOLIDAY'
                        ? 'blue'
                        : 'slate'
              }
            >
              {STATE_STYLES[selectedDay.state].label}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-3">
            {selectedDay.holiday && (
              <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-sky-700 dark:text-sky-300 flex items-center gap-2">
                <Palmtree className="h-4 w-4 shrink-0" />
                <span>
                  Holiday: <strong>{selectedDay.holiday.title}</strong> •{' '}
                  {selectedDay.excludedHolidaySessionsCount} scheduled lecture(s) excluded
                </span>
              </div>
            )}

            <div className="flex flex-wrap gap-2 text-xs">
              <Badge variant="default">
                Scheduled: {selectedDay.scheduledAcademicCount}
              </Badge>
              <Badge variant="emerald">Present: {selectedDay.presentCount}</Badge>
              <Badge variant="red">Absent: {selectedDay.absentCount}</Badge>
              <Badge variant="slate">Cancelled: {selectedDay.cancelledCount}</Badge>
              <Badge variant="amber">Pending: {selectedDay.pendingCount}</Badge>
            </div>

            {selectedDay.sessions.length > 0 && (
              <div className="space-y-2 pt-1">
                {selectedDay.sessions.map((sess) => {
                  const sub = subjectMap.get(sess.subjectId);
                  return (
                    <div
                      key={sess.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-medium text-[var(--text-primary)]">
                          {sub?.name ?? 'Subject'}
                        </span>{' '}
                        <span className="text-[var(--text-secondary)]">
                          • {formatTimeDisplay(sess.startTime)} –{' '}
                          {formatTimeDisplay(sess.endTime)}
                        </span>
                      </div>
                      <Badge variant="default">
                        {selectedDay.holiday ? 'Excluded (Holiday)' : sess.status}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
