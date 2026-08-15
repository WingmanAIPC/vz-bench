import { takeHome } from "./comp";

export interface WageShift {
  /** Minutes from local midnight. */
  startMinutes: number;
  endMinutes: number;
}

export interface WageProfile {
  repId: string;
  hourlyRate: number;
  /** Calendar weekday: 1 Sunday … 7 Saturday. */
  shiftsByWeekday: Record<number, WageShift>;
}

export interface WageSnapshot {
  hourlyRate: number;
  hoursToday: number;
  hoursMonth: number;
  preTaxToday: number;
  preTaxMonth: number;
  takeHomeToday: number;
  takeHomeMonth: number;
  onTheClock: boolean;
  shiftLabel: string | null;
}

export const WAGE_SCHEDULES: Record<string, WageProfile> = {
  jake: {
    repId: "jake",
    hourlyRate: 17.5,
    shiftsByWeekday: {
      4: { startMinutes: 10 * 60, endMinutes: 18 * 60 }, // Wed 10–6
      6: { startMinutes: 10 * 60, endMinutes: 18 * 60 }, // Fri 10–6
      5: { startMinutes: 11 * 60, endMinutes: 19 * 60 }, // Thu 11–7
      7: { startMinutes: 11 * 60, endMinutes: 19 * 60 }, // Sat 11–7
      1: { startMinutes: 11 * 60, endMinutes: 19 * 60 }, // Sun 11–7
    },
  },
  mj: {
    repId: "mj",
    hourlyRate: 15,
    shiftsByWeekday: {
      3: { startMinutes: 10 * 60, endMinutes: 18 * 60 }, // Tue
      5: { startMinutes: 10 * 60, endMinutes: 18 * 60 }, // Thu
      6: { startMinutes: 10 * 60, endMinutes: 18 * 60 }, // Fri
      7: { startMinutes: 10 * 60, endMinutes: 18 * 60 }, // Sat
      1: { startMinutes: 10 * 60, endMinutes: 18 * 60 }, // Sun
    },
  },
};

export function wageProfile(repId: string): WageProfile | undefined {
  return WAGE_SCHEDULES[repId];
}

export function shiftDurationHours(shift: WageShift): number {
  return (shift.endMinutes - shift.startMinutes) / 60;
}

interface CalendarParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
}

function partsInZone(date: Date, timeZone?: string): CalendarParts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  });
  const bag: Record<string, string> = {};
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== "literal") bag[part.type] = part.value;
  }
  const weekdayMap: Record<string, number> = {
    Sun: 1,
    Mon: 2,
    Tue: 3,
    Wed: 4,
    Thu: 5,
    Fri: 6,
    Sat: 7,
  };
  return {
    year: Number(bag.year),
    month: Number(bag.month),
    day: Number(bag.day),
    hour: Number(bag.hour),
    minute: Number(bag.minute),
    second: Number(bag.second),
    weekday: weekdayMap[bag.weekday] ?? 1,
  };
}

function minutesFromMidnight(parts: CalendarParts): number {
  return parts.hour * 60 + parts.minute + parts.second / 60;
}

function dayKey(parts: Pick<CalendarParts, "year" | "month" | "day">): number {
  return parts.year * 10_000 + parts.month * 100 + parts.day;
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

function roundCents(value: number): number {
  return Math.round(value * 100) / 100;
}

function formatShift(shift: WageShift): string {
  return `${clock(shift.startMinutes)}–${clock(shift.endMinutes)}`;
}

function clock(minutes: number): string {
  const hour24 = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const suffix = hour24 >= 12 ? "pm" : "am";
  if (minute === 0) return `${hour12}${suffix}`;
  return `${hour12}:${String(minute).padStart(2, "0")}${suffix}`;
}

/**
 * Hours credited for `day` as of `now`. Future days are 0; past days pay the
 * full shift; today is clamped to the shift window.
 */
export function hoursEarned(
  day: Date,
  now: Date,
  profile: WageProfile,
  timeZone?: string,
): number {
  const dayParts = partsInZone(day, timeZone);
  const shift = profile.shiftsByWeekday[dayParts.weekday];
  if (!shift) return 0;

  const nowParts = partsInZone(now, timeZone);
  const dayN = dayKey(dayParts);
  const todayN = dayKey(nowParts);
  if (dayN > todayN) return 0;
  if (dayN < todayN) return shiftDurationHours(shift);

  const minutesNow = minutesFromMidnight(nowParts);
  if (minutesNow <= shift.startMinutes) return 0;
  const earnedMinutes =
    Math.min(minutesNow, shift.endMinutes) - shift.startMinutes;
  return earnedMinutes / 60;
}

export function hoursEarnedThisMonth(
  now: Date,
  profile: WageProfile,
  timeZone?: string,
): number {
  const nowParts = partsInZone(now, timeZone);
  const monthStart = new Date(
    Date.UTC(nowParts.year, nowParts.month - 1, 1, 12, 0, 0),
  );
  // Noon UTC on the 1st is always the 1st in US timezones.
  let total = 0;
  let cursor = monthStart;
  for (let i = 0; i < 32; i += 1) {
    const parts = partsInZone(cursor, timeZone);
    if (parts.year !== nowParts.year || parts.month !== nowParts.month) break;
    if (dayKey(parts) > dayKey(nowParts)) break;
    total += hoursEarned(cursor, now, profile, timeZone);
    cursor = addDays(cursor, 1);
  }
  return total;
}

export function wageSnapshot(
  profile: WageProfile,
  now: Date,
  withholdingRate: number,
  timeZone?: string,
): WageSnapshot {
  const hoursToday = hoursEarned(now, now, profile, timeZone);
  const hoursMonth = hoursEarnedThisMonth(now, profile, timeZone);
  const preTaxToday = hoursToday * profile.hourlyRate;
  const preTaxMonth = hoursMonth * profile.hourlyRate;
  const nowParts = partsInZone(now, timeZone);
  const shift = profile.shiftsByWeekday[nowParts.weekday];
  const minutesNow = minutesFromMidnight(nowParts);
  const onTheClock = shift
    ? minutesNow >= shift.startMinutes && minutesNow < shift.endMinutes
    : false;

  return {
    hourlyRate: profile.hourlyRate,
    hoursToday,
    hoursMonth,
    preTaxToday: roundCents(preTaxToday),
    preTaxMonth: roundCents(preTaxMonth),
    takeHomeToday: takeHome(preTaxToday, withholdingRate),
    takeHomeMonth: takeHome(preTaxMonth, withholdingRate),
    onTheClock,
    shiftLabel: shift ? formatShift(shift) : null,
  };
}

export function wageSnapshotForRep(
  repId: string,
  now: Date,
  withholdingRate: number,
  timeZone?: string,
): WageSnapshot | null {
  const profile = wageProfile(repId);
  if (!profile) return null;
  return wageSnapshot(profile, now, withholdingRate, timeZone);
}
