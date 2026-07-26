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

/**
 * Promos are never deleted. When one lapses, set `effectiveThrough` to a past
 * date and leave the record in place — a customer quoted three weeks ago will
 * come back holding it.
 *
 * Sources: Verizon Promo Guide 7/23/2026 (CoreBlue pages 6-12, Omni pages
 * 15-23), plus photographed portal pages for the Samsung and Android tiered
 * trades that the Best Buy filtered guide does not carry.
 */
export const PROMOS: Promo[] = [
  // ────────────────────────────────────────────────────────────────────────
  // Smartphone offers. All share exclusivityGroup "smartphone": at most one
  // may attach to a given handset. Two handsets in one order each get their own.
  // ────────────────────────────────────────────────────────────────────────
  {
    id: "tiered-trade-apple-830",
    title: "Tiered Trade: up to $830 off Apple",
    ost: "408364",
    indirectOst: "408366",
    category: "trade",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-07-29",
    source: "7/23 guide p6 (CoreBlue) / p15 (Omni)",
    verified: true,
    tags: ["trade"],
    exclusivityGroup: "smartphone",
    stacksWith: ["switcher-gc-270"],
    requires: {
      txnTypes: ["new-account", "aal", "upgrade"],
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
        "Trade device must be active on the account for the 60 consecutive days prior to trade-in (upgrades).",
        "Trade must be processed via vzw.com/trade-in.",
      ],
    },
    value: (ctx, tier) => {
      if (!tier) return null;
      const port = isPort(ctx);
      const welcome = ctx.planTier === "welcome";

      if (ctx.device.deviceId === "iphone-17e") {
        if (tier === 1) return BIC36(welcome && !port ? 360 : 600);
        return BIC36(welcome ? (port ? 325 : 180) : 415);
      }
      if (tier === 1) return BIC36(welcome ? (port ? 650 : 360) : 830);
      return BIC36(welcome ? (port ? 325 : 180) : 415);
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
    source: "7/23 guide p8 (CoreBlue) / p17 (Omni)",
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
    id: "select-5g-0mo",
    title: "Select 5G smartphones as low as $0/mo",
    ost: "408466",
    indirectOst: "408467",
    category: "new-line",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    source: "7/23 guide p7 (CoreBlue) / p16 (Omni)",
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
        "galaxy-s25",
        "galaxy-a36",
        "galaxy-a37",
        "galaxy-a17",
        "pixel-10a",
        "moto-razr-2026",
        "moto-razr",
        "moto-razr-fifa",
        "moto-edge-2026",
        "orbic-trophy",
      ],
      notes: [
        "Requires a new line of service.",
        "iPhone 16 Plus, iPhone 15 and iPhone 15 Plus are 'While Supplies Last'.",
        "Discount applied via 36 month recurring BIC.",
      ],
    },
    value: (ctx) => {
      const amounts: Record<string, number> = {
        "iphone-17e": 600,
        "iphone-16": 730,
        "iphone-16-plus": 830,
        "iphone-15": 630,
        "iphone-15-plus": 730,
        "galaxy-s25": 800,
        "galaxy-a36": 400,
        "galaxy-a37": 450,
        "galaxy-a17": 250,
        "pixel-10a": 500,
        "moto-razr-2026": 800,
        "moto-razr": 600,
        "moto-razr-fifa": 600,
        "moto-edge-2026": 530,
        "orbic-trophy": 370,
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
    source: "Portal photo, promo period 5/21-7/29",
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
    id: "flash-sale-google-0mo",
    title: "Flash Sale: select Google models as low as $0/mo",
    ost: "409190",
    category: "new-line",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-07-29",
    source: "Portal photo, promo period 5/28-7/29",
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

  // Samsung and Android tiered trades. These do not appear in the Best Buy
  // filtered guide; they were photographed from the full portal and the payout
  // matrices were not legible. Eligibility is encoded, values are not.
  {
    id: "tiered-trade-samsung-1100",
    title: "Tiered Trade: up to $1,100 off Samsung",
    ost: "409208",
    category: "trade",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-07-29",
    source: "Portal OST 409208, promo period 5/22-7/29",
    verified: true,
    tags: ["trade"],
    exclusivityGroup: "smartphone",
    requires: {
      txnTypes: ["new-account", "aal", "upgrade"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceIds: [
        "galaxy-s26-ultra",
        "galaxy-s26-plus",
        "galaxy-s25-edge",
        "galaxy-z-fold7",
        "galaxy-z-flip7",
        "galaxy-s26",
      ],
      tradeRequired: true,
      tradeTier: 2,
      tier1List: "tiered-1100-samsung",
      notes: [
        "Guaranteed Trade-In: any iPhone, Samsung, Google or Motorola smartphone including legacy models, or any other eligible Android device — damaged trade-in accepted.",
        "Device must be active on the customer's account for 60 days prior to trade-in.",
        "Not stackable with any no-trade or trade-in promotions.",
        "Galaxy S26 pays $900 Tier 1 on Ultimate/Plus regardless of port; the rest of the lineup pays $1,100 Tier 1 on port.",
      ],
    },
    value: (ctx, tier) => {
      if (!tier) return null;
      const port = isPort(ctx);
      const welcome = ctx.planTier === "welcome";
      const plus = ctx.planTier === "plus";
      const s26 = ctx.device.deviceId === "galaxy-s26";

      if (tier === 1) {
        if (s26) {
          if (welcome) return BIC36(port ? 900 : 360);
          return BIC36(900);
        }
        if (welcome) return BIC36(port ? 900 : 360);
        return BIC36(port ? 1100 : 900);
      }

      if (plus) return BIC36(450);
      if (welcome) return BIC36(port ? 300 : 180);
      return BIC36(port ? 550 : 450);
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
    source: "Portal OST 408433, promo period 4/2-7/29",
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
        "Tier 1/Tier 2 trade-in lists match OST 409208 ($1,100 Samsung tiered trade).",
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
        "Tier 1/Tier 2 trade-in lists match OST 409208 ($1,100 Samsung tiered trade).",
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
      ],
    },
    value: (ctx) => BIC36(ctx.planTier === "welcome" ? 320 : 500),
  },

  {
    id: "trade-android-tablet-650",
    title: "Trade: up to $650 off an Android tablet",
    ost: "409182",
    category: "connected-device",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-07-29",
    source: "Portal OST 409182, promo period 7/1-7/29",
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
        "Trade-in must be submitted within 30 days of order completion.",
        "Portal confirms OST 409182 is this Android tablet offer (not the iPad trade).",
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
    title: "Trade: up to $300 off an Apple Watch",
    ost: "409193",
    category: "connected-device",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-07-29",
    source: "Portal photo, promo period 5/28-7/29",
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
        "Trade watch must be in good working condition — the promo pays nothing otherwise.",
        "Upgrades need URC EA, TA, EC or UN.",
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
    id: "bmsm-watch-120",
    title: "BMSM: $120 off an Apple Watch",
    ost: "409732",
    indirectOst: "409733",
    category: "connected-device",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    source: "7/23 guide p11 (CoreBlue) / p21 (Omni)",
    verified: true,
    tags: ["bmsm"],
    exclusivityGroup: "watch",
    // The guide says "Does not stack with GTI or No Trade Offers" — a category,
    // not a list. Tag matching keeps this true when new no-trade offers land.
    conflictsWithTags: ["gti", "no-trade"],
    requires: {
      txnTypes: ["new-account", "aal"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceTags: ["apple-watch"],
      basketDeviceTags: ["iphone"],
      notes: [
        "New connected line required.",
        "CPO devices count as eligible buy devices.",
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
