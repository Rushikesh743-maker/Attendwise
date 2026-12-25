import { describe, expect, it } from 'vitest';
import { evaluateShouldIGoToday } from '@/services/decisionEngine';
import type { LectureSession, Semester, Subject, TimetableSlot } from '@/types';

const semester: Semester = {
  id: 'sem-1',
  name: 'Sem 4',
  startDate: '2026-01-01',
  endDate: '2026-05-01',
  minAttendancePercent: 75,
  workingDays: [1, 2, 3, 4, 5],
  dailyStartTime: '09:00',
  dailyEndTime: '17:00',
  isActive: true,
  isArchived: false,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const sub1: Subject = {
  id: 'sub-1',
  semesterId: 'sem-1',
  name: 'Operating Systems',
  code: 'CS301',
  type: 'THEORY',
  minAttendancePercent: null,
  color: '#10b981',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const sub2: Subject = {
  id: 'sub-2',
  semesterId: 'sem-1',
  name: 'DBMS',
  code: 'CS302',
  type: 'THEORY',
  minAttendancePercent: null,
  color: '#3b82f6',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const slot: TimetableSlot = {
  id: 'slot-1',
  semesterId: 'sem-1',
  subjectId: 'sub-1',
  weekday: 1,
  startTime: '09:00',
  endTime: '10:00',
  lectureType: 'THEORY',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

function makeSess(
  id: string,
  subjectId: string,
  date: string,
  status: LectureSession['status']
): LectureSession {
  return {
    id,
    semesterId: 'sem-1',
    subjectId,
    date,
    startTime: '09:00',
    endTime: '10:00',
    lectureType: 'THEORY',
    status,
    generationSource: 'TIMETABLE',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };
}

describe('decisionEngine', () => {
  it('returns NO_LECTURES_SCHEDULED when today has no active sessions', () => {
    const report = evaluateShouldIGoToday({
      targetDate: '2026-02-02',
      semester,
      subjects: [sub1],
      sessions: [],
      timetableSlots: [slot],
      holidays: [],
      safetyMarginPercent: 2,
    });
    expect(report.outcome).toBe('NO_LECTURES_SCHEDULED');
  });

  it('returns ATTEND_TODAY even if overall attendance is > 75% when one subject drops below 75%', () => {
    const sessions: LectureSession[] = [
      // sub-1: 9/10 = 90%
      ...Array.from({ length: 9 }, (_, i) => makeSess(`s1-${i}`, 'sub-1', '2026-01-10', 'PRESENT')),
      makeSess('s1-9', 'sub-1', '2026-01-11', 'ABSENT'),
      // sub-2: 3/4 = 75% (missing today drops it to 3/5 = 60%!)
      makeSess('s2-0', 'sub-2', '2026-01-10', 'PRESENT'),
      makeSess('s2-1', 'sub-2', '2026-01-11', 'PRESENT'),
      makeSess('s2-2', 'sub-2', '2026-01-12', 'PRESENT'),
      makeSess('s2-3', 'sub-2', '2026-01-13', 'ABSENT'),
      // Today's lecture for sub-2
      makeSess('today-s2', 'sub-2', '2026-02-02', 'PENDING'),
      // Future lecture
      makeSess('future-s2', 'sub-2', '2026-02-09', 'PENDING'),
    ];

    const report = evaluateShouldIGoToday({
      targetDate: '2026-02-02',
      semester,
      subjects: [sub1, sub2],
      sessions,
      timetableSlots: [slot],
      holidays: [],
      safetyMarginPercent: 2,
    });

    expect(report.currentOverallPercentage!).toBeGreaterThan(75);
    expect(report.outcome).toBe('ATTEND_TODAY');
    expect(report.subjectImpacts[0].isRiskIfMissed).toBe(true);
  });

  it('returns ATTENDANCE_AT_RISK when missing pushes subject into safety margin', () => {
    const sessions: LectureSession[] = [
      // sub-1: 19/24 = 79.17%, missing today -> 19/25 = 76.0% (within 2% safety margin of 75%)
      ...Array.from({ length: 19 }, (_, i) => makeSess(`p-${i}`, 'sub-1', '2026-01-10', 'PRESENT')),
      ...Array.from({ length: 5 }, (_, i) => makeSess(`a-${i}`, 'sub-1', '2026-01-11', 'ABSENT')),
      makeSess('today-1', 'sub-1', '2026-02-02', 'PENDING'),
      makeSess('future-1', 'sub-1', '2026-02-09', 'PENDING'),
    ];

    const report = evaluateShouldIGoToday({
      targetDate: '2026-02-02',
      semester,
      subjects: [sub1],
      sessions,
      timetableSlots: [slot],
      holidays: [],
      safetyMarginPercent: 2,
    });

    expect(report.outcome).toBe('ATTENDANCE_AT_RISK');
  });

  it('returns ATTENDANCE_SAFE_TO_MISS when all subjects stay above threshold + safety margin', () => {
    const sessions: LectureSession[] = [
      // sub-1: 19/20 = 95%, missing today -> 19/21 = 90.47% (well above 77%)
      ...Array.from({ length: 19 }, (_, i) => makeSess(`p-${i}`, 'sub-1', '2026-01-10', 'PRESENT')),
      makeSess('a-0', 'sub-1', '2026-01-11', 'ABSENT'),
      makeSess('today-1', 'sub-1', '2026-02-02', 'PENDING'),
      makeSess('future-1', 'sub-1', '2026-02-09', 'PENDING'),
    ];

    const report = evaluateShouldIGoToday({
      targetDate: '2026-02-02',
      semester,
      subjects: [sub1],
      sessions,
      timetableSlots: [slot],
      holidays: [],
      safetyMarginPercent: 2,
    });

    expect(report.outcome).toBe('ATTENDANCE_SAFE_TO_MISS');
  });
});
