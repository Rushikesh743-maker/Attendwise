import { describe, expect, it } from 'vitest';
import { planSemesterLectureGeneration } from '@/utils/lectureGenerator';
import type {
  Holiday,
  LectureSession,
  Semester,
  TimetableException,
  TimetableSlot,
} from '@/types';

const baseSemester: Semester = {
  id: 'sem-1',
  name: 'Sem 4',
  startDate: '2026-02-02', // Monday
  endDate: '2026-02-08', // Sunday
  minAttendancePercent: 75,
  workingDays: [1, 2, 3, 4, 5], // Mon-Fri
  dailyStartTime: '09:00',
  dailyEndTime: '17:00',
  isActive: true,
  isArchived: false,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const mondaySlot: TimetableSlot = {
  id: 'slot-mon',
  semesterId: 'sem-1',
  subjectId: 'sub-1',
  weekday: 1, // Monday
  startTime: '09:00',
  endTime: '10:00',
  lectureType: 'THEORY',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const wednesdaySlot: TimetableSlot = {
  id: 'slot-wed',
  semesterId: 'sem-1',
  subjectId: 'sub-1',
  weekday: 3, // Wednesday
  startTime: '10:00',
  endTime: '11:00',
  lectureType: 'THEORY',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

const saturdaySlot: TimetableSlot = {
  id: 'slot-sat',
  semesterId: 'sem-1',
  subjectId: 'sub-1',
  weekday: 6, // Saturday
  startTime: '11:00',
  endTime: '12:00',
  lectureType: 'PRACTICAL',
  batch: 'B1',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

describe('lectureGenerator', () => {
  it('generates lectures only on working days within semester boundaries', () => {
    const plan = planSemesterLectureGeneration(
      baseSemester,
      [mondaySlot, wednesdaySlot, saturdaySlot],
      [],
      [],
      []
    );
    // Saturday is not in workingDays [1..5], so only Mon (2026-02-02) and Wed (2026-02-04) generate
    expect(plan.sessionsToAdd).toHaveLength(2);
    expect(plan.sessionsToAdd.map((s) => s.date)).toEqual([
      '2026-02-02',
      '2026-02-04',
    ]);
  });

  it('excludes approved holidays but ignores pending review holidays', () => {
    const holidays: Holiday[] = [
      {
        id: 'h-1',
        semesterId: 'sem-1',
        title: 'Approved Holiday',
        startDate: '2026-02-02',
        endDate: '2026-02-02',
        category: 'COLLEGE_SPECIFIC',
        source: 'MANUAL',
        verificationStatus: 'APPROVED',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 'h-2',
        semesterId: 'sem-1',
        title: 'Unapproved Holiday',
        startDate: '2026-02-04',
        endDate: '2026-02-04',
        category: 'SPPU_OFFICIAL',
        source: 'SPPU_CALENDAR_DATASET',
        verificationStatus: 'PENDING_REVIEW',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ];

    const plan = planSemesterLectureGeneration(
      baseSemester,
      [mondaySlot, wednesdaySlot],
      holidays,
      [],
      []
    );

    expect(plan.sessionsToAdd).toHaveLength(1);
    expect(plan.sessionsToAdd[0].date).toBe('2026-02-04');
  });

  it('prevents duplicate sessions and preserves historical attendance on re-sync', () => {
    const existing: LectureSession[] = [
      {
        id: 'existing-mon',
        semesterId: 'sem-1',
        subjectId: 'sub-1',
        timetableSlotId: 'slot-mon',
        date: '2026-02-02',
        startTime: '09:00',
        endTime: '10:00',
        lectureType: 'THEORY',
        status: 'PRESENT',
        generationSource: 'TIMETABLE',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 'existing-wed',
        semesterId: 'sem-1',
        subjectId: 'sub-1',
        timetableSlotId: 'slot-wed',
        date: '2026-02-04',
        startTime: '10:00',
        endTime: '11:00',
        lectureType: 'THEORY',
        status: 'PENDING',
        generationSource: 'TIMETABLE',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ];

    const plan = planSemesterLectureGeneration(
      baseSemester,
      [mondaySlot, wednesdaySlot],
      [],
      [],
      existing
    );

    expect(plan.sessionsToAdd).toHaveLength(0);
    expect(plan.sessionIdsToDelete).toHaveLength(0);
    expect(plan.totalExpectedAfterSync).toBe(2);
  });

  it('handles CANCEL_SLOT and EXTRA_LECTURE on Sunday', () => {
    const exceptions: TimetableException[] = [
      {
        id: 'ex-1',
        semesterId: 'sem-1',
        date: '2026-02-02',
        type: 'CANCEL_SLOT',
        timetableSlotId: 'slot-mon',
        createdAt: '2026-01-01T00:00:00Z',
      },
      {
        id: 'ex-2',
        semesterId: 'sem-1',
        date: '2026-02-08', // Sunday
        type: 'EXTRA_LECTURE',
        subjectId: 'sub-1',
        startTime: '10:00',
        endTime: '12:00',
        lectureType: 'PRACTICAL',
        createdAt: '2026-01-01T00:00:00Z',
      },
    ];

    const plan = planSemesterLectureGeneration(
      baseSemester,
      [mondaySlot, wednesdaySlot],
      [],
      exceptions,
      []
    );

    expect(plan.sessionsToAdd).toHaveLength(2);
    expect(plan.sessionsToAdd.map((s) => `${s.date}:${s.generationSource}`)).toEqual([
      '2026-02-04:TIMETABLE',
      '2026-02-08:SUNDAY_SPECIAL',
    ]);
  });
});
