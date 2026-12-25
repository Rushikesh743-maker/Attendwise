import { describe, expect, it } from 'vitest';
import {
  analyzeAttendanceContext,
  getBunkVerdictCopy,
  getDashboardInsight,
  getStreakMessage,
} from '@/services/personalityEngine';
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

const sub1: Subject = {
  id: 'sub-1',
  semesterId: 'sem-1',
  name: 'DBMS',
  code: 'CS302',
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
    subjectId: 'sub-1',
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

describe('personalityEngine', () => {
  it('tracks consecutive attendance days without breaking across weekends or holidays', () => {
    const sessions: LectureSession[] = [
      makeSess('1', '2026-02-05', 'PRESENT'), // Thu
      makeSess('2', '2026-02-06', 'PRESENT'), // Fri
      // Sat & Sun have no classes; Mon Feb 9 is holiday
      makeSess('3', '2026-02-09', 'ABSENT'), // Excluded by holiday!
      makeSess('4', '2026-02-10', 'PRESENT'), // Tue
    ];
    const holiday: Holiday = {
      id: 'h-1',
      semesterId: 'sem-1',
      title: 'College Closed',
      startDate: '2026-02-09',
      endDate: '2026-02-09',
      category: 'COLLEGE_CLOSED',
      source: 'MANUAL',
      verificationStatus: 'APPROVED',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };

    const ctx = analyzeAttendanceContext({
      semester,
      subjects: [sub1],
      sessions,
      holidays: [holiday],
      todayStr: '2026-02-10',
    });

    expect(ctx.consecutivePresentDays).toBe(3);
    const streak = getStreakMessage(ctx, 'BESTIE');
    expect(streak).toContain('3 din straight');
  });

  it('detects consecutive absence streaks and generates Hinglish banter', () => {
    const sessions: LectureSession[] = [
      makeSess('1', '2026-02-02', 'PRESENT'),
      makeSess('2', '2026-02-03', 'ABSENT'),
      makeSess('3', '2026-02-04', 'ABSENT'),
      makeSess('4', '2026-02-05', 'ABSENT'),
    ];

    const ctx = analyzeAttendanceContext({
      semester,
      subjects: [sub1],
      sessions,
      holidays: [],
      todayStr: '2026-02-05',
    });

    expect(ctx.consecutiveAbsentDays).toBe(3);
    expect(getStreakMessage(ctx, 'BESTIE')).toContain('Goa');
  });

  it('celebrates recovery achievement when crossing above target', () => {
    // 2/3 = 66.7%, then Feb 5 PRESENT -> 3/4 = 75% (crossed 75%!)
    const sessions: LectureSession[] = [
      makeSess('1', '2026-02-02', 'PRESENT'),
      makeSess('2', '2026-02-03', 'PRESENT'),
      makeSess('3', '2026-02-04', 'ABSENT'),
      makeSess('4', '2026-02-05', 'PRESENT'),
    ];

    const ctx = analyzeAttendanceContext({
      semester,
      subjects: [sub1],
      sessions,
      holidays: [],
      todayStr: '2026-02-05',
    });

    expect(ctx.justRecoveredAboveTarget).toBe(true);
    const insight = getDashboardInsight(ctx, '2026-02-05', 'BESTIE');
    expect(insight.primary).toBeTruthy();
  });

  it('respects CALM and MUTED personality modes without slang', () => {
    const verdictMuted = getBunkVerdictCopy('RED', 0, false, 'MUTED');
    expect(verdictMuted.headline).toBe('Attendance at Risk');
    expect(verdictMuted.message).not.toContain('Bhai');

    const verdictBestie = getBunkVerdictCopy('GREEN', 2, false, 'BESTIE');
    expect(verdictBestie.message).toContain('bhai');
  });
});
