import {
  FEES,
  HOME_INTERNET,
  HOME_INTERNET_NOTE,
  type ConnectedLineCharge,
  type HomeInternetPlan,
  type MixedPlanBreakdown,
  PERKS,
  PLAN_LABELS,
  VERIZON_ONE,
  VERIZON_ONE_ID,
  isPricedPlan,
  mixedPlanPrice,
  myPlanAccountDiscountAmount,
  myPlanAutopayShortfallPerLine,
  planPrice,
  priceConnectedDevices,
  simplicityBasePerLine,
  simplicityPerLine,
  syncLinePlans,
  type MyPlanAccountDiscount,
  type MyPlanTier,
} from "@/config/pricing";
import {
  type DeviceProtection,
  MEMBERSHIPS,
  type ProtectionComparison,
  TOTAL_MEMBERSHIP_CAVEAT,
  compareProtection,
  protectionFor as deviceProtection,
} from "@/config/protection";
import type { EngineResult, PlanTier } from "@/lib/engine/types";
import {
  deviceFinancingMonths,
  type QuoteDeviceState,
  type QuoteState,
} from "./state";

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

const MYPLAN_TERM_MONTHS = 36;

export interface QuoteMath {
  planPerLine: number;
  /** Smartphone lines only — never includes tablet/watch service. */
  planTotal: number;
  planEstimated: boolean;
  /** myPlan mix breakdown; empty for Simplicity / uniform display fallback. */
  planBreakdown: MixedPlanBreakdown[];

  /** Tablet + watch service plans after 50% seats. */
  connectedMonthly: number;
  /** Standalone total before seats — for strikethrough on the tape. */
  connectedGrossMonthly: number;
  connectedDiscountMonthly: number;
  connectedLines: ConnectedLineCharge[];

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

  /**
   * myPlan Those Who Serve / Student account credit (worksheet table).
   * 0 on Simplicity or when none selected / unavailable at this line count.
   */
  myPlanDiscountMonthly: number;
  myPlanDiscount: MyPlanAccountDiscount;

  /**
   * Existing accounts switching onto myPlan from grandfathered / unknown only
   * get $5 AutoPay, not the $10 baked into worksheet rates — add this back.
   */
  autopayShortfallMonthly: number;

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

  /**
   * Per financed device: term + gross monthly. Used when Simplicity lines
   * pick different Best Buy terms.
   */
  financedByDevice: {
    key: string;
    months: number;
    retail: number;
    monthly: number;
  }[];

  /** Device payments on the Verizon bill (myPlan DPP). */
  verizonDeviceNetMonthly: number;
  /** Device payments through Best Buy (Simplicity financing). */
  bestBuyDeviceNetMonthly: number;
  /** One-time phone purchases at Best Buy, before tax. */
  bestBuyOneTimeTotal: number;

  /** @deprecated Use verizonDeviceNetMonthly — kept for callers expecting one number. */
  deviceNetMonthly: number;

  /** Verizon wireless bill: plan, perks, Verizon DPP, home internet. */
  verizonMonthlyTotal: number;
  /** Best Buy bill: handset financing, protection, outright phones. */
  bestBuyMonthlyTotal: number;

  monthlyTotal: number;
  financingTermMonths: number;

  activationTotal: number;
  firstBillLow: number;
  firstBillHigh: number;

  termTotal: number;
  /** @deprecated Use termTotal */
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
  const isSimplicity =
    state.planFamily === "simplicity" || state.planTier === "simplicity";

  const fillTier: MyPlanTier =
    state.planTier === "plus" ||
    state.planTier === "welcome" ||
    state.planTier === "ultimate"
      ? state.planTier
      : "welcome";
  const effectiveLinePlans = isSimplicity
    ? []
    : syncLinePlans(state.lines, state.linePlans, fillTier);

  const mixed =
    !isSimplicity && effectiveLinePlans.length > 0
      ? mixedPlanPrice(effectiveLinePlans)
      : null;
  const plan = isSimplicity
    ? planPrice("simplicity", state.lines)
    : (mixed ?? planPrice(state.planTier, state.lines));
  const planTotal = mixed?.total ?? plan?.total ?? 0;
  const planEstimated = mixed?.estimated ?? plan?.estimated ?? false;
  const planBreakdown = mixed?.breakdown ?? [];

  const chosenPerks = PERKS.filter((p) => state.perks.includes(p.id));
  const perksTotal = chosenPerks.reduce((sum, p) => sum + p.price, 0);
  const perksSavings = chosenPerks.reduce((sum, p) => sum + p.savings, 0);

  const connected = connectedPricingFor(state);

  const financedDevices = state.devices.filter(
    (d) => deviceMode(d) === "finance" && typeof d.retail === "number",
  );
  const outrightDevices = state.devices.filter(
    (d) => deviceMode(d) === "outright" && typeof d.retail === "number",
  );
  const withRetail = [...financedDevices, ...outrightDevices];
  const devicesNeedingRetail = state.devices.filter(
    (d) => deviceMode(d) !== "keep-current",
  );

  const deviceRetailTotal = withRetail.reduce((sum, d) => sum + (d.retail ?? 0), 0);
  const financedRetailTotal = financedDevices.reduce(
    (sum, d) => sum + (d.retail ?? 0),
    0,
  );
  const devicesMissingRetail =
    devicesNeedingRetail.length -
    devicesNeedingRetail.filter((d) => typeof d.retail === "number").length;

  const financedByDevice = financedDevices.map((d) => {
    const months = deviceFinancingMonths(d, state);
    const retail = d.retail ?? 0;
    return {
      key: d.key,
      months,
      retail,
      monthly: retail / months,
    };
  });

  const deviceGrossMonthly = financedByDevice.reduce(
    (sum, d) => sum + d.monthly,
    0,
  );

  const financingTermMonths = isSimplicity
    ? financedByDevice.length > 0
      ? Math.max(...financedByDevice.map((d) => d.months))
      : state.simplicityFinancingMonths
    : MYPLAN_TERM_MONTHS;

  const mixedFinancingTerms =
    isSimplicity &&
    new Set(financedByDevice.map((d) => d.months)).size > 1;

  const bestBuyOneTimeTotal = outrightDevices.reduce(
    (sum, d) => sum + (d.retail ?? 0),
    0,
  );

  let creditMonthly = 0;
  let oneTimeCredits = 0;
  for (const item of engine.byDevice.flatMap((d) => d.bestStack)) {
    if (
      !state.appliedPromos.includes(`${item.deviceKey}::${item.promo.id}`)
    ) {
      continue;
    }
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
  const verizonDeviceNetMonthly = isSimplicity ? 0 : deviceNetMonthly;
  const bestBuyDeviceNetMonthly = isSimplicity ? deviceNetMonthly : 0;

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
    state.portIn,
    state.simplicityBillUploaded,
  );
  const simplicityDiscountMonthly =
    isSimplicity && !isVerizonOne
      ? round(
          (simplicityBaseForDiscount(state) - perLineSimplicity) * state.lines,
        )
      : 0;

  const myPlanDiscount: MyPlanAccountDiscount = isSimplicity
    ? "none"
    : state.myPlanDiscount;
  const myPlanDiscountMonthly = isSimplicity
    ? 0
    : myPlanAccountDiscountAmount(myPlanDiscount, state.lines);

  const autopayShortfallPerLine = myPlanAutopayShortfallPerLine(
    state.txnType,
    state.accountPlan,
    isSimplicity ? "simplicity" : "myplan",
  );
  const autopayShortfallMonthly = round(
    autopayShortfallPerLine * state.lines,
  );

  // Simplicity prices per line flat, and the discounts come off that rather
  // than off the myPlan table. Verizon One bundles the first line with home.
  let effectivePlanTotal =
    isSimplicity && !isVerizonOne
      ? perLineSimplicity * state.lines
      : planTotal;

  let verizonOneMonthly = 0;
  if (isVerizonOne) {
    const extraLines = Math.max(0, state.lines - 1);
    verizonOneMonthly =
      VERIZON_ONE.monthlyWithAutopay + extraLines * perLineSimplicity;
    effectivePlanTotal = 0;
  }

  const verizonMonthlyTotal = round(
    Math.max(0, effectivePlanTotal - myPlanDiscountMonthly) +
      autopayShortfallMonthly +
      connected.monthly +
      perksTotal +
      verizonDeviceNetMonthly +
      homeInternetMonthly +
      verizonOneMonthly,
  );

  const bestBuyMonthlyTotal = round(
    bestBuyDeviceNetMonthly + protectionTotal,
  );

  const monthlyTotal = round(verizonMonthlyTotal + bestBuyMonthlyTotal);

  const activationTotal = computeActivationTotal(state, overrides);

  // Verizon bills a partial month plus the month ahead on a first bill, so the
  // honest answer is a range, not a figure. Quoting a single number here is how
  // a customer ends up feeling lied to on day 30.
  const firstBillLow = monthlyTotal + activationTotal;
  const firstBillHigh = monthlyTotal * 2 + activationTotal;

  // With mixed Simplicity terms, multiplying the whole monthly by one term
  // double-counts short devices. Horizon = longest financed term; device cost
  // is full retail once, credits applied over that horizon.
  const serviceMonthly = monthlyTotal - deviceNetMonthly;
  const termTotal = mixedFinancingTerms
    ? serviceMonthly * financingTermMonths +
      financedRetailTotal +
      activationTotal -
      oneTimeCredits -
      creditMonthly * financingTermMonths
    : monthlyTotal * financingTermMonths + activationTotal - oneTimeCredits;

  const savingsBreakdown = [
    { label: "Device credits", monthly: round(creditMonthly) },
    { label: "Perk value over retail", monthly: round(perksSavings) },
    { label: "Simplicity discounts", monthly: simplicityDiscountMonthly },
    {
      label:
        myPlanDiscount === "student"
          ? "Student discount"
          : "Those Who Serve (myPlan)",
      monthly: myPlanDiscountMonthly,
    },
    {
      label: "Connected device 50% off",
      monthly: connected.discount,
    },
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

  const uniformPerLine =
    planBreakdown.length === 1
      ? planBreakdown[0].perLine
      : (plan && "perLine" in plan ? plan.perLine : 0);

  return {
    planPerLine: isSimplicity ? perLineSimplicity : uniformPerLine,
    planTotal: round(effectivePlanTotal),
    planEstimated,
    planBreakdown,
    connectedMonthly: connected.monthly,
    connectedGrossMonthly: connected.gross,
    connectedDiscountMonthly: connected.discount,
    connectedLines: connected.lines,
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
    myPlanDiscountMonthly,
    myPlanDiscount,
    autopayShortfallMonthly,
    deviceRetailTotal,
    devicesMissingRetail,
    deviceGrossMonthly: round(deviceGrossMonthly),
    creditMonthly: round(creditMonthly),
    oneTimeCredits,
    upTo: engine.upTo,
    financedByDevice: financedByDevice.map((d) => ({
      ...d,
      monthly: round(d.monthly),
    })),
    verizonDeviceNetMonthly,
    bestBuyDeviceNetMonthly,
    bestBuyOneTimeTotal: round(bestBuyOneTimeTotal),
    deviceNetMonthly: round(deviceNetMonthly),
    verizonMonthlyTotal,
    bestBuyMonthlyTotal,
    monthlyTotal,
    financingTermMonths,
    activationTotal,
    firstBillLow: round(firstBillLow),
    firstBillHigh: round(firstBillHigh),
    termTotal: round(termTotal),
    thirtySixMonthTotal: round(termTotal),
    savingsMonthly,
    savingsAnnual: round(savingsMonthly * 12),
    savingsBreakdown,
    caveats: caveatsFor(
      state,
      engine,
      planEstimated,
      devicesMissingRetail,
      overrides,
      isSimplicity,
      bestBuyOneTimeTotal,
      activationTotal,
    ),
  };
}

function deviceMode(device: QuoteDeviceState): QuoteDeviceState["deviceMode"] {
  return device.deviceMode ?? "finance";
}

function connectedPricingFor(state: QuoteState) {
  return priceConnectedDevices({
    phonePlan: state.planTier,
    tabletPlan: state.tabletPlanTier,
    watchCount: state.watchLines,
    tabletCount: state.tabletLines,
  });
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
  return simplicityBasePerLine(
    state.txnType,
    state.portIn,
    state.simplicityBillUploaded,
  );
}

function isMyPlan(tier: PlanTier): boolean {
  return tier === "welcome" || tier === "plus" || tier === "ultimate";
}

/**
 * Activation and upgrade fees apply only on myPlan (Welcome / Plus / Ultimate),
 * only when the customer is actually taking a new phone — not when they are
 * keeping the one they already own. Simplicity waives both fees entirely.
 */
function computeActivationTotal(
  state: QuoteState,
  overrides: QuoteOverrides,
): number {
  const isSimplicity =
    state.planFamily === "simplicity" || state.planTier === "simplicity";
  if (isSimplicity || !isMyPlan(state.planTier)) return 0;

  let total = 0;
  for (const device of state.devices) {
    if (deviceMode(device) === "keep-current") continue;

    if (state.txnType === "upgrade") {
      total += overrides.upgradeFee;
    } else if (state.txnType !== "byod") {
      total += overrides.activationPerLine;
    }
  }
  return total;
}

function caveatsFor(
  state: QuoteState,
  engine: EngineResult,
  planEstimated: boolean,
  devicesMissingRetail: number,
  overrides: QuoteOverrides,
  isSimplicity: boolean,
  bestBuyOneTimeTotal: number,
  activationTotal: number,
): string[] {
  const caveats: string[] = [];

  caveats.push("Prices are before taxes and surcharges.");

  if (!isSimplicity && !isPricedPlan(state.planTier)) {
    caveats.push(
      `${PLAN_LABELS[state.planTier]} pricing has not been supplied, so the plan contributes $0 to every total here. Device credits are still correct.`,
    );
  }

  if (planEstimated) {
    caveats.push(
      `The worksheet prices up to a 4+ rate. ${state.lines} lines holds that rate — confirm before quoting.`,
    );
  }

  if (devicesMissingRetail > 0) {
    caveats.push(
      `${devicesMissingRetail} device${devicesMissingRetail > 1 ? "s have" : " has"} no retail price entered, so the device payment is incomplete.`,
    );
  }

  if (bestBuyOneTimeTotal > 0) {
    caveats.push(
      "Phone taxes are collected in the Best Buy total when a handset is purchased outright or financed there.",
    );
  }

  if (isSimplicity && state.devices.some((d) => deviceMode(d) === "finance")) {
    const terms = new Set(
      state.devices
        .filter((d) => deviceMode(d) === "finance")
        .map((d) => deviceFinancingMonths(d, state)),
    );
    if (terms.size > 1) {
      caveats.push(
        `Simplicity handset payments go on the Best Buy bill over mixed terms (${[...terms].sort((a, b) => a - b).join(", ")} months).`,
      );
    } else {
      const months = [...terms][0] ?? state.simplicityFinancingMonths;
      caveats.push(
        `Simplicity handset payments go on the Best Buy bill over ${months} months.`,
      );
    }
  }

  if (activationTotal > 0 && !overrides.confirmed.includes("activationPerLine")) {
    caveats.push(
      `Activation is assumed at $${overrides.activationPerLine}/line and has not been confirmed.`,
    );
  }

  if (
    !isSimplicity &&
    isMyPlan(state.planTier) &&
    state.devices.some((d) => deviceMode(d) === "keep-current")
  ) {
    caveats.push(
      "Lines keeping their current phone are excluded from activation fees.",
    );
  }

  if (isSimplicity) {
    caveats.push("Simplicity has no activation or upgrade fees.");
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

  if (
    !isSimplicity &&
    (state.txnType === "aal" || state.txnType === "upgrade") &&
    (state.accountPlan === "grandfathered" || state.accountPlan === "unknown")
  ) {
    caveats.push(
      "Account is on a grandfathered or unknown plan. Worksheet myPlan rates assume $10 AutoPay; existing switch is $5/line — that $5 difference is added above. Many trade / promo offers require myPlan already, and trade-in value can be lower by device condition.",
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
