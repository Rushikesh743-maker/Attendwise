import Dexie, { type Table } from 'dexie';
import type {
  AppSettings,
  AttendanceHistory,
  CalendarEvent,
  Holiday,
  LectureSession,
  Semester,
  StudentProfile,
  Subject,
  TimetableException,
  TimetableSlot,
} from '@/types';
import {
  DEFAULT_ATTENDANCE_THRESHOLD,
  DEFAULT_SAFETY_MARGIN,
  DEFAULT_WORKING_DAYS,
} from '@/constants';

export interface SyncQueueItem {
  id: string;
  userId: string;
  table:
    | 'profiles'
    | 'semesters'
    | 'subjects'
    | 'timetable_slots'
    | 'holidays'
    | 'lecture_sessions'
    | 'attendance_history'
    | 'timetable_exceptions'
    | 'calendar_events'
    | 'user_settings';
  action: 'UPSERT' | 'DELETE';
  recordId: string;
  payload?: Record<string, unknown>;
  createdAt: string;
}

export interface SyncMetaRecord {
  key: string;
  value: string;
}

export class AttendWiseDatabase extends Dexie {
  studentProfile!: Table<StudentProfile, string>;
  semesters!: Table<Semester, string>;
  subjects!: Table<Subject, string>;
  timetableSlots!: Table<TimetableSlot, string>;
  holidays!: Table<Holiday, string>;
  lectureSessions!: Table<LectureSession, string>;
  attendanceHistory!: Table<AttendanceHistory, string>;
  timetableExceptions!: Table<TimetableException, string>;
  calendarEvents!: Table<CalendarEvent, string>;
  appSettings!: Table<AppSettings, string>;
  syncQueue!: Table<SyncQueueItem, string>;
  syncMeta!: Table<SyncMetaRecord, string>;

  constructor() {
    super('AttendWiseDB');

    this.version(1).stores({
      studentProfile: 'id',
      semesters: 'id, isActive, isArchived, startDate, endDate',
      subjects: 'id, semesterId, code, type',
      timetableSlots: 'id, semesterId, subjectId, weekday, [semesterId+weekday]',
      holidays: 'id, semesterId, startDate, endDate, category, verificationStatus',
      lectureSessions:
        'id, semesterId, subjectId, timetableSlotId, date, status, [semesterId+date], [semesterId+subjectId]',
      attendanceHistory: 'id, sessionId, semesterId, subjectId, changedAt',
      timetableExceptions: 'id, semesterId, date, type, [semesterId+date]',
      calendarEvents: 'id, semesterId, date, type',
      appSettings: 'id',
    });

    // Version 2: Safe migration preserving all records and ensuring valid subject/session types
    this.version(2)
      .stores({
        studentProfile: 'id',
        semesters: 'id, isActive, isArchived, startDate, endDate',
        subjects: 'id, semesterId, code, type',
        timetableSlots: 'id, semesterId, subjectId, weekday, [semesterId+weekday]',
        holidays: 'id, semesterId, startDate, endDate, category, verificationStatus',
        lectureSessions:
          'id, semesterId, subjectId, timetableSlotId, date, status, [semesterId+date], [semesterId+subjectId]',
        attendanceHistory: 'id, sessionId, semesterId, subjectId, changedAt',
        timetableExceptions: 'id, semesterId, date, type, [semesterId+date]',
        calendarEvents: 'id, semesterId, date, type',
        appSettings: 'id',
      })
      .upgrade(async (tx) => {
        await tx
          .table('subjects')
          .toCollection()
          .modify((sub: Subject) => {
            if (!sub.type) {
              sub.type = 'THEORY';
            }
          });
      });

    // Version 3: Add offline syncQueue & syncMeta for Supabase cloud sync
    this.version(3).stores({
      studentProfile: 'id',
      semesters: 'id, isActive, isArchived, startDate, endDate',
      subjects: 'id, semesterId, code, type',
      timetableSlots: 'id, semesterId, subjectId, weekday, [semesterId+weekday]',
      holidays: 'id, semesterId, startDate, endDate, category, verificationStatus',
      lectureSessions:
        'id, semesterId, subjectId, timetableSlotId, date, status, [semesterId+date], [semesterId+subjectId]',
      attendanceHistory: 'id, sessionId, semesterId, subjectId, changedAt',
      timetableExceptions: 'id, semesterId, date, type, [semesterId+date]',
      calendarEvents: 'id, semesterId, date, type',
      appSettings: 'id',
      syncQueue: 'id, userId, table, recordId, createdAt',
      syncMeta: 'key',
    });
  }
}

export const db = new AttendWiseDatabase();

export async function ensureDefaultSettings(): Promise<AppSettings> {
  const existing = await db.appSettings.get('default');
  if (existing) {
    return existing;
  }
  const initial: AppSettings = {
    id: 'default',
    defaultAttendanceThreshold: DEFAULT_ATTENDANCE_THRESHOLD,
    safetyMarginPercent: DEFAULT_SAFETY_MARGIN,
    defaultWorkingDays: DEFAULT_WORKING_DAYS,
    theme: 'light',
    personalityMode: 'BESTIE',
    notificationsEnabled: true,
    onboardingCompleted: false,
    updatedAt: new Date().toISOString(),
  };
  await db.appSettings.put(initial);
  return initial;
}

export async function clearAllDatabaseData(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.studentProfile,
      db.semesters,
      db.subjects,
      db.timetableSlots,
      db.holidays,
      db.lectureSessions,
      db.attendanceHistory,
      db.timetableExceptions,
      db.calendarEvents,
      db.appSettings,
      db.syncQueue,
      db.syncMeta,
    ],
    async () => {
      await Promise.all([
        db.studentProfile.clear(),
        db.semesters.clear(),
        db.subjects.clear(),
        db.timetableSlots.clear(),
        db.holidays.clear(),
        db.lectureSessions.clear(),
        db.attendanceHistory.clear(),
        db.timetableExceptions.clear(),
        db.calendarEvents.clear(),
        db.appSettings.clear(),
        db.syncQueue.clear(),
        db.syncMeta.clear(),
      ]);
    }
  );
  await ensureDefaultSettings();
}
