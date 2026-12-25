import type {
  Holiday,
  LectureSession,
  OverallAttendanceMetrics,
  Subject,
  SubjectAttendanceMetrics,
} from '@/types';

/**
 * Returns true if the subject is an academic subject that counts toward attendance.
 * Non-academic `OTHER` entries (Library, Self-Study, Clubs, etc.) are strictly excluded.
 */
export function isAcademicSubject(subject: Subject | undefined): boolean {
  return Boolean(subject && subject.type !== 'OTHER');
}

/**
 * Returns true if a session falls on an approved holiday for its semester.
 */
export function isSessionExcludedByHoliday(
  session: Pick<LectureSession, 'semesterId' | 'date'>,
  holidays: Holiday[]
): boolean {
  return holidays.some(
    (h) =>
      h.semesterId === session.semesterId &&
      h.verificationStatus === 'APPROVED' &&
      session.date >= h.startDate &&
      session.date <= h.endDate
  );
}

/**
 * Computes raw unrounded attendance percentage.
 * Returns null when totalConducted is 0 (never NaN or Infinity).
 */
export function calculateAttendancePercentage(
  attended: number,
  conducted: number
): number | null {
  if (conducted <= 0 || attended < 0) {
    return null;
  }
  return (attended / conducted) * 100;
}

/**
 * Formats an optional percentage safely for display.
 */
export function formatPercentage(value: number | null, decimals = 1): string {
  if (value === null || !Number.isFinite(value)) {
    return '—';
  }
  return `${value.toFixed(decimals)}%`;
}

/**
 * Computes the maximum number of additional consecutive absences a student can take
 * while keeping attendance >= requiredPercent.
 * Uses exact integer cross-multiplication to avoid floating-point rounding bugs.
 */
export function calculateMaxSafeConsecutiveAbsences(
  attended: number,
  conducted: number,
  requiredPercent: number
): number {
  if (conducted <= 0 || requiredPercent <= 0) {
    return 0;
  }
  if (attended * 100 < requiredPercent * conducted) {
    return 0;
  }
  if (requiredPercent >= 100) {
    return 0;
  }

  let k = Math.floor((attended * 100) / requiredPercent - conducted);
  if (k < 0) k = 0;

  while (attended * 100 >= requiredPercent * (conducted + k + 1)) {
    k += 1;
  }
  while (k > 0 && attended * 100 < requiredPercent * (conducted + k)) {
    k -= 1;
  }
  return k;
}

/**
 * Computes the minimum number of consecutive future lectures that must be attended
 * to recover attendance to >= requiredPercent.
 * Returns 0 if already at or above target, or -1 if mathematically impossible (e.g. 100% target with prior absences).
 */
export function calculateRequiredRecoveryLectures(
  attended: number,
  conducted: number,
  requiredPercent: number
): number {
  if (conducted <= 0) {
    return 0;
  }
  if (attended * 100 >= requiredPercent * conducted) {
    return 0;
  }
  if (requiredPercent >= 100) {
    return -1;
  }

  const numerator = requiredPercent * conducted - attended * 100;
  const denominator = 100 - requiredPercent;
  let r = Math.ceil(numerator / denominator);
  if (r < 0) r = 0;

  while ((attended + r) * 100 < requiredPercent * (conducted + r)) {
    r += 1;
  }
  while (r > 0 && (attended + r - 1) * 100 >= requiredPercent * (conducted + r - 1)) {
    r -= 1;
  }
  return r;
}

export function calculateSubjectMetrics(
  subject: Subject,
  sessions: LectureSession[],
  semesterDefaultThreshold: number,
  safetyMarginPercent = 2,
  holidays: Holiday[] = []
): SubjectAttendanceMetrics {
  const requiredPercentage =
    subject.minAttendancePercent ?? semesterDefaultThreshold;

  if (!isAcademicSubject(subject)) {
    return {
      subjectId: subject.id,
      subjectName: subject.name,
      subjectCode: subject.code,
      subjectType: subject.type,
      color: subject.color,
      requiredPercentage,
      totalScheduled: 0,
      totalConducted: 0,
      totalAttended: 0,
      totalAbsent: 0,
      totalCancelled: 0,
      totalPending: 0,
      remainingExpected: 0,
      currentPercentage: null,
      maxSafeConsecutiveAbsences: 0,
      requiredRecoveryLectures: 0,
      projectedEndPercentage: null,
      projectedEndIfMissedAll: null,
      status: 'NO_DATA',
    };
  }

  const subjectSessions = sessions.filter(
    (s) =>
      s.subjectId === subject.id &&
      !isSessionExcludedByHoliday(s, holidays)
  );

  let totalAttended = 0;
  let totalAbsent = 0;
  let totalCancelled = 0;
  let totalPending = 0;

  for (const s of subjectSessions) {
    if (s.status === 'PRESENT') totalAttended += 1;
    else if (s.status === 'ABSENT') totalAbsent += 1;
    else if (s.status === 'CANCELLED') totalCancelled += 1;
    else if (s.status === 'PENDING') totalPending += 1;
  }

  const totalScheduled = subjectSessions.length;
  const totalConducted = totalAttended + totalAbsent;
  const remainingExpected = totalPending;
  const currentPercentage = calculateAttendancePercentage(
    totalAttended,
    totalConducted
  );

  const maxSafeConsecutiveAbsences = calculateMaxSafeConsecutiveAbsences(
    totalAttended,
    totalConducted,
    requiredPercentage
  );

  const requiredRecoveryLectures = calculateRequiredRecoveryLectures(
    totalAttended,
    totalConducted,
    requiredPercentage
  );

  const projectedEndPercentage = calculateAttendancePercentage(
    totalAttended + remainingExpected,
    totalConducted + remainingExpected
  );

  const projectedEndIfMissedAll = calculateAttendancePercentage(
    totalAttended,
    totalConducted + remainingExpected
  );

  let status: SubjectAttendanceMetrics['status'] = 'NO_DATA';
  if (currentPercentage !== null) {
    if (currentPercentage < requiredPercentage) {
      status = 'AT_RISK';
    } else if (currentPercentage < requiredPercentage + safetyMarginPercent) {
      status = 'BORDERLINE';
    } else {
      status = 'SAFE';
    }
  }

  return {
    subjectId: subject.id,
    subjectName: subject.name,
    subjectCode: subject.code,
    subjectType: subject.type,
    color: subject.color,
    requiredPercentage,
    totalScheduled,
    totalConducted,
    totalAttended,
    totalAbsent,
    totalCancelled,
    totalPending,
    remainingExpected,
    currentPercentage,
    maxSafeConsecutiveAbsences,
    requiredRecoveryLectures,
    projectedEndPercentage,
    projectedEndIfMissedAll,
    status,
  };
}

export function calculateOverallMetrics(
  subjects: Subject[],
  sessions: LectureSession[],
  semesterDefaultThreshold: number,
  safetyMarginPercent = 2,
  holidays: Holiday[] = []
): OverallAttendanceMetrics {
  const academicSubjects = subjects.filter(isAcademicSubject);
  const academicSubjectIds = new Set(academicSubjects.map((s) => s.id));

  let totalAttended = 0;
  let totalAbsent = 0;
  let totalCancelled = 0;
  let totalPending = 0;

  for (const s of sessions) {
    if (!academicSubjectIds.has(s.subjectId)) continue;
    if (isSessionExcludedByHoliday(s, holidays)) continue;
    if (s.status === 'PRESENT') totalAttended += 1;
    else if (s.status === 'ABSENT') totalAbsent += 1;
    else if (s.status === 'CANCELLED') totalCancelled += 1;
    else if (s.status === 'PENDING') totalPending += 1;
  }

  const totalScheduled = totalAttended + totalAbsent + totalCancelled + totalPending;
  const totalConducted = totalAttended + totalAbsent;
  const remainingExpected = totalPending;
  const currentPercentage = calculateAttendancePercentage(
    totalAttended,
    totalConducted
  );
  const projectedEndPercentage = calculateAttendancePercentage(
    totalAttended + remainingExpected,
    totalConducted + remainingExpected
  );

  const activeTotal = totalConducted + remainingExpected;
  const semesterCompletionPercent =
    activeTotal > 0 ? (totalConducted / activeTotal) * 100 : 0;

  const subjectMetrics = academicSubjects.map((sub) =>
    calculateSubjectMetrics(
      sub,
      sessions,
      semesterDefaultThreshold,
      safetyMarginPercent,
      holidays
    )
  );
  const subjectsAtRisk = subjectMetrics.filter((m) => m.status === 'AT_RISK').length;

  return {
    totalScheduled,
    totalConducted,
    totalAttended,
    totalAbsent,
    totalCancelled,
    totalPending,
    remainingExpected,
    currentPercentage,
    projectedEndPercentage,
    semesterCompletionPercent,
    subjectsAtRisk,
  };
}
