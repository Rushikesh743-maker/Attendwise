import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Coffee,
  Info,
  ShieldAlert,
} from 'lucide-react';
import { useAttendWiseStore } from '@/store/useAttendWiseStore';
import { simulateBunkPlan } from '@/services/bunkSimulator';
import { getBunkVerdictCopy } from '@/services/personalityEngine';
import { formatPercentage, isAcademicSubject } from '@/utils/attendanceCalculations';
import {
  addDaysToDateStr,
  eachDayInRange,
  formatDateDisplay,
  formatTimeDisplay,
  getTodayLocalStr,
} from '@/utils/dateUtils';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';

type SelectionMode = 'TODAY' | 'TOMORROW' | 'RANGE' | 'MULTI';

export function BunkPlanner() {
  const { activeSemester, subjects, sessions, timetableSlots, holidays, settings } =
    useAttendWiseStore();

  const today = getTodayLocalStr();
  const tomorrow = addDaysToDateStr(today, 1);

  const [mode, setMode] = React.useState<SelectionMode>('TODAY');
  const [rangeStart, setRangeStart] = React.useState(today);
  const [rangeEnd, setRangeEnd] = React.useState(addDaysToDateStr(today, 2));
  const [multiDates, setMultiDates] = React.useState<string[]>([today]);
  const [dateToAdd, setDateToAdd] = React.useState(tomorrow);
  const [subjectFilter, setSubjectFilter] = React.useState<string>('ALL');
  const [deselectedSessionIds, setDeselectedSessionIds] = React.useState<Set<string>>(
    new Set()
  );

  const academicSubjects = React.useMemo(
    () => subjects.filter(isAcademicSubject),
    [subjects]
  );

  const selectedDates = React.useMemo(() => {
    if (mode === 'TODAY') return [today];
    if (mode === 'TOMORROW') return [tomorrow];
    if (mode === 'RANGE') return eachDayInRange(rangeStart, rangeEnd);
    return [...multiDates].sort();
  }, [mode, today, tomorrow, rangeStart, rangeEnd, multiDates]);

  const dateSet = React.useMemo(() => new Set(selectedDates), [selectedDates]);
  const subjectMap = React.useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );

  // Only academic PENDING lectures can be simulated as bunks
  const candidateLectures = React.useMemo(() => {
    return sessions
      .filter((s) => {
        if (!dateSet.has(s.date) || s.status !== 'PENDING') return false;
        const sub = subjectMap.get(s.subjectId);
        if (!isAcademicSubject(sub)) return false;
        return subjectFilter === 'ALL' || s.subjectId === subjectFilter;
      })
      .sort((a, b) => {
        const d = a.date.localeCompare(b.date);
        return d !== 0 ? d : a.startTime.localeCompare(b.startTime);
      });
  }, [sessions, dateSet, subjectFilter, subjectMap]);

  const selectedSessionIds = React.useMemo(
    () =>
      candidateLectures
        .filter((s) => !deselectedSessionIds.has(s.id))
        .map((s) => s.id),
    [candidateLectures, deselectedSessionIds]
  );

  const simulation = React.useMemo(() => {
    if (!activeSemester) return null;
    return simulateBunkPlan({
      semester: activeSemester,
      subjects,
      sessions,
      timetableSlots,
      selectedSessionIds,
      holidays,
      safetyMarginPercent: settings?.safetyMarginPercent ?? 2,
    });
  }, [
    activeSemester,
    subjects,
    sessions,
    timetableSlots,
    selectedSessionIds,
    holidays,
    settings?.safetyMarginPercent,
  ]);

  const toggleSession = (id: string) => {
    setDeselectedSessionIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (!activeSemester || !simulation) {
    return (
      <EmptyState
        icon={Coffee}
        title="No Active Semester"
        description="Set up or select an active semester first so we can simulate your bunk plan."
      />
    );
  }

  const levelStyles = {
    GREEN: {
      card: 'border-emerald-500/35 bg-emerald-500/10',
      badge: 'emerald' as const,
      icon: CheckCircle2,
      iconColor: 'text-emerald-600 dark:text-emerald-400',
    },
    AMBER: {
      card: 'border-amber-500/35 bg-amber-500/10',
      badge: 'amber' as const,
      icon: AlertTriangle,
      iconColor: 'text-amber-600 dark:text-amber-400',
    },
    RED: {
      card: 'border-rose-500/35 bg-rose-500/10',
      badge: 'red' as const,
      icon: ShieldAlert,
      iconColor: 'text-rose-600 dark:text-rose-400',
    },
    GREY: {
      card: 'border-[var(--border-subtle)] bg-[var(--bg-surface)]',
      badge: 'slate' as const,
      icon: Info,
      iconColor: 'text-[var(--text-secondary)]',
    },
  }[simulation.level];

  const LevelIcon = levelStyles.icon;
  const personalityMode = settings?.personalityMode ?? 'BESTIE';
  const affected = simulation.subjectResults.filter(
    (r) => r.simulatedNewAbsences > 0
  );
  const minSafe =
    affected.length > 0
      ? Math.min(...affected.map((r) => r.remainingSafeAbsences))
      : simulation.subjectResults.length > 0
        ? Math.min(...simulation.subjectResults.map((r) => r.remainingSafeAbsences))
        : 0;
  const belowTargetNow = simulation.subjectResults.some(
    (r) => r.currentPercentage !== null && r.currentPercentage < r.requiredPercentage
  );
  const verdictCopy = simulation.hasNoLecturesImpact
    ? { headline: simulation.headline, message: simulation.message }
    : getBunkVerdictCopy(
        simulation.level,
        minSafe,
        belowTargetNow,
        personalityMode
      );

  return (
    <div className="space-y-6 animate-page-enter max-w-4xl mx-auto">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Coffee className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            Bunk Planner
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Simulate skipping lectures or days without changing your real attendance.
          </p>
        </div>
        <Link to="/attendance">
          <Button variant="secondary" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Back to Attendance
          </Button>
        </Link>
      </div>

      {/* Simulation Outcome Hero */}
      <Card className={`border ${levelStyles.card}`}>
        <CardContent className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3.5">
              <div className={`rounded-2xl bg-[var(--bg-surface)] p-3 ${levelStyles.iconColor}`}>
                <LevelIcon className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={levelStyles.badge}>{verdictCopy.headline}</Badge>
                  <span className="text-xs text-[var(--text-secondary)]">
                    Simulating {simulation.selectedLectureCount} lecture(s)
                  </span>
                </div>
                <p className="text-base font-semibold text-[var(--text-primary)]">
                  {verdictCopy.message}
                  {simulation.breachedSubjects.length > 0 && (
                    <span className="block text-xs font-normal text-rose-600 dark:text-rose-400 mt-1">
                      Affected:{' '}
                      {simulation.breachedSubjects
                        .map(
                          (b) =>
                            `${b.subjectCode} (${formatPercentage(
                              b.projectedPercentage
                            )} < ${b.requiredPercentage}%)`
                        )
                        .join(', ')}
                    </span>
                  )}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {simulation.totalRemainingSafeAbsencesNote}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 shrink-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 text-center">
              <div>
                <div className="text-[11px] text-[var(--text-secondary)]">Current</div>
                <div className="text-base font-bold text-[var(--text-primary)]">
                  {formatPercentage(simulation.currentOverallPercentage)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--text-secondary)]">Projected</div>
                <div className="text-base font-bold text-[var(--text-primary)]">
                  {formatPercentage(simulation.projectedOverallPercentage)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--text-secondary)]">Sem-End</div>
                <div className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                  {formatPercentage(
                    simulation.projectedOverallSemesterEndPercentage
                  )}
                </div>
              </div>
            </div>
          </div>

          {simulation.isUncertain && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300">
              {simulation.uncertaintyReasons.join(' ')}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Date & Lecture Picker */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Pick Days or Lectures</CardTitle>
          <CardDescription>
            Test today, tomorrow, consecutive days, or individual classes.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={mode === 'TODAY' ? 'primary' : 'outline'}
              onClick={() => {
                setMode('TODAY');
                setDeselectedSessionIds(new Set());
              }}
            >
              Today
            </Button>
            <Button
              size="sm"
              variant={mode === 'TOMORROW' ? 'primary' : 'outline'}
              onClick={() => {
                setMode('TOMORROW');
                setDeselectedSessionIds(new Set());
              }}
            >
              Tomorrow
            </Button>
            <Button
              size="sm"
              variant={mode === 'RANGE' ? 'primary' : 'outline'}
              onClick={() => {
                setMode('RANGE');
                setDeselectedSessionIds(new Set());
              }}
            >
              Consecutive Days
            </Button>
            <Button
              size="sm"
              variant={mode === 'MULTI' ? 'primary' : 'outline'}
              onClick={() => {
                setMode('MULTI');
                setDeselectedSessionIds(new Set());
              }}
            >
              Multiple Dates
            </Button>
          </div>

          {mode === 'RANGE' && (
            <div className="grid gap-3 sm:grid-cols-2 max-w-md">
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-secondary)]">From</label>
                <Input
                  type="date"
                  value={rangeStart}
                  onChange={(e) => setRangeStart(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-secondary)]">To</label>
                <Input
                  type="date"
                  value={rangeEnd}
                  onChange={(e) => setRangeEnd(e.target.value)}
                />
              </div>
            </div>
          )}

          {mode === 'MULTI' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  type="date"
                  value={dateToAdd}
                  onChange={(e) => setDateToAdd(e.target.value)}
                  className="w-44"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    if (dateToAdd && !multiDates.includes(dateToAdd)) {
                      setMultiDates((prev) => [...prev, dateToAdd]);
                    }
                  }}
                >
                  Add Date
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {multiDates.map((d) => (
                  <Badge key={d} variant="default" className="gap-1.5 py-1">
                    <Calendar className="h-3 w-3" />
                    {formatDateDisplay(d, 'dd MMM')}
                    {multiDates.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setMultiDates((prev) => prev.filter((x) => x !== d))
                        }
                        className="ml-1 text-[var(--text-secondary)] hover:text-rose-500 cursor-pointer"
                      >
                        ×
                      </button>
                    )}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Subject Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-[var(--text-secondary)] mr-1">Subjects:</span>
            <button
              type="button"
              onClick={() => setSubjectFilter('ALL')}
              className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
                subjectFilter === 'ALL'
                  ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
              }`}
            >
              All
            </button>
            {academicSubjects.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSubjectFilter(s.id)}
                className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  subjectFilter === s.id
                    ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                }`}
              >
                {s.code}
              </button>
            ))}
          </div>

          {/* Individual Lecture Checkboxes */}
          {candidateLectures.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-center text-xs text-[var(--text-secondary)]">
              No pending academic lectures on the selected date(s). Zero attendance impact!
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>
                  {selectedSessionIds.length} of {candidateLectures.length} selected
                </span>
                <div className="flex gap-3">
                  <button
                    type="button"
                    className="text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    onClick={() => setDeselectedSessionIds(new Set())}
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    className="hover:underline cursor-pointer"
                    onClick={() =>
                      setDeselectedSessionIds(
                        new Set(candidateLectures.map((c) => c.id))
                      )
                    }
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {candidateLectures.map((sess) => {
                  const sub = subjectMap.get(sess.subjectId);
                  const checked = !deselectedSessionIds.has(sess.id);
                  return (
                    <label
                      key={sess.id}
                      className={`flex items-center gap-2.5 rounded-2xl border p-3 text-xs cursor-pointer transition-colors ${
                        checked
                          ? 'border-emerald-500/45 bg-emerald-500/10 text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSession(sess.id)}
                        className="rounded border-[var(--border-subtle)]"
                      />
                      <div className="min-w-0">
                        <div className="font-medium truncate">
                          {sub?.code} — {sub?.name}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          {formatDateDisplay(sess.date, 'EEE, dd MMM')} •{' '}
                          {formatTimeDisplay(sess.startTime)}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Subject-wise Breakdown */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {simulation.subjectResults.map((r) => (
          <Card
            key={r.subjectId}
            className={r.wouldBreachThreshold ? 'border-rose-500/40' : undefined}
          >
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: r.color }}
                  />
                  <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                    {r.subjectName}
                  </span>
                </div>
                <Badge
                  variant={
                    r.level === 'RED'
                      ? 'red'
                      : r.level === 'AMBER'
                        ? 'amber'
                        : r.level === 'GREEN'
                          ? 'emerald'
                          : 'slate'
                  }
                >
                  {r.subjectCode}
                </Badge>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--text-secondary)]">
                  {formatPercentage(r.currentPercentage)} →{' '}
                  <strong className="text-[var(--text-primary)]">
                    {formatPercentage(r.projectedPercentage)}
                  </strong>
                </span>
                <span className="text-[var(--text-secondary)]">
                  Min {r.requiredPercentage}%
                </span>
              </div>

              <div className="text-[11px] text-[var(--text-secondary)] flex items-center justify-between">
                <span>
                  {r.recoveryLecturesNeeded > 0
                    ? `Need next ${r.recoveryLecturesNeeded} to recover`
                    : `Safe absences: ${r.remainingSafeAbsences}`}
                </span>
                <span>
                  {r.simulatedNewAbsences > 0
                    ? `-${r.simulatedNewAbsences} skipped`
                    : 'Unchanged'}
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="text-[11px] text-[var(--text-secondary)]">
        {simulation.disclaimer} Simulations never modify your permanent attendance records.
      </p>
    </div>
  );
}
