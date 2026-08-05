import type { PlanTier, TxnType } from "@/lib/engine/types";

/**
 * Everything the quote needs that is not a promo.
 *
 * Values carry a `verified` flag. Anything false is a number nobody has
 * confirmed against a real source yet — the UI marks it, the tape footnotes it,
 * and /settings lets a rep replace it. A quote built on a guessed protection
 * price is worse than one that admits it does not know.
 */

export interface Unverified<T> {
  value: T;
  verified: boolean;
  why?: string;
}

const verified = <T,>(value: T): Unverified<T> => ({ value, verified: true });
const unverified = <T,>(value: T, why: string): Unverified<T> => ({
  value,
  verified: false,
  why,
});

// ── Plans ────────────────────────────────────────────────────────────────────

/**
 * Per line per month, indexed by line count. Active source: Customer
 * Recommendation Worksheet smartphone table — AutoPay discount included, same
 * as Simplicity. The worksheet's "4+" column is stored as both 4 and 5 so the
 * existing table lookup keeps working; beyond 5 lines we hold the 4+ rate.
 */
export const PLAN_PER_LINE: Partial<Record<PlanTier, Record<number, number>>> = {
  ultimate: { 1: 95, 2: 85, 3: 70, 4: 60, 5: 60 },
  plus: { 1: 80, 2: 70, 3: 55, 4: 45, 5: 45 },
  welcome: { 1: 65, 2: 55, 3: 40, 4: 30, 5: 30 },
  // Simplicity is flat per line at every count, which is the whole pitch.
  simplicity: { 1: 45, 2: 45, 3: 45, 4: 45, 5: 45 },
};

/**
 * LEGACY — 7/23 promo-guide myPlan table, stored as net of the Account-Level
 * National Growth Discount ($10 / $15 / $20). Those figures were what the app
 * quoted before the worksheet AutoPay rates above became the live source.
 *
 * Verizon will likely flip Best Buy POS to a different published table again.
 * To switch back without archaeology, assign:
 *
 *   PLAN_PER_LINE = { ...PLAN_PER_LINE_LEGACY_NET_OF_GROWTH, simplicity: PLAN_PER_LINE.simplicity }
 *
 * …and restore the growth-discount reconciliation tests in tests/pricing.test.ts.
 * Do not delete this block.
 */
export const PLAN_PER_LINE_LEGACY_NET_OF_GROWTH: Record<
  "ultimate" | "plus" | "welcome",
  Record<number, number>
> = {
  ultimate: { 1: 85, 2: 77.5, 3: 63.33, 4: 55, 5: 56 },
  plus: { 1: 70, 2: 62.5, 3: 48.33, 4: 40, 5: 41 },
  welcome: { 1: 55, 2: 47.5, 3: 33.33, 4: 25, 5: 26 },
};

/**
 * Account-Level National Growth Discount used only with
 * PLAN_PER_LINE_LEGACY_NET_OF_GROWTH. Live AutoPay worksheet rates already bake
 * in what the customer pays, so quotes do not subtract this today.
 */
export const GROWTH_DISCOUNT: Record<number, number> = { 1: 10, 2: 15 };

export function growthDiscount(lines: number): number {
  return GROWTH_DISCOUNT[lines] ?? 20;
}

/** Worksheet prices 1 / 2 / 3 / 4+; key 5 mirrors the 4+ rate. */
export const MAX_PRICED_LINES = 5;

export const PLAN_LABELS: Record<PlanTier, string> = {
  ultimate: "Unlimited Ultimate",
  plus: "Unlimited Plus",
  welcome: "Unlimited Welcome",
  simplicity: "Simplicity",
};

export function isPricedPlan(tier: PlanTier): boolean {
  return PLAN_PER_LINE[tier] !== undefined;
}

// ── Connected devices (tablet / watch service plans) ─────────────────────────

/**
 * Tablet and watch lines are NOT phone lines. Who sets smartphone / tablet /
 * watch counts separately; service bills after any 50%-off seats from the phone plan.
 */
export type TabletPlanTier = "welcome" | "unlimited" | "plus";

export const TABLET_PLAN_RATES: Record<TabletPlanTier, number> = {
  welcome: 20,
  unlimited: 40,
  plus: 50,
};

export const TABLET_PLAN_LABELS: Record<TabletPlanTier, string> = {
  welcome: "Welcome for Tablets",
  unlimited: "Unlimited for Tablets",
  plus: "Unlimited Plus for Tablets",
};

/** Smartwatch Number Share — the only watch plan on the worksheet. */
export const WATCH_NUMBER_SHARE = 15;

/**
 * How many tablet/watch service plans get 50% off, keyed by the phone plan.
 * Seats apply to watches first, then tablets; extras bill at full standalone.
 */
export function connectedDiscountSeats(phonePlan: PlanTier): number {
  switch (phonePlan) {
    case "simplicity":
      return Number.POSITIVE_INFINITY;
    case "ultimate":
      return 2;
    case "plus":
      return 1;
    case "welcome":
      return 0;
  }
}

export interface ConnectedLineCharge {
  kind: "watch" | "tablet";
  label: string;
  standalone: number;
  billed: number;
  discounted: boolean;
}

export interface ConnectedPricing {
  lines: ConnectedLineCharge[];
  /** Sum of billed amounts after 50% seats. */
  monthly: number;
  /** Sum of standalones before seats. */
  gross: number;
  /** gross − monthly */
  discount: number;
}

/**
 * Prices watch + tablet service plans. Slot order: watches first, then tablets.
 */
export function priceConnectedDevices(input: {
  phonePlan: PlanTier;
  tabletPlan: TabletPlanTier;
  watchCount: number;
  tabletCount: number;
}): ConnectedPricing {
  const seats = connectedDiscountSeats(input.phonePlan);
  const tabletRate = TABLET_PLAN_RATES[input.tabletPlan];
  const tabletLabel = TABLET_PLAN_LABELS[input.tabletPlan];
  const lines: ConnectedLineCharge[] = [];

  let remaining = seats;

  for (let i = 0; i < input.watchCount; i++) {
    const discounted = remaining > 0;
    if (discounted) remaining -= 1;
    lines.push({
      kind: "watch",
      label: "Number Share",
      standalone: WATCH_NUMBER_SHARE,
      billed: discounted ? WATCH_NUMBER_SHARE / 2 : WATCH_NUMBER_SHARE,
      discounted,
    });
  }

  for (let i = 0; i < input.tabletCount; i++) {
    const discounted = remaining > 0;
    if (discounted) remaining -= 1;
    lines.push({
      kind: "tablet",
      label: tabletLabel,
      standalone: tabletRate,
      billed: discounted ? tabletRate / 2 : tabletRate,
      discounted,
    });
  }

  const monthly = lines.reduce((sum, line) => sum + line.billed, 0);
  const gross = lines.reduce((sum, line) => sum + line.standalone, 0);
  return {
    lines,
    monthly: Math.round(monthly * 100) / 100,
    gross: Math.round(gross * 100) / 100,
    discount: Math.round((gross - monthly) * 100) / 100,
  };
}

// ── Simplicity ───────────────────────────────────────────────────────────────

/**
 * Simplicity has two base rates:
 * - $30/line for new postpaid accounts switching in (port-in or previous bill
 *   uploaded) and for prepaid-to-postpaid
 * - $45/line for existing Verizon accounts (upgrade, add-a-line) and for new
 *   accounts that are not switching / uploading a bill
 *
 * Those Who Serve is a further 10% off either base ($27 or $40.50).
 */
export interface SimplicityDiscount {
  id: "those-who-serve";
  name: string;
  percent: number;
  requirement: string;
}

export const SIMPLICITY_DISCOUNTS: SimplicityDiscount[] = [
  {
    id: "those-who-serve",
    name: "Those Who Serve / Students",
    percent: 10,
    requirement:
      "Military, first responders, nurses, teachers or students. 10% off the Simplicity line rate.",
  },
];

/** Standard Simplicity rate — existing accounts, or new without a switch. */
export const SIMPLICITY_MYPLAN_SWITCH_PER_LINE = 45;

/** Reduced Simplicity rate — new-account switcher or prepaid-to-postpaid. */
export const SIMPLICITY_NEW_ACCOUNT_PER_LINE = 30;

/** @deprecated Use SIMPLICITY_MYPLAN_SWITCH_PER_LINE — kept for saved-quote compat. */
export const SIMPLICITY_BASE_PER_LINE = SIMPLICITY_MYPLAN_SWITCH_PER_LINE;

export const SIMPLICITY_FINANCING_TERMS = [12, 24, 36, 48] as const;
export type SimplicityFinancingTerm =
  (typeof SIMPLICITY_FINANCING_TERMS)[number];

/**
 * $30 only when opening a new postpaid Simplicity line as a switcher
 * (new-account with port-in / bill upload, or prepaid-to-postpaid).
 * Upgrade and add-a-line stay at $45 even if port-in is still checked.
 */
export function simplicityQualifiesForReducedRate(
  txnType: TxnType,
  portIn: boolean,
  billUploaded: boolean,
): boolean {
  if (txnType === "aal" || txnType === "upgrade") return false;
  if (txnType === "pre-to-post") return true;
  return portIn || billUploaded;
}

export function simplicityBasePerLine(
  txnType: TxnType,
  portIn: boolean,
  billUploaded: boolean,
): number {
  return simplicityQualifiesForReducedRate(txnType, portIn, billUploaded)
    ? SIMPLICITY_NEW_ACCOUNT_PER_LINE
    : SIMPLICITY_MYPLAN_SWITCH_PER_LINE;
}

export function simplicityPerLine(
  discountIds: string[],
  txnType: TxnType,
  portIn: boolean,
  billUploaded: boolean,
): number {
  const base = simplicityBasePerLine(txnType, portIn, billUploaded);
  const percent = discountIds.includes("those-who-serve") ? 10 : 0;
  return round(base * (1 - percent / 100));
}

// ── myPlan Those Who Serve / Student (account-level monthly credit) ──────────

/**
 * Worksheet account discounts for myPlan only — flat dollars off the wireless
 * bill by smartphone line count. Not the same as Simplicity's 10% Those Who Serve.
 *
 * Military / first responders / nurses / teachers:
 *   1 → $10, 2 → $25, 3 → $25, 4+ → $20
 * Student:
 *   1 → $10, 2 → $25, 3+ unavailable
 */
export type MyPlanAccountDiscount = "none" | "those-who-serve" | "student";

export interface MyPlanAccountDiscountOption {
  id: Exclude<MyPlanAccountDiscount, "none">;
  name: string;
  detail: string;
}

export const MYPLAN_ACCOUNT_DISCOUNTS: MyPlanAccountDiscountOption[] = [
  {
    id: "those-who-serve",
    name: "Military, first responders, nurses & teachers",
    detail: "Those Who Serve account discount on myPlan.",
  },
  {
    id: "student",
    name: "Student discount",
    detail: "Available on 1–2 smartphone lines only.",
  },
];

const THOSE_WHO_SERVE_BY_LINES: Record<number, number> = {
  1: 10,
  2: 25,
  3: 25,
};
const THOSE_WHO_SERVE_4_PLUS = 20;

const STUDENT_BY_LINES: Record<number, number> = {
  1: 10,
  2: 25,
};

/** Monthly account credit for a myPlan Those Who Serve / Student selection. */
export function myPlanAccountDiscountAmount(
  discount: MyPlanAccountDiscount,
  lines: number,
): number {
  if (discount === "none" || lines < 1) return 0;
  if (discount === "those-who-serve") {
    return lines >= 4
      ? THOSE_WHO_SERVE_4_PLUS
      : (THOSE_WHO_SERVE_BY_LINES[lines] ?? 0);
  }
  // Student — worksheet blanks out 3+ lines.
  return STUDENT_BY_LINES[lines] ?? 0;
}

export function myPlanAccountDiscountAvailable(
  discount: Exclude<MyPlanAccountDiscount, "none">,
  lines: number,
): boolean {
  return myPlanAccountDiscountAmount(discount, lines) > 0;
}

/**
 * On Simplicity the handset is not a separate device payment. One monthly
 * figure covers the program cost, the 36-month DPP charge and the DPP credit,
 * which is why a Simplicity quote cannot just add a retail price over 36.
 */
export interface SimplicityDeviceTier {
  id: string;
  name: string;
  monthly: number;
  maxDevicePrice: number;
}

export const SIMPLICITY_DEVICE_TIERS: SimplicityDeviceTier[] = [
  { id: "plus", name: "Simplicity Plus", monthly: 35, maxDevicePrice: 830 },
  { id: "pro", name: "Simplicity Pro", monthly: 50, maxDevicePrice: 1200 },
];

export function simplicityDeviceTier(
  retail: number,
): SimplicityDeviceTier | null {
  return SIMPLICITY_DEVICE_TIERS.find((t) => retail <= t.maxDevicePrice) ?? null;
}

export const SIMPLICITY_NOTES = [
  "Activation fee is waived on all lines.",
  "Unlimited 5G Ultra Wideband, 10 GB hotspot, satellite texting, Mexico and Canada talk, text and data.",
  "Up to 50% off watch and tablet lines, up to 30 connected devices.",
  "Device tiers include the program cost, the 36-month device payment and the credit. Pay to 33% and return the device in good condition to upgrade up to twice every 12 months.",
  "Better Deal for Simplicity is a further 10% per line and does not stack with ELEU or ECPD discounts.",
  "Simplicity does not qualify for in-market device offers.",
];

// ── Home internet ────────────────────────────────────────────────────────────

export interface HomeInternetPlan {
  id: string;
  name: string;
  standalone: number;
  /** Price when the customer also has a qualifying mobile line. */
  withMobile: number;
  speeds: string;
  priceLock: string;
  highlights: string[];
  /** Bundle replaces separate mobile + home line items on the quote tape. */
  isBundle?: boolean;
}

/**
 * Optional on a quote, but the mobile+home discount is $15/mo on every
 * non-bundle tier — more than most perks — so it is worth putting in front of
 * the rep. Verizon One is a separate bundle price, not this discount.
 */
export const MOBILE_HOME_DISCOUNT = 15;

export const VERIZON_ONE_ID = "verizon-one";

export const HOME_INTERNET: HomeInternetPlan[] = [
  {
    id: VERIZON_ONE_ID,
    name: "Verizon One",
    standalone: 80,
    withMobile: 70,
    speeds: "Simplicity + home internet",
    priceLock: "One price, taxes & fees included",
    highlights: [
      "One BYOD Simplicity line plus VHI Lite Extra, 5G Home Plus, or 500 Mb Fios",
      "New customers only — new to both Verizon mobile and home",
      "Additional Simplicity lines $30/mo each",
    ],
    isBundle: true,
  },
  {
    id: "vhi-lite-extra",
    name: "Verizon Home Internet Lite Extra",
    standalone: 80,
    withMobile: 65,
    speeds: "Up to 25 Mbps · 10 Mbps after 200 GB",
    priceLock: "4-year guarantee",
    highlights: [
      "Markets outside 5G Home footprint",
      "Whole-Home Wi-Fi extender included",
      "Up to $10/mo perk credit with mobile",
    ],
  },
  {
    id: "5g-home",
    name: "5G Home",
    standalone: 50,
    withMobile: 35,
    speeds: "85–300 Mbps",
    priceLock: "3-year guarantee",
    highlights: ["Full HD 1080p streaming", "Smaller households, basic usage"],
  },
  {
    id: "5g-home-plus",
    name: "5G Home Plus",
    standalone: 60,
    withMobile: 45,
    speeds: "200–500 Mbps",
    priceLock: "4-year guarantee",
    highlights: [
      "Full HD 1080p streaming",
      "Signed up before 6/19/25? They keep 4K, Whole-Home Wi-Fi and the discount bonus.",
    ],
  },
  {
    id: "5g-home-ultimate",
    name: "5G Home Ultimate",
    standalone: 75,
    withMobile: 60,
    speeds: "300–1000 Mbps",
    priceLock: "5-year guarantee",
    highlights: [
      "Ultra HD 4K streaming",
      "Whole-Home Wi-Fi with an extender, free router upgrade after 3 years",
      "Professional setup where available",
      "Up to $10/mo bonus toward an eligible perk",
    ],
  },
];

/** Worksheet myPlan rates include a $10/line AutoPay discount. */
export const MYPLAN_AUTOPAY_DISCOUNT = 10;

/**
 * Existing accounts moving onto myPlan from a grandfathered / unknown plan
 * only get $5/line AutoPay — $5 less than the worksheet rate assumes.
 */
export const MYPLAN_AUTOPAY_EXISTING_SWITCH = 5;

export type AccountPlanKind = "myplan" | "grandfathered" | "unknown";

/**
 * Extra $/line to add to worksheet myPlan rates when AutoPay is the $5
 * existing-switch amount instead of the $10 baked into the CRW.
 */
export function myPlanAutopayShortfallPerLine(
  txnType: TxnType,
  accountPlan: AccountPlanKind,
  planFamily: "myplan" | "simplicity",
): number {
  if (planFamily !== "myplan") return 0;
  if (txnType !== "aal" && txnType !== "upgrade") return 0;
  if (accountPlan === "myplan") return 0;
  return MYPLAN_AUTOPAY_DISCOUNT - MYPLAN_AUTOPAY_EXISTING_SWITCH;
}

export const VERIZON_ONE = {
  monthlyWithAutopay: 70,
  monthlyWithout: 80,
  includes: [
    "One BYOD mobile line on Simplicity",
    "500 Mb Fios, or 5G Home Plus / VHI Lite Extra where Fios is unavailable",
  ],
  speedBoosts: [
    { label: "Upgrade Fios to 1 Gig", monthly: 15 },
    { label: "Upgrade Fios to 2 Gig", monthly: 25 },
  ],
  notes: [
    "VHI Lite Extra is bundle-only and drops to 10 Mbps after 200 GB.",
    "New customers only, new to both Verizon mobile and home.",
  ],
};

export const HOME_INTERNET_NOTE =
  "5G Home availability is address-specific. Check the address before quoting it.";

export interface PlanPrice {
  perLine: number;
  total: number;
  /** True when the line count is past the guide's table and we extrapolated. */
  estimated: boolean;
}

export function planPrice(tier: PlanTier, lines: number): PlanPrice | null {
  if (lines < 1) return null;

  const table = PLAN_PER_LINE[tier];
  if (!table) return null;

  if (lines <= MAX_PRICED_LINES) {
    const perLine = table[lines];
    return { perLine, total: round(perLine * lines), estimated: false };
  }

  // Past 5 lines the guide stops. Rather than invent a curve, hold the 5-line
  // per-line rate and flag it, so the rep knows to check before quoting. The
  // exception is Simplicity, which is flat by design, so holding the rate is
  // the right answer rather than an estimate.
  const perLine = table[MAX_PRICED_LINES];
  return {
    perLine,
    total: round(perLine * lines),
    estimated: tier !== "simplicity",
  };
}

/**
 * What the next line actually costs — the number worth saying out loud. Going
 * from two Ultimate lines to three is $40, not $70, because the per-line rate
 * drops for every line already on the account.
 */
export function incrementalLineCost(tier: PlanTier, lines: number): number | null {
  const current = planPrice(tier, lines);
  const next = planPrice(tier, lines + 1);
  if (!current || !next) return null;
  return round(next.total - current.total);
}

/** myPlan tiers only — Simplicity is a separate flat-rate family. */
export const MYPLAN_TIER_ORDER = ["ultimate", "plus", "welcome"] as const;

export type MyPlanTier = (typeof MYPLAN_TIER_ORDER)[number];

export interface MixedPlanBreakdown {
  tier: MyPlanTier;
  count: number;
  perLine: number;
  subtotal: number;
}

export interface MixedPlanPrice {
  total: number;
  lines: number;
  estimated: boolean;
  breakdown: MixedPlanBreakdown[];
}

/**
 * Shared line-count discount: every line pays its own tier's rate at the
 * *account* smartphone line count N (not that tier's own count).
 *
 * Example — 2 Welcome + 2 Plus + 1 Ultimate on 5 lines:
 * 2×$30 + 2×$45 + 1×$60 = $210.
 */
export function mixedPlanPrice(linePlans: MyPlanTier[]): MixedPlanPrice | null {
  const lines = linePlans.length;
  if (lines < 1) return null;

  const rateKey = Math.min(lines, MAX_PRICED_LINES);
  const estimated = lines > MAX_PRICED_LINES;
  const counts: Record<MyPlanTier, number> = {
    ultimate: 0,
    plus: 0,
    welcome: 0,
  };
  for (const tier of linePlans) counts[tier] += 1;

  const breakdown: MixedPlanBreakdown[] = [];
  let total = 0;
  for (const tier of MYPLAN_TIER_ORDER) {
    const count = counts[tier];
    if (!count) continue;
    const table = PLAN_PER_LINE[tier];
    if (!table) return null;
    const perLine = table[rateKey];
    const subtotal = round(perLine * count);
    breakdown.push({ tier, count, perLine, subtotal });
    total += subtotal;
  }

  return { total: round(total), lines, estimated, breakdown };
}

/** Account-total delta of adding one more line on `addTier`. */
export function incrementalMixedLineCost(
  linePlans: MyPlanTier[],
  addTier: MyPlanTier,
): number | null {
  const current = mixedPlanPrice(linePlans);
  const next = mixedPlanPrice([...linePlans, addTier]);
  if (!current || !next) return null;
  return round(next.total - current.total);
}

export function mostCommonMyPlan(linePlans: MyPlanTier[]): MyPlanTier {
  if (!linePlans.length) return "welcome";
  const counts: Record<MyPlanTier, number> = {
    ultimate: 0,
    plus: 0,
    welcome: 0,
  };
  for (const tier of linePlans) counts[tier] += 1;
  let best: MyPlanTier = "welcome";
  let bestCount = -1;
  for (const tier of MYPLAN_TIER_ORDER) {
    if (counts[tier] > bestCount) {
      best = tier;
      bestCount = counts[tier];
    }
  }
  return best;
}

export function highestMyPlan(linePlans: MyPlanTier[]): MyPlanTier {
  if (linePlans.includes("ultimate")) return "ultimate";
  if (linePlans.includes("plus")) return "plus";
  return "welcome";
}

export function countsFromLinePlans(
  linePlans: MyPlanTier[],
): Record<MyPlanTier, number> {
  return {
    ultimate: linePlans.filter((t) => t === "ultimate").length,
    plus: linePlans.filter((t) => t === "plus").length,
    welcome: linePlans.filter((t) => t === "welcome").length,
  };
}

/** Stable order: Ultimate, then Plus, then Welcome. */
export function linePlansFromCounts(
  counts: Record<MyPlanTier, number>,
): MyPlanTier[] {
  return [
    ...Array.from({ length: counts.ultimate }, () => "ultimate" as const),
    ...Array.from({ length: counts.plus }, () => "plus" as const),
    ...Array.from({ length: counts.welcome }, () => "welcome" as const),
  ];
}

/**
 * Change one tier's count while keeping the total equal to `lines`. Extra
 * lines are taken from / given to the other tiers (Ultimate → Plus → Welcome).
 */
export function adjustLinePlanCount(
  linePlans: MyPlanTier[],
  tier: MyPlanTier,
  nextCount: number,
  lines: number,
): MyPlanTier[] {
  const counts = countsFromLinePlans(linePlans);
  const clamped = Math.max(0, Math.min(lines, Math.round(nextCount)));
  let delta = clamped - counts[tier];
  if (delta === 0) return linePlansFromCounts(counts);

  counts[tier] = clamped;
  const others = MYPLAN_TIER_ORDER.filter((t) => t !== tier);

  if (delta > 0) {
    for (const other of others) {
      const take = Math.min(counts[other], delta);
      counts[other] -= take;
      delta -= take;
      if (!delta) break;
    }
    if (delta > 0) counts[tier] -= delta;
  } else {
    const give = -delta;
    const sink = others[others.length - 1] ?? "welcome";
    counts[sink] += give;
  }

  return linePlansFromCounts(counts);
}

export function syncLinePlans(
  lines: number,
  current: MyPlanTier[],
  fill: MyPlanTier = "welcome",
): MyPlanTier[] {
  if (lines < 1) return [];
  if (current.length === lines) return current;
  if (current.length > lines) return current.slice(0, lines);
  const pad = fill ?? current[current.length - 1] ?? "welcome";
  return [
    ...current,
    ...Array.from({ length: lines - current.length }, () => pad),
  ];
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

// ── Perks ────────────────────────────────────────────────────────────────────

export interface Perk {
  id: string;
  name: string;
  price: number;
  /** Verizon's own stated retail savings. A real closing tool. */
  savings: number;
}

/** From pages 2-4 of the 7/23 guide. Prices and savings both as printed. */
export const PERKS: Perk[] = [
  { id: "disney", name: "Disney+, Hulu, ESPN+ (With Ads)", price: 10, savings: 9.99 },
  { id: "netflix-hbo", name: "Netflix & HBO Max (With Ads)", price: 13, savings: 6.98 },
  { id: "apple-one", name: "Apple One", price: 15, savings: 4.95 },
  { id: "apple-music", name: "Apple Music Family", price: 10, savings: 6.99 },
  { id: "youtube", name: "YouTube Premium", price: 12, savings: 3.99 },
  { id: "fox-one", name: "FOX One", price: 15, savings: 4.99 },
  { id: "family-plus", name: "Verizon Family Plus", price: 10, savings: 4.99 },
  { id: "hotspot", name: "100 GB Mobile Hotspot", price: 10, savings: 30 },
  { id: "travelpass", name: "3 TravelPass Days", price: 10, savings: 26 },
  { id: "cloud", name: "Unlimited Cloud Storage", price: 10, savings: 3.99 },
  { id: "google-ai", name: "Google AI Pro", price: 10, savings: 9.99 },
  { id: "second-number", name: "Second Number", price: 10, savings: 5 },
];

/** Perks where the savings exceed the price by the widest margin. */
export function bestValuePerks(count = 3): Perk[] {
  return [...PERKS]
    .sort((a, b) => b.savings - b.price - (a.savings - a.price))
    .slice(0, count);
}

// ── Fees and add-ons the promo guide does not carry ──────────────────────────

export const FEES = {
  activationPerLine: unverified(
    40,
    "Verizon's published activation fee. Confirm what your store actually charges.",
  ),
  upgradeFee: unverified(
    40,
    "Assumed same as activation. Confirm whether upgrades are charged differently.",
  ),
};

// Protection lives in config/protection.ts. Verizon Mobile Protect is not
// quoted at all: Best Buy's AppleCare+ and Geek Squad pricing is better value
// and it is what the rep is actually standing next to.

/** Port-in sources, roughly in the order reps actually see them. */
export const CARRIERS = [
  "AT&T",
  "T-Mobile",
  "Metro by T-Mobile",
  "Cricket",
  "Boost Mobile",
  "Straight Talk",
  "Mint Mobile",
  "US Cellular",
  "Spectrum Mobile",
  "Xfinity Mobile",
  "Visible",
  "Google Fi",
  "Consumer Cellular",
  "Tracfone",
  "Total Wireless",
  "Other",
] as const;

export const PLAN_PRICING_NOTES = [
  "Plan prices are per line per month before taxes and fees and include AutoPay.",
  "Mixed myPlans share the account line-count rate: each line pays its own tier at the total smartphone line count N.",
  "myPlan 4+ lines hold the worksheet 4+ per-line rate.",
  "Simplicity is flat per line ($30 or $45 by account status) and does not mix with myPlan tiers.",
];

export { verified, unverified };
