import { create } from 'zustand';
import { db, ensureDefaultSettings, clearAllDatabaseData } from '@/db/database';
import { syncSemesterLectures } from '@/services/semesterSyncService';
import {
  detectPendingLocalMigration,
  enqueueSyncDelete,
  enqueueSyncUpsert,
  flushSyncQueue,
  migrateLocalDataToCloud,
  pullCloudToLocal,
  setLocalOwnerUserId,
  toCloudEvent,
  toCloudException,
  toCloudHistory,
  toCloudHoliday,
  toCloudSemester,
  toCloudSession,
  toCloudSettings,
  toCloudSlot,
  toCloudSubject,
  type LocalMigrationSummary,
  type MigrationProgress,
  type MigrationReport,
  type SyncStatus,
} from '@/services/syncService';
import type {
  AppSettings,
  AttendanceHistory,
  AttendanceStatus,
  CalendarEvent,
  Holiday,
  LectureSession,
  Semester,
  StudentProfile,
  Subject,
  TimetableException,
  TimetableSlot,
} from '@/types';
import { getTodayLocalStr } from '@/utils/dateUtils';

interface AttendWiseState {
  isInitialized: boolean;
  isLoading: boolean;
  error: string | null;

  currentUserId: string | null;
  syncStatus: SyncStatus;
  pendingMigration: LocalMigrationSummary | null;
  migrationProgress: MigrationProgress | null;
  migrationReport: MigrationReport | null;

  profile: StudentProfile | null;
  settings: AppSettings | null;
  semesters: Semester[];
  activeSemester: Semester | null;

  subjects: Subject[];
  timetableSlots: TimetableSlot[];
  holidays: Holiday[];
  sessions: LectureSession[];
  attendanceHistory: AttendanceHistory[];
  exceptions: TimetableException[];
  calendarEvents: CalendarEvent[];

  initialize: (userId?: string | null) => Promise<void>;
  refreshActiveSemesterData: (semesterId?: string) => Promise<void>;
  flushPendingSync: () => Promise<void>;
  confirmLocalMigration: () => Promise<MigrationReport | null>;
  finishMigrationAndContinue: () => Promise<void>;
  skipLocalMigration: () => Promise<void>;
  resetInMemoryState: () => void;

  // Profile & Settings
  saveProfile: (profile: Omit<StudentProfile, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  completeOnboarding: (payload: {
    profile: Omit<StudentProfile, 'id' | 'createdAt' | 'updatedAt'>;
    semester: Omit<Semester, 'id' | 'isActive' | 'isArchived' | 'createdAt' | 'updatedAt'>;
    subjects: Omit<Subject, 'id' | 'semesterId' | 'createdAt' | 'updatedAt'>[];
    slots: {
      tempSubjectIndex: number;
      weekday: TimetableSlot['weekday'];
      startTime: string;
      endTime: string;
      lectureType: TimetableSlot['lectureType'];
      batch?: string;
      room?: string;
    }[];
  }) => Promise<void>;

  // Semester management
  createSemester: (
    data: Omit<Semester, 'id' | 'isActive' | 'isArchived' | 'createdAt' | 'updatedAt'>,
    copySubjectsFromSemesterId?: string
  ) => Promise<Semester>;
  switchSemester: (semesterId: string) => Promise<void>;
  updateSemester: (semesterId: string, patch: Partial<Semester>) => Promise<void>;
  archiveSemester: (semesterId: string, archived: boolean) => Promise<void>;
  regenerateSemesterSchedule: (fromTodayOnly?: boolean) => Promise<{ added: number; deleted: number; total: number }>;

  // Subjects
  addSubject: (data: Omit<Subject, 'id' | 'semesterId' | 'createdAt' | 'updatedAt'>) => Promise<Subject>;
  updateSubject: (id: string, patch: Partial<Subject>) => Promise<void>;
  deleteSubject: (id: string) => Promise<void>;

  // Timetable
  addTimetableSlot: (data: Omit<TimetableSlot, 'id' | 'semesterId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateTimetableSlot: (id: string, patch: Partial<TimetableSlot>) => Promise<void>;
  deleteTimetableSlot: (id: string) => Promise<void>;
  duplicateTimetableSlot: (id: TimetableSlot['id'], targetWeekday: TimetableSlot['weekday']) => Promise<void>;

  // Holidays
  addHoliday: (data: Omit<Holiday, 'id' | 'semesterId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  addHolidaysBulk: (items: Holiday[]) => Promise<void>;
  updateHoliday: (id: string, patch: Partial<Holiday>) => Promise<void>;
  deleteHoliday: (id: string) => Promise<void>;

  // Attendance
  markSessionStatus: (sessionId: string, newStatus: AttendanceStatus, reason?: string) => Promise<void>;
  bulkMarkDateStatus: (date: string, newStatus: 'PRESENT' | 'ABSENT', reason?: string) => Promise<void>;

  // Exceptions & Calendar Events
  addTimetableException: (data: Omit<TimetableException, 'id' | 'semesterId' | 'createdAt'>) => Promise<void>;
  addCalendarEvent: (data: Omit<CalendarEvent, 'id' | 'semesterId' | 'createdAt'>) => Promise<void>;
  deleteCalendarEvent: (id: string) => Promise<void>;

  // Reset
  resetAllData: () => Promise<void>;
}

function applyThemeClass(theme: 'dark' | 'light') {
  const root = document.documentElement;
  if (theme === 'light') {
    root.classList.remove('dark');
    root.classList.add('light');
  } else {
    root.classList.remove('light');
    root.classList.add('dark');
  }
}

async function triggerSync(
  userId: string | null,
  set: (partial: Partial<AttendWiseState>) => void
) {
  if (!userId) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    set({ syncStatus: 'OFFLINE' });
    return;
  }
  set({ syncStatus: 'SYNCING' });
  const status = await flushSyncQueue(userId);
  set({ syncStatus: status });
}

async function enqueueSessionSyncDelta(
  userId: string | null,
  addedSessions: LectureSession[],
  deletedIds: string[]
) {
  if (!userId) return;
  for (const id of deletedIds) {
    await enqueueSyncDelete(userId, 'lecture_sessions', id);
  }
  for (const s of addedSessions) {
    await enqueueSyncUpsert(
      userId,
      'lecture_sessions',
      s.id,
      toCloudSession(s, userId)
    );
  }
}

export const useAttendWiseStore = create<AttendWiseState>((set, get) => ({
  isInitialized: false,
  isLoading: true,
  error: null,

  currentUserId: null,
  syncStatus: 'IDLE',
  pendingMigration: null,
  migrationProgress: null,
  migrationReport: null,

  profile: null,
  settings: null,
  semesters: [],
  activeSemester: null,

  subjects: [],
  timetableSlots: [],
  holidays: [],
  sessions: [],
  attendanceHistory: [],
  exceptions: [],
  calendarEvents: [],

  initialize: async (userId = null) => {
    set({ isLoading: true, error: null, currentUserId: userId ?? null });
    try {
      if (userId) {
        const migration = await detectPendingLocalMigration();
        if (migration.hasLocalData) {
          set({ pendingMigration: migration });
        } else {
          set({ syncStatus: 'SYNCING' });
          await pullCloudToLocal(userId);
          set({ syncStatus: 'SAVED' });
        }
      }

      const settings = await ensureDefaultSettings();
      applyThemeClass(settings.theme);

      const [profiles, semesters] = await Promise.all([
        db.studentProfile.toArray(),
        db.semesters.toArray(),
      ]);

      const profile = profiles[0] ?? null;
      const sortedSemesters = [...semesters].sort((a, b) =>
        b.startDate.localeCompare(a.startDate)
      );
      const activeSemester =
        sortedSemesters.find((s) => s.isActive && !s.isArchived) ??
        sortedSemesters.find((s) => !s.isArchived) ??
        sortedSemesters[0] ??
        null;

      set({
        profile,
        settings,
        semesters: sortedSemesters,
        activeSemester,
      });

      if (activeSemester) {
        await get().refreshActiveSemesterData(activeSemester.id);
      }

      set({ isInitialized: true, isLoading: false });
    } catch (err) {
      set({
        error: err instanceof Error ? err.message : 'Failed to initialize database.',
        isLoading: false,
        isInitialized: true,
        syncStatus: 'ERROR',
      });
    }
  },

  flushPendingSync: async () => {
    const userId = get().currentUserId;
    await triggerSync(userId, set);
  },

  confirmLocalMigration: async () => {
    const userId = get().currentUserId;
    if (!userId) return null;
    set({ syncStatus: 'SYNCING', migrationReport: null });
    const report = await migrateLocalDataToCloud(userId, (progress) => {
      set({ migrationProgress: progress });
    });
    set({
      migrationReport: report,
      migrationProgress: null,
      syncStatus: report.success ? 'SAVED' : 'ERROR',
    });
    return report;
  },

  finishMigrationAndContinue: async () => {
    const userId = get().currentUserId;
    if (!userId) return;
    set({ pendingMigration: null, migrationReport: null, migrationProgress: null });
    await get().initialize(userId);
  },

  skipLocalMigration: async () => {
    const userId = get().currentUserId;
    if (!userId) return;
    set({ isLoading: true, syncStatus: 'SYNCING' });
    await setLocalOwnerUserId(userId);
    await pullCloudToLocal(userId);
    set({
      pendingMigration: null,
      migrationReport: null,
      migrationProgress: null,
      syncStatus: 'SAVED',
    });
    await get().initialize(userId);
  },

  resetInMemoryState: () => {
    set({
      isInitialized: false,
      currentUserId: null,
      syncStatus: 'IDLE',
      pendingMigration: null,
      profile: null,
      semesters: [],
      activeSemester: null,
      subjects: [],
      timetableSlots: [],
      holidays: [],
      sessions: [],
      attendanceHistory: [],
      exceptions: [],
      calendarEvents: [],
    });
  },

  refreshActiveSemesterData: async (semesterId?: string) => {
    const targetId = semesterId ?? get().activeSemester?.id;
    if (!targetId) {
      set({
        subjects: [],
        timetableSlots: [],
        holidays: [],
        sessions: [],
        attendanceHistory: [],
        exceptions: [],
        calendarEvents: [],
      });
      return;
    }

    const [
      subjects,
      timetableSlots,
      holidays,
      sessions,
      attendanceHistory,
      exceptions,
      calendarEvents,
    ] = await Promise.all([
      db.subjects.where('semesterId').equals(targetId).toArray(),
      db.timetableSlots.where('semesterId').equals(targetId).toArray(),
      db.holidays.where('semesterId').equals(targetId).toArray(),
      db.lectureSessions.where('semesterId').equals(targetId).toArray(),
      db.attendanceHistory.where('semesterId').equals(targetId).toArray(),
      db.timetableExceptions.where('semesterId').equals(targetId).toArray(),
      db.calendarEvents.where('semesterId').equals(targetId).toArray(),
    ]);

    set({
      subjects,
      timetableSlots,
      holidays,
      sessions,
      attendanceHistory: attendanceHistory.sort((a, b) =>
        b.changedAt.localeCompare(a.changedAt)
      ),
      exceptions,
      calendarEvents,
    });
  },

  saveProfile: async (data) => {
    const now = new Date().toISOString();
    const existing = get().profile;
    const updated: StudentProfile = {
      id: existing?.id ?? 'default-student',
      ...data,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    await db.studentProfile.put(updated);
    set({ profile: updated });

    const userId = get().currentUserId;
    if (userId) {
      await enqueueSyncUpsert(userId, 'profiles', userId, {
        id: userId,
        full_name: updated.name ?? null,
        college_name: updated.collegeName || null,
        department: updated.department || null,
        academic_year: updated.academicYear || null,
        current_semester_label: updated.currentSemesterLabel || null,
        updated_at: now,
      });
      await triggerSync(userId, set);
    }
  },

  updateSettings: async (patch) => {
    const current = get().settings ?? (await ensureDefaultSettings());
    const updated: AppSettings = {
      ...current,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await db.appSettings.put(updated);
    applyThemeClass(updated.theme);
    set({ settings: updated });

    const userId = get().currentUserId;
    if (userId) {
      await enqueueSyncUpsert(
        userId,
        'user_settings',
        userId,
        toCloudSettings(updated, userId)
      );
      await triggerSync(userId, set);
    }
  },

  completeOnboarding: async ({ profile, semester, subjects, slots }) => {
    const now = new Date().toISOString();
    const semesterId = crypto.randomUUID();

    const studentEntity: StudentProfile = {
      id: 'default-student',
      ...profile,
      createdAt: now,
      updatedAt: now,
    };

    const semesterEntity: Semester = {
      id: semesterId,
      ...semester,
      isActive: true,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };

    const subjectEntities: Subject[] = subjects.map((sub) => ({
      id: crypto.randomUUID(),
      semesterId,
      ...sub,
      createdAt: now,
      updatedAt: now,
    }));

    const slotEntities: TimetableSlot[] = slots
      .filter((sl) => subjectEntities[sl.tempSubjectIndex])
      .map((sl) => ({
        id: crypto.randomUUID(),
        semesterId,
        subjectId: subjectEntities[sl.tempSubjectIndex].id,
        weekday: sl.weekday,
        startTime: sl.startTime,
        endTime: sl.endTime,
        lectureType: sl.lectureType,
        batch: sl.batch,
        room: sl.room,
        createdAt: now,
        updatedAt: now,
      }));

    const currentSettings = get().settings ?? (await ensureDefaultSettings());
    const updatedSettings: AppSettings = {
      ...currentSettings,
      defaultAttendanceThreshold: semester.minAttendancePercent,
      defaultWorkingDays: semester.workingDays,
      onboardingCompleted: true,
      updatedAt: now,
    };

    await db.transaction(
      'rw',
      [db.studentProfile, db.semesters, db.subjects, db.timetableSlots, db.appSettings],
      async () => {
        await db.studentProfile.put(studentEntity);
        await db.semesters.put(semesterEntity);
        if (subjectEntities.length) await db.subjects.bulkPut(subjectEntities);
        if (slotEntities.length) await db.timetableSlots.bulkPut(slotEntities);
        await db.appSettings.put(updatedSettings);
      }
    );

    const syncRes = await syncSemesterLectures(semesterId);

    const userId = get().currentUserId;
    if (userId) {
      await setLocalOwnerUserId(userId);
      await enqueueSyncUpsert(userId, 'profiles', userId, {
        id: userId,
        full_name: studentEntity.name ?? null,
        college_name: studentEntity.collegeName || null,
        department: studentEntity.department || null,
        academic_year: studentEntity.academicYear || null,
        current_semester_label: studentEntity.currentSemesterLabel || null,
        updated_at: now,
      });
      await enqueueSyncUpsert(
        userId,
        'semesters',
        semesterEntity.id,
        toCloudSemester(semesterEntity, userId)
      );
      for (const s of subjectEntities) {
        await enqueueSyncUpsert(userId, 'subjects', s.id, toCloudSubject(s, userId));
      }
      for (const sl of slotEntities) {
        await enqueueSyncUpsert(
          userId,
          'timetable_slots',
          sl.id,
          toCloudSlot(sl, userId)
        );
      }
      await enqueueSessionSyncDelta(
        userId,
        syncRes.addedSessions,
        syncRes.deletedIds
      );
      await enqueueSyncUpsert(
        userId,
        'user_settings',
        userId,
        toCloudSettings(updatedSettings, userId)
      );
      await triggerSync(userId, set);
    }

    const allSemesters = await db.semesters.toArray();
    set({
      profile: studentEntity,
      settings: updatedSettings,
      semesters: allSemesters,
      activeSemester: semesterEntity,
    });
    await get().refreshActiveSemesterData(semesterId);
  },

  createSemester: async (data, copySubjectsFromSemesterId) => {
    const now = new Date().toISOString();
    const newId = crypto.randomUUID();

    const existingSemesters = await db.semesters.toArray();
    const deactivated = existingSemesters.map((s) => ({
      ...s,
      isActive: false,
      updatedAt: now,
    }));

    const newSemester: Semester = {
      id: newId,
      ...data,
      isActive: true,
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    };

    let copiedSubjects: Subject[] = [];
    if (copySubjectsFromSemesterId) {
      const sourceSubjects = await db.subjects
        .where('semesterId')
        .equals(copySubjectsFromSemesterId)
        .toArray();
      copiedSubjects = sourceSubjects.map((s) => ({
        ...s,
        id: crypto.randomUUID(),
        semesterId: newId,
        createdAt: now,
        updatedAt: now,
      }));
    }

    await db.transaction('rw', [db.semesters, db.subjects], async () => {
      if (deactivated.length) await db.semesters.bulkPut(deactivated);
      await db.semesters.put(newSemester);
      if (copiedSubjects.length) await db.subjects.bulkPut(copiedSubjects);
    });

    const userId = get().currentUserId;
    if (userId) {
      for (const d of deactivated) {
        await enqueueSyncUpsert(userId, 'semesters', d.id, toCloudSemester(d, userId));
      }
      await enqueueSyncUpsert(
        userId,
        'semesters',
        newSemester.id,
        toCloudSemester(newSemester, userId)
      );
      for (const s of copiedSubjects) {
        await enqueueSyncUpsert(userId, 'subjects', s.id, toCloudSubject(s, userId));
      }
      await triggerSync(userId, set);
    }

    const allSemesters = [...deactivated, newSemester].sort((a, b) =>
      b.startDate.localeCompare(a.startDate)
    );
    set({ semesters: allSemesters, activeSemester: newSemester });
    await get().refreshActiveSemesterData(newId);
    return newSemester;
  },

  switchSemester: async (semesterId) => {
    const now = new Date().toISOString();
    const all = await db.semesters.toArray();
    const updated = all.map((s) => ({
      ...s,
      isActive: s.id === semesterId,
      updatedAt: now,
    }));
    await db.semesters.bulkPut(updated);

    const userId = get().currentUserId;
    if (userId) {
      for (const s of updated) {
        await enqueueSyncUpsert(userId, 'semesters', s.id, toCloudSemester(s, userId));
      }
      await triggerSync(userId, set);
    }

    const active = updated.find((s) => s.id === semesterId) ?? null;
    set({
      semesters: updated.sort((a, b) => b.startDate.localeCompare(a.startDate)),
      activeSemester: active,
    });
    if (active) {
      await get().refreshActiveSemesterData(active.id);
    }
  },

  updateSemester: async (semesterId, patch) => {
    const existing = await db.semesters.get(semesterId);
    if (!existing) return;
    const updated: Semester = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await db.semesters.put(updated);
    const syncRes = await syncSemesterLectures(semesterId, {
      fromDate: getTodayLocalStr(),
    });

    const userId = get().currentUserId;
    if (userId) {
      await enqueueSyncUpsert(
        userId,
        'semesters',
        updated.id,
        toCloudSemester(updated, userId)
      );
      await enqueueSessionSyncDelta(
        userId,
        syncRes.addedSessions,
        syncRes.deletedIds
      );
      await triggerSync(userId, set);
    }

    const all = await db.semesters.toArray();
    set({
      semesters: all.sort((a, b) => b.startDate.localeCompare(a.startDate)),
      activeSemester:
        get().activeSemester?.id === semesterId ? updated : get().activeSemester,
    });
    if (get().activeSemester?.id === semesterId) {
      await get().refreshActiveSemesterData(semesterId);
    }
  },

  archiveSemester: async (semesterId, archived) => {
    const existing = await db.semesters.get(semesterId);
    if (!existing) return;
    const updated: Semester = {
      ...existing,
      isArchived: archived,
      isActive: archived ? false : existing.isActive,
      updatedAt: new Date().toISOString(),
    };
    await db.semesters.put(updated);

    const userId = get().currentUserId;
    if (userId) {
      await enqueueSyncUpsert(
        userId,
        'semesters',
        updated.id,
        toCloudSemester(updated, userId)
      );
    }

    const all = (await db.semesters.toArray()).sort((a, b) =>
      b.startDate.localeCompare(a.startDate)
    );
    let active = get().activeSemester;
    if (active?.id === semesterId && archived) {
      active = all.find((s) => !s.isArchived) ?? all[0] ?? null;
      if (active) {
        const nextActive = { ...active, isActive: true };
        await db.semesters.put(nextActive);
        if (userId) {
          await enqueueSyncUpsert(
            userId,
            'semesters',
            nextActive.id,
            toCloudSemester(nextActive, userId)
          );
        }
        active = nextActive;
      }
    } else if (active?.id === semesterId) {
      active = updated;
    }
    if (userId) {
      await triggerSync(userId, set);
    }
    set({ semesters: all, activeSemester: active });
    if (active) {
      await get().refreshActiveSemesterData(active.id);
    }
  },

  regenerateSemesterSchedule: async (fromTodayOnly = true) => {
    const active = get().activeSemester;
    if (!active) throw new Error('No active semester');
    const result = await syncSemesterLectures(
      active.id,
      fromTodayOnly ? { fromDate: getTodayLocalStr() } : {}
    );
    const userId = get().currentUserId;
    if (userId) {
      await enqueueSessionSyncDelta(userId, result.addedSessions, result.deletedIds);
      await triggerSync(userId, set);
    }
    await get().refreshActiveSemesterData(active.id);
    return { added: result.added, deleted: result.deleted, total: result.total };
  },

  addSubject: async (data) => {
    const active = get().activeSemester;
    if (!active) throw new Error('No active semester');
    const now = new Date().toISOString();
    const subject: Subject = {
      id: crypto.randomUUID(),
      semesterId: active.id,
      ...data,
      createdAt: now,
      updatedAt: now,
    };
    await db.subjects.put(subject);
    const userId = get().currentUserId;
    if (userId) {
      await enqueueSyncUpsert(
        userId,
        'subjects',
        subject.id,
        toCloudSubject(subject, userId)
      );
      await triggerSync(userId, set);
    }
    await get().refreshActiveSemesterData(active.id);
    return subject;
  },

  updateSubject: async (id, patch) => {
    const existing = await db.subjects.get(id);
    if (!existing) return;
    const updated: Subject = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await db.subjects.put(updated);
    const userId = get().currentUserId;
    if (userId) {
      await enqueueSyncUpsert(
        userId,
        'subjects',
        updated.id,
        toCloudSubject(updated, userId)
      );
      await triggerSync(userId, set);
    }
    await get().refreshActiveSemesterData(existing.semesterId);
  },

  deleteSubject: async (id) => {
    const existing = await db.subjects.get(id);
    if (!existing) return;
    const slots = await db.timetableSlots.where('subjectId').equals(id).toArray();
    const pendingIds = (
      await db.lectureSessions.where('subjectId').equals(id).toArray()
    )
      .filter((s) => s.status === 'PENDING')
      .map((s) => s.id);

    await db.transaction(
      'rw',
      [db.subjects, db.timetableSlots, db.lectureSessions],
      async () => {
        await db.subjects.delete(id);
        await db.timetableSlots.where('subjectId').equals(id).delete();
        if (pendingIds.length) {
          await db.lectureSessions.bulkDelete(pendingIds);
        }
      }
    );

    const userId = get().currentUserId;
    if (userId) {
      for (const sid of pendingIds) {
        await enqueueSyncDelete(userId, 'lecture_sessions', sid);
      }
      for (const sl of slots) {
        await enqueueSyncDelete(userId, 'timetable_slots', sl.id);
      }
      await enqueueSyncDelete(userId, 'subjects', id);
      await triggerSync(userId, set);
    }
    await get().refreshActiveSemesterData(existing.semesterId);
  },

  addTimetableSlot: async (data) => {
    const active = get().activeSemester;
    if (!active) throw new Error('No active semester');
    const now = new Date().toISOString();
    const slot: TimetableSlot = {
      id: crypto.randomUUID(),
      semesterId: active.id,
      ...data,
      createdAt: now,
      updatedAt: now,
    };
    await db.timetableSlots.put(slot);
    const syncRes = await syncSemesterLectures(active.id, {
      fromDate: getTodayLocalStr(),
    });
    const userId = get().currentUserId;
    if (userId) {
      await enqueueSyncUpsert(
        userId,
        'timetable_slots',
        slot.id,
        toCloudSlot(slot, userId)
      );
      await enqueueSessionSyncDelta(
        userId,
        syncRes.addedSessions,
        syncRes.deletedIds
      );
      await triggerSync(userId, set);
    }
    await get().refreshActiveSemesterData(active.id);
  },

  updateTimetableSlot: async (id, patch) => {
    const existing = await db.timetableSlots.get(id);
    if (!existing) return;
    const updated: TimetableSlot = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await db.timetableSlots.put(updated);
    const syncRes = await syncSemesterLectures(existing.semesterId, {
      fromDate: getTodayLocalStr(),
    });
    const userId = get().currentUserId;
    if (userId) {
      await enqueueSyncUpsert(
        userId,
        'timetable_slots',
        updated.id,
        toCloudSlot(updated, userId)
      );
      await enqueueSessionSyncDelta(
        userId,
        syncRes.addedSessions,
        syncRes.deletedIds
      );
      await triggerSync(userId, set);
    }
    await get().refreshActiveSemesterData(existing.semesterId);
  },

  deleteTimetableSlot: async (id) => {
    const existing = await db.timetableSlots.get(id);
    if (!existing) return;
    await db.timetableSlots.delete(id);
    const syncRes = await syncSemesterLectures(existing.semesterId, {
      fromDate: getTodayLocalStr(),
    });
    const userId = get().currentUserId;
    if (userId) {
      await enqueueSyncDelete(userId, 'timetable_slots', id);
      await enqueueSessionSyncDelta(
        userId,
        syncRes.addedSessions,
        syncRes.deletedIds
      );
      await triggerSync(userId, set);
    }
    await get().refreshActiveSemesterData(existing.semesterId);
  },

  duplicateTimetableSlot: async (id, targetWeekday) => {
    const existing = await db.timetableSlots.get(id);
    if (!existing) return;
    const now = new Date().toISOString();
    const copy: TimetableSlot = {
      ...existing,
      id: crypto.randomUUID(),
      weekday: targetWeekday,
      createdAt: now,
      updatedAt: now,
    };
    await db.timetableSlots.put(copy);
    const syncRes = await syncSemesterLectures(existing.semesterId, {
      fromDate: getTodayLocalStr(),
    });
    const userId = get().currentUserId;
    if (userId) {
      await enqueueSyncUpsert(
        userId,
        'timetable_slots',
        copy.id,
        toCloudSlot(copy, userId)
      );
      await enqueueSessionSyncDelta(
        userId,
        syncRes.addedSessions,
        syncRes.deletedIds
      );
      await triggerSync(userId, set);
    }
    await get().refreshActiveSemesterData(existing.semesterId);
  },

  addHoliday: async (data) => {
    const active = get().activeSemester;
    if (!active) throw new Error('No active semester');
    const existingHolidays = get().holidays;
    const duplicate = existingHolidays.find(
      (h) =>
        h.semesterId === active.id &&
        h.verificationStatus !== 'REJECTED' &&
        data.startDate <= h.endDate &&
        data.endDate >= h.startDate
    );
    if (duplicate) {
      throw new Error(
        `A holiday ("${duplicate.title}") already exists on this date.`
      );
    }
    const now = new Date().toISOString();
    const holiday: Holiday = {
      id: crypto.randomUUID(),
      semesterId: active.id,
      ...data,
      createdAt: now,
      updatedAt: now,
    };
    await db.holidays.put(holiday);
    const syncRes = await syncSemesterLectures(active.id, {
      fromDate: getTodayLocalStr(),
    });
    const userId = get().currentUserId;
    if (userId) {
      await enqueueSyncUpsert(
        userId,
        'holidays',
        holiday.id,
        toCloudHoliday(holiday, userId)
      );
      await enqueueSessionSyncDelta(
        userId,
        syncRes.addedSessions,
        syncRes.deletedIds
      );
      await triggerSync(userId, set);
    }
    await get().refreshActiveSemesterData(active.id);
  },

  addHolidaysBulk: async (items) => {
    const active = get().activeSemester;
    if (!active || items.length === 0) return;
    await db.holidays.bulkPut(items);
    const syncRes = await syncSemesterLectures(active.id, {
      fromDate: getTodayLocalStr(),
    });
    const userId = get().currentUserId;
    if (userId) {
      for (const h of items) {
        await enqueueSyncUpsert(userId, 'holidays', h.id, toCloudHoliday(h, userId));
      }
      await enqueueSessionSyncDelta(
        userId,
        syncRes.addedSessions,
        syncRes.deletedIds
      );
      await triggerSync(userId, set);
    }
    await get().refreshActiveSemesterData(active.id);
  },

  updateHoliday: async (id, patch) => {
    const existing = await db.holidays.get(id);
    if (!existing) return;
    const updated: Holiday = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    await db.holidays.put(updated);
    const syncRes = await syncSemesterLectures(existing.semesterId, {
      fromDate: getTodayLocalStr(),
    });
    const userId = get().currentUserId;
    if (userId) {
      await enqueueSyncUpsert(
        userId,
        'holidays',
        updated.id,
        toCloudHoliday(updated, userId)
      );
      await enqueueSessionSyncDelta(
        userId,
        syncRes.addedSessions,
        syncRes.deletedIds
      );
      await triggerSync(userId, set);
    }
    await get().refreshActiveSemesterData(existing.semesterId);
  },

  deleteHoliday: async (id) => {
    const existing = await db.holidays.get(id);
    if (!existing) return;
    await db.holidays.delete(id);
    const syncRes = await syncSemesterLectures(existing.semesterId, {
      fromDate: existing.startDate,
    });
    const userId = get().currentUserId;
    if (userId) {
      await enqueueSyncDelete(userId, 'holidays', id);
      await enqueueSessionSyncDelta(
        userId,
        syncRes.addedSessions,
        syncRes.deletedIds
      );
      await triggerSync(userId, set);
    }
    await get().refreshActiveSemesterData(existing.semesterId);
  },

  markSessionStatus: async (sessionId, newStatus, reason) => {
    const session = await db.lectureSessions.get(sessionId);
    if (!session || session.status === newStatus) return;

    const now = new Date().toISOString();
    const historyEntry: AttendanceHistory = {
      id: crypto.randomUUID(),
      sessionId: session.id,
      semesterId: session.semesterId,
      subjectId: session.subjectId,
      previousStatus: session.status,
      newStatus,
      changedAt: now,
      reason,
    };

    const updated: LectureSession = {
      ...session,
      status: newStatus,
      updatedAt: now,
    };

    await db.transaction(
      'rw',
      [db.lectureSessions, db.attendanceHistory],
      async () => {
        await db.lectureSessions.put(updated);
        await db.attendanceHistory.put(historyEntry);
      }
    );

    const userId = get().currentUserId;
    if (userId) {
      await enqueueSyncUpsert(
        userId,
        'lecture_sessions',
        updated.id,
        toCloudSession(updated, userId)
      );
      await enqueueSyncUpsert(
        userId,
        'attendance_history',
        historyEntry.id,
        toCloudHistory(historyEntry, userId)
      );
      await triggerSync(userId, set);
    }

    await get().refreshActiveSemesterData(session.semesterId);
  },

  bulkMarkDateStatus: async (date, newStatus, reason) => {
    const active = get().activeSemester;
    if (!active) return;
    const daySessions = get().sessions.filter(
      (s) => s.date === date && s.status !== 'CANCELLED' && s.status !== newStatus
    );
    if (daySessions.length === 0) return;

    const now = new Date().toISOString();
    const updatedSessions: LectureSession[] = [];
    const historyEntries: AttendanceHistory[] = [];

    for (const s of daySessions) {
      historyEntries.push({
        id: crypto.randomUUID(),
        sessionId: s.id,
        semesterId: s.semesterId,
        subjectId: s.subjectId,
        previousStatus: s.status,
        newStatus,
        changedAt: now,
        reason: reason ?? 'Bulk day update',
      });
      updatedSessions.push({
        ...s,
        status: newStatus,
        updatedAt: now,
      });
    }

    await db.transaction(
      'rw',
      [db.lectureSessions, db.attendanceHistory],
      async () => {
        await db.lectureSessions.bulkPut(updatedSessions);
        await db.attendanceHistory.bulkPut(historyEntries);
      }
    );

    const userId = get().currentUserId;
    if (userId) {
      for (const s of updatedSessions) {
        await enqueueSyncUpsert(
          userId,
          'lecture_sessions',
          s.id,
          toCloudSession(s, userId)
        );
      }
      for (const h of historyEntries) {
        await enqueueSyncUpsert(
          userId,
          'attendance_history',
          h.id,
          toCloudHistory(h, userId)
        );
      }
      await triggerSync(userId, set);
    }

    await get().refreshActiveSemesterData(active.id);
  },

  addTimetableException: async (data) => {
    const active = get().activeSemester;
    if (!active) throw new Error('No active semester');
    const exception: TimetableException = {
      id: crypto.randomUUID(),
      semesterId: active.id,
      ...data,
      createdAt: new Date().toISOString(),
    };
    await db.timetableExceptions.put(exception);
    const syncRes = await syncSemesterLectures(active.id);

    const userId = get().currentUserId;
    if (userId) {
      await enqueueSyncUpsert(
        userId,
        'timetable_exceptions',
        exception.id,
        toCloudException(exception, userId)
      );
      await enqueueSessionSyncDelta(
        userId,
        syncRes.addedSessions,
        syncRes.deletedIds
      );
      await triggerSync(userId, set);
    }

    await get().refreshActiveSemesterData(active.id);
  },

  addCalendarEvent: async (data) => {
    const active = get().activeSemester;
    if (!active) throw new Error('No active semester');
    const event: CalendarEvent = {
      id: crypto.randomUUID(),
      semesterId: active.id,
      ...data,
      createdAt: new Date().toISOString(),
    };
    await db.calendarEvents.put(event);
    const userId = get().currentUserId;
    if (userId) {
      await enqueueSyncUpsert(
        userId,
        'calendar_events',
        event.id,
        toCloudEvent(event, userId)
      );
      await triggerSync(userId, set);
    }
    await get().refreshActiveSemesterData(active.id);
  },

  deleteCalendarEvent: async (id) => {
    const existing = await db.calendarEvents.get(id);
    if (!existing) return;
    await db.calendarEvents.delete(id);
    const userId = get().currentUserId;
    if (userId) {
      await enqueueSyncDelete(userId, 'calendar_events', id);
      await triggerSync(userId, set);
    }
    await get().refreshActiveSemesterData(existing.semesterId);
  },

  resetAllData: async () => {
    await clearAllDatabaseData();
    await get().initialize(get().currentUserId);
  },
}));
