import { db, clearAllDatabaseData, type SyncQueueItem } from '@/db/database';
import { supabase } from '@/lib/supabase';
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

export type CloudTable = SyncQueueItem['table'];

export type SyncStatus = 'IDLE' | 'SYNCING' | 'SAVED' | 'OFFLINE' | 'ERROR';

export interface LocalMigrationSummary {
  hasLocalData: boolean;
  profilesCount: number;
  semestersCount: number;
  subjectsCount: number;
  slotsCount: number;
  holidaysCount: number;
  sessionsCount: number;
  historyCount: number;
  exceptionsCount: number;
  eventsCount: number;
  settingsCount: number;
  totalRecords: number;
}

export const MIGRATION_DEPENDENCY_ORDER: CloudTable[] = [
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
];

export interface MigrationTableResult {
  table: CloudTable;
  localCount: number;
  importedCount: number;
  skippedConflictCount: number;
  failedCount: number;
  cloudCountAfter: number | null;
  error?: string;
}

export interface MigrationDiagnostics {
  hasActiveSession: boolean;
  sessionUserIdMatch: boolean;
  tokenExpiresAt: number | null;
  failedTable?: CloudTable;
  errorCode?: string;
  errorMessage?: string;
}

export interface MigrationReport {
  success: boolean;
  verified: boolean;
  totalLocal: number;
  totalImported: number;
  totalSkipped: number;
  totalFailed: number;
  tables: MigrationTableResult[];
  diagnostics?: MigrationDiagnostics;
  error?: string;
}

export interface MigrationProgress {
  currentTable: CloudTable;
  stepIndex: number;
  totalSteps: number;
  completedTables: MigrationTableResult[];
}

// --- Mappers (CamelCase <-> SnakeCase) ---

export function toCloudSemester(s: Semester, userId: string) {
  return {
    id: s.id,
    user_id: userId,
    name: s.name,
    start_date: s.startDate,
    end_date: s.endDate,
    min_attendance_percent: s.minAttendancePercent,
    working_days: s.workingDays,
    daily_start_time: s.dailyStartTime,
    daily_end_time: s.dailyEndTime,
    is_active: s.isActive,
    is_archived: s.isArchived,
    created_at: s.createdAt,
    updated_at: s.updatedAt,
  };
}

function fromCloudSemester(row: Record<string, unknown>): Semester {
  return {
    id: String(row.id),
    name: String(row.name),
    startDate: String(row.start_date),
    endDate: String(row.end_date),
    minAttendancePercent: Number(row.min_attendance_percent),
    workingDays: row.working_days as Semester['workingDays'],
    dailyStartTime: String(row.daily_start_time ?? '09:00'),
    dailyEndTime: String(row.daily_end_time ?? '17:00'),
    isActive: Boolean(row.is_active),
    isArchived: Boolean(row.is_archived),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function toCloudSubject(s: Subject, userId: string) {
  return {
    id: s.id,
    user_id: userId,
    semester_id: s.semesterId,
    name: s.name,
    code: s.code,
    type: s.type,
    min_attendance_percent: s.minAttendancePercent,
    faculty_name: s.facultyName ?? null,
    color: s.color,
    created_at: s.createdAt,
    updated_at: s.updatedAt,
  };
}

function fromCloudSubject(row: Record<string, unknown>): Subject {
  return {
    id: String(row.id),
    semesterId: String(row.semester_id),
    name: String(row.name),
    code: String(row.code),
    type: row.type as Subject['type'],
    minAttendancePercent:
      row.min_attendance_percent !== null && row.min_attendance_percent !== undefined
        ? Number(row.min_attendance_percent)
        : null,
    facultyName: row.faculty_name ? String(row.faculty_name) : undefined,
    color: String(row.color),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function toCloudSlot(s: TimetableSlot, userId: string) {
  return {
    id: s.id,
    user_id: userId,
    semester_id: s.semesterId,
    subject_id: s.subjectId,
    weekday: s.weekday,
    start_time: s.startTime,
    end_time: s.endTime,
    lecture_type: s.lectureType,
    batch: s.batch ?? null,
    room: s.room ?? null,
    created_at: s.createdAt,
    updated_at: s.updatedAt,
  };
}

function fromCloudSlot(row: Record<string, unknown>): TimetableSlot {
  return {
    id: String(row.id),
    semesterId: String(row.semester_id),
    subjectId: String(row.subject_id),
    weekday: Number(row.weekday) as TimetableSlot['weekday'],
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    lectureType: row.lecture_type as TimetableSlot['lectureType'],
    batch: row.batch ? String(row.batch) : undefined,
    room: row.room ? String(row.room) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function toCloudHoliday(h: Holiday, userId: string) {
  return {
    id: h.id,
    user_id: userId,
    semester_id: h.semesterId,
    title: h.title,
    start_date: h.startDate,
    end_date: h.endDate,
    category: h.category,
    description: h.description ?? null,
    source: h.source,
    verification_status: h.verificationStatus,
    created_at: h.createdAt,
    updated_at: h.updatedAt,
  };
}

function fromCloudHoliday(row: Record<string, unknown>): Holiday {
  return {
    id: String(row.id),
    semesterId: String(row.semester_id),
    title: String(row.title),
    startDate: String(row.start_date),
    endDate: String(row.end_date),
    category: row.category as Holiday['category'],
    description: row.description ? String(row.description) : undefined,
    source: String(row.source),
    verificationStatus: row.verification_status as Holiday['verificationStatus'],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function toCloudSession(s: LectureSession, userId: string) {
  return {
    id: s.id,
    user_id: userId,
    semester_id: s.semesterId,
    subject_id: s.subjectId,
    timetable_slot_id: s.timetableSlotId ?? null,
    date: s.date,
    start_time: s.startTime,
    end_time: s.endTime,
    lecture_type: s.lectureType,
    batch: s.batch ?? null,
    room: s.room ?? null,
    status: s.status,
    generation_source: s.generationSource,
    notes: s.notes ?? null,
    created_at: s.createdAt,
    updated_at: s.updatedAt,
  };
}

function fromCloudSession(row: Record<string, unknown>): LectureSession {
  return {
    id: String(row.id),
    semesterId: String(row.semester_id),
    subjectId: String(row.subject_id),
    timetableSlotId: row.timetable_slot_id
      ? String(row.timetable_slot_id)
      : undefined,
    date: String(row.date),
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    lectureType: row.lecture_type as LectureSession['lectureType'],
    batch: row.batch ? String(row.batch) : undefined,
    room: row.room ? String(row.room) : undefined,
    status: row.status as LectureSession['status'],
    generationSource: row.generation_source as LectureSession['generationSource'],
    notes: row.notes ? String(row.notes) : undefined,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function toCloudHistory(h: AttendanceHistory, userId: string) {
  return {
    id: h.id,
    user_id: userId,
    session_id: h.sessionId,
    semester_id: h.semesterId,
    subject_id: h.subjectId,
    previous_status: h.previousStatus,
    new_status: h.newStatus,
    changed_at: h.changedAt,
    reason: h.reason ?? null,
  };
}

function fromCloudHistory(row: Record<string, unknown>): AttendanceHistory {
  return {
    id: String(row.id),
    sessionId: String(row.session_id),
    semesterId: String(row.semester_id),
    subjectId: String(row.subject_id),
    previousStatus: row.previous_status as AttendanceHistory['previousStatus'],
    newStatus: row.new_status as AttendanceHistory['newStatus'],
    changedAt: String(row.changed_at),
    reason: row.reason ? String(row.reason) : undefined,
  };
}

export function toCloudException(e: TimetableException, userId: string) {
  return {
    id: e.id,
    user_id: userId,
    semester_id: e.semesterId,
    date: e.date,
    type: e.type,
    timetable_slot_id: e.timetableSlotId ?? null,
    subject_id: e.subjectId ?? null,
    start_time: e.startTime ?? null,
    end_time: e.endTime ?? null,
    lecture_type: e.lectureType ?? null,
    batch: e.batch ?? null,
    room: e.room ?? null,
    reason: e.reason ?? null,
    created_at: e.createdAt,
  };
}

function fromCloudException(row: Record<string, unknown>): TimetableException {
  return {
    id: String(row.id),
    semesterId: String(row.semester_id),
    date: String(row.date),
    type: row.type as TimetableException['type'],
    timetableSlotId: row.timetable_slot_id
      ? String(row.timetable_slot_id)
      : undefined,
    subjectId: row.subject_id ? String(row.subject_id) : undefined,
    startTime: row.start_time ? String(row.start_time) : undefined,
    endTime: row.end_time ? String(row.end_time) : undefined,
    lectureType: row.lecture_type
      ? (row.lecture_type as TimetableException['lectureType'])
      : undefined,
    batch: row.batch ? String(row.batch) : undefined,
    room: row.room ? String(row.room) : undefined,
    reason: row.reason ? String(row.reason) : undefined,
    createdAt: String(row.created_at),
  };
}

export function toCloudEvent(e: CalendarEvent, userId: string) {
  return {
    id: e.id,
    user_id: userId,
    semester_id: e.semesterId,
    title: e.title,
    date: e.date,
    start_time: e.startTime ?? null,
    end_time: e.endTime ?? null,
    type: e.type,
    description: e.description ?? null,
    created_at: e.createdAt,
  };
}

function fromCloudEvent(row: Record<string, unknown>): CalendarEvent {
  return {
    id: String(row.id),
    semesterId: String(row.semester_id),
    title: String(row.title),
    date: String(row.date),
    startTime: row.start_time ? String(row.start_time) : undefined,
    endTime: row.end_time ? String(row.end_time) : undefined,
    type: row.type as CalendarEvent['type'],
    description: row.description ? String(row.description) : undefined,
    createdAt: String(row.created_at),
  };
}

export function toCloudSettings(s: AppSettings, userId: string) {
  return {
    user_id: userId,
    default_attendance_threshold: s.defaultAttendanceThreshold,
    safety_margin_percent: s.safetyMarginPercent,
    default_working_days: s.defaultWorkingDays,
    theme: s.theme,
    personality_mode: s.personalityMode ?? 'BESTIE',
    notifications_enabled: s.notificationsEnabled,
    onboarding_completed: s.onboardingCompleted,
    updated_at: s.updatedAt,
  };
}

function fromCloudSettings(row: Record<string, unknown>): AppSettings {
  return {
    id: 'default',
    defaultAttendanceThreshold: Number(row.default_attendance_threshold ?? 75),
    safetyMarginPercent: Number(row.safety_margin_percent ?? 2),
    defaultWorkingDays: row.default_working_days as AppSettings['defaultWorkingDays'],
    theme: (row.theme as AppSettings['theme']) ?? 'light',
    personalityMode:
      (row.personality_mode as AppSettings['personalityMode']) ?? 'BESTIE',
    notificationsEnabled: Boolean(row.notifications_enabled ?? true),
    onboardingCompleted: Boolean(row.onboarding_completed ?? false),
    updatedAt: String(row.updated_at),
  };
}

// --- Queue & Sync Helpers ---

export async function getLocalOwnerUserId(): Promise<string | null> {
  const rec = await db.syncMeta.get('ownerUserId');
  return rec?.value ?? null;
}

export async function setLocalOwnerUserId(userId: string): Promise<void> {
  await db.syncMeta.put({ key: 'ownerUserId', value: userId });
}

export async function detectPendingLocalMigration(): Promise<LocalMigrationSummary> {
  const owner = await getLocalOwnerUserId();
  if (owner) {
    return {
      hasLocalData: false,
      profilesCount: 0,
      semestersCount: 0,
      subjectsCount: 0,
      slotsCount: 0,
      holidaysCount: 0,
      sessionsCount: 0,
      historyCount: 0,
      exceptionsCount: 0,
      eventsCount: 0,
      settingsCount: 0,
      totalRecords: 0,
    };
  }
  const [
    profilesCount,
    semestersCount,
    subjectsCount,
    slotsCount,
    holidaysCount,
    sessionsCount,
    historyCount,
    exceptionsCount,
    eventsCount,
    settingsCount,
  ] = await Promise.all([
    db.studentProfile.count(),
    db.semesters.count(),
    db.subjects.count(),
    db.timetableSlots.count(),
    db.holidays.count(),
    db.lectureSessions.count(),
    db.attendanceHistory.count(),
    db.timetableExceptions.count(),
    db.calendarEvents.count(),
    db.appSettings.count(),
  ]);

  const totalRecords =
    profilesCount +
    semestersCount +
    subjectsCount +
    slotsCount +
    holidaysCount +
    sessionsCount +
    historyCount +
    exceptionsCount +
    eventsCount +
    settingsCount;

  // Do not trigger migration on an empty database or one that only has default settings
  const hasAcademicData =
    semestersCount > 0 ||
    subjectsCount > 0 ||
    sessionsCount > 0 ||
    holidaysCount > 0;

  return {
    hasLocalData: hasAcademicData,
    profilesCount,
    semestersCount,
    subjectsCount,
    slotsCount,
    holidaysCount,
    sessionsCount,
    historyCount,
    exceptionsCount,
    eventsCount,
    settingsCount,
    totalRecords,
  };
}

export async function enqueueSyncUpsert(
  userId: string | null,
  table: CloudTable,
  recordId: string,
  payload: Record<string, unknown>
): Promise<void> {
  if (!userId || !supabase) return;
  await db.syncQueue.put({
    id: `${table}:${recordId}`,
    userId,
    table,
    action: 'UPSERT',
    recordId,
    payload,
    createdAt: new Date().toISOString(),
  });
}

export async function enqueueSyncDelete(
  userId: string | null,
  table: CloudTable,
  recordId: string
): Promise<void> {
  if (!userId || !supabase) return;
  await db.syncQueue.put({
    id: `${table}:${recordId}`,
    userId,
    table,
    action: 'DELETE',
    recordId,
    createdAt: new Date().toISOString(),
  });
}

export async function flushSyncQueue(userId: string): Promise<SyncStatus> {
  if (!supabase) return 'IDLE';
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 'OFFLINE';
  }

  const items = (await db.syncQueue.where('userId').equals(userId).toArray()).sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt)
  );
  if (items.length === 0) return 'SAVED';

  for (const item of items) {
    if (item.action === 'UPSERT' && item.payload) {
      const conflictCol = item.table === 'user_settings' ? 'user_id' : 'id';
      const { error } = await supabase
        .from(item.table)
        .upsert(item.payload, { onConflict: conflictCol });
      if (error) {
        return 'ERROR';
      }
    } else if (item.action === 'DELETE') {
      const { error } = await supabase
        .from(item.table)
        .delete()
        .eq('id', item.recordId)
        .eq('user_id', userId);
      if (error) {
        return 'ERROR';
      }
    }
    await db.syncQueue.delete(item.id);
  }
  return 'SAVED';
}

function mergeByUpdatedAt<T extends { id: string; updatedAt: string }>(
  localItems: T[],
  cloudItems: T[],
  sameOwner: boolean
): T[] {
  if (!sameOwner) return cloudItems;
  const map = new Map<string, T>();
  for (const c of cloudItems) map.set(c.id, c);
  for (const l of localItems) {
    const c = map.get(l.id);
    if (!c || l.updatedAt > c.updatedAt) {
      map.set(l.id, l);
    }
  }
  return Array.from(map.values());
}

/**
 * Pulls the authenticated user's cloud data from Supabase and merges/caches it in IndexedDB.
 * Respects conflict resolution via `updatedAt` when the same user owns the local cache.
 */
export async function pullCloudToLocal(userId: string): Promise<void> {
  if (!supabase) return;

  const previousOwner = await getLocalOwnerUserId();
  const sameOwner = previousOwner === userId;

  // Flush any pending queue items for this same owner first
  if (sameOwner) {
    await flushSyncQueue(userId);
  } else if (previousOwner && previousOwner !== userId) {
    // Different user logged in on this browser: isolate & wipe previous user's cache
    await clearAllDatabaseData();
  }

  const [
    profileRes,
    semestersRes,
    subjectsRes,
    slotsRes,
    holidaysRes,
    sessionsRes,
    historyRes,
    exceptionsRes,
    eventsRes,
    settingsRes,
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('semesters').select('*').eq('user_id', userId),
    supabase.from('subjects').select('*').eq('user_id', userId),
    supabase.from('timetable_slots').select('*').eq('user_id', userId),
    supabase.from('holidays').select('*').eq('user_id', userId),
    supabase.from('lecture_sessions').select('*').eq('user_id', userId),
    supabase.from('attendance_history').select('*').eq('user_id', userId),
    supabase.from('timetable_exceptions').select('*').eq('user_id', userId),
    supabase.from('calendar_events').select('*').eq('user_id', userId),
    supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
  ]);

  const cloudSemesters = (semestersRes.data ?? []).map(fromCloudSemester);
  const cloudSubjects = (subjectsRes.data ?? []).map(fromCloudSubject);
  const cloudSlots = (slotsRes.data ?? []).map(fromCloudSlot);
  const cloudHolidays = (holidaysRes.data ?? []).map(fromCloudHoliday);
  const cloudSessions = (sessionsRes.data ?? []).map(fromCloudSession);
  const cloudHistory = (historyRes.data ?? []).map(fromCloudHistory);
  const cloudExceptions = (exceptionsRes.data ?? []).map(fromCloudException);
  const cloudEvents = (eventsRes.data ?? []).map(fromCloudEvent);

  const [
    localSemesters,
    localSubjects,
    localSlots,
    localHolidays,
    localSessions,
    localSettings,
  ] = sameOwner
    ? await Promise.all([
        db.semesters.toArray(),
        db.subjects.toArray(),
        db.timetableSlots.toArray(),
        db.holidays.toArray(),
        db.lectureSessions.toArray(),
        db.appSettings.get('default'),
      ])
    : [[], [], [], [], [], undefined];

  const mergedSemesters = mergeByUpdatedAt(localSemesters, cloudSemesters, sameOwner);
  const mergedSubjects = mergeByUpdatedAt(localSubjects, cloudSubjects, sameOwner);
  const mergedSlots = mergeByUpdatedAt(localSlots, cloudSlots, sameOwner);
  const mergedHolidays = mergeByUpdatedAt(localHolidays, cloudHolidays, sameOwner);
  const mergedSessions = mergeByUpdatedAt(localSessions, cloudSessions, sameOwner);

  const cloudProfileRow = profileRes.data as Record<string, unknown> | null;
  const mergedProfile: StudentProfile | null = cloudProfileRow
    ? {
        id: 'default-student',
        name: cloudProfileRow.full_name ? String(cloudProfileRow.full_name) : undefined,
        collegeName: cloudProfileRow.college_name
          ? String(cloudProfileRow.college_name)
          : '',
        department: cloudProfileRow.department
          ? String(cloudProfileRow.department)
          : '',
        academicYear: cloudProfileRow.academic_year
          ? String(cloudProfileRow.academic_year)
          : '',
        currentSemesterLabel: cloudProfileRow.current_semester_label
          ? String(cloudProfileRow.current_semester_label)
          : '',
        createdAt: String(cloudProfileRow.created_at),
        updatedAt: String(cloudProfileRow.updated_at),
      }
    : null;

  const cloudSettings = settingsRes.data
    ? fromCloudSettings(settingsRes.data as Record<string, unknown>)
    : null;
  const mergedSettings =
    cloudSettings && localSettings && sameOwner
      ? localSettings.updatedAt > cloudSettings.updatedAt
        ? localSettings
        : cloudSettings
      : cloudSettings;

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
      ]);

      if (mergedProfile) await db.studentProfile.put(mergedProfile);
      if (mergedSemesters.length) await db.semesters.bulkPut(mergedSemesters);
      if (mergedSubjects.length) await db.subjects.bulkPut(mergedSubjects);
      if (mergedSlots.length) await db.timetableSlots.bulkPut(mergedSlots);
      if (mergedHolidays.length) await db.holidays.bulkPut(mergedHolidays);
      if (mergedSessions.length) await db.lectureSessions.bulkPut(mergedSessions);
      if (cloudHistory.length) await db.attendanceHistory.bulkPut(cloudHistory);
      if (cloudExceptions.length)
        await db.timetableExceptions.bulkPut(cloudExceptions);
      if (cloudEvents.length) await db.calendarEvents.bulkPut(cloudEvents);
      if (mergedSettings) await db.appSettings.put(mergedSettings);
      await db.syncMeta.put({ key: 'ownerUserId', value: userId });
    }
  );
}

/**
 * Safely migrates existing local IndexedDB data to the authenticated user's Supabase account.
 * - Imports in strict dependency order.
 * - Preserves original record IDs.
 * - Checks existing cloud records to avoid overwriting newer cloud data.
 * - Batches writes safely (100 per batch) and tracks imported/skipped/failed counts.
 * - Never deletes or overwrites original IndexedDB data.
 * - Verifies cloud counts after import and marks migration complete only if verification succeeds.
 */
export async function migrateLocalDataToCloud(
  userId: string,
  onProgress?: (progress: MigrationProgress) => void
): Promise<MigrationReport> {
  if (!supabase) {
    return {
      success: false,
      verified: false,
      totalLocal: 0,
      totalImported: 0,
      totalSkipped: 0,
      totalFailed: 0,
      tables: [],
      error: 'Supabase is not configured.',
    };
  }

  // 1. Verify active authenticated session before starting migration
  let { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  if (!sessionData.session) {
    const refreshed = await supabase.auth.refreshSession();
    sessionData = refreshed.data;
    sessionErr = refreshed.error;
  }

  const activeSession = sessionData.session;
  const hasActiveSession = Boolean(activeSession?.access_token);
  const sessionUserIdMatch = activeSession?.user?.id === userId;
  const tokenExpiresAt = activeSession?.expires_at ?? null;

  // Safe diagnostic log (never logs access_token, refresh_token, or passwords)
  console.info('[AttendWise Migration] Auth session preflight:', {
    hasActiveSession,
    sessionUserIdMatch,
    userRole: activeSession?.user?.role ?? 'anon',
    tokenExpiresAt,
    sessionError: sessionErr?.message ?? null,
  });

  if (!hasActiveSession || !sessionUserIdMatch) {
    return {
      success: false,
      verified: false,
      totalLocal: 0,
      totalImported: 0,
      totalSkipped: 0,
      totalFailed: 0,
      tables: [],
      diagnostics: {
        hasActiveSession,
        sessionUserIdMatch,
        tokenExpiresAt,
        errorMessage:
          sessionErr?.message ??
          'No active authenticated session. Please sign in again.',
      },
      error:
        'Your authenticated session is missing or expired. Please sign out and sign in again before migrating.',
    };
  }

  // 2. Preflight permission check on public.profiles before touching 400+ records
  const { error: profileProbeErr } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', userId)
    .maybeSingle();

  if (profileProbeErr) {
    console.error('[AttendWise Migration] Profiles preflight failed:', {
      code: profileProbeErr.code,
      message: profileProbeErr.message,
      hint: profileProbeErr.hint,
      details: profileProbeErr.details,
    });
    return {
      success: false,
      verified: false,
      totalLocal: 0,
      totalImported: 0,
      totalSkipped: 0,
      totalFailed: 0,
      tables: [],
      diagnostics: {
        hasActiveSession,
        sessionUserIdMatch,
        tokenExpiresAt,
        failedTable: 'profiles',
        errorCode: profileProbeErr.code,
        errorMessage: profileProbeErr.message,
      },
      error: `Database permission check failed on public.profiles (${profileProbeErr.code ?? 'error'}: ${profileProbeErr.message}).`,
    };
  }

  const [
    profiles,
    semesters,
    subjects,
    slots,
    holidays,
    sessions,
    history,
    exceptions,
    events,
    settingsList,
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

  const completedTables: MigrationTableResult[] = [];
  const totalSteps = MIGRATION_DEPENDENCY_ORDER.length;
  const BATCH_SIZE = 100;

  async function runTableMigration(
    table: CloudTable,
    stepIndex: number,
    rows: Record<string, unknown>[],
    idKey: 'id' | 'user_id',
    timestampKey: 'updated_at' | 'changed_at' | 'created_at' | null
  ): Promise<MigrationTableResult> {
    onProgress?.({
      currentTable: table,
      stepIndex,
      totalSteps,
      completedTables: [...completedTables],
    });

    const localCount = rows.length;
    if (localCount === 0) {
      const { count } = await supabase!
        .from(table)
        .select(idKey, { count: 'exact', head: true })
        .eq(table === 'profiles' ? 'id' : 'user_id', userId);
      return {
        table,
        localCount: 0,
        importedCount: 0,
        skippedConflictCount: 0,
        failedCount: 0,
        cloudCountAfter: count ?? 0,
      };
    }

    // Fetch existing cloud IDs & timestamps to prevent overwriting newer cloud records
    const ownerCol = table === 'profiles' ? 'id' : 'user_id';
    const selectCols = timestampKey ? `${idKey},${timestampKey}` : idKey;
    const { data: existingRows, error: fetchErr } = await supabase!
      .from(table)
      .select(selectCols)
      .eq(ownerCol, userId);

    if (fetchErr) {
      return {
        table,
        localCount,
        importedCount: 0,
        skippedConflictCount: 0,
        failedCount: localCount,
        cloudCountAfter: null,
        error: fetchErr.message,
      };
    }

    const cloudMap = new Map<string, string | null>();
    for (const r of (existingRows ?? []) as unknown as Record<string, unknown>[]) {
      const k = String(r[idKey]);
      const ts = timestampKey && r[timestampKey] ? String(r[timestampKey]) : null;
      cloudMap.set(k, ts);
    }

    const rowsToUpsert: Record<string, unknown>[] = [];
    let skippedConflictCount = 0;

    for (const row of rows) {
      const id = String(row[idKey]);
      if (cloudMap.has(id)) {
        const cloudTs = cloudMap.get(id);
        const localTs =
          timestampKey && row[timestampKey] ? String(row[timestampKey]) : null;
        // Skip if cloud record already exists and is newer or equal (or table has no updated_at)
        if (!cloudTs || !localTs || cloudTs >= localTs) {
          skippedConflictCount += 1;
          continue;
        }
      }
      rowsToUpsert.push(row);
    }

    let importedCount = 0;
    let failedCount = 0;
    let lastError: string | undefined;

    for (let i = 0; i < rowsToUpsert.length; i += BATCH_SIZE) {
      const batch = rowsToUpsert.slice(i, i + BATCH_SIZE);
      const { error: upsertErr } = await supabase!
        .from(table)
        .upsert(batch, { onConflict: idKey });

      if (upsertErr) {
        failedCount += batch.length;
        lastError = upsertErr.message;
      } else {
        importedCount += batch.length;
      }
    }

    const { count: cloudCountAfter, error: verifyErr } = await supabase!
      .from(table)
      .select(idKey, { count: 'exact', head: true })
      .eq(ownerCol, userId);

    if (verifyErr && !lastError) {
      lastError = verifyErr.message;
    }

    return {
      table,
      localCount,
      importedCount,
      skippedConflictCount,
      failedCount,
      cloudCountAfter: verifyErr ? null : (cloudCountAfter ?? 0),
      error: lastError,
    };
  }

  // Execute in strict dependency order
  const profileRows = profiles.map((p) => ({
    id: userId,
    full_name: p.name ?? null,
    college_name: p.collegeName || null,
    department: p.department || null,
    academic_year: p.academicYear || null,
    current_semester_label: p.currentSemesterLabel || null,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  }));

  const tableJobs: {
    table: CloudTable;
    rows: Record<string, unknown>[];
    idKey: 'id' | 'user_id';
    tsKey: 'updated_at' | 'changed_at' | 'created_at' | null;
  }[] = [
    { table: 'profiles', rows: profileRows, idKey: 'id', tsKey: 'updated_at' },
    {
      table: 'semesters',
      rows: semesters.map((s) => toCloudSemester(s, userId)),
      idKey: 'id',
      tsKey: 'updated_at',
    },
    {
      table: 'subjects',
      rows: subjects.map((s) => toCloudSubject(s, userId)),
      idKey: 'id',
      tsKey: 'updated_at',
    },
    {
      table: 'timetable_slots',
      rows: slots.map((s) => toCloudSlot(s, userId)),
      idKey: 'id',
      tsKey: 'updated_at',
    },
    {
      table: 'holidays',
      rows: holidays.map((h) => toCloudHoliday(h, userId)),
      idKey: 'id',
      tsKey: 'updated_at',
    },
    {
      table: 'lecture_sessions',
      rows: sessions.map((s) => toCloudSession(s, userId)),
      idKey: 'id',
      tsKey: 'updated_at',
    },
    {
      table: 'attendance_history',
      rows: history.map((h) => toCloudHistory(h, userId)),
      idKey: 'id',
      tsKey: 'changed_at',
    },
    {
      table: 'timetable_exceptions',
      rows: exceptions.map((e) => toCloudException(e, userId)),
      idKey: 'id',
      tsKey: 'created_at',
    },
    {
      table: 'calendar_events',
      rows: events.map((e) => toCloudEvent(e, userId)),
      idKey: 'id',
      tsKey: 'created_at',
    },
    {
      table: 'user_settings',
      rows: settingsList.map((s) => toCloudSettings(s, userId)),
      idKey: 'user_id',
      tsKey: 'updated_at',
    },
  ];

  for (let i = 0; i < tableJobs.length; i++) {
    const job = tableJobs[i];
    const res = await runTableMigration(
      job.table,
      i + 1,
      job.rows,
      job.idKey,
      job.tsKey
    );
    completedTables.push(res);
    // Abort early on permission/auth errors instead of cascading hundreds of failures
    if (res.failedCount > 0 && res.error) {
      console.error('[AttendWise Migration] Table migration error:', {
        table: res.table,
        failedCount: res.failedCount,
        error: res.error,
      });
      break;
    }
  }

  const totalLocal = completedTables.reduce((a, b) => a + b.localCount, 0);
  const totalImported = completedTables.reduce((a, b) => a + b.importedCount, 0);
  const totalSkipped = completedTables.reduce(
    (a, b) => a + b.skippedConflictCount,
    0
  );
  const totalFailed = completedTables.reduce((a, b) => a + b.failedCount, 0);

  // Verify every table has cloudCountAfter >= localCount (accounting for existing cloud records)
  const verified =
    totalFailed === 0 &&
    completedTables.every(
      (t) => t.cloudCountAfter !== null && t.cloudCountAfter >= t.localCount
    );

  const success = totalFailed === 0 && verified;

  if (success) {
    // Only mark migration complete after verification succeeds; original IndexedDB data is preserved!
    await setLocalOwnerUserId(userId);
  }

  const firstFailed = completedTables.find((t) => t.error);

  return {
    success,
    verified,
    totalLocal,
    totalImported,
    totalSkipped,
    totalFailed,
    tables: completedTables,
    diagnostics: !success
      ? {
          hasActiveSession,
          sessionUserIdMatch,
          tokenExpiresAt,
          failedTable: firstFailed?.table,
          errorMessage: firstFailed?.error,
        }
      : {
          hasActiveSession,
          sessionUserIdMatch,
          tokenExpiresAt,
        },
    error: !success
      ? firstFailed?.error ??
        'Verification failed: cloud record counts did not match local records.'
      : undefined,
  };
}
