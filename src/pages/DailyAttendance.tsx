import * as React from 'react';
import {
  Ban,
  Calendar as CalendarIcon,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  History,
  Plus,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { useAttendWiseStore } from '@/store/useAttendWiseStore';
import { useToastStore } from '@/store/useToastStore';
import { isAcademicSubject } from '@/utils/attendanceCalculations';
import {
  addDaysToDateStr,
  formatDateDisplay,
  formatTimeDisplay,
  getApprovedHolidayForDate,
  getTodayLocalStr,
} from '@/utils/dateUtils';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { SUBJECT_TYPES } from '@/constants';
import type { AttendanceStatus, SubjectType } from '@/types';
import { validateTimeRange } from '@/utils/validators';

export function DailyAttendance() {
  const {
    activeSemester,
    subjects,
    sessions,
    holidays,
    attendanceHistory,
    settings,
    markSessionStatus,
    addTimetableException,
  } = useAttendWiseStore();
  const personalityMode = settings?.personalityMode ?? 'BESTIE';
  const { showToast } = useToastStore();

  const today = getTodayLocalStr();
  const [selectedDate, setSelectedDate] = React.useState(today);
  const [extraModalOpen, setExtraModalOpen] = React.useState(false);

  const academicSubjects = React.useMemo(
    () => subjects.filter(isAcademicSubject),
    [subjects]
  );

  // Extra lecture form
  const [extraSubjectId, setExtraSubjectId] = React.useState('');
  const [extraStart, setExtraStart] = React.useState('10:00');
  const [extraEnd, setExtraEnd] = React.useState('11:00');
  const [extraType, setExtraType] = React.useState<SubjectType>('THEORY');
  const [extraBatch, setExtraBatch] = React.useState('');
  const [extraRoom, setExtraRoom] = React.useState('');
  const [extraReason, setExtraReason] = React.useState('');
  const [extraError, setExtraError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (academicSubjects.length > 0 && !extraSubjectId) {
      setExtraSubjectId(academicSubjects[0].id);
    }
  }, [academicSubjects, extraSubjectId]);

  const subjectMap = React.useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );

  // Only include academic lectures in attendance marking (exclude OTHER)
  const daySessions = React.useMemo(
    () =>
      sessions
        .filter((s) => {
          if (s.date !== selectedDate) return false;
          const sub = subjectMap.get(s.subjectId);
          return isAcademicSubject(sub);
        })
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [sessions, selectedDate, subjectMap]
  );

  const holidayOnDate = React.useMemo(
    () => getApprovedHolidayForDate(selectedDate, holidays),
    [selectedDate, holidays]
  );

  const stats = React.useMemo(() => {
    let present = 0;
    let absent = 0;
    let cancelled = 0;
    let pending = 0;
    for (const s of daySessions) {
      if (s.status === 'PRESENT') present++;
      else if (s.status === 'ABSENT') absent++;
      else if (s.status === 'CANCELLED') cancelled++;
      else pending++;
    }
    const eligible = daySessions.length - cancelled;
    return {
      total: daySessions.length,
      present,
      absent,
      cancelled,
      pending,
      eligible,
    };
  }, [daySessions]);

  const dayHistory = React.useMemo(() => {
    const daySessionIds = new Set(daySessions.map((s) => s.id));
    return attendanceHistory
      .filter((h) => daySessionIds.has(h.sessionId))
      .slice(0, 10);
  }, [attendanceHistory, daySessions]);

  const handleOneTapMark = async (
    sessionId: string,
    previousStatus: AttendanceStatus,
    newStatus: AttendanceStatus
  ) => {
    if (previousStatus === newStatus) return;
    await markSessionStatus(sessionId, newStatus);

    const msg =
      personalityMode === 'BESTIE'
        ? newStatus === 'PRESENT'
          ? 'Present mark ho gaya! Keep it up 💪'
          : newStatus === 'ABSENT'
            ? 'Absent mark kar diya. Scene sambhal lenge.'
            : 'Lecture cancel! Attendance safe hai.'
        : newStatus === 'PRESENT'
          ? 'Nice work! Attendance updated.'
          : newStatus === 'ABSENT'
            ? 'Marked absent. Updated your count.'
            : "Lecture cancelled. It won't affect your attendance.";

    showToast(msg, {
      onUndo: () => markSessionStatus(sessionId, previousStatus, 'Undo action'),
    });
  };

  const handleMarkAllRemainingPresent = async () => {
    const remaining = daySessions.filter((s) => s.status === 'PENDING');
    if (remaining.length === 0) return;
    for (const s of remaining) {
      await markSessionStatus(s.id, 'PRESENT', 'Mark all remaining present');
    }
    showToast(`Marked ${remaining.length} remaining lecture(s) present!`, {
      onUndo: async () => {
        for (const s of remaining) {
          await markSessionStatus(s.id, 'PENDING', 'Undo bulk mark');
        }
      },
    });
  };

  const handleAddExtraLecture = async (e: React.FormEvent) => {
    e.preventDefault();
    setExtraError(null);
    if (!extraSubjectId) {
      setExtraError('Please select a subject.');
      return;
    }
    const err = validateTimeRange(extraStart, extraEnd);
    if (err) {
      setExtraError(err);
      return;
    }
    await addTimetableException({
      date: selectedDate,
      type: 'EXTRA_LECTURE',
      subjectId: extraSubjectId,
      startTime: extraStart,
      endTime: extraEnd,
      lectureType: extraType,
      batch: extraBatch.trim() || undefined,
      room: extraRoom.trim() || undefined,
      reason: extraReason.trim() || 'Extra Lecture',
    });
    setExtraModalOpen(false);
    setExtraBatch('');
    setExtraRoom('');
    setExtraReason('');
    showToast('Extra lecture added to your schedule.');
  };

  if (!activeSemester) {
    return (
      <EmptyState
        icon={CalendarIcon}
        title="No Active Semester"
        description="Please create or activate a semester first."
      />
    );
  }

  return (
    <div className="space-y-6 animate-page-enter max-w-3xl mx-auto">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Daily Attendance
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            One-tap marking for academic lectures. Non-attendance activities are automatically excluded.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setExtraModalOpen(true)}
          disabled={academicSubjects.length === 0}
        >
          <Plus className="h-4 w-4" />
          Add Extra Lecture
        </Button>
      </div>

      {/* Date Navigation */}
      <Card>
        <CardContent className="p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setSelectedDate((d) => addDaysToDateStr(d, -1))}
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="w-40"
            />
            <Button
              variant="outline"
              size="icon"
              onClick={() => setSelectedDate((d) => addDaysToDateStr(d, 1))}
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            {selectedDate !== today && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSelectedDate(today)}
              >
                Today
              </Button>
            )}
          </div>

          {!holidayOnDate && stats.pending > 0 && (
            <Button size="sm" onClick={handleMarkAllRemainingPresent}>
              <CheckCheck className="h-4 w-4" />
              Mark All Remaining Present ({stats.pending})
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Completion Celebration */}
      {!holidayOnDate && stats.eligible > 0 && stats.pending === 0 && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>
            {personalityMode === 'BESTIE'
              ? 'Aaj ka sab ho gaya bhai! Mast aaram kar.'
              : 'All done for today. Go enjoy your evening!'}
          </span>
        </div>
      )}

      {holidayOnDate && (
        <div className="rounded-2xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-xs text-sky-700 dark:text-sky-300">
          College Holiday: <strong>{holidayOnDate.title}</strong>. Scheduled lectures below are excluded from attendance while this holiday is active.
        </div>
      )}

      {/* Lecture Cards */}
      {daySessions.length === 0 ? (
        <EmptyState
          icon={CalendarIcon}
          title="You're free today"
          description={`No academic lectures scheduled for ${formatDateDisplay(selectedDate)}.`}
          action={
            academicSubjects.length > 0 ? (
              <Button variant="secondary" onClick={() => setExtraModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Add Extra Lecture
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {daySessions.map((sess) => {
            const sub = subjectMap.get(sess.subjectId);
            return (
              <Card key={sess.id} className="overflow-hidden">
                <CardContent className="p-4 sm:p-5 space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span
                        className="mt-1.5 h-3 w-3 rounded-full shrink-0"
                        style={{ backgroundColor: sub?.color ?? '#10b981' }}
                      />
                      <div className="min-w-0">
                        <div className="text-sm sm:text-base font-semibold text-[var(--text-primary)] truncate">
                          {sub?.name ?? 'Unknown Subject'}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                          {sub?.code} • {formatTimeDisplay(sess.startTime)} –{' '}
                          {formatTimeDisplay(sess.endTime)} • {sess.lectureType}
                          {sess.batch ? ` • Batch ${sess.batch}` : ''}
                        </div>
                      </div>
                    </div>
                    <Badge
                      variant={
                        holidayOnDate
                          ? 'blue'
                          : sess.status === 'PRESENT'
                            ? 'emerald'
                            : sess.status === 'ABSENT'
                              ? 'red'
                              : sess.status === 'CANCELLED'
                                ? 'slate'
                                : 'amber'
                      }
                    >
                      {holidayOnDate
                        ? 'Excluded (Holiday)'
                        : sess.status === 'PENDING'
                          ? 'Pending'
                          : sess.status.charAt(0) + sess.status.slice(1).toLowerCase()}
                    </Badge>
                  </div>

                  {!holidayOnDate && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant={sess.status === 'PRESENT' ? 'primary' : 'outline'}
                        className="flex-1 min-w-[96px]"
                        onClick={() =>
                          handleOneTapMark(sess.id, sess.status, 'PRESENT')
                        }
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Present
                      </Button>
                      <Button
                        size="sm"
                        variant={sess.status === 'ABSENT' ? 'danger' : 'outline'}
                        className="flex-1 min-w-[96px]"
                        onClick={() =>
                          handleOneTapMark(sess.id, sess.status, 'ABSENT')
                        }
                      >
                        <XCircle className="h-4 w-4" />
                        Absent
                      </Button>
                      <Button
                        size="sm"
                        variant={sess.status === 'CANCELLED' ? 'secondary' : 'outline'}
                        onClick={() =>
                          handleOneTapMark(sess.id, sess.status, 'CANCELLED')
                        }
                      >
                        <Ban className="h-4 w-4" />
                        Cancelled
                      </Button>
                      {sess.status !== 'PENDING' && (
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Reset to Pending"
                          onClick={() =>
                            handleOneTapMark(sess.id, sess.status, 'PENDING')
                          }
                        >
                          <RotateCcw className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit History */}
      {dayHistory.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <History className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Recent Edits ({formatDateDisplay(selectedDate, 'dd MMM')})
            </CardTitle>
            <CardDescription>
              Every change is saved automatically to IndexedDB.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {dayHistory.map((h) => {
              const sub = subjectMap.get(h.subjectId);
              return (
                <div
                  key={h.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-medium text-[var(--text-primary)]">
                      {sub?.code ?? 'Subject'}
                    </span>{' '}
                    <span className="text-[var(--text-secondary)]">
                      {h.previousStatus} → {h.newStatus}
                    </span>
                  </div>
                  <span className="text-[var(--text-secondary)]">
                    {new Date(h.changedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Extra Lecture Modal */}
      <Modal
        open={extraModalOpen}
        onClose={() => setExtraModalOpen(false)}
        title="Add Extra Lecture"
        description={`Schedule a one-time academic lecture on ${formatDateDisplay(selectedDate)}.`}
      >
        <form onSubmit={handleAddExtraLecture} className="space-y-3">
          {extraError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
              {extraError}
            </div>
          )}
          <div className="space-y-1">
            <label className="text-xs text-[var(--text-secondary)]">Subject</label>
            <Select
              value={extraSubjectId}
              onChange={(e) => setExtraSubjectId(e.target.value)}
            >
              {academicSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Start Time</label>
              <Input
                type="time"
                value={extraStart}
                onChange={(e) => setExtraStart(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">End Time</label>
              <Input
                type="time"
                value={extraEnd}
                onChange={(e) => setExtraEnd(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Type</label>
              <Select
                value={extraType}
                onChange={(e) => setExtraType(e.target.value as SubjectType)}
              >
                {SUBJECT_TYPES.filter((t) => t.value !== 'OTHER').map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Batch (Optional)</label>
              <Input
                placeholder="e.g. B1"
                value={extraBatch}
                onChange={(e) => setExtraBatch(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Room (Optional)</label>
              <Input
                placeholder="e.g. Lab 2"
                value={extraRoom}
                onChange={(e) => setExtraRoom(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Reason (Optional)</label>
              <Input
                placeholder="Extra class"
                value={extraReason}
                onChange={(e) => setExtraReason(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setExtraModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Lecture</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
