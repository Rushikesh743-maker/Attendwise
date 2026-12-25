import { db } from '@/db/database';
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

export interface AttendWiseBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  app: 'AttendWise';
  data: {
    studentProfile: StudentProfile[];
    semesters: Semester[];
    subjects: Subject[];
    timetableSlots: TimetableSlot[];
    holidays: Holiday[];
    lectureSessions: LectureSession[];
    attendanceHistory: AttendanceHistory[];
    timetableExceptions: TimetableException[];
    calendarEvents: CalendarEvent[];
    appSettings: AppSettings[];
  };
}

export async function exportAllDataAsJson(): Promise<string> {
  const [
    studentProfile,
    semesters,
    subjects,
    timetableSlots,
    holidays,
    lectureSessions,
    attendanceHistory,
    timetableExceptions,
    calendarEvents,
    appSettings,
  ] = await Promise.all([
    db.studentProfile.toArray(),
    db.semesters.toArray(),
    db.subjects.toArray(),
    db.timetableSlots.toArray(),
    db.holidays.toArray(),
    db.lectureSessions.toArray(),
    db.attendanceHistory.toArray(),
    db.timetableExceptions.toArray(),
    db.calendarEvents.toArray(),
    db.appSettings.toArray(),
  ]);

  const payload: AttendWiseBackupPayload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    app: 'AttendWise',
    data: {
      studentProfile,
      semesters,
      subjects,
      timetableSlots,
      holidays,
      lectureSessions,
      attendanceHistory,
      timetableExceptions,
      calendarEvents,
      appSettings,
    },
  };

  return JSON.stringify(payload, null, 2);
}

export function validateBackupPayload(raw: unknown): {
  valid: boolean;
  error?: string;
  payload?: AttendWiseBackupPayload;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Invalid JSON file format.' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.app !== 'AttendWise' || typeof obj.schemaVersion !== 'number') {
    return { valid: false, error: 'File is not a valid AttendWise backup.' };
  }
  if (!obj.data || typeof obj.data !== 'object') {
    return { valid: false, error: 'Backup payload is missing data.' };
  }

  const data = obj.data as Record<string, unknown>;
  const requiredArrays = [
    'studentProfile',
    'semesters',
    'subjects',
    'timetableSlots',
    'holidays',
    'lectureSessions',
    'attendanceHistory',
    'timetableExceptions',
    'appSettings',
  ];

  for (const key of requiredArrays) {
    if (!Array.isArray(data[key])) {
      return { valid: false, error: `Backup data is missing array "${key}".` };
    }
  }

  return { valid: true, payload: raw as AttendWiseBackupPayload };
}

export async function importDataFromBackup(
  payload: AttendWiseBackupPayload
): Promise<void> {
  const { data } = payload;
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
      ]);

      if (data.studentProfile.length)
        await db.studentProfile.bulkPut(data.studentProfile);
      if (data.semesters.length) await db.semesters.bulkPut(data.semesters);
      if (data.subjects.length) await db.subjects.bulkPut(data.subjects);
      if (data.timetableSlots.length)
        await db.timetableSlots.bulkPut(data.timetableSlots);
      if (data.holidays.length) await db.holidays.bulkPut(data.holidays);
      if (data.lectureSessions.length)
        await db.lectureSessions.bulkPut(data.lectureSessions);
      if (data.attendanceHistory.length)
        await db.attendanceHistory.bulkPut(data.attendanceHistory);
      if (data.timetableExceptions.length)
        await db.timetableExceptions.bulkPut(data.timetableExceptions);
      if (Array.isArray(data.calendarEvents) && data.calendarEvents.length)
        await db.calendarEvents.bulkPut(data.calendarEvents);
      if (data.appSettings.length) await db.appSettings.bulkPut(data.appSettings);
    }
  );
}

export function exportAttendanceCsv(
  semester: Semester,
  subjects: Subject[],
  sessions: LectureSession[]
): string {
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const sorted = [...sessions].sort((a, b) => {
    const d = a.date.localeCompare(b.date);
    return d !== 0 ? d : a.startTime.localeCompare(b.startTime);
  });

  const escapeCsv = (val: string) => {
    if (val.includes(',') || val.includes('"') || val.includes('\n')) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  const header = [
    'Semester',
    'Date',
    'Start Time',
    'End Time',
    'Subject Code',
    'Subject Name',
    'Type',
    'Batch',
    'Room',
    'Status',
    'Source',
  ].join(',');

  const rows = sorted.map((s) => {
    const sub = subjectMap.get(s.subjectId);
    return [
      escapeCsv(semester.name),
      s.date,
      s.startTime,
      s.endTime,
      escapeCsv(sub?.code ?? ''),
      escapeCsv(sub?.name ?? 'Unknown'),
      s.lectureType,
      escapeCsv(s.batch ?? ''),
      escapeCsv(s.room ?? ''),
      s.status,
      s.generationSource,
    ].join(',');
  });

  return [header, ...rows].join('\n');
}

export function downloadTextFile(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
