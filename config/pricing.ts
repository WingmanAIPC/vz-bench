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
export const PLAN_PER_LINE: Record<PlanTier, Record<number, number>> = {
  ultimate: { 1: 85, 2: 77.5, 3: 63.33, 4: 55, 5: 56 },
  plus: { 1: 70, 2: 62.5, 3: 48.33, 4: 40, 5: 41 },
  welcome: { 1: 55, 2: 47.5, 3: 33.33, 4: 25, 5: 26 },
};

export const MAX_PRICED_LINES = 5;

export const PLAN_LABELS: Record<PlanTier, string> = {
  ultimate: "Unlimited Ultimate",
  plus: "Unlimited Plus",
  welcome: "Unlimited Welcome",
};

export interface PlanPrice {
  perLine: number;
  total: number;
  /** True when the line count is past the guide's table and we extrapolated. */
  estimated: boolean;
}

export function planPrice(tier: PlanTier, lines: number): PlanPrice | null {
  if (lines < 1) return null;

  if (lines <= MAX_PRICED_LINES) {
    const perLine = PLAN_PER_LINE[tier][lines];
    return { perLine, total: round(perLine * lines), estimated: false };
  }

  // Past 5 lines the guide stops. Rather than invent a curve, hold the 5-line
  // per-line rate and flag it, so the rep knows to check before quoting.
  const perLine = PLAN_PER_LINE[tier][MAX_PRICED_LINES];
  return { perLine, total: round(perLine * lines), estimated: true };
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

export interface ProtectionTier {
  id: string;
  name: string;
  pricePerDevice: number;
}

/**
 * Verizon Mobile Protect is not in the promo guide and a quote is wrong without
 * it. These are placeholders so the shape exists; every one is unverified and
 * the add-ons step will not total them until a real price is entered.
 */
export const PROTECTION: Unverified<ProtectionTier[]> = unverified(
  [
    { id: "vmp", name: "Verizon Mobile Protect", pricePerDevice: 0 },
    { id: "vmp-multi", name: "Verizon Mobile Protect Multi-Device", pricePerDevice: 0 },
    { id: "wireless-phone", name: "Wireless Phone Protection", pricePerDevice: 0 },
  ],
  "Protection pricing has not been supplied. Enter real prices in Settings before quoting protection.",
);

export interface VhiPlan {
  id: string;
  name: string;
  price: number;
}

export const VHI: Unverified<VhiPlan[]> = unverified(
  [],
  "Verizon Home Internet tiers, pricing, and the mobile+home bundle discount have not been supplied.",
);

export const PLAN_PRICING_NOTES = [
  "Plan prices are per line per month before taxes and fees, and assume all lines are on the same plan.",
  "Four lines is the per-line floor. The fifth line adds $60, more than any single line costs at four.",
];

export { verified, unverified };
