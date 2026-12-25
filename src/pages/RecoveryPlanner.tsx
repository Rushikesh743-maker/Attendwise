import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Target,
  TrendingUp,
} from 'lucide-react';
import { useAttendWiseStore } from '@/store/useAttendWiseStore';
import { calculateSubjectRecoveryPlan } from '@/services/recoveryPlanner';
import {
  calculateSubjectMetrics,
  formatPercentage,
  isAcademicSubject,
} from '@/utils/attendanceCalculations';
import { formatDateDisplay, formatTimeDisplay } from '@/utils/dateUtils';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

export function RecoveryPlanner() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { activeSemester, subjects, sessions, holidays } = useAttendWiseStore();

  const academicSubjects = React.useMemo(
    () => subjects.filter(isAcademicSubject),
    [subjects]
  );

  // Pick subject from ?subject= or first subject below target or first subject
  const defaultSubjectId = React.useMemo(() => {
    const paramId = searchParams.get('subject');
    if (paramId && academicSubjects.some((s) => s.id === paramId)) {
      return paramId;
    }
    if (activeSemester) {
      const atRisk = academicSubjects.find((sub) => {
        const m = calculateSubjectMetrics(
          sub,
          sessions,
          activeSemester.minAttendancePercent,
          2,
          holidays
        );
        return m.requiredRecoveryLectures > 0;
      });
      if (atRisk) return atRisk.id;
    }
    return academicSubjects[0]?.id ?? '';
  }, [searchParams, academicSubjects, activeSemester, sessions, holidays]);

  const [selectedSubjectId, setSelectedSubjectId] = React.useState(defaultSubjectId);
  const [simMisses, setSimMisses] = React.useState(0);
  const [simAttends, setSimAttends] = React.useState(0);

  React.useEffect(() => {
    if (defaultSubjectId && !selectedSubjectId) {
      setSelectedSubjectId(defaultSubjectId);
    }
  }, [defaultSubjectId, selectedSubjectId]);

  const selectedSubject = academicSubjects.find((s) => s.id === selectedSubjectId);

  const plan = React.useMemo(() => {
    if (!activeSemester || !selectedSubject) return null;
    return calculateSubjectRecoveryPlan({
      subject: selectedSubject,
      semester: activeSemester,
      sessions,
      holidays,
      simulatedMisses: simMisses,
      simulatedAttends: simAttends,
    });
  }, [activeSemester, selectedSubject, sessions, holidays, simMisses, simAttends]);

  if (!activeSemester || academicSubjects.length === 0) {
    return (
      <EmptyState
        icon={Target}
        title="No Academic Subjects Yet"
        description="Add academic subjects and mark a few lectures to plan your attendance recovery."
      />
    );
  }

  return (
    <div className="space-y-6 animate-page-enter max-w-4xl mx-auto">
      <div>
        <h1 className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
          <Target className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          Attendance Recovery Planner
        </h1>
        <p className="text-xs text-[var(--text-secondary)]">
          See how many consecutive lectures you need to get back on track, plus estimated recovery dates.
        </p>
      </div>

      {/* Subject Pills */}
      <div className="flex flex-wrap gap-2">
        {academicSubjects.map((sub) => {
          const m = calculateSubjectMetrics(
            sub,
            sessions,
            activeSemester.minAttendancePercent,
            2,
            holidays
          );
          const isSelected = sub.id === selectedSubjectId;
          const needsRecovery = m.requiredRecoveryLectures > 0;
          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => {
                setSelectedSubjectId(sub.id);
                setSearchParams({ subject: sub.id });
                setSimMisses(0);
                setSimAttends(0);
              }}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                isSelected
                  ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: sub.color }}
              />
              <span>{sub.name}</span>
              <span
                className={
                  needsRecovery
                    ? 'text-rose-600 dark:text-rose-400 font-semibold'
                    : 'text-emerald-600 dark:text-emerald-400'
                }
              >
                {formatPercentage(m.currentPercentage, 0)}
              </span>
            </button>
          );
        })}
      </div>

      {plan && (
        <>
          {/* Recovery Summary Card */}
          <Card>
            <CardContent className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-[var(--text-primary)]">
                      {plan.subject.name}
                    </h2>
                    <Badge
                      variant={
                        plan.status === 'ON_TRACK'
                          ? 'emerald'
                          : plan.status === 'RECOVERABLE'
                            ? 'amber'
                            : plan.status === 'UNREACHABLE'
                              ? 'red'
                              : 'slate'
                      }
                    >
                      {plan.status === 'ON_TRACK'
                        ? 'Target Met'
                        : plan.status === 'RECOVERABLE'
                          ? 'Recoverable'
                          : plan.status === 'UNREACHABLE'
                            ? 'Target Unreachable'
                            : 'No Data Yet'}
                    </Badge>
                  </div>
                  <p className="text-sm text-[var(--text-primary)] font-medium">
                    {plan.recommendation}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 shrink-0 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-center">
                  <div>
                    <div className="text-[11px] text-[var(--text-secondary)]">Current</div>
                    <div className="text-base font-bold text-[var(--text-primary)]">
                      {formatPercentage(plan.currentPercentage)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-secondary)]">Target</div>
                    <div className="text-base font-bold text-[var(--text-primary)]">
                      {plan.requiredPercentage}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-secondary)]">Need</div>
                    <div className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                      {plan.requiredConsecutiveLectures === -1
                        ? '—'
                        : plan.requiredConsecutiveLectures}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-xs">
                <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[var(--text-secondary)]">Conducted</div>
                  <div className="text-sm font-semibold mt-0.5">
                    {plan.currentConducted}
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[var(--text-secondary)]">Attended / Missed</div>
                  <div className="text-sm font-semibold mt-0.5">
                    {plan.currentAttended} / {plan.currentMissed}
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[var(--text-secondary)]">Upcoming Left</div>
                  <div className="text-sm font-semibold mt-0.5">
                    {plan.upcomingLecturesCount}
                  </div>
                </div>
                <div className="rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-subtle)] p-3">
                  <div className="text-[var(--text-secondary)]">Est. Recovery Date</div>
                  <div className="text-sm font-semibold mt-0.5">
                    {plan.estimatedRecoveryDate
                      ? formatDateDisplay(plan.estimatedRecoveryDate, 'dd MMM yyyy')
                      : plan.status === 'ON_TRACK'
                        ? 'Already Met'
                        : '—'}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* What-if Simulation Comparison */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Compare Recovery Scenarios
              </CardTitle>
              <CardDescription>
                Test attending or missing upcoming lectures without changing your real attendance.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-6">
                <div className="space-y-1.5">
                  <span className="text-xs text-[var(--text-secondary)]">
                    Simulate Attending Upcoming
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSimAttends((v) => Math.max(0, v - 1))}
                    >
                      −
                    </Button>
                    <span className="w-8 text-center text-sm font-semibold">
                      {simAttends}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setSimAttends((v) =>
                          Math.min(plan.upcomingLecturesCount - simMisses, v + 1)
                        )
                      }
                    >
                      +
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs text-[var(--text-secondary)]">
                    Simulate Missing Next
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSimMisses((v) => Math.max(0, v - 1))}
                    >
                      −
                    </Button>
                    <span className="w-8 text-center text-sm font-semibold">
                      {simMisses}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setSimMisses((v) =>
                          Math.min(plan.upcomingLecturesCount - simAttends, v + 1)
                        )
                      }
                    >
                      +
                    </Button>
                  </div>
                </div>
              </div>

              {(simAttends > 0 || simMisses > 0) && (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs space-y-1.5">
                  <div className="font-semibold text-[var(--text-primary)]">
                    Simulated Scenario Result:
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    Attendance after simulation:{' '}
                    <strong className="text-[var(--text-primary)]">
                      {formatPercentage(plan.simulation.startingPercentage)}
                    </strong>{' '}
                    ({plan.simulation.startingAttended}/
                    {plan.simulation.startingConducted})
                  </div>
                  <div className="text-[var(--text-secondary)]">
                    {plan.simulation.requiredConsecutiveLectures === 0 ? (
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                        Target {plan.requiredPercentage}% reached!
                      </span>
                    ) : plan.simulation.isReachable &&
                      plan.simulation.estimatedRecoveryDate ? (
                      <span>
                        Then need{' '}
                        <strong className="text-[var(--text-primary)]">
                          {plan.simulation.requiredConsecutiveLectures}
                        </strong>{' '}
                        more consecutive lecture(s), reaching {plan.requiredPercentage}% on{' '}
                        <strong className="text-[var(--text-primary)]">
                          {formatDateDisplay(
                            plan.simulation.estimatedRecoveryDate,
                            'dd MMM yyyy'
                          )}
                        </strong>
                        .
                      </span>
                    ) : (
                      <span className="text-rose-600 dark:text-rose-400">
                        Target would become unreachable with remaining lectures (max achievable:{' '}
                        {formatPercentage(plan.simulation.maxAchievablePercentage)}).
                      </span>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recovery Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="text-sm flex items-center gap-2">
                <Calendar className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Upcoming Recovery Timeline
              </CardTitle>
              <CardDescription>
                Projection based on your upcoming timetable & approved holidays (not a guarantee).
              </CardDescription>
            </CardHeader>
            <CardContent>
              {plan.timeline.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] py-4 text-center">
                  No upcoming pending lectures scheduled for {plan.subject.name}.
                </p>
              ) : (
                <div className="space-y-2">
                  {plan.timeline.map((step) => (
                    <div
                      key={step.sessionId}
                      className={`flex items-center justify-between gap-3 rounded-2xl border p-3 text-xs ${
                        step.reachesTarget
                          ? 'border-emerald-500/45 bg-emerald-500/10'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] font-semibold">
                          {step.stepNumber}
                        </span>
                        <div className="min-w-0">
                          <div className="font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                            <span>{formatDateDisplay(step.date, 'EEE, dd MMM')}</span>
                            {step.reachesTarget && (
                              <Badge variant="emerald">
                                <CheckCircle2 className="h-3 w-3" />
                                Target Reached
                              </Badge>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            {formatTimeDisplay(step.startTime)} –{' '}
                            {formatTimeDisplay(step.endTime)} • {step.lectureType}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-semibold text-[var(--text-primary)]">
                          {formatPercentage(step.projectedPercentage)}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          {step.projectedAttended}/{step.projectedConducted}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {plan.status === 'UNREACHABLE' && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Note: Even if you attend all {plan.upcomingLecturesCount} remaining lectures, maximum achievable attendance is{' '}
                <strong>{formatPercentage(plan.maxAchievablePercentage)}</strong>. Check with your faculty for extra classes or medical/event condonation if needed.
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
