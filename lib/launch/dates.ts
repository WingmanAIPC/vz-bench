export function todayISO(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Calendar days from `asOf` until `through` (0 = ends that day). */
export function daysRemaining(asOf: string, through: string): number | null {
  const start = Date.parse(`${asOf}T00:00:00Z`);
  const end = Date.parse(`${through}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end)) return null;
  return Math.round((end - start) / 86_400_000);
}

export function daysLabel(days: number | null): string {
  if (days == null) return "—";
  if (days < 0) return "Ended";
  if (days === 0) return "Ends today";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}
