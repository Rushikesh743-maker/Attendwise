import { describe, expect, it } from 'vitest';
import {
  calculateAttendancePercentage,
  calculateMaxSafeConsecutiveAbsences,
  calculateOverallMetrics,
  calculateRequiredRecoveryLectures,
  calculateSubjectMetrics,
} from '@/utils/attendanceCalculations';
import type { LectureSession, Subject } from '@/types';

function makeSubject(overrides: Partial<Subject> = {}): Subject {
  return {
    id: 'sub-1',
    semesterId: 'sem-1',
    name: 'Data Structures',
    code: 'CS201',
    type: 'THEORY',
    minAttendancePercent: null,
    color: '#10b981',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function makeSession(
  id: string,
  status: LectureSession['status'],
  subjectId = 'sub-1'
): LectureSession {
  return {
    id,
    semesterId: 'sem-1',
    subjectId,
    date: '2026-02-02',
    startTime: '09:00',
    endTime: '10:00',
    lectureType: 'THEORY',
    status,
    generationSource: 'TIMETABLE',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };
}

describe('attendanceCalculations', () => {
  it('handles zero denominator safely without NaN or Infinity', () => {
    expect(calculateAttendancePercentage(0, 0)).toBeNull();
    expect(calculateAttendancePercentage(5, 0)).toBeNull();
  });

  it('computes exact unrounded attendance percentage', () => {
    const pct = calculateAttendancePercentage(2, 3);
    expect(pct).not.toBeNull();
    expect(pct!).toBeCloseTo(66.666666, 4);
  });

  it('computes maximum safe consecutive absences accurately', () => {
    // 15/16 = 93.75%; can miss 4 -> 15/20 = 75%; missing 5 -> 15/21 = 71.42%
    expect(calculateMaxSafeConsecutiveAbsences(15, 16, 75)).toBe(4);
    // Exactly at 75% (3/4): 0 safe absences
    expect(calculateMaxSafeConsecutiveAbsences(3, 4, 75)).toBe(0);
    // Below 75% (2/4): 0 safe absences
    expect(calculateMaxSafeConsecutiveAbsences(2, 4, 75)).toBe(0);
    // 0 conducted: 0 safe absences
    expect(calculateMaxSafeConsecutiveAbsences(0, 0, 75)).toBe(0);
  });

  it('computes required recovery lectures accurately', () => {
    // 2/4 = 50%, target 75%: need 4 -> 6/8 = 75%
    expect(calculateRequiredRecoveryLectures(2, 4, 75)).toBe(4);
    // Already above target: 0
    expect(calculateRequiredRecoveryLectures(8, 10, 75)).toBe(0);
    // 100% target with prior absence: impossible (-1)
    expect(calculateRequiredRecoveryLectures(9, 10, 100)).toBe(-1);
  });

  it('excludes cancelled and pending lectures from denominator and respects subject thresholds', () => {
    const subject = makeSubject({ minAttendancePercent: 80 });
    const sessions: LectureSession[] = [
      makeSession('1', 'PRESENT'),
      makeSession('2', 'PRESENT'),
      makeSession('3', 'PRESENT'),
      makeSession('4', 'ABSENT'),
      makeSession('5', 'CANCELLED'),
      makeSession('6', 'PENDING'),
    ];

    const metrics = calculateSubjectMetrics(subject, sessions, 75, 2);
    expect(metrics.totalScheduled).toBe(6);
    expect(metrics.totalConducted).toBe(4);
    expect(metrics.totalAttended).toBe(3);
    expect(metrics.totalAbsent).toBe(1);
    expect(metrics.totalCancelled).toBe(1);
    expect(metrics.totalPending).toBe(1);
    expect(metrics.requiredPercentage).toBe(80);
    expect(metrics.currentPercentage).toBe(75);
    // 75% < 80% subject-specific threshold -> AT_RISK
    expect(metrics.status).toBe('AT_RISK');
    expect(metrics.requiredRecoveryLectures).toBe(1); // (3+1)/(4+1) = 80%
  });

  it('calculates overall attendance across multiple subjects', () => {
    const sub1 = makeSubject({ id: 'sub-1', code: 'CS201' });
    const sub2 = makeSubject({ id: 'sub-2', code: 'CS202' });
    const sessions: LectureSession[] = [
      makeSession('1', 'PRESENT', 'sub-1'),
      makeSession('2', 'PRESENT', 'sub-1'),
      makeSession('3', 'ABSENT', 'sub-2'),
      makeSession('4', 'PRESENT', 'sub-2'),
      makeSession('5', 'CANCELLED', 'sub-2'),
    ];

    const overall = calculateOverallMetrics([sub1, sub2], sessions, 75, 2);
    expect(overall.totalConducted).toBe(4);
    expect(overall.totalAttended).toBe(3);
    expect(overall.currentPercentage).toBe(75);
    expect(overall.subjectsAtRisk).toBe(1); // sub-2 is at 50%
  });

  it('strictly excludes OTHER-category subjects from subject and overall attendance calculations', () => {
    const academic = makeSubject({ id: 'sub-1', code: 'CS201', type: 'THEORY' });
    const library = makeSubject({
      id: 'sub-other',
      name: 'Library Study',
      code: 'LIB',
      type: 'OTHER',
    });

    const sessions: LectureSession[] = [
      makeSession('1', 'PRESENT', 'sub-1'),
      makeSession('2', 'ABSENT', 'sub-1'),
      makeSession('3', 'ABSENT', 'sub-other'),
      makeSession('4', 'ABSENT', 'sub-other'),
    ];

    const otherMetrics = calculateSubjectMetrics(library, sessions, 75, 2);
    expect(otherMetrics.currentPercentage).toBeNull();
    expect(otherMetrics.totalConducted).toBe(0);
    expect(otherMetrics.status).toBe('NO_DATA');

    const overall = calculateOverallMetrics([academic, library], sessions, 75, 2);
    expect(overall.totalConducted).toBe(2);
    expect(overall.totalAttended).toBe(1);
    expect(overall.currentPercentage).toBe(50);
  });

  it('excludes sessions on approved holidays and restores them when holiday is removed', () => {
    const subject = makeSubject({ id: 'sub-1', code: 'CS201' });
    const sessions: LectureSession[] = [
      { ...makeSession('1', 'PRESENT', 'sub-1'), date: '2026-02-02' },
      { ...makeSession('2', 'ABSENT', 'sub-1'), date: '2026-02-03' },
    ];
    const holiday = {
      id: 'h-1',
      semesterId: 'sem-1',
      title: 'College Closed',
      startDate: '2026-02-03',
      endDate: '2026-02-03',
      category: 'COLLEGE_CLOSED' as const,
      source: 'MANUAL',
      verificationStatus: 'APPROVED' as const,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    const withHoliday = calculateSubjectMetrics(subject, sessions, 75, 2, [holiday]);
    expect(withHoliday.totalConducted).toBe(1);
    expect(withHoliday.currentPercentage).toBe(100);

    // Removing the holiday restores the original ABSENT record
    const withoutHoliday = calculateSubjectMetrics(subject, sessions, 75, 2, []);
    expect(withoutHoliday.totalConducted).toBe(2);
    expect(withoutHoliday.currentPercentage).toBe(50);
  });
});
