import type {
  Holiday,
  LectureSession,
  Semester,
  Subject,
  TimetableSlot,
} from '@/types';
import {
  calculateAttendancePercentage,
  calculateMaxSafeConsecutiveAbsences,
  calculateRequiredRecoveryLectures,
  formatPercentage,
  isAcademicSubject,
  isSessionExcludedByHoliday,
} from '@/utils/attendanceCalculations';

export type BunkLevel = 'GREEN' | 'AMBER' | 'RED' | 'GREY';

export interface BunkSubjectResult {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  color: string;
  requiredPercentage: number;
  currentAttended: number;
  currentConducted: number;
  currentPercentage: number | null;
  simulatedNewAbsences: number;
  projectedAttended: number;
  projectedConducted: number;
  projectedPercentage: number | null;
  remainingSafeAbsences: number;
  recoveryLecturesNeeded: number;
  projectedSemesterEndPercentage: number | null;
  wouldBreachThreshold: boolean;
  level: BunkLevel;
}

export interface BunkSimulationInput {
  semester: Semester;
  subjects: Subject[];
  sessions: LectureSession[];
  timetableSlots: TimetableSlot[];
  /**
   * Explicit session IDs selected to simulate missing.
   * Deduplicated internally; cancelled and already-absent sessions are ignored.
   */
  selectedSessionIds: string[];
  holidays?: Holiday[];
  safetyMarginPercent?: number;
}

export interface BunkSimulationResult {
  level: BunkLevel;
  headline: string;
  message: string;
  disclaimer: string;
  selectedLectureCount: number;
  hasNoLecturesImpact: boolean;
  isUncertain: boolean;
  uncertaintyReasons: string[];
  currentOverallPercentage: number | null;
  projectedOverallPercentage: number | null;
  projectedOverallSemesterEndPercentage: number | null;
  totalRemainingSafeAbsencesNote: string;
  anySubjectBreaches: boolean;
  breachedSubjects: BunkSubjectResult[];
  subjectResults: BunkSubjectResult[];
}

/**
 * Pure TypeScript Smart Bunk Simulation Engine.
 * - Never mutates permanent attendance records.
 * - Excludes CANCELLED lectures.
 * - Ignores already ABSENT lectures when calculating new simulated absences.
 * - Ignores unselected future PENDING lectures in the miss calculation.
 * - Deduplicates selected session IDs.
 */
export function simulateBunkPlan(
  input: BunkSimulationInput
): BunkSimulationResult {
  const {
    semester,
    subjects,
    sessions,
    timetableSlots,
    selectedSessionIds,
    holidays = [],
    safetyMarginPercent = 2,
  } = input;

  const disclaimer =
    'This simulation is a mathematical projection based on your recorded schedule. Just remember that college attendance policies may have additional requirements.';

  const uniqueSelectedIds = new Set(selectedSessionIds);
  const academicSubjects = subjects.filter(isAcademicSubject);
  const academicSubjectIds = new Set(academicSubjects.map((s) => s.id));

  // Filter to semester academic sessions only (exclude OTHER and approved holidays)
  const semSessions = sessions.filter(
    (s) =>
      s.semesterId === semester.id &&
      academicSubjectIds.has(s.subjectId) &&
      !isSessionExcludedByHoliday(s, holidays)
  );

  // Eligible simulated absences: selected, not CANCELLED, and not already ABSENT
  // (We only simulate missing PENDING lectures; if a PRESENT lecture is passed, we don't double-count or mutate)
  const simulatedMissSessions = semSessions.filter(
    (s) =>
      uniqueSelectedIds.has(s.id) &&
      s.status === 'PENDING'
  );

  const uncertaintyReasons: string[] = [];
  if (academicSubjects.length === 0) {
    uncertaintyReasons.push('No academic subjects are configured for this semester yet.');
  }
  if (timetableSlots.length === 0) {
    uncertaintyReasons.push(
      'Your weekly timetable is empty, so upcoming lectures might not be on the schedule yet.'
    );
  }

  let totalCurrentAttended = 0;
  let totalCurrentConducted = 0;
  let totalSimulatedNewAbsences = 0;
  let totalOtherRemainingPending = 0;

  const subjectResults: BunkSubjectResult[] = academicSubjects.map((sub) => {
    const requiredPercentage =
      sub.minAttendancePercent ?? semester.minAttendancePercent;
    const subSessions = semSessions.filter((s) => s.subjectId === sub.id);

    let currentAttended = 0;
    let currentAbsent = 0;
    let pendingCount = 0;

    for (const s of subSessions) {
      if (s.status === 'PRESENT') currentAttended += 1;
      else if (s.status === 'ABSENT') currentAbsent += 1;
      else if (s.status === 'PENDING') pendingCount += 1;
    }

    const currentConducted = currentAttended + currentAbsent;
    const simulatedForSubject = simulatedMissSessions.filter(
      (s) => s.subjectId === sub.id
    ).length;

    const otherRemainingPending = Math.max(0, pendingCount - simulatedForSubject);

    totalCurrentAttended += currentAttended;
    totalCurrentConducted += currentConducted;
    totalSimulatedNewAbsences += simulatedForSubject;
    totalOtherRemainingPending += otherRemainingPending;

    const projectedAttended = currentAttended;
    const projectedConducted = currentConducted + simulatedForSubject;

    const currentPercentage = calculateAttendancePercentage(
      currentAttended,
      currentConducted
    );
    const projectedPercentage = calculateAttendancePercentage(
      projectedAttended,
      projectedConducted
    );

    const remainingSafeAbsences = calculateMaxSafeConsecutiveAbsences(
      projectedAttended,
      projectedConducted,
      requiredPercentage
    );

    const recoveryLecturesNeeded = calculateRequiredRecoveryLectures(
      projectedAttended,
      projectedConducted,
      requiredPercentage
    );

    const projectedSemesterEndPercentage = calculateAttendancePercentage(
      projectedAttended + otherRemainingPending,
      projectedConducted + otherRemainingPending
    );

    const wouldBreachThreshold =
      projectedPercentage !== null && projectedPercentage < requiredPercentage;

    let level: BunkLevel = 'GREY';
    if (projectedPercentage === null) {
      level = 'GREY';
    } else if (wouldBreachThreshold) {
      level = 'RED';
    } else if (
      remainingSafeAbsences === 0 ||
      projectedPercentage < requiredPercentage + safetyMarginPercent
    ) {
      level = 'AMBER';
    } else {
      level = 'GREEN';
    }

    return {
      subjectId: sub.id,
      subjectName: sub.name,
      subjectCode: sub.code,
      color: sub.color,
      requiredPercentage,
      currentAttended,
      currentConducted,
      currentPercentage,
      simulatedNewAbsences: simulatedForSubject,
      projectedAttended,
      projectedConducted,
      projectedPercentage,
      remainingSafeAbsences,
      recoveryLecturesNeeded,
      projectedSemesterEndPercentage,
      wouldBreachThreshold,
      level,
    };
  });

  const currentOverallPercentage = calculateAttendancePercentage(
    totalCurrentAttended,
    totalCurrentConducted
  );
  const projectedOverallPercentage = calculateAttendancePercentage(
    totalCurrentAttended,
    totalCurrentConducted + totalSimulatedNewAbsences
  );
  const projectedOverallSemesterEndPercentage = calculateAttendancePercentage(
    totalCurrentAttended + totalOtherRemainingPending,
    totalCurrentConducted + totalSimulatedNewAbsences + totalOtherRemainingPending
  );

  // Check if any subject with simulated absences breaches or is close
  const affectedResults = subjectResults.filter(
    (r) => r.simulatedNewAbsences > 0
  );
  const breachedSubjects = subjectResults.filter((r) => r.wouldBreachThreshold);
  const anySubjectBreaches = breachedSubjects.length > 0;
  const hasNoLecturesImpact = totalSimulatedNewAbsences === 0;

  let level: BunkLevel;
  let headline: string;
  let message: string;

  if (academicSubjects.length === 0 || (totalCurrentConducted === 0 && totalSimulatedNewAbsences === 0)) {
    level = 'GREY';
    headline = 'Insufficient Data';
    message =
      "I don't have enough information to safely calculate this yet. Add your timetable and mark a few lectures first!";
  } else if (hasNoLecturesImpact) {
    level = 'GREEN';
    headline = 'No Attendance Impact';
    message =
      'There are no pending academic lectures in your selection, so skipping this selection causes zero attendance impact.';
  } else if (anySubjectBreaches) {
    level = 'RED';
    headline = 'Attendance at Risk';
    const breachedNames = breachedSubjects
      .map((b) => `${b.subjectCode} (${formatPercentage(b.projectedPercentage)} < ${b.requiredPercentage}%)`)
      .join(', ');
    message = `Bro, let's not risk this one. Missing these lectures could take ${breachedNames} below the limit.`;
  } else if (
    affectedResults.some((r) => r.level === 'AMBER') ||
    (projectedOverallPercentage !== null &&
      projectedOverallPercentage <
        semester.minAttendancePercent + safetyMarginPercent)
  ) {
    level = 'AMBER';
    headline = 'Getting Close';
    message =
      'Maybe check this subject before taking another break. You stay above the limit, but flexibility is tight.';
  } else if (affectedResults.some((r) => r.level === 'GREY')) {
    level = 'GREY';
    headline = 'Need More Data';
    message =
      "I don't have enough conducted lecture history for one or more selected subjects to safely guarantee this bunk.";
  } else {
    level = 'GREEN';
    headline = 'Safe';
    message =
      "Bro, you're looking good. You've got some breathing room!";
  }

  const minSafe =
    affectedResults.length > 0
      ? Math.min(...affectedResults.map((r) => r.remainingSafeAbsences))
      : subjectResults.length > 0
        ? Math.min(...subjectResults.map((r) => r.remainingSafeAbsences))
        : 0;

  const totalRemainingSafeAbsencesNote =
    affectedResults.length > 0
      ? `Lowest remaining safe consecutive absences among selected subjects: ${minSafe}`
      : `Lowest remaining safe consecutive absences across subjects: ${minSafe}`;

  return {
    level,
    headline,
    message,
    disclaimer,
    selectedLectureCount: totalSimulatedNewAbsences,
    hasNoLecturesImpact,
    isUncertain: uncertaintyReasons.length > 0,
    uncertaintyReasons,
    currentOverallPercentage,
    projectedOverallPercentage,
    projectedOverallSemesterEndPercentage,
    totalRemainingSafeAbsencesNote,
    anySubjectBreaches,
    breachedSubjects,
    subjectResults,
  };
}
