import { describe, expect, it } from 'vitest';
import { simulateBunkPlan } from '@/services/bunkSimulator';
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
  name: 'Java Programming',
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
  minAttendancePercent: 80, // Subject-specific 80% threshold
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

describe('bunkSimulator', () => {
  it('returns GREEN when projected attendance stays comfortably above threshold', () => {
    const sessions: LectureSession[] = [
      ...Array.from({ length: 18 }, (_, i) =>
        makeSess(`p-${i}`, 'sub-1', '2026-01-10', 'PRESENT')
      ),
      makeSess('a-0', 'sub-1', '2026-01-11', 'ABSENT'),
      makeSess('sim-1', 'sub-1', '2026-02-02', 'PENDING'),
      makeSess('future-1', 'sub-1', '2026-02-09', 'PENDING'),
    ];

    const result = simulateBunkPlan({
      semester,
      subjects: [sub1],
      sessions,
      timetableSlots: [slot],
      selectedSessionIds: ['sim-1', 'sim-1'], // includes duplicate ID to verify deduplication
    });

    expect(result.selectedLectureCount).toBe(1);
    expect(result.level).toBe('GREEN');
    expect(result.anySubjectBreaches).toBe(false);
    expect(result.projectedOverallPercentage).toBeCloseTo(90, 1); // 18 / 20
    // Permanent session must remain PENDING
    expect(sessions.find((s) => s.id === 'sim-1')?.status).toBe('PENDING');
  });

  it('ignores cancelled and already-absent lectures in simulation counts', () => {
    const sessions: LectureSession[] = [
      ...Array.from({ length: 9 }, (_, i) =>
        makeSess(`p-${i}`, 'sub-1', '2026-01-10', 'PRESENT')
      ),
      makeSess('already-abs', 'sub-1', '2026-02-02', 'ABSENT'),
      makeSess('cancelled', 'sub-1', '2026-02-02', 'CANCELLED'),
    ];

    const result = simulateBunkPlan({
      semester,
      subjects: [sub1],
      sessions,
      timetableSlots: [slot],
      selectedSessionIds: ['already-abs', 'cancelled'],
    });

    expect(result.selectedLectureCount).toBe(0);
    expect(result.hasNoLecturesImpact).toBe(true);
    expect(result.level).toBe('GREEN');
  });

  it('returns RED when a subject breaches its own custom threshold', () => {
    const sessions: LectureSession[] = [
      // sub-1: 9/10 = 90% (threshold 75%)
      ...Array.from({ length: 9 }, (_, i) =>
        makeSess(`s1-${i}`, 'sub-1', '2026-01-10', 'PRESENT')
      ),
      makeSess('s1-a', 'sub-1', '2026-01-11', 'ABSENT'),
      // sub-2: 4/5 = 80% (custom threshold 80% -> missing 1 drops to 4/6 = 66.7%)
      ...Array.from({ length: 4 }, (_, i) =>
        makeSess(`s2-${i}`, 'sub-2', '2026-01-10', 'PRESENT')
      ),
      makeSess('s2-a', 'sub-2', '2026-01-11', 'ABSENT'),
      makeSess('sim-s2', 'sub-2', '2026-02-02', 'PENDING'),
    ];

    const result = simulateBunkPlan({
      semester,
      subjects: [sub1, sub2],
      sessions,
      timetableSlots: [slot],
      selectedSessionIds: ['sim-s2'],
    });

    expect(result.level).toBe('RED');
    expect(result.anySubjectBreaches).toBe(true);
    expect(result.breachedSubjects.map((b) => b.subjectCode)).toEqual(['CS302']);
  });

  it('excludes OTHER-category events from bunk simulations', () => {
    const otherSub: Subject = {
      id: 'sub-other',
      semesterId: 'sem-1',
      name: 'Club Activity',
      code: 'CLUB',
      type: 'OTHER',
      minAttendancePercent: null,
      color: '#64748b',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    const sessions: LectureSession[] = [
      makeSess('p-1', 'sub-1', '2026-01-10', 'PRESENT'),
      makeSess('other-1', 'sub-other', '2026-02-02', 'PENDING'),
    ];

    const result = simulateBunkPlan({
      semester,
      subjects: [sub1, otherSub],
      sessions,
      timetableSlots: [slot],
      selectedSessionIds: ['other-1'],
    });

    expect(result.selectedLectureCount).toBe(0);
    expect(result.hasNoLecturesImpact).toBe(true);
    expect(result.subjectResults.map((r) => r.subjectId)).toEqual(['sub-1']);
  });
});
