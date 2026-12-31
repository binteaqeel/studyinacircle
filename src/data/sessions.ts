export const CAMPUS_LIBRARY_PHOTO =
  '/src/assets/images/campus_library_study_1796918245262.jpg';

export const TIME_OPTIONS = [
  '9:00 AM',
  '9:30 AM',
  '10:00 AM',
  '10:30 AM',
  '11:00 AM',
  '11:30 AM',
  '12:00 PM',
  '12:30 PM',
  '1:00 PM',
  '1:30 PM',
  '2:00 PM',
  '2:30 PM',
  '3:00 PM',
  '3:30 PM',
  '4:00 PM',
  '4:30 PM',
  '5:00 PM',
  '5:30 PM',
  '6:00 PM',
];

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatHistoryDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatLongDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

export function formatMonthLabel(yearMonth: string): string {
  const match = yearMonth.match(/^(\d{4})-(\d{2})$/);
  if (!match) return yearMonth;
  const parsed = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  return parsed.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function getDateParts(isoDate: string): {
  dayNum: string;
  weekday: string;
  monthYear: string;
} {
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return { dayNum: '—', weekday: '', monthYear: '' };
  }
  return {
    dayNum: String(parsed.getDate()),
    weekday: parsed.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase(),
    monthYear: parsed
      .toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      .toUpperCase(),
  };
}

export function calculateDurationMinutes(startTime: string, endTime: string): number {
  const toMinutes = (label: string) => {
    const match = label.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) return 0;
    let h = Number(match[1]);
    const m = Number(match[2]);
    const mer = match[3].toUpperCase();
    if (mer === 'PM' && h !== 12) h += 12;
    if (mer === 'AM' && h === 12) h = 0;
    return h * 60 + m;
  };
  const diff = toMinutes(endTime) - toMinutes(startTime);
  return diff > 0 ? diff : 60;
}
