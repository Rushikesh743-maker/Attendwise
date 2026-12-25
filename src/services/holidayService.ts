import type { Holiday, HolidayCategory } from '@/types';

export interface ExternalHolidayCandidate {
  title: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  category: HolidayCategory;
  description: string;
  source: string;
}

export interface HolidayProvider {
  id: string;
  name: string;
  description: string;
  fetchHolidaysForRange(startDate: string, endDate: string): Promise<ExternalHolidayCandidate[]>;
}

/**
 * Maintained Maharashtra & SPPU Academic Calendar Reference Dataset (2025-2027).
 * Note: SPPU does not provide a public REST API for college-specific holidays.
 * All fetched holidays are presented to the student for review and explicit confirmation
 * before they affect lecture generation.
 */
const MAHARASHTRA_SPPU_HOLIDAY_DATASET: ExternalHolidayCandidate[] = [
  {
    title: 'Republic Day',
    startDate: '2026-01-26',
    endDate: '2026-01-26',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'National & Maharashtra Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Chhatrapati Shivaji Maharaj Jayanti',
    startDate: '2026-02-19',
    endDate: '2026-02-19',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra State Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Mahashivratri',
    startDate: '2026-02-15',
    endDate: '2026-02-15',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Dhulivandan (Holi Second Day)',
    startDate: '2026-03-04',
    endDate: '2026-03-04',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Gudi Padwa',
    startDate: '2026-03-19',
    endDate: '2026-03-19',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra New Year Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Ramzan Id (Id-Ul-Fitr)',
    startDate: '2026-03-21',
    endDate: '2026-03-21',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra Public Holiday (subject to moon sighting)',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Mahavir Jayanti',
    startDate: '2026-03-31',
    endDate: '2026-03-31',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Good Friday',
    startDate: '2026-04-03',
    endDate: '2026-04-03',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Dr. Babasaheb Ambedkar Jayanti',
    startDate: '2026-04-14',
    endDate: '2026-04-14',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Maharashtra Din',
    startDate: '2026-05-01',
    endDate: '2026-05-01',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra State Formation Day',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Buddha Purnima',
    startDate: '2026-05-01',
    endDate: '2026-05-01',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Independence Day',
    startDate: '2026-08-15',
    endDate: '2026-08-15',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'National & Maharashtra Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Parsi New Year (Shahenshahi)',
    startDate: '2026-08-15',
    endDate: '2026-08-15',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Ganesh Chaturthi',
    startDate: '2026-09-14',
    endDate: '2026-09-14',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Mahatma Gandhi Jayanti',
    startDate: '2026-10-02',
    endDate: '2026-10-02',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'National & Maharashtra Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Dussehra (Vijayadashami)',
    startDate: '2026-10-20',
    endDate: '2026-10-20',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Diwali (Laxmi Pujan)',
    startDate: '2026-11-08',
    endDate: '2026-11-08',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Diwali (Balipratipada)',
    startDate: '2026-11-10',
    endDate: '2026-11-10',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Guru Nanak Jayanti',
    startDate: '2026-11-24',
    endDate: '2026-11-24',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Christmas Day',
    startDate: '2026-12-25',
    endDate: '2026-12-25',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'National & Maharashtra Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'SPPU Foundation Day',
    startDate: '2026-02-10',
    endDate: '2026-02-10',
    category: 'COLLEGE_CLOSED',
    description: 'Savitribai Phule Pune University Foundation Day (verify with college circular)',
    source: 'SPPU_CALENDAR_DATASET',
  },
  {
    title: 'Republic Day',
    startDate: '2027-01-26',
    endDate: '2027-01-26',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'National & Maharashtra Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Chhatrapati Shivaji Maharaj Jayanti',
    startDate: '2027-02-19',
    endDate: '2027-02-19',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra State Public Holiday',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
  {
    title: 'Maharashtra Din',
    startDate: '2027-05-01',
    endDate: '2027-05-01',
    category: 'MAHARASHTRA_PUBLIC',
    description: 'Maharashtra State Formation Day',
    source: 'MAHARASHTRA_GOVT_DATASET',
  },
];

export class MaharashtraSppuHolidayProvider implements HolidayProvider {
  id = 'maharashtra-sppu-dataset';
  name = 'Maharashtra & SPPU Holiday Reference';
  description =
    'Maintained Maharashtra public & SPPU reference holidays. Requires your review & approval before affecting lectures.';

  async fetchHolidaysForRange(
    startDate: string,
    endDate: string
  ): Promise<ExternalHolidayCandidate[]> {
    return MAHARASHTRA_SPPU_HOLIDAY_DATASET.filter(
      (h) => h.endDate >= startDate && h.startDate <= endDate
    );
  }
}

export const defaultHolidayProvider = new MaharashtraSppuHolidayProvider();

export function toPendingHolidayEntities(
  semesterId: string,
  candidates: ExternalHolidayCandidate[],
  existingHolidays: Holiday[]
): Holiday[] {
  const now = new Date().toISOString();
  const existingKeys = new Set(
    existingHolidays.map((h) => `${h.startDate}|${h.endDate}|${h.title.toLowerCase()}`)
  );

  return candidates
    .filter(
      (c) =>
        !existingKeys.has(`${c.startDate}|${c.endDate}|${c.title.toLowerCase()}`)
    )
    .map((c) => ({
      id: crypto.randomUUID(),
      semesterId,
      title: c.title,
      startDate: c.startDate,
      endDate: c.endDate,
      category: c.category,
      description: c.description,
      source: c.source,
      verificationStatus: 'PENDING_REVIEW',
      createdAt: now,
      updatedAt: now,
    }));
}
