import type { HolidayCategory, SubjectType, Weekday } from '@/types';

export const APP_NAME = 'AttendWise';
export const APP_TAGLINE = 'Your Semester. Your Schedule. Under Control.';

export const WEEKDAYS: { value: Weekday; label: string; short: string }[] = [
  { value: 1, label: 'Monday', short: 'Mon' },
  { value: 2, label: 'Tuesday', short: 'Tue' },
  { value: 3, label: 'Wednesday', short: 'Wed' },
  { value: 4, label: 'Thursday', short: 'Thu' },
  { value: 5, label: 'Friday', short: 'Fri' },
  { value: 6, label: 'Saturday', short: 'Sat' },
  { value: 0, label: 'Sunday', short: 'Sun' },
];

export const DEFAULT_WORKING_DAYS: Weekday[] = [1, 2, 3, 4, 5, 6];

export const SUBJECT_TYPES: { value: SubjectType; label: string }[] = [
  { value: 'THEORY', label: 'Theory' },
  { value: 'PRACTICAL', label: 'Practical' },
  { value: 'TUTORIAL', label: 'Tutorial' },
  { value: 'OTHER', label: 'Other' },
];

export const SUBJECT_COLORS = [
  '#10b981', // Emerald
  '#3b82f6', // Blue
  '#8b5cf6', // Violet
  '#f59e0b', // Amber
  '#ec4899', // Pink
  '#06b6d4', // Cyan
  '#f97316', // Orange
  '#84cc16', // Lime
  '#6366f1', // Indigo
  '#14b8a6', // Teal
];

export const HOLIDAY_CATEGORIES: { value: HolidayCategory; label: string; color: string }[] = [
  { value: 'PUBLIC_HOLIDAY', label: 'Public Holiday', color: '#3b82f6' },
  { value: 'COLLEGE_CLOSED', label: 'College Closed', color: '#f59e0b' },
  { value: 'LOCAL_HOLIDAY', label: 'Local Holiday', color: '#10b981' },
  { value: 'VACATION', label: 'Vacation', color: '#8b5cf6' },
  { value: 'OTHER', label: 'Other', color: '#64748b' },
];

export const DEFAULT_ATTENDANCE_THRESHOLD = 75;
export const DEFAULT_SAFETY_MARGIN = 2;
