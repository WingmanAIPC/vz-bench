/** Compact dollar labels for pitch cards and detail heroes. */
export function formatDollars(value: number): string {
  if (Math.abs(value - Math.round(value)) < 0.001) {
    return `$${Math.round(value)}`;
  }
  return `$${value.toFixed(2)}`;
}

export function pitchValueLabel(pitch: {
  valuesPending: boolean;
  isMaximum: boolean;
  amountOff: number;
  termMonths: number;
}): string {
  if (pitch.valuesPending) return "Pending";
  if (pitch.isMaximum) return `Up to ${formatDollars(pitch.amountOff)}`;
  if (pitch.termMonths > 0) {
    return `${formatDollars(pitch.amountOff)} / ${pitch.termMonths} mo`;
  }
  return formatDollars(pitch.amountOff);
}

export function pitchHeadlineValue(pitch: {
  valuesPending: boolean;
  isMaximum: boolean;
  amountOff: number;
  termMonths: number;
}): string {
  if (pitch.valuesPending) return "Pending";
  if (pitch.isMaximum) return `Up to ${formatDollars(pitch.amountOff)}`;
  if (pitch.termMonths > 0) {
    return `${formatDollars(pitch.amountOff)} over ${pitch.termMonths} mo`;
  }
  return formatDollars(pitch.amountOff);
}

export function endingBadge(
  effectiveThrough: string | undefined,
  asOf: string,
): { label: string; tone: "good" | "warn" | "danger" } | null {
  if (!effectiveThrough) return null;
  const end = Date.parse(`${effectiveThrough}T00:00:00`);
  const now = Date.parse(`${asOf}T00:00:00`);
  if (Number.isNaN(end) || Number.isNaN(now)) return null;
  const daysLeft = Math.round((end - now) / 86_400_000);
  if (daysLeft < 0) return { label: "ended", tone: "danger" };
  if (daysLeft === 0) return { label: "ends today", tone: "danger" };
  if (daysLeft === 1) return { label: "ends tomorrow", tone: "danger" };
  if (daysLeft < 3) return { label: `ends in ${daysLeft} days`, tone: "danger" };
  if (daysLeft <= 7) return { label: `ends in ${daysLeft} days`, tone: "warn" };
  return { label: `ends in ${daysLeft} days`, tone: "good" };
}
