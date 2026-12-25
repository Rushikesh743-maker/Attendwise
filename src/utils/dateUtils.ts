import {
  addDays,
  eachDayOfInterval,
  format,
  isAfter,
  isBefore,
  isValid,
  parse,
} from 'date-fns';
import type { Holiday, Weekday } from '@/types';

/**
 * Parses a YYYY-MM-DD string into a local Date at 00:00:00 local time.
 * Avoids UTC date-shifting bugs caused by `new Date('YYYY-MM-DD')`.
 */
export function parseLocalDate(dateStr: string): Date {
  const parsed = parse(dateStr, 'yyyy-MM-dd', new Date());
  if (!isValid(parsed)) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  return parsed;
}

/**
 * Formats a Date object as YYYY-MM-DD in local time.
 */
export function formatLocalDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

/**
 * Returns today's date as YYYY-MM-DD in local time.
 */
export function getTodayLocalStr(): string {
  return formatLocalDate(new Date());
}

/**
 * Returns the day of week (0 = Sunday, ..., 6 = Saturday) for a YYYY-MM-DD string.
 */
export function getWeekdayFromDateStr(dateStr: string): Weekday {
  return parseLocalDate(dateStr).getDay() as Weekday;
}

/**
 * Generates an inclusive array of YYYY-MM-DD strings between startStr and endStr.
 */
export function eachDayInRange(startStr: string, endStr: string): string[] {
  const start = parseLocalDate(startStr);
  const end = parseLocalDate(endStr);
  if (isAfter(start, end)) {
    return [];
  }
  return eachDayOfInterval({ start, end }).map(formatLocalDate);
}

/**
 * Adds N days to a YYYY-MM-DD string and returns YYYY-MM-DD.
 */
export function addDaysToDateStr(dateStr: string, days: number): string {
  return formatLocalDate(addDays(parseLocalDate(dateStr), days));
}

/**
 * Checks whether a YYYY-MM-DD date string falls within any approved holiday.
 */
export function getApprovedHolidayForDate(
  dateStr: string,
  holidays: Holiday[]
): Holiday | undefined {
  return holidays.find(
    (h) =>
      h.verificationStatus === 'APPROVED' &&
      dateStr >= h.startDate &&
      dateStr <= h.endDate
  );
}

/**
 * Converts HH:mm to minutes since midnight.
 */
export function timeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}

/**
 * Checks if two time intervals [startA, endA) and [startB, endB) overlap.
 */
export function doTimesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const a1 = timeToMinutes(startA);
  const a2 = timeToMinutes(endA);
  const b1 = timeToMinutes(startB);
  const b2 = timeToMinutes(endB);
  return a1 < b2 && b1 < a2;
}

/**
 * Formats HH:mm (24h) into a readable 12-hour format like 09:30 AM.
 */
export function formatTimeDisplay(timeStr: string): string {
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/**
 * Formats YYYY-MM-DD into a human-friendly label e.g. "Fri, 25 Dec 2026".
 */
export function formatDateDisplay(dateStr: string, pattern = 'EEE, dd MMM yyyy'): string {
  try {
    return format(parseLocalDate(dateStr), pattern);
  } catch {
    return dateStr;
  }
}

export function isDateBeforeOrEqual(a: string, b: string): boolean {
  return !isAfter(parseLocalDate(a), parseLocalDate(b));
}

export function isDateBefore(a: string, b: string): boolean {
  return isBefore(parseLocalDate(a), parseLocalDate(b));
}
