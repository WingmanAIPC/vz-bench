import { describe, expect, it } from "vitest";
import { takeHome } from "@/config/comp";
import {
  WAGE_SCHEDULES,
  hoursEarned,
  hoursEarnedThisMonth,
  wageSnapshot,
} from "@/config/wage";

const TZ = "America/New_York";

function nyDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute = 0,
): Date {
  const pad = (n: number) => String(n).padStart(2, "0");
  return new Date(
    `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00-04:00`,
  );
}

describe("WageCalculator", () => {
  it("credits Jake 4 hours on Wednesday at 2pm", () => {
    const now = nyDate(2026, 8, 12, 14);
    expect(now.getUTCDay()).toBe(3); // Wednesday
    const hours = hoursEarned(now, now, WAGE_SCHEDULES.jake, TZ);
    expect(hours).toBeCloseTo(4, 3);
  });

  it("treats Jake's Monday as off", () => {
    const now = nyDate(2026, 8, 10, 14);
    const hours = hoursEarned(now, now, WAGE_SCHEDULES.jake, TZ);
    expect(hours).toBe(0);
  });

  it("credits Jake a full Sunday 11–7 shift after 7pm", () => {
    const now = nyDate(2026, 8, 16, 19);
    const hours = hoursEarned(now, now, WAGE_SCHEDULES.jake, TZ);
    expect(hours).toBe(8);
  });

  it("credits MJ a half hour on Tuesday at 10:30", () => {
    const now = nyDate(2026, 8, 11, 10, 30);
    const hours = hoursEarned(now, now, WAGE_SCHEDULES.mj, TZ);
    expect(hours).toBeCloseTo(0.5, 3);
  });

  it("treats MJ's Wednesday as off", () => {
    const now = nyDate(2026, 8, 12, 14);
    const hours = hoursEarned(now, now, WAGE_SCHEDULES.mj, TZ);
    expect(hours).toBe(0);
  });

  it("applies withholding to an 8-hour Jake shift", () => {
    const now = nyDate(2026, 8, 12, 18);
    const snap = wageSnapshot(WAGE_SCHEDULES.jake, now, 0.34, TZ);
    expect(snap.hoursToday).toBe(8);
    expect(snap.preTaxToday).toBeCloseTo(140, 2);
    expect(snap.takeHomeToday).toBeCloseTo(takeHome(140, 0.34), 2);
    expect(snap.onTheClock).toBe(false);
  });

  it("skips future days when totaling the month", () => {
    const now = nyDate(2026, 8, 5, 12);
    const hours = hoursEarnedThisMonth(now, WAGE_SCHEDULES.jake, TZ);
    // Sat 8/1 11–7 full 8, Sun 8/2 11–7 full 8, Mon/Tue off, Wed 8/5 10–12 = 2
    expect(hours).toBeCloseTo(18, 3);
  });
});
