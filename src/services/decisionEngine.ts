import type {
  DecisionOutcome,
  DecisionReport,
  Holiday,
  LectureSession,
  Semester,
  Subject,
  SubjectDecisionImpact,
  TimetableSlot,
} from '@/types';
import {
  calculateAttendancePercentage,
  calculateMaxSafeConsecutiveAbsences,
  calculateRequiredRecoveryLectures,
  calculateSubjectMetrics,
  formatPercentage,
  isAcademicSubject,
  isSessionExcludedByHoliday,
} from '@/utils/attendanceCalculations';
import { addDaysToDateStr } from '@/utils/dateUtils';

export interface DecisionEngineInput {
  targetDate: string;
  semester: Semester;
  subjects: Subject[];
  sessions: LectureSession[];
  timetableSlots: TimetableSlot[];
  holidays: Holiday[];
  safetyMarginPercent: number;
}

export function evaluateShouldIGoToday(
  input: DecisionEngineInput
): DecisionReport {
  const {
    targetDate,
    semester,
    subjects,
    sessions,
    timetableSlots,
    holidays,
    safetyMarginPercent,
  } = input;

  const disclaimer =
    'This is a mathematical projection based on your recorded schedule. Just remember that college attendance policies may have additional requirements.';

  const academicSubjects = subjects.filter(isAcademicSubject);
  const academicSubjectIds = new Set(academicSubjects.map((s) => s.id));
  const academicSessions = sessions.filter(
    (s) =>
      s.semesterId === semester.id &&
      academicSubjectIds.has(s.subjectId) &&
      !isSessionExcludedByHoliday(s, holidays)
  );

  const activeTodaySessions = academicSessions.filter(
    (s) => s.date === targetDate && s.status !== 'CANCELLED'
  );

  // Check upcoming approved holidays in the next 14 days
  const horizonDate = addDaysToDateStr(targetDate, 14);
  const upcomingApprovedHolidays = holidays
    .filter(
      (h) =>
        h.semesterId === semester.id &&
        h.verificationStatus === 'APPROVED' &&
        h.endDate >= targetDate &&
        h.startDate <= horizonDate
    )
    .sort((a, b) => a.startDate.localeCompare(b.startDate));

  // Check data completeness / uncertainty
  const uncertaintyReasons: string[] = [];
  if (academicSubjects.length === 0) {
    uncertaintyReasons.push('No academic subjects have been added to this semester.');
  }
  if (timetableSlots.length === 0) {
    uncertaintyReasons.push('No weekly timetable slots are configured.');
  }
  const futurePendingCount = academicSessions.filter(
    (s) => s.date > targetDate && s.status === 'PENDING'
  ).length;
  if (futurePendingCount === 0 && targetDate < semester.endDate) {
    uncertaintyReasons.push(
      'No future lecture sessions are scheduled after today. Generate or update your semester schedule for accurate projections.'
    );
  }
  const pastPendingCount = academicSessions.filter(
    (s) => s.date < targetDate && s.status === 'PENDING'
  ).length;
  if (pastPendingCount > 0) {
    uncertaintyReasons.push(
      `${pastPendingCount} past lecture${pastPendingCount > 1 ? 's are' : ' is'} still marked Pending. Update past attendance for higher accuracy.`
    );
  }

  // Overall current & projected if missed
  let totalAttended = 0;
  let totalConducted = 0;
  for (const s of academicSessions) {
    if (s.status === 'PRESENT') {
      totalAttended += 1;
      totalConducted += 1;
    } else if (s.status === 'ABSENT') {
      totalConducted += 1;
    }
  }

  const todayPendingSessions = activeTodaySessions.filter(
    (s) => s.status === 'PENDING'
  );
  const currentOverallPercentage = calculateAttendancePercentage(
    totalAttended,
    totalConducted
  );
  const projectedOverallAfterMiss = calculateAttendancePercentage(
    totalAttended,
    totalConducted + todayPendingSessions.length
  );

  // If no lectures scheduled today
  if (activeTodaySessions.length === 0) {
    return {
      date: targetDate,
      outcome: 'NO_LECTURES_SCHEDULED',
      headline: 'Free Day! Enjoy Your Time',
      summary:
        'No active lectures are scheduled for this day (non-working day, approved holiday, or cancelled). Kick back and recharge.',
      reasons: ['0 active lectures found on your schedule for this date.'],
      disclaimer,
      isUncertain: uncertaintyReasons.length > 0,
      uncertaintyReasons,
      todayLectureCount: 0,
      currentOverallPercentage,
      projectedOverallAfterMiss: currentOverallPercentage,
      subjectImpacts: [],
      upcomingApprovedHolidays,
      recoveryPlan: [],
    };
  }

  // Group today's active lectures by subject
  const subjectById = new Map(academicSubjects.map((s) => [s.id, s]));
  const todaySubjectIds = Array.from(
    new Set(activeTodaySessions.map((s) => s.subjectId))
  );

  const subjectImpacts: SubjectDecisionImpact[] = [];
  let hasSubjectWithoutData = false;
  let anySubjectBelowThresholdNow = false;
  let anySubjectDropsBelowThresholdIfMissed = false;
  let anySubjectEntersSafetyBufferIfMissed = false;

  for (const subjectId of todaySubjectIds) {
    const subject = subjectById.get(subjectId);
    if (!subject) continue;

    const metrics = calculateSubjectMetrics(
      subject,
      sessions,
      semester.minAttendancePercent,
      safetyMarginPercent,
      holidays
    );

    const todayPendingForSubject = todayPendingSessions.filter(
      (s) => s.subjectId === subjectId
    ).length;
    const todayTotalForSubject = activeTodaySessions.filter(
      (s) => s.subjectId === subjectId
    ).length;

    const projectedAttended = metrics.totalAttended;
    const projectedConducted = metrics.totalConducted + todayPendingForSubject;
    const projectedAfterMiss = calculateAttendancePercentage(
      projectedAttended,
      projectedConducted
    );

    const recoveryNeededIfMissed = calculateRequiredRecoveryLectures(
      projectedAttended,
      projectedConducted,
      metrics.requiredPercentage
    );

    const safeAbsencesAfterToday = calculateMaxSafeConsecutiveAbsences(
      projectedAttended,
      projectedConducted,
      metrics.requiredPercentage
    );

    if (metrics.totalConducted === 0) {
      hasSubjectWithoutData = true;
    }

    const isCurrentlyBelow =
      metrics.currentPercentage !== null &&
      metrics.currentPercentage < metrics.requiredPercentage;

    const dropsBelowIfMissed =
      projectedAfterMiss !== null &&
      projectedAfterMiss < metrics.requiredPercentage;

    const entersBufferIfMissed =
      projectedAfterMiss !== null &&
      projectedAfterMiss >= metrics.requiredPercentage &&
      projectedAfterMiss < metrics.requiredPercentage + safetyMarginPercent;

    if (isCurrentlyBelow) anySubjectBelowThresholdNow = true;
    if (dropsBelowIfMissed) anySubjectDropsBelowThresholdIfMissed = true;
    if (entersBufferIfMissed) anySubjectEntersSafetyBufferIfMissed = true;

    const isRiskIfMissed = isCurrentlyBelow || dropsBelowIfMissed || entersBufferIfMissed;

    let reason = '';
    if (metrics.totalConducted === 0) {
      reason = `No prior conducted lectures recorded yet. Missing ${todayTotalForSubject} lecture(s) today would start at 0.0%.`;
    } else if (isCurrentlyBelow) {
      reason = `Already below ${metrics.requiredPercentage}% (${formatPercentage(
        metrics.currentPercentage
      )}). Missing today drops it to ${formatPercentage(projectedAfterMiss)}.`;
    } else if (dropsBelowIfMissed) {
      reason = `Missing ${todayPendingForSubject} lecture(s) drops attendance from ${formatPercentage(
        metrics.currentPercentage
      )} to ${formatPercentage(projectedAfterMiss)} (below ${
        metrics.requiredPercentage
      }%).`;
    } else if (entersBufferIfMissed) {
      reason = `Drops to ${formatPercentage(
        projectedAfterMiss
      )}, which is within your ${safetyMarginPercent}% safety margin above ${
        metrics.requiredPercentage
      }%.`;
    } else {
      reason = `Remains safely above ${metrics.requiredPercentage}% (${formatPercentage(
        projectedAfterMiss
      )} after missing, with ${safeAbsencesAfterToday} safe absence(s) left).`;
    }

    subjectImpacts.push({
      subjectId: subject.id,
      subjectName: subject.name,
      subjectCode: subject.code,
      color: subject.color,
      lecturesToday: todayTotalForSubject,
      requiredPercentage: metrics.requiredPercentage,
      currentPercentage: metrics.currentPercentage,
      projectedAfterMiss,
      safeAbsencesRemaining: metrics.maxSafeConsecutiveAbsences,
      recoveryNeededIfMissed,
      isRiskIfMissed,
      reason,
    });
  }

  // Also check if all conducted counts are 0 -> INSUFFICIENT_DATA
  const allSubjectsHaveNoConductedData =
    subjectImpacts.length > 0 &&
    subjectImpacts.every((imp) => imp.currentPercentage === null);

  let outcome: DecisionOutcome;
  let headline: string;
  let summary: string;

  if (allSubjectsHaveNoConductedData || (subjects.length === 0 && activeTodaySessions.length > 0)) {
    outcome = 'INSUFFICIENT_DATA';
    headline = 'Need a Bit More Data';
    summary =
      "I don't have enough information to safely calculate this yet. Mark a few conducted lectures first so I can simulate accurately!";
    uncertaintyReasons.push(
      'No conducted lectures recorded yet for today’s subjects.'
    );
  } else if (anySubjectBelowThresholdNow || anySubjectDropsBelowThresholdIfMissed) {
    outcome = 'ATTEND_TODAY';
    headline = anySubjectBelowThresholdNow
      ? "Bro, No More Bunking for Now"
      : "Bro, Don't Bunk Today";
    summary = anySubjectBelowThresholdNow
      ? 'At least one subject today is already below its required threshold. Let’s attend today and start recovering that buffer!'
      : `Missing today’s lectures would take at least one subject below its required attendance threshold. I'd recommend attending today.`;
  } else if (anySubjectEntersSafetyBufferIfMissed || hasSubjectWithoutData) {
    outcome = 'ATTENDANCE_AT_RISK';
    headline = "You're Cutting It Close!";
    summary = hasSubjectWithoutData
      ? 'One or more subjects today have no prior attendance history yet, so skipping could be risky.'
      : `You stay above the minimum requirement, but missing today puts you within ${safetyMarginPercent}% of the limit. One more absence could put your attendance at risk.`;
  } else {
    outcome = 'ATTENDANCE_SAFE_TO_MISS';
    headline = "Bro, You're Looking Good!";
    summary =
      "Taking today off mathematically keeps every subject comfortably above its requirement. Enjoy a little break if you need one!";
  }

  const reasons = subjectImpacts.map(
    (imp) => `${imp.subjectCode} (${imp.subjectName}): ${imp.reason}`
  );

  const recoveryPlan: string[] = [];
  for (const imp of subjectImpacts) {
    if (imp.recoveryNeededIfMissed > 0) {
      recoveryPlan.push(
        `If you miss ${imp.subjectCode} today, you will need to attend ${imp.recoveryNeededIfMissed} consecutive future lecture(s) to recover to ${imp.requiredPercentage}%.`
      );
    } else if (imp.recoveryNeededIfMissed === -1) {
      recoveryPlan.push(
        `${imp.subjectCode} requires 100% attendance and cannot recover mathematically after an absence.`
      );
    }
  }

  if (recoveryPlan.length === 0) {
    recoveryPlan.push(
      'No recovery deficit triggered. Keep logging daily attendance to keep projections accurate.'
    );
  }

  return {
    date: targetDate,
    outcome,
    headline,
    summary,
    reasons,
    disclaimer,
    isUncertain: uncertaintyReasons.length > 0,
    uncertaintyReasons,
    todayLectureCount: activeTodaySessions.length,
    currentOverallPercentage,
    projectedOverallAfterMiss,
    subjectImpacts,
    upcomingApprovedHolidays,
    recoveryPlan,
  };
}
