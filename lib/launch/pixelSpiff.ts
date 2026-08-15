import { PIXEL_11_LAUNCH, type LaunchEvent } from "@/config/launch";
import { daysRemaining } from "@/lib/launch/dates";
import type { QuoteState } from "@/lib/quote/state";
import type { SavedQuote } from "@/lib/quotes/store";

export interface PixelSpiffPayout {
  perUnit: number;
  stretch: number;
  total: number;
}

export type PixelSpiffKind = "postpaid" | "unlocked";

export interface PixelSpiffLog {
  id: string;
  soldOnISO: string;
  deviceId: string;
  kind: PixelSpiffKind;
  quoteId?: string;
  note?: string;
}

export interface PixelSpiffSnapshot {
  units: number;
  payout: PixelSpiffPayout;
  nextStretch: { need: number; extra: number } | null;
  daysLeft: number | null;
  urgencyDaysLeft: number | null;
}

export const PIXEL_SPIFF_DEVICE_IDS = new Set(PIXEL_11_LAUNCH.deviceIds);

export function isSpiffWindow(
  asOf: string,
  event: LaunchEvent = PIXEL_11_LAUNCH,
): boolean {
  return event.spiff.startISO <= asOf && asOf <= event.spiff.endISO;
}

export function spiffPayout(
  units: number,
  event: LaunchEvent = PIXEL_11_LAUNCH,
): PixelSpiffPayout {
  const rules = event.spiff;
  const perUnit =
    units >= rules.qualifyingThreshold ? units * rules.dollarsPerUnit : 0;
  const stretch = rules.stretch
    .filter((tier) => units >= tier.units)
    .reduce((sum, tier) => sum + tier.extra, 0);
  return { perUnit, stretch, total: perUnit + stretch };
}

export function nextStretch(
  units: number,
  event: LaunchEvent = PIXEL_11_LAUNCH,
): { need: number; extra: number } | null {
  const tier = event.spiff.stretch.find((item) => units < item.units);
  return tier ? { need: tier.units - units, extra: tier.extra } : null;
}

export function pixelSpiffUnitsInState(state: QuoteState): number {
  return state.devices.filter(
    (entry) =>
      PIXEL_SPIFF_DEVICE_IDS.has(entry.deviceId) &&
      entry.intent !== "byod" &&
      entry.intent !== "keep" &&
      entry.deviceMode !== "keep-current",
  ).length;
}

export function countedSpiffUnits(
  quotes: SavedQuote[],
  logs: PixelSpiffLog[],
  event: LaunchEvent = PIXEL_11_LAUNCH,
): number {
  const quoteIds = new Set<string>();
  let fromQuotes = 0;
  for (const quote of quotes) {
    if (quote.outcome !== "fulfilled") continue;
    if (!isSpiffWindow(quote.asOf, event)) continue;
    const n = pixelSpiffUnitsInState(quote.state);
    if (n <= 0) continue;
    fromQuotes += n;
    quoteIds.add(quote.id);
  }

  const fromLogs = logs.filter(
    (log) =>
      isSpiffWindow(log.soldOnISO, event) &&
      PIXEL_SPIFF_DEVICE_IDS.has(log.deviceId) &&
      (log.quoteId == null || !quoteIds.has(log.quoteId)),
  ).length;

  return fromQuotes + fromLogs;
}

export function pixelSpiffSnapshot(
  quotes: SavedQuote[],
  logs: PixelSpiffLog[],
  asOf: string,
  event: LaunchEvent = PIXEL_11_LAUNCH,
): PixelSpiffSnapshot {
  const units = countedSpiffUnits(quotes, logs, event);
  return {
    units,
    payout: spiffPayout(units, event),
    nextStretch: nextStretch(units, event),
    daysLeft: daysRemaining(asOf, event.endISO),
    urgencyDaysLeft: event.urgencyISO
      ? daysRemaining(asOf, event.urgencyISO)
      : null,
  };
}
