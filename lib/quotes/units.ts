import { COMP_PRE_TAX, type UnitType, takeHome } from "@/config/comp";
import { getDevice } from "@/data/devices";
import { isPlaceholderDevice, type QuoteState } from "@/lib/quote/state";
import type { QuoteOutcome } from "./outcome";
import type { SavedQuote } from "./store";

export interface UnitLine {
  type: UnitType;
  count: number;
  preTax: number;
}

export interface QuoteUnits {
  lines: UnitLine[];
  preTaxTotal: number;
}

/** Maps wizard state to commission unit types. Best-effort until rates are confirmed. */
export function estimateUnits(state: QuoteState): QuoteUnits {
  const counts: Partial<Record<UnitType, number>> = {};
  const bump = (type: UnitType, n = 1) => {
    counts[type] = (counts[type] ?? 0) + n;
  };

  const isUpgrade = state.txnType === "upgrade";

  for (const entry of state.devices) {
    if (isPlaceholderDevice(entry.deviceId)) continue;
    const device = getDevice(entry.deviceId);
    if (!device) continue;

    if (device.kind === "tablet") {
      bump("tablet");
    } else if (device.kind === "watch") {
      bump("watch");
    } else if (isUpgrade) {
      bump("upgrade");
    } else if (state.txnType === "new-account" || state.txnType === "aal") {
      bump("smartphone-new");
    }
  }

  if (state.homeInternet) {
    bump("vhi");
  }

  const lines: UnitLine[] = (Object.keys(counts) as UnitType[])
    .sort()
    .map((type) => ({
      type,
      count: counts[type] ?? 0,
      preTax: (counts[type] ?? 0) * COMP_PRE_TAX[type],
    }));

  return {
    lines,
    preTaxTotal: lines.reduce((sum, line) => sum + line.preTax, 0),
  };
}

export function quotePreTax(quote: SavedQuote): number {
  return estimateUnits(quote.state).preTaxTotal;
}

export function quoteTakeHome(
  quote: SavedQuote,
  withholdingRate: number,
  outcome?: QuoteOutcome,
): number {
  if (outcome !== undefined && outcome !== "fulfilled") return 0;
  if (quote.outcome !== "fulfilled") return 0;
  return takeHome(quotePreTax(quote), withholdingRate);
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function isInMonth(createdAt: string, yearMonth: string): boolean {
  return monthKey(createdAt) === yearMonth;
}
