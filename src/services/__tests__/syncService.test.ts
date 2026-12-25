import { describe, expect, it } from 'vitest';
import {
  MIGRATION_DEPENDENCY_ORDER,
  toCloudHoliday,
  toCloudSemester,
  toCloudSession,
  toCloudSettings,
  toCloudSubject,
} from '@/services/syncService';
import type { AppSettings, Holiday, LectureSession, Semester, Subject } from '@/types';

describe('syncService cloud mappers', () => {
  const userId = 'user-123';

  it('maps Semester with user_id and working_days', () => {
    const sem: Semester = {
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

    const row = toCloudSemester(sem, userId);
    expect(row.user_id).toBe(userId);
    expect(row.min_attendance_percent).toBe(75);
    expect(row.working_days).toEqual([1, 2, 3, 4, 5]);
  });

  it('maps Subject, Holiday, LectureSession, and AppSettings preserving types', () => {
    const sub: Subject = {
      id: 'sub-1',
      semesterId: 'sem-1',
      name: 'Library',
      code: 'LIB',
      type: 'OTHER',
      minAttendancePercent: null,
      color: '#64748b',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };
    expect(toCloudSubject(sub, userId).type).toBe('OTHER');

    const hol: Holiday = {
      id: 'h-1',
      semesterId: 'sem-1',
      title: 'College Closed',
      startDate: '2026-02-02',
      endDate: '2026-02-02',
      category: 'COLLEGE_CLOSED',
      source: 'MANUAL',
      verificationStatus: 'APPROVED',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };
    expect(toCloudHoliday(hol, userId).verification_status).toBe('APPROVED');

    const sess: LectureSession = {
      id: 's-1',
      semesterId: 'sem-1',
      subjectId: 'sub-1',
      date: '2026-02-03',
      startTime: '09:00',
      endTime: '10:00',
      lectureType: 'THEORY',
      status: 'PRESENT',
      generationSource: 'TIMETABLE',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };
    expect(toCloudSession(sess, userId).status).toBe('PRESENT');

    const settings: AppSettings = {
      id: 'default',
      defaultAttendanceThreshold: 75,
      safetyMarginPercent: 2,
      defaultWorkingDays: [1, 2, 3, 4, 5],
      theme: 'light',
      personalityMode: 'BESTIE',
      notificationsEnabled: true,
      onboardingCompleted: true,
      updatedAt: '2026-01-01T00:00:00Z',
    };
    expect(toCloudSettings(settings, userId).personality_mode).toBe('BESTIE');
  });

  it('defines strict parent-before-child migration dependency order across all 10 tables', () => {
    expect(MIGRATION_DEPENDENCY_ORDER).toEqual([
      'profiles',
      'semesters',
      'subjects',
      'timetable_slots',
      'holidays',
      'lecture_sessions',
      'attendance_history',
      'timetable_exceptions',
      'calendar_events',
      'user_settings',
    ]);
    expect(MIGRATION_DEPENDENCY_ORDER.indexOf('semesters')).toBeLessThan(
      MIGRATION_DEPENDENCY_ORDER.indexOf('subjects')
    );
    expect(MIGRATION_DEPENDENCY_ORDER.indexOf('subjects')).toBeLessThan(
      MIGRATION_DEPENDENCY_ORDER.indexOf('timetable_slots')
    );
    expect(MIGRATION_DEPENDENCY_ORDER.indexOf('lecture_sessions')).toBeLessThan(
      MIGRATION_DEPENDENCY_ORDER.indexOf('attendance_history')
    );
  });
});
