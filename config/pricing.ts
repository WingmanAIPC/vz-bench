import type { PlanTier } from "@/lib/engine/types";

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
 * Per line per month, indexed by line count. Straight off page 1 of the 7/23
 * guide, which is the only page of that PDF with selectable text.
 *
 * The 5-line column really is higher than the 4-line column. Four lines is the
 * per-line floor and the fifth line costs $60 incremental — more than the
 * 4-line per-line rate. It reads like a typo and is not one.
 */
export const PLAN_PER_LINE: Partial<Record<PlanTier, Record<number, number>>> = {
  ultimate: { 1: 85, 2: 77.5, 3: 63.33, 4: 55, 5: 56 },
  plus: { 1: 70, 2: 62.5, 3: 48.33, 4: 40, 5: 41 },
  welcome: { 1: 55, 2: 47.5, 3: 33.33, 4: 25, 5: 26 },
  // Simplicity is flat per line at every count, which is the whole pitch.
  simplicity: { 1: 45, 2: 45, 3: 45, 4: 45, 5: 45 },
};

/**
 * These myPlan numbers are net of the automatic Account-Level National Growth
 * Discount, which the recommendation worksheet shows as $10/mo on one line,
 * $15/mo on two, and $20/mo on three or more.
 *
 * That is why the per-line and total columns on the worksheet never divide
 * evenly: three lines of Ultimate is $210 gross, less $20, which is the $63.33
 * per line above. Reps read the gross number off the worksheet, so the plan
 * step shows both.
 */
export const GROWTH_DISCOUNT: Record<number, number> = { 1: 10, 2: 15 };

export function growthDiscount(lines: number): number {
  return GROWTH_DISCOUNT[lines] ?? 20;
}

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

// ── Simplicity ───────────────────────────────────────────────────────────────

/**
 * Simplicity is flat per line and discounts differently from myPlan. The two
 * discounts multiply rather than add: $45 less $15 is $30, and the Those Who
 * Serve 10% comes off that to reach the $27 the worksheet advertises.
 */
export interface SimplicityDiscount {
  id: "switch-save" | "bring-a-number" | "those-who-serve";
  name: string;
  /** Flat dollars off per line, applied before any percentage. */
  perLine?: number;
  /** Percentage off per line, applied after the flat discounts. */
  percent?: number;
  requirement: string;
}

export const SIMPLICITY_DISCOUNTS: SimplicityDiscount[] = [
  {
    id: "switch-save",
    name: "Switch & Save",
    perLine: 15,
    requirement: "Competitor bill upload showing the discount. No phone purchase required.",
  },
  {
    id: "bring-a-number",
    name: "Bring a Number",
    perLine: 15,
    requirement: "Requires adding a port-in line. No phone purchase or bill upload required.",
  },
  {
    id: "those-who-serve",
    name: "Those Who Serve / Students",
    percent: 10,
    requirement: "Military, first responders, nurses, teachers or students. Stacks on top of the $15 discount.",
  },
];

/** Switch & Save and Bring a Number are the same $15 and cannot both apply. */
export const SIMPLICITY_EXCLUSIVE: SimplicityDiscount["id"][] = [
  "switch-save",
  "bring-a-number",
];

export const SIMPLICITY_BASE_PER_LINE = 45;

export function simplicityPerLine(discountIds: string[]): number {
  const chosen = SIMPLICITY_DISCOUNTS.filter((d) => discountIds.includes(d.id));
  const flat = chosen.reduce((sum, d) => sum + (d.perLine ?? 0), 0);
  const percent = chosen.reduce((sum, d) => sum + (d.percent ?? 0), 0);
  return round(
    Math.max(0, SIMPLICITY_BASE_PER_LINE - flat) * (1 - percent / 100),
  );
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
}

/**
 * Optional on a quote, but the mobile+home discount is $15/mo on every tier —
 * more than most perks — so it is worth putting in front of the rep.
 */
export const HOME_INTERNET: HomeInternetPlan[] = [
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

export const MOBILE_HOME_DISCOUNT = 15;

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
 * from four lines to five is $60, which is more than any single line costs at
 * four. Going from two to three is $35.
 */
export function incrementalLineCost(tier: PlanTier, lines: number): number | null {
  const current = planPrice(tier, lines);
  const next = planPrice(tier, lines + 1);
  if (!current || !next) return null;
  return round(next.total - current.total);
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
  "Plan prices are per line per month before taxes and fees, and assume all lines are on the same plan.",
  "Four lines is the per-line floor. The fifth line adds $60, more than any single line costs at four.",
];

export { verified, unverified };
