import { FEES, PERKS, planPrice } from "@/config/pricing";
import type { EngineResult } from "@/lib/engine/types";
import type { QuoteState } from "./state";

/** Rep-supplied values for things the promo guide does not carry. */
export interface QuoteOverrides {
  activationPerLine: number;
  upgradeFee: number;
  protectionPerDevice: number;
  confirmed: string[];
}

const FALLBACK_OVERRIDES: QuoteOverrides = {
  activationPerLine: FEES.activationPerLine.value,
  upgradeFee: FEES.upgradeFee.value,
  protectionPerDevice: 0,
  confirmed: [],
};

const TERM_MONTHS = 36;

export interface QuoteMath {
  planPerLine: number;
  planTotal: number;
  planEstimated: boolean;

  perksTotal: number;
  perksSavings: number;

  protectionTotal: number;

  /** Sum of device retail prices the rep has entered. */
  deviceRetailTotal: number;
  /** Devices still missing a retail price — device payment is incomplete. */
  devicesMissingRetail: number;
  deviceGrossMonthly: number;

  /** Recurring bill credits, per month. */
  creditMonthly: number;
  /** One-time gift cards and rebates. */
  oneTimeCredits: number;
  /** Ceiling from "up to" offers, deliberately kept separate. */
  upTo: number;

  deviceNetMonthly: number;
  monthlyTotal: number;

  activationTotal: number;
  firstBillLow: number;
  firstBillHigh: number;

  thirtySixMonthTotal: number;

  /** Reasons this quote is not exact, shown as footnotes on the tape. */
  caveats: string[];
}

export function computeQuote(
  state: QuoteState,
  engine: EngineResult,
  overrides: QuoteOverrides = FALLBACK_OVERRIDES,
): QuoteMath {
  const plan = planPrice(state.planTier, state.lines);
  const planTotal = plan?.total ?? 0;

  const chosenPerks = PERKS.filter((p) => state.perks.includes(p.id));
  const perksTotal = chosenPerks.reduce((sum, p) => sum + p.price, 0);
  const perksSavings = chosenPerks.reduce((sum, p) => sum + p.savings, 0);

  const withRetail = state.devices.filter((d) => typeof d.retail === "number");
  const deviceRetailTotal = withRetail.reduce((sum, d) => sum + (d.retail ?? 0), 0);
  const devicesMissingRetail = state.devices.length - withRetail.length;
  const deviceGrossMonthly = deviceRetailTotal / TERM_MONTHS;

  let creditMonthly = 0;
  let oneTimeCredits = 0;
  for (const item of engine.byDevice.flatMap((d) => d.bestStack)) {
    if (item.promo.valuesPending) continue;
    if (item.value.isMaximum) continue;
    if (item.value.termMonths > 0) {
      creditMonthly += item.value.amountOff / item.value.termMonths;
    } else {
      oneTimeCredits += item.value.amountOff;
    }
  }

  // A bill credit cannot pay you money; it stops at the device payment.
  const deviceNetMonthly = Math.max(0, deviceGrossMonthly - creditMonthly);

  const protectionTotal = state.protectionCount * overrides.protectionPerDevice;

  const monthlyTotal = planTotal + perksTotal + deviceNetMonthly + protectionTotal;

  const activationTotal =
    countNewLines(state) * overrides.activationPerLine +
    countUpgrades(state) * overrides.upgradeFee;

  // Verizon bills a partial month plus the month ahead on a first bill, so the
  // honest answer is a range, not a figure. Quoting a single number here is how
  // a customer ends up feeling lied to on day 30.
  const firstBillLow = monthlyTotal + activationTotal;
  const firstBillHigh = monthlyTotal * 2 + activationTotal;

  const thirtySixMonthTotal =
    monthlyTotal * TERM_MONTHS + activationTotal - oneTimeCredits;

  return {
    planPerLine: plan?.perLine ?? 0,
    planTotal,
    planEstimated: plan?.estimated ?? false,
    perksTotal,
    perksSavings,
    protectionTotal: round(protectionTotal),
    deviceRetailTotal,
    devicesMissingRetail,
    deviceGrossMonthly: round(deviceGrossMonthly),
    creditMonthly: round(creditMonthly),
    oneTimeCredits,
    upTo: engine.upTo,
    deviceNetMonthly: round(deviceNetMonthly),
    monthlyTotal: round(monthlyTotal),
    activationTotal,
    firstBillLow: round(firstBillLow),
    firstBillHigh: round(firstBillHigh),
    thirtySixMonthTotal: round(thirtySixMonthTotal),
    caveats: caveatsFor(
      state,
      engine,
      plan?.estimated ?? false,
      devicesMissingRetail,
      overrides,
    ),
  };
}

function countNewLines(state: QuoteState): number {
  if (state.txnType === "upgrade") return 0;
  return state.lines;
}

function countUpgrades(state: QuoteState): number {
  return state.txnType === "upgrade" ? Math.max(1, state.devices.length) : 0;
}

function caveatsFor(
  state: QuoteState,
  engine: EngineResult,
  planEstimated: boolean,
  devicesMissingRetail: number,
  overrides: QuoteOverrides,
): string[] {
  const caveats: string[] = [];

  caveats.push("Prices are before taxes and surcharges.");

  if (planEstimated) {
    caveats.push(
      `The guide only prices up to 5 lines. ${state.lines} lines holds the 5-line rate — confirm before quoting.`,
    );
  }

  if (devicesMissingRetail > 0) {
    caveats.push(
      `${devicesMissingRetail} device${devicesMissingRetail > 1 ? "s have" : " has"} no retail price entered, so the device payment is incomplete.`,
    );
  }

  if (!overrides.confirmed.includes("activationPerLine")) {
    caveats.push(
      `Activation is assumed at $${overrides.activationPerLine}/line and has not been confirmed.`,
    );
  }

  if (state.protectionCount > 0 && overrides.protectionPerDevice <= 0) {
    caveats.push(
      "Protection has no price set, so it contributes nothing to these totals. Set it in Settings.",
    );
  }

  if (engine.pending.length) {
    const titles = engine.pending.map((p) => p.promo.title).join(", ");
    caveats.push(
      `Eligible but not totalled — the payout table is not encoded yet: ${titles}.`,
    );
  }

  if (engine.upTo > 0) {
    caveats.push(
      `Up to $${engine.upTo} more is available but depends on their loan balance, so it is excluded from these figures.`,
    );
  }

  caveats.push("First bill is a range because the first cycle is prorated.");

  return caveats;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

export function money(n: number): string {
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}
