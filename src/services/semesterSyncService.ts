import { db } from '@/db/database';
import type { LectureSession } from '@/types';
import { planSemesterLectureGeneration } from '@/utils/lectureGenerator';
import type { GenerateLecturesOptions } from '@/utils/lectureGenerator';

export async function syncSemesterLectures(
  semesterId: string,
  options: GenerateLecturesOptions = {}
): Promise<{
  added: number;
  deleted: number;
  total: number;
  addedSessions: LectureSession[];
  deletedIds: string[];
}> {
  const semester = await db.semesters.get(semesterId);
  if (!semester) {
    throw new Error('Semester not found');
  }

  const [timetableSlots, holidays, exceptions, existingSessions] = await Promise.all([
    db.timetableSlots.where('semesterId').equals(semesterId).toArray(),
    db.holidays.where('semesterId').equals(semesterId).toArray(),
    db.timetableExceptions.where('semesterId').equals(semesterId).toArray(),
    db.lectureSessions.where('semesterId').equals(semesterId).toArray(),
  ]);

  const plan = planSemesterLectureGeneration(
    semester,
    timetableSlots,
    holidays,
    exceptions,
    existingSessions,
    options
  );

  await db.transaction('rw', db.lectureSessions, async () => {
    if (plan.sessionIdsToDelete.length > 0) {
      await db.lectureSessions.bulkDelete(plan.sessionIdsToDelete);
    }
    if (plan.sessionsToAdd.length > 0) {
      await db.lectureSessions.bulkAdd(plan.sessionsToAdd);
    }
  });

  return {
    added: plan.sessionsToAdd.length,
    deleted: plan.sessionIdsToDelete.length,
    total: plan.totalExpectedAfterSync,
    addedSessions: plan.sessionsToAdd,
    deletedIds: plan.sessionIdsToDelete,
  };
}
