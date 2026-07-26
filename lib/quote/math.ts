import {
  FEES,
  HOME_INTERNET,
  HOME_INTERNET_NOTE,
  type HomeInternetPlan,
  PERKS,
  PLAN_LABELS,
  SIMPLICITY_MYPLAN_SWITCH_PER_LINE,
  VERIZON_ONE,
  VERIZON_ONE_ID,
  isPricedPlan,
  planPrice,
  simplicityPerLine,
} from "@/config/pricing";
import {
  type DeviceProtection,
  MEMBERSHIPS,
  type ProtectionComparison,
  TOTAL_MEMBERSHIP_CAVEAT,
  compareProtection,
  protectionFor as deviceProtection,
} from "@/config/protection";
import type { EngineResult } from "@/lib/engine/types";
import type { QuoteState } from "./state";

/** Rep-supplied values for things the promo guide does not carry. */
export interface QuoteOverrides {
  activationPerLine: number;
  upgradeFee: number;
  confirmed: string[];
}

const FALLBACK_OVERRIDES: QuoteOverrides = {
  activationPerLine: FEES.activationPerLine.value,
  upgradeFee: FEES.upgradeFee.value,
  confirmed: [],
};

const TERM_MONTHS = 36;

export interface QuoteMath {
  planPerLine: number;
  planTotal: number;
  planEstimated: boolean;

  perksTotal: number;
  perksSavings: number;

  /** Best Buy protection, whichever route the rep picked. */
  protection: ProtectionComparison | null;
  protectionTotal: number;
  membershipMonthly: number;

  homeInternet: HomeInternetPlan | null;
  homeInternetMonthly: number;
  homeInternetSavings: number;

  /** Verizon One bundle — Simplicity line + home internet at one price. */
  verizonOneMonthly: number;

  /** Simplicity only: what the per-line discounts are worth. */
  simplicityPerLine: number;
  simplicityDiscountMonthly: number;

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

  /**
   * What the customer is saving, said two ways. The monthly number is what
   * closes in the store; the annual number is what they repeat to their spouse
   * that evening, and it is roughly twelve times more persuasive.
   */
  savingsMonthly: number;
  savingsAnnual: number;
  savingsBreakdown: { label: string; monthly: number }[];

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

  // No covered devices means no protection line at all. A membership bought to
  // cover nothing is not a quote, it is a billing complaint.
  const protection = protectionFor(state);
  const membershipMonthly =
    state.membership === "none" || !protection
      ? 0
      : MEMBERSHIPS[state.membership].annual / 12;
  const protectionTotal =
    state.membership === "total"
      ? membershipMonthly
      : (protection?.standaloneMonthly ?? 0);

  const home = HOME_INTERNET.find((p) => p.id === state.homeInternet) ?? null;
  const isVerizonOne = state.homeInternet === VERIZON_ONE_ID;
  const hasMobile = state.lines > 0;
  const homeInternetMonthly =
    home && !isVerizonOne
      ? hasMobile
        ? home.withMobile
        : home.standalone
      : 0;
  const homeInternetSavings =
    home && hasMobile && !isVerizonOne
      ? home.standalone - home.withMobile
      : 0;

  const perLineSimplicity = simplicityPerLine(
    state.simplicityDiscounts,
    state.txnType,
  );
  const simplicityDiscountMonthly =
    state.planTier === "simplicity" && !isVerizonOne
      ? round(
          (simplicityBaseForDiscount(state) - perLineSimplicity) * state.lines,
        )
      : 0;

  // Simplicity prices per line flat, and the discounts come off that rather
  // than off the myPlan table. Verizon One bundles the first line with home.
  let effectivePlanTotal =
    state.planTier === "simplicity" && !isVerizonOne
      ? perLineSimplicity * state.lines
      : planTotal;

  let verizonOneMonthly = 0;
  if (isVerizonOne) {
    const extraLines = Math.max(0, state.lines - 1);
    verizonOneMonthly =
      VERIZON_ONE.monthlyWithAutopay + extraLines * perLineSimplicity;
    effectivePlanTotal = 0;
  }

  const monthlyTotal =
    effectivePlanTotal +
    perksTotal +
    deviceNetMonthly +
    protectionTotal +
    homeInternetMonthly +
    verizonOneMonthly;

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

  const savingsBreakdown = [
    { label: "Device credits", monthly: round(creditMonthly) },
    { label: "Perk value over retail", monthly: round(perksSavings) },
    { label: "Simplicity discounts", monthly: simplicityDiscountMonthly },
    { label: "Mobile + Home discount", monthly: round(homeInternetSavings) },
    {
      label: "Protection vs buying it separately",
      monthly:
        state.membership === "total" && protection
          ? round(protection.standaloneMonthly - membershipMonthly)
          : 0,
    },
  ].filter((line) => line.monthly > 0);

  const savingsMonthly = round(
    savingsBreakdown.reduce((sum, line) => sum + line.monthly, 0),
  );

  return {
    planPerLine:
      state.planTier === "simplicity" ? perLineSimplicity : plan?.perLine ?? 0,
    planTotal: round(effectivePlanTotal),
    planEstimated: plan?.estimated ?? false,
    perksTotal,
    perksSavings,
    protection,
    protectionTotal: round(protectionTotal),
    membershipMonthly: round(membershipMonthly),
    homeInternet: home,
    homeInternetMonthly,
    homeInternetSavings: round(homeInternetSavings),
    verizonOneMonthly: round(verizonOneMonthly),
    simplicityPerLine: perLineSimplicity,
    simplicityDiscountMonthly,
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
    savingsMonthly,
    savingsAnnual: round(savingsMonthly * 12),
    savingsBreakdown,
    caveats: caveatsFor(
      state,
      engine,
      plan?.estimated ?? false,
      devicesMissingRetail,
      overrides,
    ),
  };
}

/**
 * Prices whichever devices the rep flagged for coverage, then compares the sum
 * against two years of My Best Buy Total. Around two devices the membership
 * starts winning, which is the moment worth pointing out.
 */
function protectionFor(state: QuoteState): ProtectionComparison | null {
  const plans = state.devices
    .filter((d) => d.protect)
    .map((d) => deviceProtection(d.deviceId, d.retail, state.protectionLevel))
    .filter((p): p is DeviceProtection => p !== null);

  return plans.length ? compareProtection(plans) : null;
}

function simplicityBaseForDiscount(state: QuoteState): number {
  return state.txnType === "new-account" ? 30 : SIMPLICITY_MYPLAN_SWITCH_PER_LINE;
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

  if (!isPricedPlan(state.planTier)) {
    caveats.push(
      `${PLAN_LABELS[state.planTier]} pricing has not been supplied, so the plan contributes $0 to every total here. Device credits are still correct.`,
    );
  }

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

  if (state.membership === "total" && state.devices.some((d) => d.protect)) {
    caveats.push(TOTAL_MEMBERSHIP_CAVEAT);
  }

  if (state.devices.some((d) => d.protect && d.retail === undefined)) {
    caveats.push(
      "A device flagged for protection has no price, so its Geek Squad band could not be worked out.",
    );
  }

  if (state.homeInternet && state.homeInternet !== VERIZON_ONE_ID) {
    caveats.push(HOME_INTERNET_NOTE);
  }

  if (state.homeInternet === VERIZON_ONE_ID) {
    caveats.push(
      "Verizon One is new-customer only, BYOD, one bill with taxes and fees included.",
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
