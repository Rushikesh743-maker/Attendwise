import * as React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Compass,
  Info,
  ShieldAlert,
} from 'lucide-react';
import { useAttendWiseStore } from '@/store/useAttendWiseStore';
import { evaluateShouldIGoToday } from '@/services/decisionEngine';
import { formatPercentage } from '@/utils/attendanceCalculations';
import { formatDateDisplay, getTodayLocalStr } from '@/utils/dateUtils';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';

export function DecisionPlanner() {
  const {
    activeSemester,
    subjects,
    sessions,
    timetableSlots,
    holidays,
    settings,
    updateSettings,
  } = useAttendWiseStore();

  const today = getTodayLocalStr();
  const [targetDate, setTargetDate] = React.useState(today);
  const safetyMargin = settings?.safetyMarginPercent ?? 2;

  const report = React.useMemo(() => {
    if (!activeSemester) return null;
    return evaluateShouldIGoToday({
      targetDate,
      semester: activeSemester,
      subjects,
      sessions,
      timetableSlots,
      holidays,
      safetyMarginPercent: safetyMargin,
    });
  }, [
    targetDate,
    activeSemester,
    subjects,
    sessions,
    timetableSlots,
    holidays,
    safetyMargin,
  ]);

  if (!activeSemester || !report) {
    return (
      <EmptyState
        icon={Compass}
        title="No Active Semester"
        description="Select or create an active semester to run attendance simulations."
      />
    );
  }

  const outcomeStyles = {
    ATTEND_TODAY: {
      border: 'border-red-500/40 bg-red-500/10',
      badge: 'red' as const,
      icon: ShieldAlert,
      iconColor: 'text-red-400',
    },
    ATTENDANCE_AT_RISK: {
      border: 'border-amber-500/40 bg-amber-500/10',
      badge: 'amber' as const,
      icon: AlertTriangle,
      iconColor: 'text-amber-400',
    },
    ATTENDANCE_SAFE_TO_MISS: {
      border: 'border-emerald-500/40 bg-emerald-500/10',
      badge: 'emerald' as const,
      icon: CheckCircle2,
      iconColor: 'text-emerald-400',
    },
    NO_LECTURES_SCHEDULED: {
      border: 'border-[var(--border-subtle)] bg-[var(--bg-surface)]',
      badge: 'slate' as const,
      icon: Calendar,
      iconColor: 'text-[var(--text-secondary)]',
    },
    INSUFFICIENT_DATA: {
      border: 'border-blue-500/40 bg-blue-500/10',
      badge: 'blue' as const,
      icon: Info,
      iconColor: 'text-blue-400',
    },
  }[report.outcome];

  const OutcomeIcon = outcomeStyles.icon;

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            Should I Go Today?
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Simulates missing scheduled lectures on any date across each subject independently.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--text-secondary)]">Simulate Date:</span>
            <Input
              type="date"
              value={targetDate}
              onChange={(e) => e.target.value && setTargetDate(e.target.value)}
              className="w-40"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--text-secondary)]">Safety Margin:</span>
            <Input
              type="number"
              min={0}
              max={15}
              value={safetyMargin}
              onChange={(e) =>
                updateSettings({
                  safetyMarginPercent: Math.max(0, Math.min(15, Number(e.target.value))),
                })
              }
              className="w-16"
            />
            <span className="text-xs text-[var(--text-secondary)]">%</span>
          </div>
        </div>
      </div>

      {/* Hero Recommendation Card */}
      <Card className={`border ${outcomeStyles.border}`}>
        <CardContent className="p-6 space-y-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="flex items-start gap-3.5">
              <div className={`mt-0.5 rounded-xl bg-black/25 p-2.5 ${outcomeStyles.iconColor}`}>
                <OutcomeIcon className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={outcomeStyles.badge}>
                    {report.outcome.replace(/_/g, ' ')}
                  </Badge>
                  <span className="text-xs text-[var(--text-secondary)]">
                    {formatDateDisplay(report.date, 'EEEE, dd MMM yyyy')}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-[var(--text-primary)]">{report.headline}</h3>
                <p className="text-sm text-[var(--text-primary)] max-w-2xl">{report.summary}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 shrink-0 rounded-xl border border-white/10 bg-black/25 p-3.5">
              <div>
                <div className="text-[11px] text-[var(--text-secondary)]">Current Overall</div>
                <div className="text-lg font-bold text-[var(--text-primary)]">
                  {formatPercentage(report.currentOverallPercentage)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--text-secondary)]">If Missed</div>
                <div className="text-lg font-bold text-[var(--text-primary)]">
                  {formatPercentage(report.projectedOverallAfterMiss)}
                </div>
              </div>
            </div>
          </div>

          {report.isUncertain && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5" />
                Projection Uncertainty Notice
              </div>
              <ul className="list-disc pl-5 space-y-0.5">
                {report.uncertaintyReasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Subject-wise Simulation Breakdown */}
      {report.subjectImpacts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Subject-Wise Miss Impact</CardTitle>
            <CardDescription>
              Each subject scheduled on {formatDateDisplay(report.date)} is evaluated independently
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {report.subjectImpacts.map((imp) => (
              <div
                key={imp.subjectId}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: imp.color }}
                    />
                    <span className="text-sm font-semibold text-[var(--text-primary)]">
                      {imp.subjectName}
                    </span>
                    <Badge variant="default">{imp.subjectCode}</Badge>
                    <Badge variant="slate">{imp.lecturesToday} lecture(s)</Badge>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-[var(--text-secondary)]">
                      {formatPercentage(imp.currentPercentage)} →{' '}
                      <strong
                        className={
                          imp.isRiskIfMissed ? 'text-red-400' : 'text-emerald-400'
                        }
                      >
                        {formatPercentage(imp.projectedAfterMiss)}
                      </strong>
                    </span>
                    <Badge variant={imp.isRiskIfMissed ? 'red' : 'emerald'}>
                      {imp.isRiskIfMissed ? 'At Risk' : 'Safe'}
                    </Badge>
                  </div>
                </div>
                <p className="text-xs text-[var(--text-primary)]">{imp.reason}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Recovery Plan & Upcoming Holidays */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Recommended Recovery Plan</CardTitle>
          </CardHeader>
          <CardContent>
            {report.recoveryPlan.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">No recovery actions needed.</p>
            ) : (
              <ul className="space-y-2 text-xs text-[var(--text-primary)]">
                {report.recoveryPlan.map((step, i) => (
                  <li
                    key={i}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2.5"
                  >
                    {step}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">
              Upcoming Approved Holidays (Next 14 Days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {report.upcomingApprovedHolidays.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                No approved holidays in the next 14 days.
              </p>
            ) : (
              <div className="space-y-2">
                {report.upcomingApprovedHolidays.map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-[var(--text-primary)]">{h.title}</span>
                    <span className="text-[var(--text-secondary)]">
                      {formatDateDisplay(h.startDate)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Disclaimer */}
      <p className="text-[11px] text-gray-500 border-t border-[#22272f] pt-3">
        {report.disclaimer}
      </p>
    </div>
  );
}
