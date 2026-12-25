import { describe, expect, it } from 'vitest';
import { buildSemesterHeatmap } from '@/services/heatmapService';
import type { Holiday, LectureSession, Semester, Subject } from '@/types';

const semester: Semester = {
  id: 'sem-1',
  name: 'Sem 4',
  startDate: '2026-02-02', // Monday
  endDate: '2026-02-08', // Sunday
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

const otherSub: Subject = {
  id: 'sub-other',
  semesterId: 'sem-1',
  name: 'Library',
  code: 'LIB',
  type: 'OTHER',
  minAttendancePercent: null,
  color: '#64748b',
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

describe('heatmapService', () => {
  it('renders complete, partial, missed, cancelled, pending, holiday, and OTHER-excluded days accurately', () => {
    const sessions: LectureSession[] = [
      // Feb 2: 2 PRESENT -> COMPLETE
      makeSess('1', 'sub-1', '2026-02-02', 'PRESENT'),
      makeSess('2', 'sub-1', '2026-02-02', 'PRESENT'),
      // Feb 3: 1 PRESENT, 1 ABSENT -> PARTIAL
      makeSess('3', 'sub-1', '2026-02-03', 'PRESENT'),
      makeSess('4', 'sub-1', '2026-02-03', 'ABSENT'),
      // Feb 4: 1 ABSENT (even if marked, Feb 4 is holiday -> HOLIDAY!)
      makeSess('5', 'sub-1', '2026-02-04', 'ABSENT'),
      // Feb 5: Only CANCELLED -> NO_CLASSES
      makeSess('6', 'sub-1', '2026-02-05', 'CANCELLED'),
      // Feb 6: Future PENDING -> FUTURE
      makeSess('7', 'sub-1', '2026-02-06', 'PENDING'),
      // Feb 7: Only OTHER -> NO_CLASSES
      makeSess('8', 'sub-other', '2026-02-07', 'ABSENT'),
    ];

    const holidays: Holiday[] = [
      {
        id: 'h-1',
        semesterId: 'sem-1',
        title: 'Local Holiday',
        startDate: '2026-02-04',
        endDate: '2026-02-04',
        category: 'LOCAL_HOLIDAY',
        source: 'MANUAL',
        verificationStatus: 'APPROVED',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ];

    const result = buildSemesterHeatmap({
      semester,
      subjects: [sub1, otherSub],
      sessions,
      holidays,
      todayStr: '2026-02-05',
    });

    const byDate = new Map(result.days.map((d) => [d.date, d]));
    expect(byDate.get('2026-02-02')?.state).toBe('COMPLETE');
    expect(byDate.get('2026-02-03')?.state).toBe('PARTIAL');
    expect(byDate.get('2026-02-04')?.state).toBe('HOLIDAY');
    expect(byDate.get('2026-02-04')?.excludedHolidaySessionsCount).toBe(1);
    expect(byDate.get('2026-02-05')?.state).toBe('NO_CLASSES');
    expect(byDate.get('2026-02-06')?.state).toBe('FUTURE');
    expect(byDate.get('2026-02-07')?.state).toBe('NO_CLASSES');
    expect(byDate.get('2026-02-08')?.state).toBe('NO_CLASSES');

    expect(result.summary.completeDays).toBe(1);
    expect(result.summary.partialDays).toBe(1);
    expect(result.summary.holidayDays).toBe(1);
    expect(result.summary.totalActiveLectureDays).toBe(3); // Feb 2, 3, 6
  });
});
