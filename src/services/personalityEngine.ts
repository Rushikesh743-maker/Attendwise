import type {
  Holiday,
  LectureSession,
  PersonalityMode,
  Semester,
  Subject,
} from '@/types';
import type { BunkLevel } from '@/services/bunkSimulator';
import {
  calculateAttendancePercentage,
  isAcademicSubject,
  isSessionExcludedByHoliday,
} from '@/utils/attendanceCalculations';
import { getApprovedHolidayForDate } from '@/utils/dateUtils';

export interface AttendanceContext {
  currentPercentage: number | null;
  targetPercentage: number;
  totalAttended: number;
  totalConducted: number;
  consecutivePresentDays: number;
  consecutiveAbsentDays: number;
  trend: 'IMPROVING' | 'DROPPING' | 'STEADY';
  justRecoveredAboveTarget: boolean;
  isHolidayToday: boolean;
  holidayTitle?: string;
}

function pickVariant<T>(items: T[], seed: number): T {
  const idx = Math.abs(seed) % items.length;
  return items[idx];
}

function dateSeed(dateStr: string, extra = 0): number {
  let hash = extra;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/**
 * Computes streaks, trend, recovery milestone, and holiday status from real sessions.
 * Weekends, holidays, and days with no conducted academic lectures never break streaks.
 */
export function analyzeAttendanceContext(input: {
  semester: Semester;
  subjects: Subject[];
  sessions: LectureSession[];
  holidays: Holiday[];
  todayStr: string;
}): AttendanceContext {
  const { semester, subjects, sessions, holidays, todayStr } = input;
  const academicIds = new Set(
    subjects.filter(isAcademicSubject).map((s) => s.id)
  );

  const todayHoliday = getApprovedHolidayForDate(todayStr, holidays);

  // Filter to academic, non-holiday sessions up to today that were conducted
  const conductedByDate = new Map<
    string,
    { present: number; absent: number }
  >();

  let totalAttended = 0;
  let totalConducted = 0;

  for (const s of sessions) {
    if (s.semesterId !== semester.id) continue;
    if (!academicIds.has(s.subjectId)) continue;
    if (isSessionExcludedByHoliday(s, holidays)) continue;
    if (s.status !== 'PRESENT' && s.status !== 'ABSENT') continue;

    totalConducted += 1;
    if (s.status === 'PRESENT') totalAttended += 1;

    if (s.date <= todayStr) {
      const entry = conductedByDate.get(s.date) ?? { present: 0, absent: 0 };
      if (s.status === 'PRESENT') entry.present += 1;
      else entry.absent += 1;
      conductedByDate.set(s.date, entry);
    }
  }

  const currentPercentage = calculateAttendancePercentage(
    totalAttended,
    totalConducted
  );

  const sortedDatesDesc = Array.from(conductedByDate.keys()).sort((a, b) =>
    b.localeCompare(a)
  );

  // Consecutive full-present days (walking backwards over active conducted days)
  let consecutivePresentDays = 0;
  for (const d of sortedDatesDesc) {
    const day = conductedByDate.get(d)!;
    if (day.present > 0 && day.absent === 0) {
      consecutivePresentDays += 1;
    } else {
      break;
    }
  }

  // Consecutive full-absent days
  let consecutiveAbsentDays = 0;
  for (const d of sortedDatesDesc) {
    const day = conductedByDate.get(d)!;
    if (day.absent > 0 && day.present === 0) {
      consecutiveAbsentDays += 1;
    } else {
      break;
    }
  }

  // Trend & recovery achievement check on latest active day
  let trend: AttendanceContext['trend'] = 'STEADY';
  let justRecoveredAboveTarget = false;

  if (sortedDatesDesc.length > 0 && currentPercentage !== null) {
    const latestDay = conductedByDate.get(sortedDatesDesc[0])!;
    const prevP = totalAttended - latestDay.present;
    const prevC = totalConducted - (latestDay.present + latestDay.absent);
    const prevPct = calculateAttendancePercentage(prevP, prevC);

    if (prevPct !== null) {
      if (currentPercentage > prevPct + 0.2) trend = 'IMPROVING';
      else if (currentPercentage < prevPct - 0.2) trend = 'DROPPING';

      if (
        prevPct < semester.minAttendancePercent &&
        currentPercentage >= semester.minAttendancePercent
      ) {
        justRecoveredAboveTarget = true;
      }
    }
  }

  return {
    currentPercentage,
    targetPercentage: semester.minAttendancePercent,
    totalAttended,
    totalConducted,
    consecutivePresentDays,
    consecutiveAbsentDays,
    trend,
    justRecoveredAboveTarget,
    isHolidayToday: Boolean(todayHoliday),
    holidayTitle: todayHoliday?.title,
  };
}

export function getGreetingMessage(
  hour: number,
  mode: PersonalityMode = 'BESTIE',
  name?: string
): string {
  const suffix = name ? `, ${name}` : '';
  if (mode !== 'BESTIE') {
    if (hour < 12) return `Good morning${suffix}`;
    if (hour < 17) return `Good afternoon${suffix}`;
    return `Good evening${suffix}`;
  }
  if (hour < 12) return `Morning bhai${suffix} ☀️`;
  if (hour < 17) return `Kya scene hai${suffix}?`;
  return `Evening${suffix}! College kaisa tha?`;
}

export function getDashboardInsight(
  ctx: AttendanceContext,
  todayStr: string,
  mode: PersonalityMode = 'BESTIE'
): { primary: string; secondary?: string } {
  const seed = dateSeed(todayStr, ctx.totalConducted);
  const target = ctx.targetPercentage;
  const pct = ctx.currentPercentage;
  const rounded = pct !== null ? Math.round(pct) : 0;

  if (mode === 'MUTED') {
    if (pct === null) {
      return { primary: 'No conducted lectures recorded yet.' };
    }
    if (pct < target) {
      return {
        primary: `Attendance alert: ${pct.toFixed(1)}% is below your ${target}% target.`,
      };
    }
    return { primary: `Attendance is at ${pct.toFixed(1)}% (Target ${target}%).` };
  }

  if (mode === 'CALM') {
    if (pct === null) {
      return { primary: 'Mark your first few lectures to see live insights.' };
    }
    if (ctx.justRecoveredAboveTarget) {
      return { primary: `Nice! You're back above ${target}%. Keep it steady.` };
    }
    if (pct < target) {
      return {
        primary: `You're at ${pct.toFixed(1)}%, below your ${target}% target. Attending upcoming classes will help recover.`,
      };
    }
    if (pct >= 90) {
      return { primary: `You're at ${pct.toFixed(1)}% — plenty of breathing room.` };
    }
    return { primary: `You're on track at ${pct.toFixed(1)}% (Target ${target}%).` };
  }

  // BESTIE MODE — Authentic Indian College Hinglish
  if (pct === null) {
    return {
      primary:
        'Abhi tak koi lecture mark nahi hua hai. Attendance mark kar, phir scene samjhega!',
    };
  }

  // 1. Recovery celebration takes priority when just crossed target!
  if (ctx.justRecoveredAboveTarget) {
    return {
      primary: pickVariant(
        [
          `${target}% cross kar diya!!! Arey mere sher, comeback ho gaya 🔥`,
          `Attendance bach gayi bhai, ab dobara ye kand mat karna.`,
          `WE ARE SO BACK! Ab ${target}% ke upar maintain karke rakh.`,
        ],
        seed
      ),
    };
  }

  // 2. Low attendance (< target): always clearly communicate risk + supportive Hinglish
  if (pct < target) {
    const primary = pickVariant(
      [
        `${rounded}%??? BHAIIII uth jaa, college jaana padega ab 😭`,
        `Bhai attendance ki halat dekh (${rounded}%). Ab bunk ka naam bhi mat lena.`,
        `College jaa le bhai, ${rounded}% attendance apne aap theek nahi hone wali.`,
        `Ab toh seriously jaana padega mere bhai, scene kharab hai (${rounded}% < ${target}%).`,
        `Brooo comeback karna padega, warna exam ke time rona aayega.`,
      ],
      seed
    );
    const secondary = getStreakMessage(ctx, mode, seed);
    return { primary, secondary };
  }

  // 3. High attendance (90%+)
  if (pct >= 90) {
    const primary = pickVariant(
      [
        `${rounded}% attendance??? Bhai college mein ghar bana liya hai kya? 😂`,
        `Kitna attendance jama karega bhai, koi gold medal nahi milne wala.`,
        `${rounded}%??? Bhai thoda bahar bhi ghoom liya kar.`,
        `Arey topper sahab, professors ko bhi break de do kabhi.`,
        `${rounded}% hai bhai, ab toh attendance tujhe dekh ke khud badh jayegi.`,
      ],
      seed
    );
    const secondary = getStreakMessage(ctx, mode, seed);
    return { primary, secondary };
  }

  // 4. Healthy / Improving / Dropping between target and 90%
  if (ctx.trend === 'IMPROVING') {
    return {
      primary: pickVariant(
        [
          `Arey waah bhai, attendance improve ho rahi hai. Character development!`,
          `Comeback chal raha hai mere bhai, rukna mat!`,
          `Ab aaya na line pe, keep going!`,
        ],
        seed
      ),
      secondary: getStreakMessage(ctx, mode, seed),
    };
  }

  if (ctx.trend === 'DROPPING' && pct < target + 5) {
    return {
      primary: pickVariant(
        [
          `Bhai ye attendance neeche kyu jaa rahi hai? Kya scene hai?`,
          `Ek aur bunk aur phir attendance ka antim sanskar.`,
          `Thoda sambhal ja bhai, situation haath se nikal rahi hai.`,
        ],
        seed
      ),
      secondary: getStreakMessage(ctx, mode, seed),
    };
  }

  return {
    primary: pickVariant(
      [
        `Scene sorted hai bhai (${pct.toFixed(1)}%). Mast chal raha hai!`,
        `Attendance healthy hai mere bhai, bas aise hi maintain rakh.`,
        `${pct.toFixed(1)}% pe hai tu — tension mat le, control mein hai sab.`,
      ],
      seed
    ),
    secondary: getStreakMessage(ctx, mode, seed),
  };
}

export function getStreakMessage(
  ctx: AttendanceContext,
  mode: PersonalityMode = 'BESTIE',
  seed = 0
): string | undefined {
  if (mode !== 'BESTIE') return undefined;
  if (ctx.isHolidayToday) return undefined;

  if (ctx.consecutivePresentDays >= 5) {
    return `BHAIIII ${ctx.consecutivePresentDays} din continuous?! College ka permanent member ban gaya kya?`;
  }
  if (ctx.consecutivePresentDays === 4) {
    return `4 din straight college jaa raha hai? Bhai thoda aaram kar le, benches bhi tujhe pehchaan gayi hongi.`;
  }
  if (ctx.consecutivePresentDays === 3) {
    return `3 din straight jaa raha hai? Bhai kitna jayega, koi tujhe miss nahi karega kal nahi gaya toh 😂`;
  }
  if (ctx.consecutivePresentDays === 2) {
    return `Do din straight college? Wah bhai, kya baat hai!`;
  }

  if (ctx.consecutiveAbsentDays >= 5) {
    return `Bhai tu college mein enrolled hai na abhi bhi? 😭 (${ctx.consecutiveAbsentDays} din se gayab)`;
  }
  if (ctx.consecutiveAbsentDays === 4) {
    return `College wale tujhe dhundh rahe honge bhai, ek baar darshan de aa.`;
  }
  if (ctx.consecutiveAbsentDays === 3) {
    return `3 din se college nahi gaya? Bhai Goa gaya hai kya?`;
  }
  if (ctx.consecutiveAbsentDays === 2) {
    return pickVariant(
      [
        `Do din se gayab hai bhai, sab theek hai na ya bunk chal raha hai? 😂`,
      ],
      seed
    );
  }

  return undefined;
}

export function getHolidayBannerMessage(
  holidayTitle: string,
  todayStr: string,
  mode: PersonalityMode = 'BESTIE'
): string {
  if (mode !== 'BESTIE') {
    return `College Holiday — ${holidayTitle}`;
  }
  return pickVariant(
    [
      `Aaj holiday hai bhai (${holidayTitle})! Mast aaram kar, attendance ka tension nahi.`,
      `College band hai (${holidayTitle})! Aaj alarm ko bhi chhutti de de.`,
      `Enjoy kar bhai (${holidayTitle}), aaj professors bhi tujhe nahi dhundhenge.`,
    ],
    dateSeed(todayStr)
  );
}

export function getFreeDayMessage(mode: PersonalityMode = 'BESTIE'): string {
  if (mode !== 'BESTIE') {
    return 'No classes today. Enjoy your day! ☀️';
  }
  return 'Aaj koi class nahi hai bhai! Mast chill kar ☀️';
}

export function getBunkVerdictCopy(
  level: BunkLevel,
  minSafeAbsences: number,
  belowTargetNow: boolean,
  mode: PersonalityMode = 'BESTIE'
): { headline: string; message: string } {
  if (mode === 'MUTED') {
    if (level === 'RED') {
      return {
        headline: 'Attendance at Risk',
        message: 'Missing this selection drops attendance below your required threshold.',
      };
    }
    if (level === 'AMBER') {
      return {
        headline: 'Close to Limit',
        message: 'You remain above your threshold, with minimal remaining buffer.',
      };
    }
    if (level === 'GREY') {
      return {
        headline: 'Insufficient Data',
        message: 'Not enough attendance history to simulate this selection.',
      };
    }
    return {
      headline: 'Within Threshold',
      message: 'Projected attendance remains at or above your required threshold.',
    };
  }

  if (mode === 'CALM') {
    if (level === 'RED') {
      return {
        headline: 'Attendance at Risk',
        message: 'Skipping these lectures would drop an academic subject below its target.',
      };
    }
    if (level === 'AMBER') {
      return {
        headline: 'Getting Close',
        message: 'You stay above the threshold, but you have very little buffer left.',
      };
    }
    if (level === 'GREY') {
      return {
        headline: 'Need More Data',
        message: "I don't have enough lecture history to safely calculate this yet.",
      };
    }
    return {
      headline: 'Safe',
      message: 'Skipping this keeps all subjects comfortably above your target.',
    };
  }

  // BESTIE MODE
  if (level === 'RED') {
    return {
      headline: 'Khatam hai bhai — Mat bunk kar',
      message: belowTargetNow
        ? 'Bhai bunk karne ka time nahi hai, ab recovery mission pe lag ja!'
        : 'Lag gaye bhai! Ye bunk maara toh attendance limit ke neeche chali jayegi.',
    };
  }
  if (level === 'AMBER') {
    return {
      headline: 'Sambhal jaa bhai',
      message:
        minSafeAbsences === 1
          ? 'Ek hi bunk bacha hai bhai, soch samajh ke use kar.'
          : 'Bas bhai, ab bunk ka chapter band. College jaana compulsory samajh.',
    };
  }
  if (level === 'GREY') {
    return {
      headline: 'Data kam hai bhai',
      message:
        'Abhi itna attendance record nahi hai ki pakka bol saku. Pehle kuch lectures mark kar!',
    };
  }
  return {
    headline: 'Mast bunk maar sakta hai',
    message: 'Abhi thoda breathing space hai bhai, par zyada hero mat ban.',
  };
}
