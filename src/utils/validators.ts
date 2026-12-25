import type { TimetableSlot } from '@/types';
import { doTimesOverlap, timeToMinutes } from './dateUtils';

export function validateTimeRange(startTime: string, endTime: string): string | null {
  if (!startTime || !endTime) return 'Start and end time are required.';
  if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
    return 'End time must be after start time.';
  }
  return null;
}

export function validateDateRange(startDate: string, endDate: string): string | null {
  if (!startDate || !endDate) return 'Start and end dates are required.';
  if (endDate < startDate) {
    return 'End date cannot be before start date.';
  }
  return null;
}

export function findOverlappingSlots(
  candidate: {
    id?: string;
    weekday: number;
    startTime: string;
    endTime: string;
    batch?: string;
  },
  existingSlots: TimetableSlot[]
): TimetableSlot[] {
  return existingSlots.filter((slot) => {
    if (candidate.id && slot.id === candidate.id) return false;
    if (slot.weekday !== candidate.weekday) return false;
    // Different practical batches at the same time are allowed if both specify distinct batches
    if (
      candidate.batch &&
      slot.batch &&
      candidate.batch.trim().toLowerCase() !== slot.batch.trim().toLowerCase()
    ) {
      return false;
    }
    return doTimesOverlap(
      candidate.startTime,
      candidate.endTime,
      slot.startTime,
      slot.endTime
    );
  });
}

export function validateAttendanceThreshold(val: number): string | null {
  if (Number.isNaN(val) || val < 1 || val > 100) {
    return 'Attendance threshold must be between 1% and 100%.';
  }
  return null;
}
