import { describe, expect, it } from 'vitest';
import { calculateSubjectRecoveryPlan } from '@/services/recoveryPlanner';
import type { Holiday, LectureSession, Semester, Subject } from '@/types';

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

const mathSub: Subject = {
  id: 'sub-math',
  semesterId: 'sem-1',
  name: 'Mathematics',
  code: 'MA201',
  type: 'THEORY',
  minAttendancePercent: null,
  color: '#10b981',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

function makeSess(
  id: string,
  date: string,
  status: LectureSession['status']
): LectureSession {
  return {
    id,
    semesterId: 'sem-1',
    subjectId: 'sub-math',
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

describe('recoveryPlanner', () => {
  it('handles zero conducted attendance cleanly', () => {
    const plan = calculateSubjectRecoveryPlan({
      subject: mathSub,
      semester,
      sessions: [makeSess('u-1', '2026-02-02', 'PENDING')],
    });
    expect(plan.status).toBe('NO_DATA');
    expect(plan.currentPercentage).toBeNull();
    expect(plan.requiredConsecutiveLectures).toBe(0);
  });

  it('returns ON_TRACK when target is already achieved', () => {
    const sessions = [
      makeSess('1', '2026-01-10', 'PRESENT'),
      makeSess('2', '2026-01-11', 'PRESENT'),
      makeSess('3', '2026-01-12', 'PRESENT'),
      makeSess('4', '2026-01-13', 'ABSENT'),
    ];
    const plan = calculateSubjectRecoveryPlan({
      subject: mathSub,
      semester,
      sessions,
    });
    expect(plan.status).toBe('ON_TRACK');
    expect(plan.requiredConsecutiveLectures).toBe(0);
    expect(plan.estimatedRecoveryDate).toBeNull();
  });

  it('estimates exact recovery date and recalculates when a holiday excludes an upcoming lecture', () => {
    // 2/4 = 50%, target 75% -> needs 4 consecutive lectures: (2+4)/(4+4) = 75%
    const sessions = [
      makeSess('p1', '2026-01-10', 'PRESENT'),
      makeSess('p2', '2026-01-11', 'PRESENT'),
      makeSess('a1', '2026-01-12', 'ABSENT'),
      makeSess('a2', '2026-01-13', 'ABSENT'),
      makeSess('u1', '2026-02-02', 'PENDING'),
      makeSess('u2', '2026-02-03', 'PENDING'),
      makeSess('u3', '2026-02-04', 'PENDING'),
      makeSess('u4', '2026-02-05', 'PENDING'),
      makeSess('u5', '2026-02-06', 'PENDING'),
    ];

    const planBeforeHoliday = calculateSubjectRecoveryPlan({
      subject: mathSub,
      semester,
      sessions,
    });
    expect(planBeforeHoliday.status).toBe('RECOVERABLE');
    expect(planBeforeHoliday.requiredConsecutiveLectures).toBe(4);
    expect(planBeforeHoliday.estimatedRecoveryDate).toBe('2026-02-05');

    // Mark 2026-02-03 as an approved holiday -> recovery date shifts to 2026-02-06
    const holiday: Holiday = {
      id: 'h-1',
      semesterId: 'sem-1',
      title: 'College Closed',
      startDate: '2026-02-03',
      endDate: '2026-02-03',
      category: 'COLLEGE_CLOSED',
      source: 'MANUAL',
      verificationStatus: 'APPROVED',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    const planAfterHoliday = calculateSubjectRecoveryPlan({
      subject: mathSub,
      semester,
      sessions,
      holidays: [holiday],
    });
    expect(planAfterHoliday.upcomingLecturesCount).toBe(4);
    expect(planAfterHoliday.estimatedRecoveryDate).toBe('2026-02-06');
  });

  it('computes recovery projections after simulated misses without mutating sessions', () => {
    // 3/5 = 60%, target 75% -> needs 3 consecutive lectures (6/8 = 75%)
    // If student misses 1 more lecture -> 3/6 = 50% -> needs 6 consecutive lectures (9/12 = 75%)
    const sessions = [
      makeSess('p1', '2026-01-10', 'PRESENT'),
      makeSess('p2', '2026-01-11', 'PRESENT'),
      makeSess('p3', '2026-01-12', 'PRESENT'),
      makeSess('a1', '2026-01-13', 'ABSENT'),
      makeSess('a2', '2026-01-14', 'ABSENT'),
      ...Array.from({ length: 8 }, (_, i) =>
        makeSess(`u-${i}`, `2026-02-0${i + 1}`, 'PENDING')
      ),
    ];

    const plan = calculateSubjectRecoveryPlan({
      subject: mathSub,
      semester,
      sessions,
      simulatedMisses: 1,
    });

    expect(plan.requiredConsecutiveLectures).toBe(3);
    expect(plan.simulation.requiredConsecutiveLectures).toBe(6);
    expect(plan.simulation.estimatedRecoveryDate).toBe('2026-02-07');
    expect(sessions.find((s) => s.id === 'u-0')?.status).toBe('PENDING');
  });
});
