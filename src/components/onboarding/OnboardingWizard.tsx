import * as React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import {
  APP_NAME,
  DEFAULT_ATTENDANCE_THRESHOLD,
  DEFAULT_WORKING_DAYS,
  SUBJECT_COLORS,
  SUBJECT_TYPES,
  WEEKDAYS,
} from '@/constants';
import type { SubjectType, Weekday } from '@/types';
import { useAttendWiseStore } from '@/store/useAttendWiseStore';
import { validateDateRange, validateTimeRange } from '@/utils/validators';
import { doTimesOverlap, formatTimeDisplay } from '@/utils/dateUtils';

interface DraftSubject {
  name: string;
  code: string;
  type: SubjectType;
  minAttendancePercent: number | null;
  facultyName: string;
  color: string;
}

interface DraftSlot {
  tempSubjectIndex: number;
  weekday: Weekday;
  startTime: string;
  endTime: string;
  lectureType: SubjectType;
  batch: string;
  room: string;
}

const STEPS = [
  { id: 1, title: 'Semester', icon: Calendar },
  { id: 2, title: 'Subjects', icon: BookOpen },
  { id: 3, title: 'Timetable', icon: Clock },
  { id: 4, title: 'Review', icon: Sparkles },
];

export function OnboardingWizard() {
  const { completeOnboarding } = useAttendWiseStore();
  const [step, setStep] = React.useState(1);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  // Step 1: Semester Details (+ optional student/college info)
  const [studentName, setStudentName] = React.useState('');
  const [collegeName, setCollegeName] = React.useState('');
  const [semesterName, setSemesterName] = React.useState('Semester 4');
  const [startDate, setStartDate] = React.useState('2026-12-28');
  const [endDate, setEndDate] = React.useState('2027-04-30');
  const [minAttendance, setMinAttendance] = React.useState(DEFAULT_ATTENDANCE_THRESHOLD);
  const [workingDays, setWorkingDays] = React.useState<Weekday[]>(DEFAULT_WORKING_DAYS);
  const [dailyStartTime, setDailyStartTime] = React.useState('09:00');
  const [dailyEndTime, setDailyEndTime] = React.useState('17:00');

  // Step 2: Subjects (including OTHER)
  const [subjects, setSubjects] = React.useState<DraftSubject[]>([]);
  const [subName, setSubName] = React.useState('');
  const [subCode, setSubCode] = React.useState('');
  const [subType, setSubType] = React.useState<SubjectType>('THEORY');
  const [subCustomThreshold, setSubCustomThreshold] = React.useState('');
  const [subColor, setSubColor] = React.useState(SUBJECT_COLORS[0]);

  // Step 3: Timetable Slots
  const [slots, setSlots] = React.useState<DraftSlot[]>([]);
  const [slotWeekday, setSlotWeekday] = React.useState<Weekday>(1);
  const [slotSubjectIdx, setSlotSubjectIdx] = React.useState(0);
  const [slotStart, setSlotStart] = React.useState('09:00');
  const [slotEnd, setSlotEnd] = React.useState('10:00');
  const [slotType, setSlotType] = React.useState<SubjectType>('THEORY');
  const [slotBatch, setSlotBatch] = React.useState('');
  const [slotRoom, setSlotRoom] = React.useState('');

  const toggleWorkingDay = (day: Weekday) => {
    setWorkingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleAddSubject = () => {
    setError(null);
    if (!subName.trim()) {
      setError('Please enter a subject or activity name.');
      return;
    }
    const finalCode = subCode.trim()
      ? subCode.trim().toUpperCase()
      : subName.trim().slice(0, 4).toUpperCase();

    const threshold =
      subType !== 'OTHER' && subCustomThreshold.trim()
        ? Number(subCustomThreshold)
        : null;
    if (threshold !== null && (Number.isNaN(threshold) || threshold < 1 || threshold > 100)) {
      setError('Custom target must be between 1% and 100%.');
      return;
    }
    setSubjects((prev) => [
      ...prev,
      {
        name: subName.trim(),
        code: finalCode,
        type: subType,
        minAttendancePercent: threshold,
        facultyName: '',
        color: subColor,
      },
    ]);
    setSubName('');
    setSubCode('');
    setSubCustomThreshold('');
    setSubColor(SUBJECT_COLORS[(subjects.length + 1) % SUBJECT_COLORS.length]);
  };

  const handleAddSlot = () => {
    setError(null);
    if (subjects.length === 0) {
      setError('Add at least one subject first.');
      return;
    }
    const timeErr = validateTimeRange(slotStart, slotEnd);
    if (timeErr) {
      setError(timeErr);
      return;
    }
    const overlap = slots.some(
      (s) =>
        s.weekday === slotWeekday &&
        (!s.batch || !slotBatch.trim() || s.batch.toLowerCase() === slotBatch.trim().toLowerCase()) &&
        doTimesOverlap(slotStart, slotEnd, s.startTime, s.endTime)
    );
    if (overlap) {
      setError('This time overlaps with another lecture on the same day.');
      return;
    }
    setSlots((prev) => [
      ...prev,
      {
        tempSubjectIndex: slotSubjectIdx,
        weekday: slotWeekday,
        startTime: slotStart,
        endTime: slotEnd,
        lectureType: slotType,
        batch: slotBatch.trim(),
        room: slotRoom.trim(),
      },
    ]);
    setSlotBatch('');
    setSlotRoom('');
  };

  const handleNext = () => {
    setError(null);
    if (step === 1) {
      if (!semesterName.trim()) {
        setError('Please enter a semester name.');
        return;
      }
      const dateErr = validateDateRange(startDate, endDate);
      if (dateErr) {
        setError(dateErr);
        return;
      }
      if (workingDays.length === 0) {
        setError('Pick at least one working day.');
        return;
      }
    } else if (step === 2) {
      if (subjects.length === 0) {
        setError('Add at least one subject before moving on.');
        return;
      }
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const handleConfirmGenerate = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await completeOnboarding({
        profile: {
          name: studentName.trim() || undefined,
          collegeName: collegeName.trim() || 'SPPU Affiliated College',
          department: '',
          academicYear: '',
          currentSemesterLabel: semesterName.trim(),
        },
        semester: {
          name: semesterName.trim(),
          startDate,
          endDate,
          minAttendancePercent: minAttendance,
          workingDays,
          dailyStartTime,
          dailyEndTime,
        },
        subjects: subjects.map((s) => ({
          name: s.name,
          code: s.code,
          type: s.type,
          minAttendancePercent: s.minAttendancePercent,
          color: s.color,
        })),
        slots: slots.map((sl) => ({
          tempSubjectIndex: sl.tempSubjectIndex,
          weekday: sl.weekday,
          startTime: sl.startTime,
          endTime: sl.endTime,
          lectureType: sl.lectureType,
          batch: sl.batch || undefined,
          room: sl.room || undefined,
        })),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Let’s try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-2xl space-y-6 animate-page-enter">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <Calendar className="h-3.5 w-3.5" />
            <span>{APP_NAME}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Hey! Let’s set up your semester
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Takes about a minute. Everything stays private in your browser.
          </p>
        </div>

        {/* 4-Step Progress Indicator */}
        <div className="grid grid-cols-4 gap-2">
          {STEPS.map((s) => {
            const Icon = s.icon;
            const isActive = step === s.id;
            const isDone = step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => isDone && setStep(s.id)}
                className={`flex flex-col items-center gap-1 rounded-2xl border p-2.5 text-center transition-all ${
                  isActive
                    ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : isDone
                      ? 'border-emerald-500/25 bg-[var(--bg-surface)] text-emerald-600 cursor-pointer'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="text-[11px] font-medium">{s.title}</span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-600 dark:text-rose-300">
            {error}
          </div>
        )}

        <Card>
          {step === 1 && (
            <>
              <CardHeader>
                <CardTitle>Step 1: Semester Details</CardTitle>
                <CardDescription>
                  Set your semester dates, attendance target, and college working days.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      Your Name (Optional)
                    </label>
                    <Input
                      placeholder="e.g. Aarav"
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      College Name (Optional)
                    </label>
                    <Input
                      placeholder="e.g. PICT Pune"
                      value={collegeName}
                      onChange={(e) => setCollegeName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      Semester Name *
                    </label>
                    <Input
                      value={semesterName}
                      onChange={(e) => setSemesterName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      Minimum Attendance (%)
                    </label>
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={minAttendance}
                      onChange={(e) => setMinAttendance(Number(e.target.value))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      Start Date *
                    </label>
                    <Input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      End Date *
                    </label>
                    <Input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      College Start Time
                    </label>
                    <Input
                      type="time"
                      value={dailyStartTime}
                      onChange={(e) => setDailyStartTime(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[var(--text-secondary)]">
                      College End Time
                    </label>
                    <Input
                      type="time"
                      value={dailyEndTime}
                      onChange={(e) => setDailyEndTime(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Working Days
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {WEEKDAYS.map((d) => {
                      const selected = workingDays.includes(d.value);
                      return (
                        <button
                          key={d.value}
                          type="button"
                          onClick={() => toggleWorkingDay(d.value)}
                          className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            selected
                              ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {d.short}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </CardContent>
            </>
          )}

          {step === 2 && (
            <>
              <CardHeader>
                <CardTitle>Step 2: Add Subjects</CardTitle>
                <CardDescription>
                  Add your subjects. You can also add "Other" for Library or Club slots (non-attendance).
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                  <div className="space-y-1">
                    <label className="text-xs text-[var(--text-secondary)]">
                      Subject / Activity Name *
                    </label>
                    <Input
                      placeholder="e.g. Data Structures"
                      value={subName}
                      onChange={(e) => setSubName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[var(--text-secondary)]">
                      Code (Optional)
                    </label>
                    <Input
                      placeholder="e.g. CS201"
                      value={subCode}
                      onChange={(e) => setSubCode(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[var(--text-secondary)]">Category</label>
                    <Select
                      value={subType}
                      onChange={(e) => setSubType(e.target.value as SubjectType)}
                    >
                      {SUBJECT_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.value === 'OTHER' ? 'Other (Non-attendance)' : t.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[var(--text-secondary)]">
                      {subType === 'OTHER' ? 'Color' : 'Custom % & Color'}
                    </label>
                    <div className="flex items-center gap-2">
                      {subType !== 'OTHER' && (
                        <Input
                          type="number"
                          placeholder={`${minAttendance}%`}
                          value={subCustomThreshold}
                          onChange={(e) => setSubCustomThreshold(e.target.value)}
                        />
                      )}
                      <input
                        type="color"
                        value={subColor}
                        onChange={(e) => setSubColor(e.target.value)}
                        className="h-10 w-12 shrink-0 rounded-xl border border-[var(--border-subtle)] bg-transparent p-1 cursor-pointer"
                      />
                      <Button onClick={handleAddSubject} size="sm" className="shrink-0">
                        <Plus className="h-4 w-4" />
                        Add
                      </Button>
                    </div>
                  </div>
                </div>

                {subjects.length > 0 && (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {subjects.map((sub, idx) => (
                      <div
                        key={`${sub.code}-${idx}`}
                        className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-3 w-3 rounded-full shrink-0"
                            style={{ backgroundColor: sub.color }}
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-medium truncate">
                              {sub.name}
                            </div>
                            <div className="text-xs text-[var(--text-secondary)]">
                              {sub.type === 'OTHER'
                                ? 'Non-attendance'
                                : `${sub.code} • ${sub.minAttendancePercent ?? minAttendance}% min`}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSubjects((prev) => prev.filter((_, i) => i !== idx));
                            setSlots((prev) =>
                              prev.filter((sl) => sl.tempSubjectIndex !== idx)
                            );
                          }}
                          className="p-1 text-[var(--text-secondary)] hover:text-rose-500 cursor-pointer"
                          aria-label="Remove subject"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </>
          )}

          {step === 3 && (
            <>
              <CardHeader>
                <CardTitle>Step 3: Weekly Timetable</CardTitle>
                <CardDescription>
                  Add your weekly classes. You can always tweak this later.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4">
                  <div className="space-y-1">
                    <label className="text-xs text-[var(--text-secondary)]">Day</label>
                    <Select
                      value={slotWeekday}
                      onChange={(e) => setSlotWeekday(Number(e.target.value) as Weekday)}
                    >
                      {WEEKDAYS.map((d) => (
                        <option key={d.value} value={d.value}>
                          {d.label}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[var(--text-secondary)]">Subject / Activity</label>
                    <Select
                      value={slotSubjectIdx}
                      onChange={(e) => {
                        const idx = Number(e.target.value);
                        setSlotSubjectIdx(idx);
                        if (subjects[idx]) setSlotType(subjects[idx].type);
                      }}
                    >
                      {subjects.map((s, idx) => (
                        <option key={`${s.code}-${idx}`} value={idx}>
                          {s.name} ({s.type === 'OTHER' ? 'Non-attendance' : s.code})
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[var(--text-secondary)]">Start</label>
                    <Input
                      type="time"
                      value={slotStart}
                      onChange={(e) => setSlotStart(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[var(--text-secondary)]">End</label>
                    <Input
                      type="time"
                      value={slotEnd}
                      onChange={(e) => setSlotEnd(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[var(--text-secondary)]">Batch / Room (Optional)</label>
                    <Input
                      placeholder="e.g. B1, Room 304"
                      value={slotRoom}
                      onChange={(e) => setSlotRoom(e.target.value)}
                    />
                  </div>
                  <div className="flex items-end">
                    <Button onClick={handleAddSlot} className="w-full">
                      <Plus className="h-4 w-4" />
                      Add to Timetable
                    </Button>
                  </div>
                </div>

                {slots.length > 0 && (
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {slots.map((sl, i) => {
                      const sub = subjects[sl.tempSubjectIndex];
                      const day = WEEKDAYS.find((d) => d.value === sl.weekday);
                      return (
                        <div
                          key={i}
                          className="flex items-center justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs"
                        >
                          <div>
                            <span className="font-semibold">{day?.short}:</span>{' '}
                            <span>{sub?.name}</span>{' '}
                            <span className="text-[var(--text-secondary)]">
                              ({formatTimeDisplay(sl.startTime)} –{' '}
                              {formatTimeDisplay(sl.endTime)})
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setSlots((prev) => prev.filter((_, idx) => idx !== i))
                            }
                            className="p-1 text-[var(--text-secondary)] hover:text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </>
          )}

          {step === 4 && (
            <>
              <CardHeader>
                <CardTitle>Step 4: Review & Generate</CardTitle>
                <CardDescription>
                  Everything looks set! Confirming will build your full semester schedule.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-[var(--text-secondary)]">Semester</div>
                    <div className="text-sm font-semibold">{semesterName}</div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      {startDate} to {endDate} • Target {minAttendance}%
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                </div>

                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[var(--text-secondary)]">
                      Subjects & Activities ({subjects.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {subjects.map((s, i) => (
                      <Badge key={i} variant="default">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: s.color }}
                        />
                        {s.name}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Weekly Timetable
                    </div>
                    <div className="text-sm font-semibold">
                      {slots.length} weekly slot(s) configured
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Edit
                  </button>
                </div>
              </CardContent>
            </>
          )}

          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-5 sm:px-6 py-4">
            <Button
              variant="ghost"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              disabled={step === 1 || submitting}
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>

            {step < 4 ? (
              <Button onClick={handleNext}>
                Continue
                <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={handleConfirmGenerate} disabled={submitting}>
                <CheckCircle2 className="h-4 w-4" />
                {submitting ? 'Setting up...' : 'Generate My Semester'}
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
