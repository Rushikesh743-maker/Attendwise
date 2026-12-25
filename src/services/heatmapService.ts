import type { Holiday, LectureSession, Semester, Subject } from '@/types';
import { isAcademicSubject } from '@/utils/attendanceCalculations';
import {
  eachDayInRange,
  getApprovedHolidayForDate,
  getWeekdayFromDateStr,
} from '@/utils/dateUtils';

export type HeatmapDayState =
  | 'COMPLETE'
  | 'PARTIAL'
  | 'MISSED'
  | 'HOLIDAY'
  | 'FUTURE'
  | 'PENDING_PAST'
  | 'NO_CLASSES';

export interface HeatmapDayDetail {
  date: string;
  weekday: number;
  state: HeatmapDayState;
  holiday?: Holiday;
  scheduledAcademicCount: number;
  presentCount: number;
  absentCount: number;
  cancelledCount: number;
  pendingCount: number;
  excludedHolidaySessionsCount: number;
  sessions: LectureSession[];
  summary: string;
}

export interface SemesterHeatmapData {
  days: HeatmapDayDetail[];
  summary: {
    totalActiveLectureDays: number;
    completeDays: number;
    partialDays: number;
    missedDays: number;
    holidayDays: number;
  };
}

/**
 * Builds the semester-wide GitHub-style attendance heatmap from actual sessions,
 * excluding OTHER-category events and handling holidays distinctly.
 */
export function buildSemesterHeatmap(input: {
  semester: Semester;
  subjects: Subject[];
  sessions: LectureSession[];
  holidays: Holiday[];
  todayStr: string;
}): SemesterHeatmapData {
  const { semester, subjects, sessions, holidays, todayStr } = input;

  const academicIds = new Set(
    subjects.filter(isAcademicSubject).map((s) => s.id)
  );

  const sessionsByDate = new Map<string, LectureSession[]>();
  for (const s of sessions) {
    if (s.semesterId !== semester.id) continue;
    if (!academicIds.has(s.subjectId)) continue;
    const list = sessionsByDate.get(s.date) ?? [];
    list.push(s);
    sessionsByDate.set(s.date, list);
  }

  const allDates = eachDayInRange(semester.startDate, semester.endDate);
  const days: HeatmapDayDetail[] = [];

  let totalActiveLectureDays = 0;
  let completeDays = 0;
  let partialDays = 0;
  let missedDays = 0;
  let holidayDays = 0;

  for (const date of allDates) {
    const weekday = getWeekdayFromDateStr(date);
    const holiday = getApprovedHolidayForDate(date, holidays);
    const daySessions = (sessionsByDate.get(date) ?? []).sort((a, b) =>
      a.startTime.localeCompare(b.startTime)
    );

    if (holiday) {
      holidayDays += 1;
      days.push({
        date,
        weekday,
        state: 'HOLIDAY',
        holiday,
        scheduledAcademicCount: 0,
        presentCount: 0,
        absentCount: 0,
        cancelledCount: 0,
        pendingCount: 0,
        excludedHolidaySessionsCount: daySessions.length,
        sessions: daySessions,
        summary: `College holiday (${holiday.title}). ${daySessions.length} session(s) excluded.`,
      });
      continue;
    }

    let presentCount = 0;
    let absentCount = 0;
    let cancelledCount = 0;
    let pendingCount = 0;

    for (const s of daySessions) {
      if (s.status === 'PRESENT') presentCount += 1;
      else if (s.status === 'ABSENT') absentCount += 1;
      else if (s.status === 'CANCELLED') cancelledCount += 1;
      else if (s.status === 'PENDING') pendingCount += 1;
    }

    const scheduledAcademicCount = daySessions.length - cancelledCount;

    let state: HeatmapDayState = 'NO_CLASSES';
    let summary = 'No academic lectures scheduled.';

    if (scheduledAcademicCount === 0) {
      state = 'NO_CLASSES';
      summary =
        cancelledCount > 0
          ? `All ${cancelledCount} scheduled lecture(s) cancelled.`
          : 'No academic lectures scheduled.';
    } else {
      totalActiveLectureDays += 1;
      if (presentCount > 0 && absentCount === 0) {
        state = 'COMPLETE';
        completeDays += 1;
        summary = `Attended ${presentCount} of ${presentCount} conducted lecture(s).`;
      } else if (presentCount > 0 && absentCount > 0) {
        state = 'PARTIAL';
        partialDays += 1;
        summary = `Partial attendance: ${presentCount} present, ${absentCount} absent.`;
      } else if (presentCount === 0 && absentCount > 0) {
        state = 'MISSED';
        missedDays += 1;
        summary = `Missed all ${absentCount} conducted lecture(s).`;
      } else if (date > todayStr) {
        state = 'FUTURE';
        summary = `${pendingCount} upcoming lecture(s) scheduled.`;
      } else {
        state = 'PENDING_PAST';
        summary = `${pendingCount} lecture(s) still pending.`;
      }
    }

    days.push({
      date,
      weekday,
      state,
      scheduledAcademicCount,
      presentCount,
      absentCount,
      cancelledCount,
      pendingCount,
      excludedHolidaySessionsCount: 0,
      sessions: daySessions,
      summary,
    });
  }

  return {
    days,
    summary: {
      totalActiveLectureDays,
      completeDays,
      partialDays,
      missedDays,
      holidayDays,
    },
  };
}
