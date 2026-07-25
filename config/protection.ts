import { getDevice } from "@/data/devices";

/**
 * Protection is sold through Best Buy, not Verizon, so this file has nothing to
 * do with Verizon Mobile Protect.
 *
 * Everything here is transcribed from the Customer Recommendation Worksheet,
 * which is Best Buy's own sheet. That is a better source than bestbuy.com right
 * now: the site is mid "Black Friday in July" and quotes sale prices, and a
 * quote built on a price that expires Sunday is a callback waiting to happen.
 */

// ── Memberships ──────────────────────────────────────────────────────────────

export interface Membership {
  id: "plus" | "total";
  name: string;
  annual: number;
  benefits: string[];
}

export const MEMBERSHIPS: Record<Membership["id"], Membership> = {
  plus: {
    id: "plus",
    name: "My Best Buy Plus",
    annual: 29.99,
    benefits: [
      "1% back in rewards on Best Buy purchases",
      "Member-only prices on thousands of items",
      "60-day return and exchange window",
      "Free 2-day shipping",
    ],
  },
  total: {
    id: "total",
    name: "My Best Buy Total",
    annual: 199.99,
    benefits: [
      "Everything in My Best Buy Plus",
      "Up to 2 years of product protection, including AppleCare+",
      "24/7 tech support, in store and remote",
      "20% off repairs, VIP member support",
    ],
  },
};

/**
 * The detail that turns a happy customer into an angry one a year later. The
 * two years of protection are a membership benefit, not a purchase — let the
 * membership lapse at month 12 and the AppleCare+ goes with it.
 */
export const TOTAL_MEMBERSHIP_CAVEAT =
  "The two years of protection only last while the membership is active. Cancelling after year one revokes the AppleCare+ or Geek Squad coverage on every device.";

/** Coverage runs two years, so that is the window every comparison uses. */
export const COVERAGE_MONTHS = 24;

// ── AppleCare+ ───────────────────────────────────────────────────────────────

export interface ApplecareTier {
  label: string;
  deviceIds: string[];
  twoYear: number;
  monthly: number;
  twoYearTheft: number;
  monthlyTheft: number;
}

export const APPLECARE_TIERS: ApplecareTier[] = [
  {
    label: "iPhone 17e",
    deviceIds: ["iphone-17e"],
    twoYear: 119,
    monthly: 6.49,
    twoYearTheft: 189,
    monthlyTheft: 9.99,
  },
  {
    label: "iPhone 17",
    deviceIds: ["iphone-17"],
    twoYear: 149,
    monthly: 8.49,
    twoYearTheft: 219,
    monthlyTheft: 11.99,
  },
  {
    label: "iPhone Air / Pro / Pro Max",
    deviceIds: ["iphone-air", "iphone-17-pro", "iphone-17-pro-max"],
    twoYear: 199,
    monthly: 10.49,
    twoYearTheft: 269,
    monthlyTheft: 13.99,
  },
];

export const APPLECARE_SERVICE_FEES = [
  "$29 for screen or back-glass damage",
  "$99 for any other accidental damage",
  "$149 deductible on a theft or loss claim",
];

export const APPLECARE_NOTES = [
  "Unlimited incidents of accidental damage, 24/7 priority access to Apple experts.",
  "Theft and Loss covers a lost or stolen iPhone up to twice a year.",
  "Monthly plans continue until cancelled.",
];

// ── Geek Squad Protection ────────────────────────────────────────────────────

export interface GeekSquadBand {
  /** Inclusive lower bound of the purchase price band. */
  min: number;
  /** Inclusive upper bound, or null for the open-ended top band. */
  max: number | null;
  label: string;
  basicMonthly: number;
  basicTwoYear: number;
  completeMonthly: number;
  completeTwoYear: number;
  singleUnitReplacement: number;
  expressReplacement: number;
}

export const GEEK_SQUAD_BANDS: GeekSquadBand[] = [
  {
    min: 0,
    max: 399,
    label: "$0–$399",
    basicMonthly: 3.99,
    basicTwoYear: 49.99,
    completeMonthly: 6.99,
    completeTwoYear: 89.99,
    singleUnitReplacement: 99.99,
    expressReplacement: 99.99,
  },
  {
    min: 400,
    max: 699,
    label: "$400–$699",
    basicMonthly: 4.99,
    basicTwoYear: 69.99,
    completeMonthly: 7.99,
    completeTwoYear: 129.99,
    singleUnitReplacement: 99.99,
    expressReplacement: 99.99,
  },
  {
    min: 700,
    max: 949,
    label: "$700–$949",
    basicMonthly: 6.99,
    basicTwoYear: 99.99,
    completeMonthly: 9.99,
    completeTwoYear: 159.99,
    singleUnitReplacement: 99.99,
    expressReplacement: 199.99,
  },
  {
    min: 950,
    max: 1149,
    label: "$950–$1,149",
    basicMonthly: 9.99,
    basicTwoYear: 199.99,
    completeMonthly: 12.99,
    completeTwoYear: 269.99,
    singleUnitReplacement: 99.99,
    expressReplacement: 199.99,
  },
  {
    min: 1150,
    max: null,
    label: "$1,150 and up",
    basicMonthly: 14.99,
    basicTwoYear: 299.99,
    completeMonthly: 17.99,
    completeTwoYear: 349.99,
    singleUnitReplacement: 99.99,
    expressReplacement: 199.99,
  },
];

export function geekSquadBand(retail: number): GeekSquadBand {
  return (
    GEEK_SQUAD_BANDS.find(
      (band) => retail >= band.min && (band.max === null || retail <= band.max),
    ) ?? GEEK_SQUAD_BANDS[GEEK_SQUAD_BANDS.length - 1]
  );
}

// ── Per-device recommendation ────────────────────────────────────────────────

export type ProtectionKind = "applecare" | "geek-squad";
export type ProtectionLevel = "basic" | "complete";

export interface DeviceProtection {
  deviceId: string;
  deviceName: string;
  kind: ProtectionKind;
  /** AppleCare+ with Theft & Loss, or Geek Squad Complete. */
  planName: string;
  monthly: number;
  twoYear: number;
  /**
   * True when the model is not itself on the worksheet and we matched the
   * nearest priced tier. The UI says so rather than quietly rounding.
   */
  assumed: boolean;
  detail: string;
}

function applecareFor(
  deviceId: string,
  retail: number | undefined,
): { tier: ApplecareTier; assumed: boolean } | null {
  const exact = APPLECARE_TIERS.find((t) => t.deviceIds.includes(deviceId));
  if (exact) return { tier: exact, assumed: false };

  // Older iPhones are not on the worksheet. Match the nearest tier by the price
  // of its cheapest listed model rather than dropping coverage entirely.
  if (retail === undefined) return null;
  const withPrices = APPLECARE_TIERS.map((tier) => {
    const prices = tier.deviceIds
      .map((id) => getDevice(id)?.retail)
      .filter((p): p is number => p !== undefined);
    return { tier, anchor: Math.min(...prices) };
  }).filter((t) => Number.isFinite(t.anchor));

  if (!withPrices.length) return null;
  const nearest = withPrices.reduce((best, current) =>
    Math.abs(current.anchor - retail) < Math.abs(best.anchor - retail)
      ? current
      : best,
  );
  return { tier: nearest.tier, assumed: true };
}

/**
 * What to sell on a given device. iPhones get AppleCare+; everything else,
 * including iPads and Apple Watches, falls to a Geek Squad price band, because
 * the worksheet only prices AppleCare+ for phones.
 */
export function protectionFor(
  deviceId: string,
  retailOverride: number | undefined,
  level: ProtectionLevel,
): DeviceProtection | null {
  const device = getDevice(deviceId);
  if (!device) return null;

  const retail = retailOverride ?? device.retail;

  if (device.brand === "apple" && device.kind === "phone") {
    const match = applecareFor(deviceId, retail);
    if (match) {
      const { tier, assumed } = match;
      const theft = level === "complete";
      return {
        deviceId,
        deviceName: device.name,
        kind: "applecare",
        planName: theft ? "AppleCare+ with Theft & Loss" : "AppleCare+",
        monthly: theft ? tier.monthlyTheft : tier.monthly,
        twoYear: theft ? tier.twoYearTheft : tier.twoYear,
        assumed,
        detail: assumed
          ? `Priced at the ${tier.label} tier — this model is not on the worksheet.`
          : `Worksheet tier: ${tier.label}.`,
      };
    }
  }

  if (retail === undefined) return null;

  const band = geekSquadBand(retail);
  const complete = level === "complete";
  return {
    deviceId,
    deviceName: device.name,
    kind: "geek-squad",
    planName: complete
      ? "Geek Squad Protection Complete"
      : "Geek Squad Protection Basic",
    monthly: complete ? band.completeMonthly : band.basicMonthly,
    twoYear: complete ? band.completeTwoYear : band.basicTwoYear,
    assumed: false,
    detail: `Price band ${band.label}.`,
  };
}

// ── Standalone vs Total membership ───────────────────────────────────────────

export interface ProtectionComparison {
  perDevice: DeviceProtection[];
  /** Sum of the monthly plans, which is what shows on the monthly tape. */
  standaloneMonthly: number;
  /** Two years of standalone coverage, paid up front. */
  standaloneTwoYear: number;
  /** Two years of My Best Buy Total. */
  totalMembershipTwoYear: number;
  /** Positive when Total is cheaper over the two years. */
  savingsWithTotal: number;
  recommendation: "standalone" | "total";
  /** How many covered devices it takes before Total wins, at these prices. */
  breakEvenDevices: number | null;
}

export function compareProtection(
  perDevice: DeviceProtection[],
): ProtectionComparison {
  const standaloneMonthly = round(
    perDevice.reduce((sum, p) => sum + p.monthly, 0),
  );
  const standaloneTwoYear = round(
    perDevice.reduce((sum, p) => sum + p.twoYear, 0),
  );
  const totalMembershipTwoYear = round(MEMBERSHIPS.total.annual * 2);
  const savingsWithTotal = round(standaloneTwoYear - totalMembershipTwoYear);

  // Devices are not identical, so walk the real list cheapest-first and find
  // where the running standalone cost overtakes the membership.
  let running = 0;
  let breakEven: number | null = null;
  const ascending = [...perDevice].sort((a, b) => a.twoYear - b.twoYear);
  for (let i = 0; i < ascending.length; i += 1) {
    running += ascending[i].twoYear;
    if (running > totalMembershipTwoYear) {
      breakEven = i + 1;
      break;
    }
  }

  return {
    perDevice,
    standaloneMonthly,
    standaloneTwoYear,
    totalMembershipTwoYear,
    savingsWithTotal,
    recommendation: savingsWithTotal > 0 ? "total" : "standalone",
    breakEvenDevices: breakEven,
  };
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
