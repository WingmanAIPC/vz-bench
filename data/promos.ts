import type {
  EvalContext,
  PlanTier,
  Promo,
  PromoValue,
} from "@/lib/engine/types";

const BIC36 = (amountOff: number): PromoValue => ({
  amountOff,
  termMonths: 36,
  kind: "bic",
});

/**
 * The guide's phrase "Non ports and upgrades" covers both a new line without a
 * port and any upgrade, which is exactly !portIn — upgrades are never ports.
 */
const isPort = (ctx: EvalContext) => ctx.portIn;

/** Index into a [ultimate, plus, welcome] payout row. */
const planIndex = (tier: PlanTier): number =>
  tier === "ultimate" ? 0 : tier === "plus" ? 1 : 2;

function pixelWatch5BmsmValue(ctx: EvalContext): PromoValue | null {
  switch (ctx.device.deviceId) {
    case "pixel-watch-5":
      return BIC36(500);
    case "galaxy-tab-s10-fe":
    case "galaxy-tab-s10-plus":
      return BIC36(650);
    case "galaxy-tab-a11-plus":
      return BIC36(330);
    default:
      return null;
  }
}

/**
 * Promos are never deleted. When one lapses, set `effectiveThrough` to a past
 * date and leave the record in place — a customer quoted three weeks ago will
 * come back holding it.
 *
 * Sources: Verizon Promo Guide / Best Buy portal photographed pages. Apple
 * $830, Samsung $1,100, Google $1,000, and Moto/Orbic $800 tiered trades
 * refreshed 7/30/2026 (Consumer OSTs 409421 / 409411 / 409413). Standalone
 * iPhone / Samsung / Pixel refreshed same day (OSTs 409425 / 409429 / 410070).
 */
export const PROMOS: Promo[] = [
  // ────────────────────────────────────────────────────────────────────────
  // Smartphone offers. All share exclusivityGroup "smartphone": at most one
  // may attach to a given handset. Two handsets in one order each get their own.
  // ────────────────────────────────────────────────────────────────────────
  {
    id: "tiered-trade-apple-830",
    title: "Tiered Trade: up to $830 off Select iPhones",
    ost: "409421",
    category: "trade",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-08-11",
    source: "Best Buy portal 7/30 — Consumer OST 409421 (new 7/30–8/11)",
    verified: true,
    tags: ["trade"],
    exclusivityGroup: "smartphone",
    stacksWith: ["switcher-gc-270"],
    requires: {
      txnTypes: ["new-account", "aal", "upgrade", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceIds: [
        "iphone-17-pro",
        "iphone-17-pro-max",
        "iphone-air",
        "iphone-17",
        "iphone-17e",
      ],
      tradeRequired: true,
      tradeTier: 2,
      tier1List: "tiered-830-iphone",
      notes: [
        "New lines and upgrades on myPlan. Trade-in required for upgrades on myPlan.",
        "Trade device must be active on the account for the 60 consecutive days prior to trade-in (upgrades).",
        "Discount applied via 36-month recurring BIC; shows within 2–3 billing cycles.",
        "Stackable with the $270 Switcher Verizon Gift Card.",
        "Account must be current (no past due) to qualify.",
      ],
    },
    value: (ctx, tier) => {
      if (!tier) return null;
      const welcome = ctx.planTier === "welcome";
      const upgrade = ctx.txnType === "upgrade";

      // Offer-details table (OST 409421): Welcome shows a base amount with a
      // lower upgrade amount in parentheses. Ultimate/Plus share one column.
      if (ctx.device.deviceId === "iphone-17e") {
        if (tier === 1) return BIC36(welcome && upgrade ? 360 : 600);
        if (welcome) return BIC36(upgrade ? 180 : 300);
        return BIC36(415);
      }
      if (tier === 1) {
        if (welcome) return BIC36(upgrade ? 360 : 600);
        return BIC36(830);
      }
      if (welcome) return BIC36(upgrade ? 180 : 300);
      return BIC36(415);
    },
  },

  {
    id: "no-trade-iphone-0mo",
    title: "Select iPhones as low as $0/mo (no trade)",
    ost: "409203",
    indirectOst: "409204",
    category: "new-line",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-07-29",
    source: "7/23 guide p8 (CoreBlue) / p17 (Omni) — superseded by OST 409425",
    verified: true,
    tags: ["no-trade", "standalone-device"],
    exclusivityGroup: "smartphone",
    conflictsWithTags: ["trade", "standalone-device"],
    requires: {
      txnTypes: ["new-account", "aal", "pre-to-post"],
      planTiers: ["ultimate", "plus"],
      deviceIds: [
        "iphone-17",
        "iphone-air",
        "iphone-17-pro",
        "iphone-17-pro-max",
      ],
      notes: [
        "Discount applied via 36 month recurring BIC.",
        "Upgrades are not eligible.",
      ],
    },
    // Welcome is N/A on this offer, which the plan-tier gate already enforces.
    value: (ctx) => {
      const ult = ctx.planTier === "ultimate";
      switch (ctx.device.deviceId) {
        case "iphone-17":
          return BIC36(830);
        case "iphone-air":
        case "iphone-17-pro":
        case "iphone-17-pro-max":
          return BIC36(ult ? 1000 : 830);
        default:
          return null;
      }
    },
  },

  {
    id: "standalone-iphone-5mo",
    title: "Standalone: Select iPhones as low as $5/mo",
    ost: "409425",
    category: "new-line",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-08-11",
    source: "Best Buy portal 7/30 — Consumer OST 409425 (new 7/30–8/11)",
    verified: true,
    tags: ["no-trade", "standalone-device"],
    exclusivityGroup: "smartphone",
    conflictsWithTags: ["trade", "standalone-device"],
    requires: {
      txnTypes: ["new-account", "aal", "pre-to-post"],
      planTiers: ["ultimate", "plus"],
      deviceIds: [
        "iphone-17",
        "iphone-air",
        "iphone-17-pro",
        "iphone-17-pro-max",
      ],
      notes: [
        "New line on myPlan only — upgrades and Simplicity are not eligible.",
        "Not stackable with trade offers or other standalone device offers.",
        "No trade-in required.",
        "Pass-through credit; shows within 2–3 billing cycles. Account must be current.",
        "Welcome is N/A on every device in this offer.",
      ],
    },
    value: (ctx) => {
      const table: Record<string, [number, number]> = {
        // [ultimate, plus] — Welcome N/A
        "iphone-17": [649.99, 469.99],
        "iphone-air": [639.99, 459.99],
        "iphone-17-pro": [739.99, 559.99],
        "iphone-17-pro-max": [659.99, 479.99],
      };
      const row = table[ctx.device.deviceId];
      if (!row) return null;
      return BIC36(ctx.planTier === "ultimate" ? row[0] : row[1]);
    },
  },

  {
    id: "select-5g-0mo",
    title: "Select 5G smartphones as low as $0/mo",
    ost: "408466",
    indirectOst: "408467",
    category: "new-line",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveThrough: "2026-09-30",
    source: "Best Buy portal 7/30 — Consumer OST 408466 (period 4/2–9/30, new end date)",
    verified: true,
    tags: ["no-trade", "standalone-device"],
    exclusivityGroup: "smartphone",
    conflictsWithTags: ["trade", "standalone-device"],
    requires: {
      txnTypes: ["new-account", "aal"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceIds: [
        "iphone-17e",
        "iphone-16",
        "iphone-16-plus",
        "iphone-15",
        "iphone-15-plus",
        "pixel-9a",
        "galaxy-s25",
        "moto-razr-2026",
        "moto-g-2026",
        "moto-razr-fifa",
        "moto-edge",
      ],
      notes: [
        "Requires a new line of service — upgrades are not eligible.",
        "Flat credit on Ultimate / Plus / Welcome (same amount every tier).",
        "iPhone 16 Plus, iPhone 15 and iPhone 15 Plus are 'While Supplies Last'.",
        "Moto Razr 2026 and Moto G 2026 listed as starting 5/21/26.",
        "Discount applied via 36-month recurring BIC on DPP or month-to-month.",
        "Not stackable with other standalone or trade offers. Account must be current.",
      ],
    },
    value: (ctx) => {
      const amounts: Record<string, number> = {
        "iphone-17e": 600,
        "iphone-16": 730,
        "iphone-16-plus": 830,
        "iphone-15": 630,
        "iphone-15-plus": 730,
        "pixel-9a": 500,
        "galaxy-s25": 800,
        "moto-razr-2026": 800,
        "moto-g-2026": 280,
        "moto-razr-fifa": 600,
        "moto-edge": 400,
      };
      const amount = amounts[ctx.device.deviceId];
      return amount ? BIC36(amount) : null;
    },
  },

  {
    id: "byod-upgrade-0mo",
    title: "Unlimited BYOD upgrade: smartphones as low as $0/mo",
    ost: "409259",
    indirectOst: "409260",
    category: "standalone",
    channels: ["omni"],
    endingSoon: true,
    source: "7/23 guide p18 (Omni only — absent from the CoreBlue view)",
    verified: true,
    tags: ["no-trade", "standalone-device"],
    exclusivityGroup: "smartphone",
    conflictsWithTags: ["trade", "standalone-device"],
    requires: {
      txnTypes: ["upgrade"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceIds: [
        "iphone-17",
        "iphone-air",
        "iphone-17-pro",
        "iphone-17-pro-max",
        "galaxy-s26",
        "galaxy-s26-plus",
        "galaxy-s26-ultra",
        "galaxy-s25-edge",
        "galaxy-z-flip7",
        "pixel-10",
        "pixel-10-pro",
        "pixel-10-pro-xl",
        "pixel-10-pro-fold",
      ],
      notes: [
        "Assisted channels only. Limit 1 Unlimited BYOD Upgrade promo per account.",
        "Customer must be on the Unlimited BYOD plan; upgrade goes on their original line.",
        "Pixel 10 Pro Fold participates through 6.30.",
      ],
    },
    value: (ctx) => {
      const t = ctx.planTier;
      const table: Record<string, [number, number, number]> = {
        // [ultimate, plus, welcome]
        "iphone-17": [830, 830, 361.99],
        "iphone-air": [1000, 830, 351.99],
        "iphone-17-pro": [1000, 830, 307.99],
        "iphone-17-pro-max": [1000, 830, 227.99],
        "galaxy-s26": [827.99, 647.99, 431.99],
        "galaxy-s26-plus": [667.99, 487.99, 307.99],
        "galaxy-s25-edge": [667.99, 487.99, 307.99],
        "galaxy-z-flip7": [667.99, 487.99, 307.99],
        "galaxy-s26-ultra": [687.99, 507.99, 327.99],
        "pixel-10": [800, 619.99, 439.99],
        "pixel-10-pro": [1000, 1000, 1000],
        "pixel-10-pro-xl": [1019.99, 839.99, 659.99],
        "pixel-10-pro-fold": [1079.99, 899.99, 719.99],
      };
      const row = table[ctx.device.deviceId];
      if (!row) return null;
      const idx = t === "ultimate" ? 0 : t === "plus" ? 1 : 2;
      return BIC36(row[idx]);
    },
  },

  {
    id: "no-trade-samsung-0mo",
    title: "Select Samsung as low as $0/mo (no trade)",
    ost: "409205",
    category: "new-line",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-07-29",
    source: "Portal photo, promo period 5/21-7/29 — superseded by OST 409429",
    verified: true,
    tags: ["no-trade", "standalone-device"],
    exclusivityGroup: "smartphone",
    conflictsWithTags: ["trade", "standalone-device"],
    requires: {
      txnTypes: ["new-account", "aal", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceIds: [
        "galaxy-s26",
        "galaxy-s26-plus",
        "galaxy-s26-ultra",
        "galaxy-s25-edge",
        "galaxy-z-flip7",
      ],
      notes: [
        "Requires a new line — upgrades are not eligible.",
        "Discount applied via 36 month recurring BIC, showing within 2-3 billing cycles.",
        "No trade-in required.",
      ],
    },
    value: (ctx) => {
      const table: Record<string, [number, number, number]> = {
        // [ultimate, plus, welcome]
        "galaxy-s26": [900, 900, 900],
        "galaxy-s26-plus": [1100, 1100, 900],
        "galaxy-s26-ultra": [1119.99, 1100, 900],
        "galaxy-s25-edge": [739.99, 559.99, 379.99],
        "galaxy-z-flip7": [739.99, 559.99, 379.99],
      };
      const row = table[ctx.device.deviceId];
      if (!row) return null;
      return BIC36(row[planIndex(ctx.planTier)]);
    },
  },

  {
    id: "standalone-samsung-5mo",
    title: "Standalone: Select Samsung Models as low as $5/mo",
    ost: "409429",
    category: "new-line",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-08-11",
    source: "Best Buy portal 7/30 — Consumer OST 409429 (new 7/30–8/11)",
    verified: true,
    tags: ["no-trade", "standalone-device"],
    exclusivityGroup: "smartphone",
    conflictsWithTags: ["trade", "standalone-device"],
    requires: {
      txnTypes: ["new-account", "aal", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceIds: [
        "galaxy-s26",
        "galaxy-s26-plus",
        "galaxy-s26-ultra",
        "galaxy-s25-edge",
      ],
      notes: [
        "New line on myPlan only — upgrades and Simplicity are not eligible.",
        "Not stackable with trade offers or other standalone device offers.",
        "No trade-in required.",
        "Pass-through credit; shows within 2–3 billing cycles. Account must be current.",
      ],
    },
    value: (ctx) => {
      const table: Record<string, [number, number, number]> = {
        // [ultimate, plus, welcome]
        "galaxy-s26": [719.99, 539.99, 359.99],
        "galaxy-s26-plus": [739.99, 559.99, 379.99],
        "galaxy-s25-edge": [739.99, 559.99, 379.99],
        "galaxy-s26-ultra": [759.99, 579.99, 399.99],
      };
      const row = table[ctx.device.deviceId];
      if (!row) return null;
      return BIC36(row[planIndex(ctx.planTier)]);
    },
  },

  {
    id: "flash-sale-google-0mo",
    title: "Flash Sale: select Google models as low as $0/mo",
    ost: "409190",
    category: "new-line",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-07-29",
    source: "Portal photo, promo period 5/28-7/29 — superseded by OST 410070",
    verified: true,
    tags: ["no-trade", "standalone-device"],
    exclusivityGroup: "smartphone",
    conflictsWithTags: ["trade", "standalone-device"],
    requires: {
      txnTypes: ["new-account", "aal", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceIds: [
        "pixel-10",
        "pixel-10-pro",
        "pixel-10-pro-xl",
        "pixel-10-pro-fold",
      ],
      notes: [
        "Requires a new line — upgrades are not eligible.",
        "Discount applied via 36 month recurring BIC, showing within 2-3 billing cycles.",
        "No trade-in required.",
      ],
    },
    // Same payout matrix as the Unlimited BYOD upgrade, which is a useful check:
    // two independently transcribed sources agree to the cent.
    value: (ctx) => {
      const table: Record<string, [number, number, number]> = {
        "pixel-10": [800, 619.99, 439.99],
        "pixel-10-pro": [1000, 1000, 1000],
        "pixel-10-pro-xl": [1019.99, 839.99, 659.99],
        "pixel-10-pro-fold": [1079.99, 899.99, 719.99],
      };
      const row = table[ctx.device.deviceId];
      if (!row) return null;
      return BIC36(row[planIndex(ctx.planTier)]);
    },
  },

  {
    id: "standalone-pixel-0mo",
    title: "Standalone: Google Pixel 10 Series as low as $0/mo",
    ost: "410070",
    category: "new-line",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-08-11",
    source: "Best Buy portal 7/30 — Consumer OST 410070 (new 7/30–8/11)",
    verified: true,
    tags: ["no-trade", "standalone-device"],
    exclusivityGroup: "smartphone",
    conflictsWithTags: ["trade", "standalone-device"],
    requires: {
      txnTypes: ["new-account", "aal", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceIds: ["pixel-10", "pixel-10-pro", "pixel-10-pro-xl"],
      notes: [
        "New line on myPlan only — upgrades and Simplicity are not eligible.",
        "Not stackable with trade offers or other standalone device offers.",
        "No trade-in required.",
        "Pass-through credit; shows within 2–3 billing cycles. Account must be current.",
        "Shares Consumer OST 410070 with standalone-pixel-11-5mo (Pixel 11 successor from 8/12).",
      ],
    },
    value: (ctx) => {
      const table: Record<string, [number, number, number]> = {
        // [ultimate, plus, welcome]
        "pixel-10": [619.99, 439.99, 259.99],
        "pixel-10-pro": [1000, 1000, 1000],
        "pixel-10-pro-xl": [659.99, 479.99, 299.99],
      };
      const row = table[ctx.device.deviceId];
      if (!row) return null;
      return BIC36(row[planIndex(ctx.planTier)]);
    },
  },

  {
    id: "standalone-pixel-11-5mo",
    title: "Standalone: Pixel 11 Series as low as $5/mo",
    ost: "410070",
    category: "new-line",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveFrom: "2026-08-12",
    effectiveThrough: "2026-09-30",
    source: "GTC slide 28 — Pixel 11 standalone 8/12–9/30",
    verified: true,
    tags: ["no-trade", "standalone-device"],
    exclusivityGroup: "smartphone",
    conflictsWithTags: ["trade", "standalone-device"],
    requires: {
      txnTypes: ["new-account", "aal", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceIds: [
        "pixel-11",
        "pixel-11-pro",
        "pixel-11-pro-xl",
        "pixel-11-pro-fold",
      ],
      notes: [
        "Buy select Google Pixel 11 Series smartphones and receive discounts based on unlimited plan — no trade-in required.",
        "Discount applied via 36 month recurring BIC.",
        "Not stackable with other standalone or trade offers.",
        "Upgrades and Simplicity are not eligible.",
        "Shares Consumer OST 410070 with standalone-pixel-0mo (Pixel 10, ended 8/11).",
      ],
    },
    value: (ctx) => {
      const table: Record<string, [number, number, number]> = {
        "pixel-11": [719.99, 539.99, 359.99],
        "pixel-11-pro": [739.99, 559.99, 379.99],
        "pixel-11-pro-xl": [759.99, 579.99, 399.99],
        "pixel-11-pro-fold": [819.99, 639.99, 459.99],
      };
      const row = table[ctx.device.deviceId];
      if (!row) return null;
      return BIC36(row[planIndex(ctx.planTier)]);
    },
  },

  {
    id: "pixel-11-simplicity-380",
    title: "Standalone: up to $380 off Pixel 11 Pro & Pro XL on Simplicity",
    ost: "410071",
    category: "standalone",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveFrom: "2026-08-12",
    effectiveThrough: "2026-09-30",
    source: "GTC slide 30 — Pixel 11 Pro/XL Simplicity 8/12–9/30",
    verified: true,
    tags: ["no-trade", "standalone-device"],
    exclusivityGroup: "smartphone",
    conflictsWithTags: ["trade", "standalone-device"],
    requires: {
      txnTypes: ["new-account", "aal", "upgrade"],
      planTiers: ["simplicity"],
      deviceIds: ["pixel-11-pro", "pixel-11-pro-xl"],
      notes: [
        "$340 off Pixel 11 Pro; $380 off Pixel 11 Pro XL.",
        "New lines, AAL, and upgrades are eligible.",
        "Simplicity Plan required — myPlan is not eligible.",
        "All Simplicity DPP terms are eligible.",
        "Direct channels: instant discount at POS. Indirect: recurring BIC.",
        "Not stackable with trade or other standalone smartphone offers.",
      ],
    },
    value: (ctx) => {
      const amounts: Record<string, number> = {
        "pixel-11-pro": 340,
        "pixel-11-pro-xl": 380,
      };
      const amount = amounts[ctx.device.deviceId];
      return amount != null
        ? { amountOff: amount, termMonths: 0, kind: "bic" }
        : null;
    },
  },

  {
    id: "tiered-trade-pixel-11-900-upgrade",
    title: "Tiered Trade: up to $900 off Pixel 11 Series (upgrades)",
    ost: "410072",
    category: "trade",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveFrom: "2026-08-12",
    effectiveThrough: "2026-09-30",
    source: "GTC slide 6 — Pixel 11 upgrade trade 8/12–9/30",
    verified: true,
    tags: ["trade"],
    exclusivityGroup: "smartphone",
    requires: {
      txnTypes: ["upgrade"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceIds: [
        "pixel-11",
        "pixel-11-pro",
        "pixel-11-pro-xl",
        "pixel-11-pro-fold",
      ],
      tradeRequired: true,
      tradeTier: 2,
      tier1List: "tiered-900-pixel11",
      notes: [
        "Upgrade and get up to $900 off Pixel 11 series with select trade-in.",
        "2-tier trade: Tier 1 is N-3 / Pixel 8 series or newer. Tier 2 accepts any model.",
        "Not stackable with standalone promotions.",
        "myPlan required. DPP, DFO, and full retail.",
        "Upgrade line must have been active for 60 days. Review OST for eligible trade devices.",
      ],
    },
    value: (ctx, tier) => {
      if (!tier) return null;
      const welcome = ctx.planTier === "welcome";
      if (tier === 1) return BIC36(welcome ? 360 : 900);
      return BIC36(welcome ? 180 : 450);
    },
  },

  {
    id: "trade-pixel-11-1100-newline",
    title: "Trade: up to $1,100 off Pixel 11 Series (new line)",
    ost: "410073",
    category: "trade",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveFrom: "2026-08-12",
    effectiveThrough: "2026-09-02",
    source: "GTC slide 10 — Pixel 11 new-line trade 8/12–9/2",
    verified: true,
    tags: ["trade", "gti"],
    exclusivityGroup: "smartphone",
    requires: {
      txnTypes: ["new-account", "aal", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceIds: [
        "pixel-11",
        "pixel-11-pro",
        "pixel-11-pro-xl",
        "pixel-11-pro-fold",
      ],
      tradeRequired: true,
      notes: [
        "Up to $1,100 off with a trade-in from Apple, Samsung, Google, or Moto — any model, any condition.",
        "New activation required on myPlan.",
        "Ultimate $1,100 / Plus $900 / Welcome $600.",
        "DPP, DFO, and full retail.",
        "Not stackable with standalone promotions.",
        "Other OEMs follow BAU trade matrix and condition — not any model/any condition. Review OST for Trade Matrix.",
      ],
    },
    value: (ctx) => {
      switch (ctx.planTier) {
        case "ultimate":
          return BIC36(1100);
        case "plus":
          return BIC36(900);
        case "welcome":
          return BIC36(600);
        default:
          return null;
      }
    },
  },

  {
    id: "fold8-simplicity-460",
    title: "Standalone: up to $460 off Z Fold8 on Simplicity",
    ost: "409969",
    category: "standalone",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveThrough: "2026-08-19",
    source: "Portal photo, promo period 7/22-8/19",
    verified: true,
    tags: ["no-trade", "standalone-device"],
    exclusivityGroup: "smartphone",
    conflictsWithTags: ["trade", "standalone-device"],
    requires: {
      txnTypes: ["new-account", "aal", "upgrade"],
      planTiers: ["simplicity"],
      deviceTags: ["galaxy-z-fold8"],
      notes: [
        "Simplicity only. Credit is applied on the Best Buy financing path; confirm Simplicity stackers (Better Deal, etc.) by hand — they are not loaded yet.",
        "Device payment over 12, 24, 36 or 48 months, or retail pricing.",
        "Upgrades need URC EA, TA, EC or UN.",
        "Stacks with Better Deal Closer, Better Deal Discount, Bring a Number and Switch & Save — all Simplicity offers, none of which are loaded yet.",
        "Applied as a pass-through credit rather than a 36 month BIC.",
      ],
    },
    value: () => ({ amountOff: 460, termMonths: 0, kind: "bic" }),
  },

  {
    id: "flash-sale-simplicity-s24-340",
    title: "Flash Sale: up to $340 off Select Samsung on Simplicity",
    ost: "410320",
    category: "standalone",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveThrough: "2026-09-30",
    source: "Best Buy portal 7/30 — Consumer OST 410320 (new 7/30–9/30)",
    verified: true,
    tags: ["no-trade", "standalone-device"],
    exclusivityGroup: "smartphone",
    conflictsWithTags: ["trade", "standalone-device"],
    requires: {
      txnTypes: ["new-account", "aal", "upgrade", "pre-to-post"],
      planTiers: ["simplicity"],
      deviceIds: ["galaxy-s24", "galaxy-s24-ultra"],
      notes: [
        "Simplicity only — not Simplicity Plus/Pro or myPlan.",
        "Instant point-of-sale discount. No trade-in required.",
        "Device payment (36 months) or retail pricing.",
        "Upgrades need URC EA, TA, EC or UN.",
        "Stacks with Better Deal Closer, Better Deal Discount, Bring a Number and Switch & Save — not loaded yet; confirm by hand.",
        "Not stackable with trade offers or other standalone device offers (including S26 Simplicity Plus / S26 Ultra Simplicity Pro standalones).",
        "Account must be current (no past due).",
      ],
    },
    value: (ctx) => {
      const amounts: Record<string, number> = {
        "galaxy-s24": 180,
        "galaxy-s24-ultra": 340,
      };
      const amount = amounts[ctx.device.deviceId];
      return amount ? { amountOff: amount, termMonths: 0, kind: "bic" } : null;
    },
  },

  {
    id: "flash-sale-simplicity-s25-edge-284",
    title: "Flash Sale: up to $284 off S25 Edge on Simplicity",
    ost: "410708",
    category: "standalone",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveThrough: "2026-09-30",
    source: "Best Buy portal 7/30 — Consumer OST 410708 (new 7/30–9/30)",
    verified: true,
    tags: ["no-trade", "standalone-device"],
    exclusivityGroup: "smartphone",
    conflictsWithTags: ["trade", "standalone-device"],
    requires: {
      txnTypes: ["new-account", "aal", "upgrade", "pre-to-post"],
      planTiers: ["simplicity"],
      deviceIds: ["galaxy-s25-edge"],
      notes: [
        "Simplicity only — not Simplicity Plus/Pro or myPlan.",
        "Instant point-of-sale discount. No trade-in required.",
        "Device payment over 12, 24, 36 or 48 months, or retail pricing.",
        "Upgrades need URC EA, TA, EC or UN.",
        "Stacks with Better Deal Closer, Better Deal Discount, Bring a Number and Switch & Save — not loaded yet; confirm by hand.",
        "Not stackable with trade offers or other standalone device offers.",
        "Account must be current (no past due).",
      ],
    },
    value: () => ({ amountOff: 284, termMonths: 0, kind: "bic" }),
  },

  // Samsung and Android tiered trades. Photographed from the Best Buy portal.
  {
    id: "tiered-trade-samsung-1100",
    title: "Tiered Trade: up to $1,100 off Select Samsung Smartphones",
    ost: "409411",
    category: "trade",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-08-11",
    source: "Best Buy portal 7/30 — Consumer OST 409411 (new 7/30–8/11)",
    verified: true,
    tags: ["trade"],
    exclusivityGroup: "smartphone",
    requires: {
      txnTypes: ["new-account", "aal", "upgrade", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceIds: [
        "galaxy-s26-ultra",
        "galaxy-s26-plus",
        "galaxy-s25-edge",
        "galaxy-z-fold7",
        "galaxy-z-flip7",
        "galaxy-s26",
        "galaxy-a37",
        "galaxy-a17",
      ],
      tradeRequired: true,
      tradeTier: 2,
      tier1List: "tiered-1100-samsung",
      notes: [
        "New lines and upgrades on myPlan.",
        "Not stackable with standalone smartphone offers or Simplicity.",
        "For upgrades, trade-in device must be active on the account for 60 consecutive days prior to purchase.",
        "Customers must submit the trade-in within 60 days of order completion.",
        "Discount applied via 36-month recurring BIC; shows within 2–3 billing cycles.",
        "Limited to one trade-in device at the promotional value per eligible purchase.",
        "Account must be current (no past due) to qualify.",
      ],
    },
    value: (ctx, tier) => {
      if (!tier) return null;
      const welcome = ctx.planTier === "welcome";
      const plus = ctx.planTier === "plus";
      const upgrade = ctx.txnType === "upgrade";
      const id = ctx.device.deviceId;

      const premium = [
        "galaxy-s26-ultra",
        "galaxy-s26-plus",
        "galaxy-s25-edge",
        "galaxy-z-fold7",
        "galaxy-z-flip7",
      ].includes(id);

      if (id === "galaxy-a17") {
        if (tier === 2 && welcome && upgrade) return BIC36(180);
        return BIC36(250);
      }

      if (id === "galaxy-a37") {
        if (tier === 1) return BIC36(welcome && upgrade ? 360 : 450);
        if (welcome) return BIC36(upgrade ? 180 : 300);
        return BIC36(450);
      }

      if (id === "galaxy-s26") {
        if (tier === 1) {
          if (welcome) return BIC36(upgrade ? 360 : 600);
          return BIC36(900);
        }
        if (plus) return BIC36(450);
        if (welcome) return BIC36(upgrade ? 180 : 300);
        return BIC36(upgrade ? 450 : 550);
      }

      // Premium lineup: S26 Ultra / S26+ / S25 Edge / Fold7 / Flip7
      if (premium) {
        if (tier === 1) {
          if (welcome) return BIC36(upgrade ? 180 : 300);
          if (plus) return BIC36(900);
          return BIC36(upgrade ? 900 : 1100);
        }
        if (plus) return BIC36(450);
        if (welcome) return BIC36(upgrade ? 180 : 300);
        return BIC36(upgrade ? 450 : 550);
      }

      return null;
    },
  },

  {
    id: "tiered-trade-android-1000",
    title: "Tiered Trade: up to $1,000 off Android",
    ost: "408433",
    category: "trade",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-07-29",
    source: "Portal OST 408433, promo period 4/2-7/29 — superseded by Google OST 409413",
    verified: true,
    tags: ["trade"],
    exclusivityGroup: "smartphone",
    requires: {
      txnTypes: ["new-account", "aal", "upgrade", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceIds: [
        "pixel-10-pro",
        "pixel-10-pro-fold",
        "pixel-10-pro-xl",
        "pixel-10",
        "moto-razr-2026",
        "moto-razr-fifa",
        "moto-edge-2026",
      ],
      tradeRequired: true,
      tradeTier: 2,
      tier1List: "tiered-1000-android",
      notes: [
        "Not stackable with any standalone smartphone offers.",
        "Device must be active on the customer's account for 60 days prior to trade-in.",
        "Trade must be processed via vzw.com/trade-in.",
        "Portal labels the buy device Moto Edge 2025; the catalogue entry is moto-edge-2026.",
      ],
    },
    value: (ctx, tier) => {
      if (!tier) return null;
      const port = isPort(ctx);
      const welcome = ctx.planTier === "welcome";
      const plus = ctx.planTier === "plus";
      const id = ctx.device.deviceId;

      if (
        id === "pixel-10-pro" ||
        id === "pixel-10-pro-fold" ||
        id === "pixel-10-pro-xl"
      ) {
        if (tier === 1) {
          if (welcome) return BIC36(port ? 600 : 360);
          if (plus) return BIC36(800);
          return BIC36(1000);
        }
        if (plus) return BIC36(400);
        if (welcome) return BIC36(port ? 300 : 180);
        return BIC36(500);
      }

      if (id === "pixel-10") {
        if (tier === 1) {
          if (welcome) return BIC36(port ? 600 : 360);
          return BIC36(800);
        }
        if (plus) return BIC36(400);
        if (welcome) return BIC36(port ? 300 : 180);
        return BIC36(port ? 500 : 400);
      }

      if (id === "moto-razr-2026") {
        if (tier === 1) {
          if (welcome) return BIC36(port ? 600 : 360);
          return BIC36(800);
        }
        if (plus) return BIC36(400);
        if (welcome) return BIC36(port ? 300 : 180);
        return BIC36(500);
      }

      if (id === "moto-razr-fifa") {
        if (tier === 1) {
          if (welcome) return BIC36(port ? 600 : 360);
          return BIC36(600);
        }
        if (plus) return BIC36(400);
        if (welcome) return BIC36(port ? 300 : 180);
        return BIC36(port ? 500 : 400);
      }

      if (id === "moto-edge-2026") {
        if (tier === 1) {
          if (welcome) return BIC36(port ? 400 : 360);
          return BIC36(400);
        }
        if (plus) return BIC36(400);
        if (welcome) return BIC36(port ? 300 : 180);
        return BIC36(400);
      }

      return null;
    },
  },

  {
    id: "tiered-trade-google-1000",
    title: "Tiered Trade: up to $1,000 Off Select Google Smartphones",
    ost: "409413",
    category: "trade",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-08-11",
    source: "Best Buy portal 7/30 — Consumer OST 409413 (new 7/30–8/11)",
    verified: true,
    tags: ["trade"],
    exclusivityGroup: "smartphone",
    requires: {
      txnTypes: ["new-account", "aal", "upgrade", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceIds: ["pixel-10-pro", "pixel-10-pro-xl", "pixel-10"],
      tradeRequired: true,
      tradeTier: 2,
      tier1List: "tiered-1000-google",
      notes: [
        "New lines and upgrades on myPlan (Unlimited Welcome / Plus / Ultimate).",
        "Shares Consumer OST 409413 with the Moto/Orbic $800 tiered trade.",
        "Not stackable with standalone smartphone offers or Simplicity.",
        "Device Payment (36 months) or full retail price.",
        "For upgrades, trade-in device must be active on the account for 60 consecutive days prior to purchase.",
        "Discount applied via 36-month recurring BIC; shows within 2–3 billing cycles.",
        "Limited to one trade-in device at the promotional value per eligible purchase.",
        "Account must be current (no past due) to qualify.",
      ],
    },
    value: (ctx, tier) => {
      if (!tier) return null;
      const welcome = ctx.planTier === "welcome";
      const plus = ctx.planTier === "plus";
      const upgrade = ctx.txnType === "upgrade";
      const id = ctx.device.deviceId;
      const isPro = id === "pixel-10-pro" || id === "pixel-10-pro-xl";

      if (isPro) {
        if (tier === 1) {
          if (welcome) return BIC36(upgrade ? 360 : 600);
          if (plus) return BIC36(800);
          return BIC36(upgrade ? 800 : 1000);
        }
        if (plus) return BIC36(400);
        if (welcome) return BIC36(upgrade ? 180 : 300);
        return BIC36(upgrade ? 400 : 500);
      }

      if (id === "pixel-10") {
        if (tier === 1) {
          if (welcome) return BIC36(upgrade ? 360 : 600);
          return BIC36(800);
        }
        if (plus) return BIC36(400);
        if (welcome) return BIC36(upgrade ? 180 : 300);
        return BIC36(upgrade ? 400 : 500);
      }

      return null;
    },
  },

  {
    id: "tiered-trade-moto-800",
    title: "Tiered Trade: up to $800 off Select Moto/Orbic Smartphones",
    ost: "409413",
    category: "trade",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-08-11",
    source: "Best Buy portal 7/30 — Consumer OST 409413 (new 7/30–8/11)",
    verified: true,
    tags: ["trade"],
    exclusivityGroup: "smartphone",
    requires: {
      txnTypes: ["new-account", "aal", "upgrade", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceIds: ["moto-razr-2026", "moto-edge-2026", "orbic-trophy"],
      tradeRequired: true,
      tradeTier: 2,
      tier1List: "tiered-800-moto",
      notes: [
        "New lines and upgrades on myPlan. Shares Consumer OST 409413 with the Google $1,000 tiered trade.",
        "Portal buy labels say Moto Razr (2024) / Moto Edge (2024); catalogue entries are moto-razr-2026 / moto-edge-2026.",
        "Not stackable with standalone smartphone offers.",
        "Device Payment (36 months) or full retail price.",
        "For upgrades, trade-in device must be active on the account for 60 consecutive days prior to purchase.",
        "Discount applied via 36-month recurring BIC; shows within 2–3 billing cycles.",
        "Limited to one trade-in device at the promotional value per eligible purchase.",
        "Account must be current (no past due) to qualify.",
      ],
    },
    value: (ctx, tier) => {
      if (!tier) return null;
      const welcome = ctx.planTier === "welcome";
      const upgrade = ctx.txnType === "upgrade";
      const id = ctx.device.deviceId;

      if (id === "moto-razr-2026") {
        if (tier === 1) return BIC36(welcome && upgrade ? 360 : 800);
        if (welcome) return BIC36(upgrade ? 180 : 300);
        return BIC36(400);
      }

      if (id === "moto-edge-2026") {
        if (tier === 1) return BIC36(welcome && upgrade ? 360 : 530);
        if (welcome) return BIC36(upgrade ? 180 : 300);
        return BIC36(400);
      }

      if (id === "orbic-trophy") {
        if (tier === 1) return BIC36(360);
        if (welcome) return BIC36(upgrade ? 180 : 300);
        return BIC36(360);
      }

      return null;
    },
  },

  {
    id: "tiered-trade-fold8-1100-upgrade",
    title: "Tiered Trade: up to $1,100 off Z Fold8 (upgrade)",
    ost: "409917",
    category: "trade",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveThrough: "2026-08-12",
    source: "Portal OST 409917, promo period 7/22-8/12",
    verified: true,
    tags: ["trade"],
    exclusivityGroup: "smartphone",
    requires: {
      txnTypes: ["upgrade"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceTags: ["galaxy-z-fold8"],
      tradeRequired: true,
      tradeTier: 2,
      tier1List: "tiered-1100-samsung",
      notes: [
        "Account must be current — past-due balances disqualify.",
        "Limited to one trade-in device per eligible device purchase.",
        "Trade-in must be submitted within 60 days of order completion.",
        "Not stackable with any standalone promotions.",
        "Tier 1/Tier 2 trade-in lists match OST 409411 ($1,100 Samsung tiered trade).",
      ],
    },
    value: (_ctx, tier) => {
      if (!tier) return null;
      const welcome = _ctx.planTier === "welcome";
      if (tier === 1) return BIC36(welcome ? 360 : 1100);
      return BIC36(welcome ? 180 : 550);
    },
  },

  {
    id: "fold8-1200-new-line",
    title: "Up to $1,200 off Z Fold8 with a new line",
    ost: "409915",
    category: "trade",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveThrough: "2026-08-12",
    source: "Portal OST 409915, promo period 7/22-8/12",
    verified: true,
    tags: ["trade", "gti"],
    exclusivityGroup: "smartphone",
    requires: {
      txnTypes: ["new-account", "aal", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceTags: ["galaxy-z-fold8"],
      tradeRequired: true,
      notes: [
        "Guaranteed trade-in — port-in not required.",
        "Not stackable with any standalone promotions.",
        "Account must be current — past-due balances disqualify.",
        "Trade-in must be submitted within 60 days of order completion.",
        "Same credit on Z Fold8 Ultra and Z Fold8; plan tier is the only variable.",
      ],
    },
    value: (ctx) => {
      switch (ctx.planTier) {
        case "ultimate":
          return BIC36(1200);
        case "plus":
          return BIC36(900);
        case "welcome":
          return BIC36(600);
        default:
          return null;
      }
    },
  },

  {
    id: "tiered-trade-flip8-1100",
    title: "Tiered Trade: up to $1,100 off Z Flip8",
    ost: "410005",
    indirectOst: "410005",
    category: "trade",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveThrough: "2026-08-12",
    source: "Portal OST 410005, promo period 7/22-8/12 (Best Buy & Indirect Agents only)",
    verified: true,
    tags: ["trade"],
    exclusivityGroup: "smartphone",
    requires: {
      txnTypes: ["new-account", "aal", "upgrade", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceTags: ["galaxy-z-flip8"],
      tradeRequired: true,
      tradeTier: 2,
      tier1List: "tiered-1100-samsung",
      notes: [
        "Available in Best Buy and Indirect Agents only.",
        "Not stackable with any standalone promotions.",
        "Account must be current — past-due balances disqualify.",
        "Trade-in must be submitted within 60 days of order completion.",
        "Ultimate and Welcome pay more on new lines than upgrades; Plus is flat.",
        "Tier 1/Tier 2 trade-in lists match OST 409411 ($1,100 Samsung tiered trade).",
      ],
    },
    value: (ctx, tier) => {
      if (!tier) return null;
      const upgrade = ctx.txnType === "upgrade";
      const welcome = ctx.planTier === "welcome";
      const plus = ctx.planTier === "plus";

      if (tier === 1) {
        if (plus) return BIC36(900);
        if (welcome) return BIC36(upgrade ? 360 : 600);
        return BIC36(upgrade ? 900 : 1100);
      }

      if (plus) return BIC36(450);
      if (welcome) return BIC36(upgrade ? 180 : 300);
      return BIC36(upgrade ? 450 : 550);
    },
  },

  // ────────────────────────────────────────────────────────────────────────
  // Attaches. Separate exclusivity groups, which is what makes "one BMSM of
  // each device type" work: a tablet attach and a watch attach coexist.
  // ────────────────────────────────────────────────────────────────────────
  {
    id: "bmsm-ipad-320",
    title: "BMSM: $320 off an iPad",
    ost: "409377",
    indirectOst: "409378",
    category: "connected-device",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    source: "7/23 guide p9 (CoreBlue) / p19 (Omni)",
    verified: true,
    tags: ["bmsm"],
    exclusivityGroup: "tablet",
    requires: {
      txnTypes: ["new-account", "aal"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceTags: ["ipad"],
      basketDeviceTags: ["iphone-5g"],
      notes: [
        "iPad requires a new activation.",
        "iPhone and iPad must both be purchased on DPP.",
        "CPO devices count as eligible buy devices.",
      ],
    },
    value: () => BIC36(320),
  },

  {
    id: "ipad-trade-500",
    title: "Up to $500 off an iPad with tablet trade",
    ost: "409182",
    indirectOst: "409183",
    category: "connected-device",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    source: "7/23 guide p10 (CoreBlue) / p20 (Omni)",
    verified: true,
    tags: ["trade"],
    exclusivityGroup: "tablet",
    requires: {
      txnTypes: ["new-account", "aal", "upgrade"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceTags: ["ipad"],
      tradeRequired: true,
      notes: [
        "Trade tablet may be cellular or Wi-Fi only.",
        "DPP, full retail, or DFO.",
        "Damaged trade is not eligible.",
        "Guide lists OST 409182 / Indirect 409183 for this iPad offer — portal doc 409182 is the Android tablet promo.",
        "Shares Consumer OST 409182 with trade-android-tablet-650.",
      ],
    },
    value: (ctx) => BIC36(ctx.planTier === "welcome" ? 320 : 500),
  },

  {
    id: "trade-android-tablet-650",
    title: "Trade: up to $650 off Select Android Tablets",
    ost: "409182",
    category: "connected-device",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveThrough: "2026-09-30",
    source: "Best Buy portal 7/30 — Consumer OST 409182 (period 7/1–9/30, new end date)",
    verified: true,
    tags: ["trade"],
    exclusivityGroup: "tablet",
    requires: {
      txnTypes: ["new-account", "aal", "upgrade", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceTags: ["android-tablet"],
      tradeRequired: true,
      notes: [
        "Tablet plan required, on a new connected line.",
        "Certified Pre-Owned tablets, watches and iPads are not eligible.",
        "Not stackable with any other tablet offers.",
        "Account must be current — past-due balances disqualify.",
        "One trade-in at promotional value per eligible device purchase.",
        "Trade-in must be submitted within 60 days of order completion.",
        "Shares Consumer OST 409182 with the iPad trade offer in the guide — portal doc is this Android tablet promo.",
      ],
    },
    value: (ctx) => {
      const welcome = ctx.planTier === "welcome";
      switch (ctx.device.deviceId) {
        case "galaxy-tab-s10-fe":
        case "galaxy-tab-s10-plus":
          return BIC36(welcome ? 470 : 650);
        case "galaxy-tab-a11-plus":
          return BIC36(330);
        default:
          return null;
      }
    },
  },

  {
    id: "trade-apple-watch-300",
    title: "Trade: up to $300 off Apple Watches",
    ost: "409193",
    category: "connected-device",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveThrough: "2026-09-30",
    source: "Best Buy portal 7/30 — Consumer OST 409193 (period 5/28–9/30, new end date)",
    verified: true,
    tags: ["trade"],
    exclusivityGroup: "watch",
    requires: {
      txnTypes: ["new-account", "aal", "upgrade", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceTags: ["apple-watch"],
      tradeRequired: true,
      notes: [
        "Watch plan required, on a new connected line.",
        "Not stackable with any other watch promos.",
        "Trade watch must be in good working condition — the promo pays nothing otherwise.",
        "Trade-in must be active on the account for 60 consecutive days prior to purchase.",
        "Upgrades need URC EA, TA, EC or UN (phone upgrade path).",
        "Discount via 36-month BIC; shows within 2–3 billing cycles. Account must be current.",
      ],
    },
    value: (ctx) => BIC36(ctx.planTier === "welcome" ? 200 : 300),
  },

  {
    id: "trade-android-watch-450",
    title: "Trade: up to $400 off an Android watch",
    ost: "409396",
    category: "connected-device",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-07-29",
    source: "Portal OST 409396, promo period 7/1-7/29 (device update 7/22)",
    verified: true,
    tags: ["trade"],
    exclusivityGroup: "watch",
    requires: {
      txnTypes: ["new-account", "aal", "upgrade", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceTags: ["android-watch"],
      tradeRequired: true,
      notes: [
        "Watch plan required, on a new connected line.",
        "Trade watch must be in good working condition — no credit otherwise.",
        "Not stackable with any other watch promos.",
        "Account must be current — past-due balances disqualify.",
        "Trade-in must be active on the account for 60 days prior to purchase.",
        "Portal header still says up to $450; Watch6/Pixel Watch lines struck through 7/22. Buy devices are now Watch8 family; max Plus-tier credit is $400.",
        "Shares Consumer OST 409396 with bmsm-watch-120 (Apple Watch BMSM) — confirm if Android watch trade keeps this OST after the 9/30 Apple Watch extension.",
      ],
    },
    value: (ctx) => {
      const welcome = ctx.planTier === "welcome";
      switch (ctx.device.deviceId) {
        case "galaxy-watch8":
          return BIC36(welcome ? 250 : 399.99);
        case "galaxy-watch8-classic":
          return BIC36(welcome ? 250 : 400);
        case "galaxy-watch8-ultra":
          return BIC36(welcome ? 250 : 400);
        default:
          return null;
      }
    },
  },

  {
    id: "bmsm-samsung-attach-0mo",
    title: "BMSM: Samsung tablets & watches as low as $0/mo",
    ost: "409919",
    category: "connected-device",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveThrough: "2026-08-12",
    source: "Portal photo, promo period 7/22-8/12",
    verified: true,
    tags: ["bmsm"],
    // No exclusivityGroup: this single offer covers both a tablet and a watch,
    // and the guide says one smartphone can be the buy line for both. The
    // per-device groups would wrongly force a choice between them.
    conflictsWithTags: ["trade"],
    requires: {
      txnTypes: ["new-account", "aal", "upgrade", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome", "simplicity"],
      deviceTags: ["android-tablet", "android-watch"],
      basketDeviceTags: ["galaxy"],
      notes: [
        "Buy line must be a Samsung smartphone on DPP; CPO smartphones count.",
        "Watch or tablet plan required, on a new connected line.",
        "A single smartphone can be the buy line for one watch and one tablet.",
        "Tablet and watch upgrades are not eligible, and CPO tablets/watches are not eligible.",
        "Shares Consumer OST 409919 with bmsm-pixel-watch5-0mo (Pixel Watch 5 successor from 8/12).",
      ],
    },
    value: (ctx) => {
      switch (ctx.device.deviceId) {
        case "galaxy-tab-s10-fe":
        case "galaxy-tab-s10-plus":
          return BIC36(650);
        case "galaxy-tab-a11-plus":
          return BIC36(330);
        case "galaxy-watch8":
        case "galaxy-watch8-classic":
        case "galaxy-watch8-ultra":
          return BIC36(430);
        default:
          return null;
      }
    },
  },

  {
    id: "byod-attach-0mo",
    title: "BMSM: BYOD and get a tablet or watch as low as $0/mo",
    ost: "409333",
    category: "connected-device",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveThrough: "2026-08-12",
    source: "Portal photo, promo period 7/22-8/12",
    verified: true,
    tags: ["bmsm"],
    conflictsWithTags: ["trade"],
    requires: {
      txnTypes: ["byod"],
      planTiers: ["ultimate", "plus", "welcome", "simplicity"],
      deviceTags: ["android-tablet", "android-watch"],
      notes: [
        "Customer brings their own 4G/5G smartphone; the tablet or watch goes on device payment.",
        "No phone plan requirement, but the tablet or watch needs its own line.",
        "One BYOD activation qualifies for one discounted watch and one discounted tablet.",
        "The connected device must match the phone's family — an Android phone earns the Android tablet and watch discount.",
        "Connected device must be activated within 30 days of the BYOD activation.",
        "Stacks with the BYOD BIC and the Unlimited BYOD plan, neither of which is loaded yet.",
        "Shares Consumer OST 409333 with bringmsm-pixel-watch5-0mo (Pixel Watch 5 successor from 8/12).",
      ],
    },
    value: (ctx) => {
      switch (ctx.device.deviceId) {
        case "galaxy-tab-s10-fe":
        case "galaxy-tab-s10-plus":
          return BIC36(650);
        case "galaxy-tab-a11-plus":
          return BIC36(330);
        case "galaxy-watch8":
        case "galaxy-watch8-classic":
        case "galaxy-watch8-ultra":
          return BIC36(430);
        default:
          return null;
      }
    },
  },

  {
    id: "bmsm-pixel-watch5-0mo",
    title: "BMSM: Pixel Watch 5 and select Android tablets as low as $0/mo",
    ost: "409919",
    category: "connected-device",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveFrom: "2026-08-12",
    effectiveThrough: "2026-09-02",
    source: "GTC slide 44 — BMSM Pixel Watch 5 / Android tablets 8/12–9/2",
    verified: true,
    tags: ["bmsm"],
    conflictsWithTags: ["trade"],
    requires: {
      txnTypes: ["new-account", "aal", "upgrade", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome", "simplicity"],
      deviceIds: [
        "pixel-watch-5",
        "galaxy-tab-s10-fe",
        "galaxy-tab-s10-plus",
        "galaxy-tab-a11-plus",
      ],
      basketDeviceTags: ["pixel", "moto"],
      notes: [
        "$500 off Pixel Watch 5 and up to $650 off select Samsung tablets with any 5G Google or Moto smartphone.",
        "New connected line required for the watch/tablet. Smartphone can be new line, AAL, or upgrade.",
        "No plan requirement for the phone or watch.",
        "One buy smartphone qualifies for one watch and one tablet.",
        "Eligible: Pixel Watch 5, Tab S10 FE, Tab A11+, Tab S10+.",
        "Shares Consumer OST 409919 with bmsm-samsung-attach-0mo (ended 8/12).",
      ],
    },
    value: pixelWatch5BmsmValue,
  },

  {
    id: "bringmsm-pixel-watch5-0mo",
    title: "BringMSM: Pixel Watch 5 and select Android tablets as low as $0/mo",
    ost: "409333",
    category: "connected-device",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveFrom: "2026-08-12",
    effectiveThrough: "2026-09-02",
    source: "GTC slide 44 — BringMSM Pixel Watch 5 / Android tablets 8/12–9/2",
    verified: true,
    tags: ["bmsm"],
    conflictsWithTags: ["trade"],
    requires: {
      txnTypes: ["byod"],
      planTiers: ["ultimate", "plus", "welcome", "simplicity"],
      deviceIds: [
        "pixel-watch-5",
        "galaxy-tab-s10-fe",
        "galaxy-tab-s10-plus",
        "galaxy-tab-a11-plus",
      ],
      notes: [
        "Bring your own smartphone to Verizon and save: $500 off Pixel Watch 5 and up to $650 off select Samsung tablets.",
        "Connected device and BYO smartphone must be purchased on a new line of service.",
        "No plan requirement for the phone or watch.",
        "One BYO smartphone qualifies for one watch and one tablet.",
        "Eligible: Pixel Watch 5, Tab S10 FE, Tab A11+, Tab S10+.",
        "Shares Consumer OST 409333 with byod-attach-0mo (ended 8/12).",
      ],
    },
    value: pixelWatch5BmsmValue,
  },

  {
    id: "bmsm-watch-120",
    title: "BMSM: up to $120 off Select Apple Watches w/ any iPhone",
    ost: "409396",
    indirectOst: "409733",
    category: "connected-device",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveThrough: "2026-09-30",
    source: "Best Buy portal 7/30 — Consumer OST 409396 (period 7/1–9/30, new end date)",
    verified: true,
    tags: ["bmsm"],
    exclusivityGroup: "watch",
    // The guide says "Does not stack with GTI or No Trade Offers" — a category,
    // not a list. Tag matching keeps this true when new no-trade offers land.
    conflictsWithTags: ["gti", "no-trade"],
    requires: {
      txnTypes: ["new-account", "aal", "upgrade", "pre-to-post"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceTags: ["apple-watch"],
      basketDeviceTags: ["iphone"],
      notes: [
        "Any 5G iPhone on DPP (CPO smartphones count) plus a new connected watch line.",
        "Not stackable with any other watch promos.",
        "Discount via 36-month BIC; shows within 2–3 billing cycles. Account must be current.",
        "Phone upgrades listed as URC EA or EC on this OST.",
        "Shares Consumer OST 409396 with the Android watch trade offer — portal page is this Apple Watch BMSM.",
      ],
    },
    value: () => BIC36(120),
  },

  // ────────────────────────────────────────────────────────────────────────
  // Account-level rebates.
  // ────────────────────────────────────────────────────────────────────────
  {
    id: "switcher-gc-270",
    title: "$270 Switcher gift card (17 Pro / Pro Max)",
    ost: "408666",
    indirectOst: "408668",
    category: "rebate",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    source: "7/23 guide p12 (CoreBlue) / p22 (Omni)",
    verified: true,
    tags: ["giftcard", "rebate"],
    stacksWith: ["tiered-trade-apple-830"],
    // The guide caps this stack at $1,100 (the $830 trade plus this $270). It
    // never describes a $1,270 pairing with the $1,000 no-trade offer, and this
    // gift card requires a Tier 1 trade anyway — taking it means taking the
    // trade path. Encoding the exclusion keeps the app from promising a number
    // the guide does not support.
    conflictsWithTags: ["no-trade", "standalone-device"],
    oncePerOrder: true,
    requires: {
      txnTypes: ["new-account", "aal"],
      planTiers: ["ultimate"],
      deviceIds: ["iphone-17-pro", "iphone-17-pro-max"],
      portIn: true,
      tradeRequired: true,
      tradeTier: 1,
      // Shares the $830 trade's Tier 1 list: the two are designed to ride
      // together, so a phone that is Tier 1 there must be Tier 1 here.
      tier1List: "tiered-830-iphone",
      notes: [
        "Gift card is applied manually — it will not appear in the order automatically.",
        "iPhone 17 and iPhone Air are excluded; Pro and Pro Max only.",
        "Confirm whether this pays once per account or once per ported line — the app assumes once per order.",
      ],
    },
    value: () => ({ amountOff: 270, termMonths: 0, kind: "giftcard" }),
  },

  {
    id: "pay-off-your-phone-800",
    title: "Pay Off Your Phone: up to $800 gift card",
    ost: "401257",
    indirectOst: "401258",
    category: "rebate",
    channels: ["omni"],
    endingSoon: true,
    source: "7/23 guide p23 (Omni only — absent from the CoreBlue view)",
    verified: true,
    tags: ["rebate", "giftcard"],
    oncePerOrder: true,
    requires: {
      txnTypes: ["new-account"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceTags: ["iphone-5g", "android"],
      portIn: true,
      newAccountOnly: true,
      notes: [
        "Customer must be at month 4 or later of their installment agreement.",
        "Upload an image of their most recent bill, dated within 30 days.",
        "The bill must show the MTN being ported and the amount owed on it.",
        "Customer must return the phone Verizon is paying off.",
        "60 days of eligibility to submit; allow up to 8 weeks for the gift card.",
      ],
    },
    value: () => ({
      amountOff: 800,
      termMonths: 0,
      kind: "giftcard",
      isMaximum: true,
    }),
  },
];

const BY_ID = new Map(PROMOS.map((p) => [p.id, p]));

export function getPromo(id: string): Promo | undefined {
  return BY_ID.get(id);
}
