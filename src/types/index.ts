export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday

export type SubjectType = 'THEORY' | 'PRACTICAL' | 'TUTORIAL' | 'OTHER';

export type AttendanceStatus = 'PENDING' | 'PRESENT' | 'ABSENT' | 'CANCELLED';

export type GenerationSource = 'TIMETABLE' | 'EXTRA' | 'RESCHEDULED' | 'SUNDAY_SPECIAL';

export type HolidayCategory =
  | 'PUBLIC_HOLIDAY'
  | 'COLLEGE_CLOSED'
  | 'LOCAL_HOLIDAY'
  | 'VACATION'
  | 'OTHER'
  | 'SPPU_OFFICIAL'
  | 'MAHARASHTRA_PUBLIC'
  | 'COLLEGE_SPECIFIC'
  | 'SEMESTER_VACATION'
  | 'PERSONAL_MANUAL';

export type VerificationStatus = 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export type TimetableExceptionType =
  | 'CANCEL_DAY'
  | 'CANCEL_SLOT'
  | 'EXTRA_LECTURE'
  | 'RESCHEDULE';

export type PersonalityMode = 'BESTIE' | 'CALM' | 'MUTED';

export interface StudentProfile {
  id: string;
  name?: string;
  collegeName: string;
  department: string;
  academicYear: string;
  currentSemesterLabel: string;
  createdAt: string;
  updatedAt: string;
}

export interface Semester {
  id: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  minAttendancePercent: number;
  workingDays: Weekday[];
  dailyStartTime: string; // HH:mm
  dailyEndTime: string; // HH:mm
  isActive: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Subject {
  id: string;
  semesterId: string;
  name: string;
  code: string;
  type: SubjectType;
  minAttendancePercent: number | null; // null = inherit semester default
  facultyName?: string;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export interface TimetableSlot {
  id: string;
  semesterId: string;
  subjectId: string;
  weekday: Weekday;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  lectureType: SubjectType;
  batch?: string;
  room?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Holiday {
  id: string;
  semesterId: string;
  title: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  category: HolidayCategory;
  description?: string;
  source: string;
  verificationStatus: VerificationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface LectureSession {
  id: string;
  semesterId: string;
  subjectId: string;
  timetableSlotId?: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  lectureType: SubjectType;
  batch?: string;
  room?: string;
  status: AttendanceStatus;
  generationSource: GenerationSource;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AttendanceHistory {
  id: string;
  sessionId: string;
  semesterId: string;
  subjectId: string;
  previousStatus: AttendanceStatus;
  newStatus: AttendanceStatus;
  changedAt: string;
  reason?: string;
}

export interface TimetableException {
  id: string;
  semesterId: string;
  date: string; // YYYY-MM-DD
  type: TimetableExceptionType;
  timetableSlotId?: string;
  subjectId?: string;
  startTime?: string;
  endTime?: string;
  lectureType?: SubjectType;
  batch?: string;
  room?: string;
  reason?: string;
  createdAt: string;
}

export interface CalendarEvent {
  id: string;
  semesterId: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime?: string;
  endTime?: string;
  type: 'EXAM' | 'SUBMISSION' | 'EVENT';
  description?: string;
  createdAt: string;
}

export interface AppSettings {
  id: string; // 'default'
  defaultAttendanceThreshold: number;
  safetyMarginPercent: number;
  defaultWorkingDays: Weekday[];
  theme: 'dark' | 'light';
  personalityMode?: PersonalityMode;
  notificationsEnabled: boolean;
  onboardingCompleted: boolean;
  updatedAt: string;
}

export interface SubjectAttendanceMetrics {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  subjectType: SubjectType;
  color: string;
  requiredPercentage: number;
  totalScheduled: number;
  totalConducted: number;
  totalAttended: number;
  totalAbsent: number;
  totalCancelled: number;
  totalPending: number;
  remainingExpected: number;
  currentPercentage: number | null; // null when totalConducted === 0
  maxSafeConsecutiveAbsences: number;
  requiredRecoveryLectures: number;
  projectedEndPercentage: number | null; // if all remaining are attended
  projectedEndIfMissedAll: number | null;
  status: 'SAFE' | 'BORDERLINE' | 'AT_RISK' | 'NO_DATA';
}

export interface OverallAttendanceMetrics {
  totalScheduled: number;
  totalConducted: number;
  totalAttended: number;
  totalAbsent: number;
  totalCancelled: number;
  totalPending: number;
  remainingExpected: number;
  currentPercentage: number | null;
  projectedEndPercentage: number | null;
  semesterCompletionPercent: number;
  subjectsAtRisk: number;
}

export type DecisionOutcome =
  | 'ATTEND_TODAY'
  | 'ATTENDANCE_AT_RISK'
  | 'ATTENDANCE_SAFE_TO_MISS'
  | 'NO_LECTURES_SCHEDULED'
  | 'INSUFFICIENT_DATA';

export interface SubjectDecisionImpact {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  color: string;
  lecturesToday: number;
  requiredPercentage: number;
  currentPercentage: number | null;
  projectedAfterMiss: number | null;
  safeAbsencesRemaining: number;
  recoveryNeededIfMissed: number;
  isRiskIfMissed: boolean;
  reason: string;
}

export interface DecisionReport {
  date: string;
  outcome: DecisionOutcome;
  headline: string;
  summary: string;
  reasons: string[];
  disclaimer: string;
  isUncertain: boolean;
  uncertaintyReasons: string[];
  todayLectureCount: number;
  currentOverallPercentage: number | null;
  projectedOverallAfterMiss: number | null;
  subjectImpacts: SubjectDecisionImpact[];
  upcomingApprovedHolidays: Holiday[];
  recoveryPlan: string[];
}
