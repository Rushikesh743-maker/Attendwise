import type {
  Holiday,
  LectureSession,
  Semester,
  TimetableException,
  TimetableSlot,
} from '@/types';
import {
  eachDayInRange,
  getApprovedHolidayForDate,
  getWeekdayFromDateStr,
} from './dateUtils';

export interface GenerateLecturesOptions {
  /**
   * Only regenerate/reconcile sessions on or after this YYYY-MM-DD date.
   * Sessions strictly before `fromDate` are left untouched.
   */
  fromDate?: string;
}

export interface LectureGenerationPlan {
  sessionsToAdd: LectureSession[];
  sessionIdsToDelete: string[];
  totalExpectedAfterSync: number;
}

function makeSlotKey(
  date: string,
  subjectId: string,
  startTime: string,
  endTime: string,
  batch?: string
): string {
  return `${date}|${subjectId}|${startTime}|${endTime}|${batch ?? ''}`;
}

/**
 * Deterministic lecture generation engine.
 * - Iterates every date in [semester.startDate, semester.endDate].
 * - Respects semester.workingDays, approved holidays, and timetable exceptions.
 * - Preserves all non-PENDING (PRESENT, ABSENT, CANCELLED) and non-TIMETABLE sessions.
 * - Prevents duplicate session generation.
 */
export function planSemesterLectureGeneration(
  semester: Semester,
  timetableSlots: TimetableSlot[],
  holidays: Holiday[],
  exceptions: TimetableException[],
  existingSessions: LectureSession[],
  options: GenerateLecturesOptions = {}
): LectureGenerationPlan {
  const fromDate = options.fromDate;
  const nowIso = new Date().toISOString();

  const semesterDates = eachDayInRange(semester.startDate, semester.endDate);
  const workingDaySet = new Set(semester.workingDays);

  // Separate existing sessions into preserved vs. replaceable pending timetable sessions
  const preservedSessions: LectureSession[] = [];
  const replaceablePendingSessions: LectureSession[] = [];

  for (const session of existingSessions) {
    if (session.semesterId !== semester.id) continue;

    const isBeforeCutoff = fromDate ? session.date < fromDate : false;
    const isHistoricalOrManual =
      session.status !== 'PENDING' || session.generationSource !== 'TIMETABLE';

    if (isBeforeCutoff || isHistoricalOrManual) {
      preservedSessions.push(session);
    } else {
      replaceablePendingSessions.push(session);
    }
  }

  // Index preserved sessions to prevent duplicates
  const preservedBySlotAndDate = new Set<string>();
  const preservedBySignature = new Set<string>();

  for (const s of preservedSessions) {
    if (s.timetableSlotId) {
      preservedBySlotAndDate.add(`${s.date}|${s.timetableSlotId}`);
    }
    preservedBySignature.add(
      makeSlotKey(s.date, s.subjectId, s.startTime, s.endTime, s.batch)
    );
  }

  // Index replaceable pending sessions by slot+date so we can reuse their IDs if still valid
  const existingPendingBySlotAndDate = new Map<string, LectureSession>();
  for (const s of replaceablePendingSessions) {
    if (s.timetableSlotId) {
      existingPendingBySlotAndDate.set(`${s.date}|${s.timetableSlotId}`, s);
    }
  }

  const keptPendingIds = new Set<string>();
  const sessionsToAdd: LectureSession[] = [];
  const generatedSignatures = new Set<string>();

  for (const date of semesterDates) {
    if (fromDate && date < fromDate) {
      continue;
    }

    const dayExceptions = exceptions.filter(
      (ex) => ex.semesterId === semester.id && ex.date === date
    );
    const hasCancelDay = dayExceptions.some((ex) => ex.type === 'CANCEL_DAY');
    const approvedHoliday = getApprovedHolidayForDate(date, holidays);

    // 1. Regular timetable slots (only if working day, not holiday, and not CANCEL_DAY)
    const weekday = getWeekdayFromDateStr(date);
    if (workingDaySet.has(weekday) && !approvedHoliday && !hasCancelDay) {
      const cancelledSlotIds = new Set(
        dayExceptions
          .filter((ex) => ex.type === 'CANCEL_SLOT' && ex.timetableSlotId)
          .map((ex) => ex.timetableSlotId as string)
      );

      const daySlots = timetableSlots.filter(
        (slot) =>
          slot.semesterId === semester.id &&
          slot.weekday === weekday &&
          !cancelledSlotIds.has(slot.id)
      );

      for (const slot of daySlots) {
        const slotDateKey = `${date}|${slot.id}`;
        const sig = makeSlotKey(
          date,
          slot.subjectId,
          slot.startTime,
          slot.endTime,
          slot.batch
        );

        // Skip if a historical/manual session already covers this slot
        if (preservedBySlotAndDate.has(slotDateKey) || preservedBySignature.has(sig)) {
          continue;
        }

        // Skip if already generated in this pass
        if (generatedSignatures.has(sig)) {
          continue;
        }

        // Check if an identical pending session already exists; if so, keep it!
        const existingPending = existingPendingBySlotAndDate.get(slotDateKey);
        if (
          existingPending &&
          existingPending.subjectId === slot.subjectId &&
          existingPending.startTime === slot.startTime &&
          existingPending.endTime === slot.endTime &&
          existingPending.lectureType === slot.lectureType &&
          (existingPending.batch ?? '') === (slot.batch ?? '') &&
          (existingPending.room ?? '') === (slot.room ?? '')
        ) {
          keptPendingIds.add(existingPending.id);
          generatedSignatures.add(sig);
          continue;
        }

        generatedSignatures.add(sig);
        sessionsToAdd.push({
          id: crypto.randomUUID(),
          semesterId: semester.id,
          subjectId: slot.subjectId,
          timetableSlotId: slot.id,
          date,
          startTime: slot.startTime,
          endTime: slot.endTime,
          lectureType: slot.lectureType,
          batch: slot.batch,
          room: slot.room,
          status: 'PENDING',
          generationSource: 'TIMETABLE',
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }
    }

    // 2. Extra / Rescheduled lectures from exceptions (can even happen on Sunday/holidays if explicitly added)
    const extraExceptions = dayExceptions.filter(
      (ex) =>
        (ex.type === 'EXTRA_LECTURE' || ex.type === 'RESCHEDULE') &&
        ex.subjectId &&
        ex.startTime &&
        ex.endTime
    );

    for (const ex of extraExceptions) {
      const sig = makeSlotKey(
        date,
        ex.subjectId!,
        ex.startTime!,
        ex.endTime!,
        ex.batch
      );
      if (preservedBySignature.has(sig) || generatedSignatures.has(sig)) {
        continue;
      }
      generatedSignatures.add(sig);
      sessionsToAdd.push({
        id: crypto.randomUUID(),
        semesterId: semester.id,
        subjectId: ex.subjectId!,
        date,
        startTime: ex.startTime!,
        endTime: ex.endTime!,
        lectureType: ex.lectureType ?? 'THEORY',
        batch: ex.batch,
        room: ex.room,
        status: 'PENDING',
        generationSource:
          ex.type === 'RESCHEDULE'
            ? 'RESCHEDULED'
            : weekday === 0
              ? 'SUNDAY_SPECIAL'
              : 'EXTRA',
        notes: ex.reason,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  // Delete any replaceable pending sessions that were NOT kept
  const sessionIdsToDelete = replaceablePendingSessions
    .filter((s) => !keptPendingIds.has(s.id))
    .map((s) => s.id);

  return {
    sessionsToAdd,
    sessionIdsToDelete,
    totalExpectedAfterSync:
      preservedSessions.length + keptPendingIds.size + sessionsToAdd.length,
  };
}
