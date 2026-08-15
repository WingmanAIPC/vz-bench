import type { Brand, TradeTier } from "@/lib/engine/types";

/**
 * What a customer walks in holding. Deliberately separate from data/devices.ts:
 * the two sets barely overlap, and a trade-in needs no tags, price, or kind —
 * only whether a given offer calls it Tier 1.
 */
export interface TradeDevice {
  id: string;
  name: string;
  brand: Brand;
}

/**
 * Tier is a property of the *pair*, not of the phone. Live offers share the
 * 8/12–9/30 portal matrix. The ended $1,000 Android list is frozen as of 7/29
 * so a quote from that window still resolves the same way.
 *
 * Groups are split at the 8/12 cut so the weekly reconcile only has to read
 * what dropped or landed.
 */

/** iPhone 14 and newer. Current Tier 1 floor. */
const APPLE_14_PLUS = [
  "iphone-14",
  "iphone-14-plus",
  "iphone-14-pro",
  "iphone-14-pro-max",
  "iphone-15",
  "iphone-15-plus",
  "iphone-15-pro",
  "iphone-15-pro-max",
  "iphone-16",
  "iphone-16-plus",
  "iphone-16-pro",
  "iphone-16-pro-max",
  "iphone-16e",
  "iphone-17",
  "iphone-17-pro",
  "iphone-17-pro-max",
  "iphone-air",
  "iphone-17e",
];

/** Dropped 8/12. Frozen $1,000 Android list still takes them. */
const APPLE_13 = [
  "iphone-13",
  "iphone-13-mini",
  "iphone-13-pro",
  "iphone-13-pro-max",
];

/** S23 through S25 FE. Current Samsung S-series floor. */
const GALAXY_S23_PLUS = [
  "galaxy-s23",
  "galaxy-s23-plus",
  "galaxy-s23-fe",
  "galaxy-s23-ultra",
  "galaxy-s24",
  "galaxy-s24-plus",
  "galaxy-s24-ultra",
  "galaxy-s24-ee",
  "galaxy-s24-fe",
  "galaxy-s25",
  "galaxy-s25-plus",
  "galaxy-s25-ultra",
  "galaxy-s25-edge",
  "galaxy-s25-fe",
];

const GALAXY_S26 = ["galaxy-s26", "galaxy-s26-plus", "galaxy-s26-ultra"];

/** Dropped 8/12. Frozen $1,000 Android list still takes them. */
const GALAXY_S22 = ["galaxy-s22", "galaxy-s22-plus", "galaxy-s22-ultra"];
const GALAXY_S21_FLAGSHIPS = ["galaxy-s21", "galaxy-s21-plus", "galaxy-s21-ultra"];

const GALAXY_FOLDABLES_5_TO_7 = [
  "galaxy-z-flip5",
  "galaxy-z-fold5",
  "galaxy-z-flip6",
  "galaxy-z-fold6",
  "galaxy-z-flip7",
  "galaxy-z-flip7-fe",
  "galaxy-z-fold7",
];

/** Landed 8/12. Flip8 is not on the portal matrix. */
const GALAXY_FOLDABLES_8 = ["galaxy-z-fold8", "galaxy-z-fold8-ultra"];

/** Dropped 8/12. Frozen $1,000 Android list still takes them. */
const GALAXY_FOLDABLES_4 = ["galaxy-z-flip4", "galaxy-z-fold4"];

const PIXEL_TIER1 = [
  "pixel-6",
  "pixel-6-pro",
  "pixel-7a",
  "pixel-fold",
  "pixel-8",
  "pixel-8-pro",
  "pixel-8a",
  "pixel-9",
  "pixel-9-pro",
  "pixel-9-pro-fold",
  "pixel-9-pro-xl",
  "pixel-9a",
  "pixel-10",
  "pixel-10-pro",
  "pixel-10-pro-fold",
  "pixel-10-pro-xl",
  "pixel-10a",
  "pixel-11",
  "pixel-11-pro",
  "pixel-11-pro-xl",
  "pixel-11-pro-fold",
];

/** Pixel 8 series or newer — N-3 floor for Pixel 11 upgrade $900 trade. */
const PIXEL_8_PLUS = [
  "pixel-8",
  "pixel-8-pro",
  "pixel-8a",
  "pixel-9",
  "pixel-9-pro",
  "pixel-9-pro-fold",
  "pixel-9-pro-xl",
  "pixel-9a",
  "pixel-10",
  "pixel-10-pro",
  "pixel-10-pro-fold",
  "pixel-10-pro-xl",
  "pixel-10a",
  "pixel-11",
  "pixel-11-pro",
  "pixel-11-pro-xl",
  "pixel-11-pro-fold",
];

/** Dropped 8/12. Frozen $1,000 Android list still takes them. */
const PIXEL_DROPPED_8_12 = ["pixel-6a", "pixel-7", "pixel-7-pro"];

const RAZRS_2023_PLUS = [
  "moto-razr-2023",
  "moto-razr-2024",
  "moto-razr-plus-2024",
  "moto-razr-2025",
  "moto-razr-2026",
  "moto-razr-2025-fifa",
  "moto-razr-plus-2025",
  "moto-razr-ultra-2025",
];

/** Dropped 8/12. Frozen $1,000 Android list still takes them. */
const RAZRS_PRE_2023 = [
  "moto-razr",
  "moto-razr-5g",
  "moto-razr-plus-5g",
  "moto-razr-2022",
];

const SURFACE = ["surface-duo-2"];

/** Portal Phone Trade-ins matrix, 8/12–9/30. Shared by every live tiered trade. */
const TIER1_8_12 = [
  ...APPLE_14_PLUS,
  ...GALAXY_S23_PLUS,
  ...GALAXY_S26,
  ...GALAXY_FOLDABLES_5_TO_7,
  ...GALAXY_FOLDABLES_8,
  ...PIXEL_TIER1,
  ...RAZRS_2023_PLUS,
];

/**
 * Tier 1 lists, keyed by the id used in `Promo.requires.tier1List`.
 *
 * Everything not listed is Tier 2 — the guide's own rule is "Tier 2: any other
 * smartphone not listed in Tier 1", so there is no third state and no way for a
 * smartphone to be ineligible outright.
 */
export const TIER1_LISTS: Record<string, string[]> = {
  /** OST 409421 — Tiered Trade: up to $830 off select iPhones. */
  "tiered-830-iphone": TIER1_8_12,

  /** OST 408433 — Tiered Trade: up to $1000 off select Androids (ended 7/29). */
  "tiered-1000-android": [
    ...APPLE_13,
    ...APPLE_14_PLUS,
    ...GALAXY_S21_FLAGSHIPS,
    "galaxy-s21-fe",
    ...GALAXY_S22,
    ...GALAXY_S23_PLUS,
    ...GALAXY_FOLDABLES_4,
    ...GALAXY_FOLDABLES_5_TO_7,
    ...PIXEL_DROPPED_8_12,
    ...PIXEL_TIER1,
    ...RAZRS_PRE_2023,
    ...RAZRS_2023_PLUS,
    ...SURFACE,
  ],

  /** OST 409413 — Tiered Trade: up to $1000 off select Google smartphones. */
  "tiered-1000-google": TIER1_8_12,

  /** OST 409413 — Tiered Trade: up to $800 off select Moto/Orbic smartphones. */
  "tiered-800-moto": TIER1_8_12,

  /** OST 409411 — Tiered Trade: up to $1100 off select Samsung smartphones. */
  "tiered-1100-samsung": TIER1_8_12,

  /** OST 410072 — Tiered Trade: up to $900 off Pixel 11 Series (upgrades). */
  "tiered-900-pixel11": PIXEL_8_PLUS,
};

export const TRADE_DEVICES: TradeDevice[] = [
  // Apple
  { id: "iphone-17-pro-max", name: "iPhone 17 Pro Max", brand: "apple" },
  { id: "iphone-17-pro", name: "iPhone 17 Pro", brand: "apple" },
  { id: "iphone-17", name: "iPhone 17", brand: "apple" },
  { id: "iphone-17e", name: "iPhone 17e", brand: "apple" },
  { id: "iphone-air", name: "iPhone Air", brand: "apple" },
  { id: "iphone-16-pro-max", name: "iPhone 16 Pro Max", brand: "apple" },
  { id: "iphone-16-pro", name: "iPhone 16 Pro", brand: "apple" },
  { id: "iphone-16-plus", name: "iPhone 16 Plus", brand: "apple" },
  { id: "iphone-16", name: "iPhone 16", brand: "apple" },
  { id: "iphone-16e", name: "iPhone 16e", brand: "apple" },
  { id: "iphone-15-pro-max", name: "iPhone 15 Pro Max", brand: "apple" },
  { id: "iphone-15-pro", name: "iPhone 15 Pro", brand: "apple" },
  { id: "iphone-15-plus", name: "iPhone 15 Plus", brand: "apple" },
  { id: "iphone-15", name: "iPhone 15", brand: "apple" },
  { id: "iphone-14-pro-max", name: "iPhone 14 Pro Max", brand: "apple" },
  { id: "iphone-14-pro", name: "iPhone 14 Pro", brand: "apple" },
  { id: "iphone-14-plus", name: "iPhone 14 Plus", brand: "apple" },
  { id: "iphone-14", name: "iPhone 14", brand: "apple" },
  { id: "iphone-13-pro-max", name: "iPhone 13 Pro Max 5G", brand: "apple" },
  { id: "iphone-13-pro", name: "iPhone 13 Pro 5G", brand: "apple" },
  { id: "iphone-13-mini", name: "iPhone 13 mini", brand: "apple" },
  { id: "iphone-13", name: "iPhone 13", brand: "apple" },

  // Samsung — S series
  { id: "galaxy-s26-ultra", name: "Galaxy S26 Ultra", brand: "samsung" },
  { id: "galaxy-s26-plus", name: "Galaxy S26+", brand: "samsung" },
  { id: "galaxy-s26", name: "Galaxy S26", brand: "samsung" },
  { id: "galaxy-s25-ultra", name: "Galaxy S25 Ultra", brand: "samsung" },
  { id: "galaxy-s25-edge", name: "Galaxy S25 Edge", brand: "samsung" },
  { id: "galaxy-s25-plus", name: "Galaxy S25+", brand: "samsung" },
  { id: "galaxy-s25-fe", name: "Galaxy S25 FE", brand: "samsung" },
  { id: "galaxy-s25", name: "Galaxy S25", brand: "samsung" },
  { id: "galaxy-s24-ultra", name: "Galaxy S24 Ultra", brand: "samsung" },
  { id: "galaxy-s24-plus", name: "Galaxy S24+", brand: "samsung" },
  { id: "galaxy-s24-fe", name: "Galaxy S24 FE", brand: "samsung" },
  { id: "galaxy-s24-ee", name: "Galaxy S24 Enterprise Edition", brand: "samsung" },
  { id: "galaxy-s24", name: "Galaxy S24", brand: "samsung" },
  { id: "galaxy-s23-ultra", name: "Galaxy S23 Ultra", brand: "samsung" },
  { id: "galaxy-s23-plus", name: "Galaxy S23+", brand: "samsung" },
  { id: "galaxy-s23-fe", name: "Galaxy S23 FE", brand: "samsung" },
  { id: "galaxy-s23", name: "Galaxy S23", brand: "samsung" },
  { id: "galaxy-s22-ultra", name: "Galaxy S22 Ultra 5G", brand: "samsung" },
  { id: "galaxy-s22-plus", name: "Galaxy S22+ 5G", brand: "samsung" },
  { id: "galaxy-s22", name: "Galaxy S22 5G", brand: "samsung" },
  { id: "galaxy-s21-ultra", name: "Galaxy S21 Ultra 5G", brand: "samsung" },
  { id: "galaxy-s21-plus", name: "Galaxy S21+ 5G", brand: "samsung" },
  { id: "galaxy-s21-fe", name: "Galaxy S21 FE 5G", brand: "samsung" },
  { id: "galaxy-s21", name: "Galaxy S21 5G", brand: "samsung" },

  // Samsung — foldables
  { id: "galaxy-z-fold8-ultra", name: "Galaxy Z Fold8 Ultra", brand: "samsung" },
  { id: "galaxy-z-fold8", name: "Galaxy Z Fold8", brand: "samsung" },
  { id: "galaxy-z-fold7", name: "Galaxy Z Fold7", brand: "samsung" },
  { id: "galaxy-z-flip7-fe", name: "Galaxy Z Flip7 FE", brand: "samsung" },
  { id: "galaxy-z-flip7", name: "Galaxy Z Flip7", brand: "samsung" },
  { id: "galaxy-z-fold6", name: "Galaxy Z Fold6", brand: "samsung" },
  { id: "galaxy-z-flip6", name: "Galaxy Z Flip6", brand: "samsung" },
  { id: "galaxy-z-fold5", name: "Galaxy Z Fold5 5G", brand: "samsung" },
  { id: "galaxy-z-flip5", name: "Galaxy Z Flip5", brand: "samsung" },
  { id: "galaxy-z-fold4", name: "Galaxy Z Fold4", brand: "samsung" },
  { id: "galaxy-z-flip4", name: "Galaxy Z Flip4", brand: "samsung" },
  { id: "galaxy-z-fold3", name: "Galaxy Z Fold3 5G", brand: "samsung" },
  { id: "galaxy-z-flip3", name: "Galaxy Z Flip3 5G", brand: "samsung" },

  // Google
  { id: "pixel-11-pro-xl", name: "Pixel 11 Pro XL", brand: "google" },
  { id: "pixel-11-pro-fold", name: "Pixel 11 Pro Fold", brand: "google" },
  { id: "pixel-11-pro", name: "Pixel 11 Pro", brand: "google" },
  { id: "pixel-11", name: "Pixel 11", brand: "google" },
  { id: "pixel-10-pro-xl", name: "Pixel 10 Pro XL", brand: "google" },
  { id: "pixel-10-pro-fold", name: "Pixel 10 Pro Fold", brand: "google" },
  { id: "pixel-10-pro", name: "Pixel 10 Pro", brand: "google" },
  { id: "pixel-10a", name: "Pixel 10a", brand: "google" },
  { id: "pixel-10", name: "Pixel 10", brand: "google" },
  { id: "pixel-9-pro-xl", name: "Pixel 9 Pro XL", brand: "google" },
  { id: "pixel-9-pro-fold", name: "Pixel 9 Pro Fold", brand: "google" },
  { id: "pixel-9-pro", name: "Pixel 9 Pro", brand: "google" },
  { id: "pixel-9a", name: "Pixel 9a", brand: "google" },
  { id: "pixel-9", name: "Pixel 9", brand: "google" },
  { id: "pixel-8-pro", name: "Pixel 8 Pro", brand: "google" },
  { id: "pixel-8a", name: "Pixel 8a", brand: "google" },
  { id: "pixel-8", name: "Pixel 8", brand: "google" },
  { id: "pixel-fold", name: "Pixel Fold", brand: "google" },
  { id: "pixel-7-pro", name: "Pixel 7 Pro", brand: "google" },
  { id: "pixel-7a", name: "Pixel 7a", brand: "google" },
  { id: "pixel-7", name: "Pixel 7", brand: "google" },
  { id: "pixel-6-pro", name: "Pixel 6 Pro", brand: "google" },
  { id: "pixel-6a", name: "Pixel 6a", brand: "google" },
  { id: "pixel-6", name: "Pixel 6", brand: "google" },

  // Motorola
  { id: "moto-razr-2026", name: "Moto Razr 2026", brand: "motorola" },
  { id: "moto-razr-ultra-2025", name: "Razr Ultra 2025", brand: "motorola" },
  { id: "moto-razr-plus-2025", name: "Motorola Razr Plus 2025", brand: "motorola" },
  { id: "moto-razr-2025-fifa", name: "Razr (2025) FIFA Edition", brand: "motorola" },
  { id: "moto-razr-2025", name: "Razr (2025)", brand: "motorola" },
  { id: "moto-razr-plus-2024", name: "Moto Razr Plus 2024", brand: "motorola" },
  { id: "moto-razr-2024", name: "Moto Razr 2024", brand: "motorola" },
  { id: "moto-razr-2023", name: "Moto Razr 2023", brand: "motorola" },
  { id: "moto-razr-2022", name: "Moto Razr 2022", brand: "motorola" },
  { id: "moto-razr-plus-5g", name: "Moto Razr Plus 5G", brand: "motorola" },
  { id: "moto-razr-5g", name: "Moto Razr 5G", brand: "motorola" },
  { id: "moto-razr", name: "Moto Razr", brand: "motorola" },

  // Microsoft
  { id: "surface-duo-2", name: "Surface Duo 2", brand: "microsoft" },
];

const TRADE_BY_ID = new Map(TRADE_DEVICES.map((d) => [d.id, d]));

export function getTradeDevice(id: string): TradeDevice | undefined {
  return TRADE_BY_ID.get(id);
}

/**
 * Tier 2 is the floor, not a rejection: the guide defines it as "any other
 * smartphone not listed in Tier 1". An unrecognised id therefore resolves to
 * Tier 2 rather than throwing, which is also the right answer for the Tier 2
 * long tail we will never enumerate.
 */
export function resolveTradeTier(
  tradeDeviceId: string,
  tier1List: string | undefined,
): TradeTier {
  if (!tier1List) return 2;
  return TIER1_LISTS[tier1List]?.includes(tradeDeviceId) ? 1 : 2;
}

export const TIER1_LIST_LABELS: Record<string, string> = {
  "tiered-830-iphone": "$830 Apple",
  "tiered-1000-android": "$1,000 Android (ended)",
  "tiered-1000-google": "$1,000 Google",
  "tiered-800-moto": "$800 Moto/Orbic",
  "tiered-1100-samsung": "$1,100 Samsung",
  "tiered-900-pixel11": "$900 Pixel 11 upgrade",
};

/**
 * How each offer tiers this handset. Worth showing even when live lists match,
 * because the split cases are invisible otherwise: an S21 FE is Tier 1 on the
 * ended $1,000 Android list and Tier 2 on every live offer.
 */
export function tradeTierSummary(tradeDeviceId: string): {
  tier1: string[];
  tier2: string[];
} {
  const tier1: string[] = [];
  const tier2: string[] = [];
  for (const key of Object.keys(TIER1_LISTS)) {
    const label = TIER1_LIST_LABELS[key] ?? key;
    (TIER1_LISTS[key].includes(tradeDeviceId) ? tier1 : tier2).push(label);
  }
  return { tier1, tier2 };
}
