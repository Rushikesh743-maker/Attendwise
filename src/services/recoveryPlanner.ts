import type { Holiday, LectureSession, Semester, Subject } from '@/types';
import {
  calculateAttendancePercentage,
  calculateRequiredRecoveryLectures,
  calculateSubjectMetrics,
  formatPercentage,
  isAcademicSubject,
  isSessionExcludedByHoliday,
} from '@/utils/attendanceCalculations';
import { formatDateDisplay } from '@/utils/dateUtils';

export interface RecoveryTimelineStep {
  stepNumber: number;
  sessionId: string;
  date: string;
  startTime: string;
  endTime: string;
  lectureType: Subject['type'];
  projectedAttended: number;
  projectedConducted: number;
  projectedPercentage: number;
  reachesTarget: boolean;
}

export interface RecoverySimulationComparison {
  simulatedMisses: number;
  simulatedAttends: number;
  startingAttended: number;
  startingConducted: number;
  startingPercentage: number | null;
  requiredConsecutiveLectures: number;
  estimatedRecoveryDate: string | null;
  isReachable: boolean;
  maxAchievablePercentage: number | null;
}

export interface SubjectRecoveryPlan {
  subject: Subject;
  requiredPercentage: number;
  currentAttended: number;
  currentConducted: number;
  currentMissed: number;
  currentPercentage: number | null;
  requiredConsecutiveLectures: number;
  upcomingLecturesCount: number;
  estimatedRecoveryDate: string | null;
  isReachable: boolean;
  maxAchievablePercentage: number | null;
  status: 'ON_TRACK' | 'RECOVERABLE' | 'UNREACHABLE' | 'NO_DATA';
  recommendation: string;
  timeline: RecoveryTimelineStep[];
  simulation: RecoverySimulationComparison;
}

export interface RecoveryPlanInput {
  subject: Subject;
  semester: Semester;
  sessions: LectureSession[];
  holidays?: Holiday[];
  simulatedMisses?: number;
  simulatedAttends?: number;
}

/**
 * Deterministic Smart Attendance Recovery Planner.
 * Uses the central attendance calculation engine and excludes holidays & OTHER.
 */
export function calculateSubjectRecoveryPlan(
  input: RecoveryPlanInput
): SubjectRecoveryPlan {
  const {
    subject,
    semester,
    sessions,
    holidays = [],
    simulatedMisses = 0,
    simulatedAttends = 0,
  } = input;

  const metrics = calculateSubjectMetrics(
    subject,
    sessions,
    semester.minAttendancePercent,
    2,
    holidays
  );

  const upcomingLectures = isAcademicSubject(subject)
    ? sessions
        .filter(
          (s) =>
            s.semesterId === semester.id &&
            s.subjectId === subject.id &&
            s.status === 'PENDING' &&
            !isSessionExcludedByHoliday(s, holidays)
        )
        .sort((a, b) => {
          const d = a.date.localeCompare(b.date);
          return d !== 0 ? d : a.startTime.localeCompare(b.startTime);
        })
    : [];

  const P = metrics.totalAttended;
  const C = metrics.totalConducted;
  const T = metrics.requiredPercentage;
  const reqN = metrics.requiredRecoveryLectures;

  const maxAchievablePercentage = calculateAttendancePercentage(
    P + upcomingLectures.length,
    C + upcomingLectures.length
  );

  const isReachable =
    reqN === 0 || (reqN > 0 && reqN <= upcomingLectures.length);

  const estimatedRecoveryDate =
    reqN > 0 && reqN <= upcomingLectures.length
      ? upcomingLectures[reqN - 1].date
      : null;

  // Build recovery timeline across upcoming lectures
  const timelineLimit = Math.min(
    upcomingLectures.length,
    Math.max(reqN > 0 ? reqN + 3 : 6, 6)
  );
  const timeline: RecoveryTimelineStep[] = [];
  let milestoneMarked = false;

  for (let i = 0; i < timelineLimit; i++) {
    const sess = upcomingLectures[i];
    const projP = P + i + 1;
    const projC = C + i + 1;
    const projPct = (projP / projC) * 100;
    const meetsTarget = projP * 100 >= T * projC;
    const reachesTarget = meetsTarget && !milestoneMarked;
    if (reachesTarget) milestoneMarked = true;

    timeline.push({
      stepNumber: i + 1,
      sessionId: sess.id,
      date: sess.date,
      startTime: sess.startTime,
      endTime: sess.endTime,
      lectureType: sess.lectureType,
      projectedAttended: projP,
      projectedConducted: projC,
      projectedPercentage: projPct,
      reachesTarget,
    });
  }

  let status: SubjectRecoveryPlan['status'] = 'NO_DATA';
  let recommendation = `No conducted lectures recorded yet for ${subject.name}.`;

  if (!isAcademicSubject(subject)) {
    status = 'NO_DATA';
    recommendation = `${subject.name} is a non-attendance activity and does not require recovery.`;
  } else if (C === 0) {
    status = 'NO_DATA';
    recommendation = `Attend upcoming ${subject.name} lectures to build a strong starting buffer.`;
  } else if (reqN === 0) {
    status = 'ON_TRACK';
    recommendation = `${subject.name} has reached its required ${T}% attendance!`;
  } else if (isReachable && estimatedRecoveryDate) {
    status = 'RECOVERABLE';
    recommendation = `Attend the next ${reqN} consecutive ${subject.name} lecture${
      reqN === 1 ? '' : 's'
    } to reach ${T}% by ${formatDateDisplay(estimatedRecoveryDate, 'dd MMM yyyy')}.`;
  } else {
    status = 'UNREACHABLE';
    recommendation =
      reqN === -1
        ? `A 100% target cannot be recovered mathematically after an absence.`
        : `Reaching ${T}% requires ${reqN} consecutive lectures, but only ${
            upcomingLectures.length
          } remain this semester. Maximum achievable: ${formatPercentage(
            maxAchievablePercentage
          )}.`;
  }

  // What-if simulation (separate from permanent records)
  const clampedMisses = Math.max(
    0,
    Math.min(simulatedMisses, upcomingLectures.length)
  );
  const remainingAfterMisses = upcomingLectures.slice(clampedMisses);
  const clampedAttends = Math.max(
    0,
    Math.min(simulatedAttends, remainingAfterMisses.length)
  );
  const remainingAfterSim = remainingAfterMisses.slice(clampedAttends);

  const simStartP = P + clampedAttends;
  const simStartC = C + clampedMisses + clampedAttends;
  const simStartPct = calculateAttendancePercentage(simStartP, simStartC);
  const simReqN = calculateRequiredRecoveryLectures(simStartP, simStartC, T);
  const simReachable =
    simReqN === 0 || (simReqN > 0 && simReqN <= remainingAfterSim.length);
  const simRecoveryDate =
    simReqN > 0 && simReqN <= remainingAfterSim.length
      ? remainingAfterSim[simReqN - 1].date
      : null;
  const simMaxAchievable = calculateAttendancePercentage(
    simStartP + remainingAfterSim.length,
    simStartC + remainingAfterSim.length
  );

  return {
    subject,
    requiredPercentage: T,
    currentAttended: P,
    currentConducted: C,
    currentMissed: metrics.totalAbsent,
    currentPercentage: metrics.currentPercentage,
    requiredConsecutiveLectures: reqN,
    upcomingLecturesCount: upcomingLectures.length,
    estimatedRecoveryDate,
    isReachable,
    maxAchievablePercentage,
    status,
    recommendation,
    timeline,
    simulation: {
      simulatedMisses: clampedMisses,
      simulatedAttends: clampedAttends,
      startingAttended: simStartP,
      startingConducted: simStartC,
      startingPercentage: simStartPct,
      requiredConsecutiveLectures: simReqN,
      estimatedRecoveryDate: simRecoveryDate,
      isReachable: simReachable,
      maxAchievablePercentage: simMaxAchievable,
    },
  };
}
