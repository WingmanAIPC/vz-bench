import type { EvalContext, Promo, PromoValue } from "@/lib/engine/types";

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
      notes: ["Discount applied via 36 month recurring BIC."],
    },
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

  // Samsung and Android tiered trades. These do not appear in the Best Buy
  // filtered guide; they were photographed from the full portal and the payout
  // matrices were not legible. Eligibility is encoded, values are not.
  {
    id: "tiered-trade-samsung-1100",
    title: "Tiered Trade: up to $1,100 off Samsung",
    ost: "409208",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-07-29",
    source: "Portal photo, promo period 5/22-7/29",
    verified: false,
    valuesPending: true,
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
        "Payout matrix not yet transcribed — confirm against OST 409208 before quoting.",
      ],
    },
    value: () => null,
  },

  {
    id: "tiered-trade-android-1000",
    title: "Tiered Trade: up to $1,000 off Android",
    ost: "408433",
    channels: ["coreblue", "omni"],
    endingSoon: true,
    effectiveThrough: "2026-07-29",
    source: "Portal photo, promo period 4/2-7/29",
    verified: false,
    valuesPending: true,
    tags: ["trade"],
    exclusivityGroup: "smartphone",
    requires: {
      txnTypes: ["new-account", "aal", "upgrade"],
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
        "Payout matrix not yet transcribed — confirm against OST 408433 before quoting.",
      ],
    },
    value: () => null,
  },

  {
    id: "tiered-trade-fold8-1100-upgrade",
    title: "Tiered Trade: up to $1,100 off Z Fold8 (upgrade)",
    ost: "409917",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveThrough: "2026-08-12",
    source: "Portal photo, promo period 7/22-8/12",
    verified: false,
    valuesPending: true,
    tags: ["trade"],
    exclusivityGroup: "smartphone",
    requires: {
      txnTypes: ["upgrade"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceTags: ["galaxy-z-fold8"],
      tradeRequired: true,
      tradeTier: 2,
      notes: [
        "Account must be current — past-due balances disqualify.",
        "Limited to one trade-in device per eligible device purchase.",
        "Trade-in must be submitted within 60 days of order completion.",
        "Payout matrix not yet transcribed — confirm against OST 409917 before quoting.",
      ],
    },
    value: () => null,
  },

  {
    id: "fold8-1200-new-line",
    title: "Up to $1,200 off Z Fold8 with a new line",
    ost: "409915",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveThrough: "2026-08-12",
    source: "Portal photo, promo period 7/22-8/12",
    verified: false,
    valuesPending: true,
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
        "Trade-in must be submitted within 60 days of order completion.",
        "Payout matrix not yet transcribed — confirm against OST 409915 before quoting.",
      ],
    },
    value: () => null,
  },

  {
    id: "tiered-trade-flip8-1100",
    title: "Tiered Trade: up to $1,100 off Z Flip8",
    ost: "410005",
    indirectOst: "410005",
    channels: ["coreblue", "omni"],
    endingSoon: false,
    effectiveThrough: "2026-08-12",
    source: "Portal photo, promo period 7/22-8/12 (Best Buy & Indirect Agents only)",
    verified: false,
    valuesPending: true,
    tags: ["trade"],
    exclusivityGroup: "smartphone",
    requires: {
      txnTypes: ["new-account", "aal", "upgrade"],
      planTiers: ["ultimate", "plus", "welcome"],
      deviceTags: ["galaxy-z-flip8"],
      tradeRequired: true,
      tradeTier: 2,
      notes: [
        "Available in Best Buy and Indirect Agents only.",
        "Not stackable with any standalone promotions.",
        "Payout matrix not yet transcribed — confirm against OST 410005 before quoting.",
      ],
    },
    value: () => null,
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
      ],
    },
    value: (ctx) => BIC36(ctx.planTier === "welcome" ? 320 : 500),
  },

  {
    id: "bmsm-watch-120",
    title: "BMSM: $120 off an Apple Watch",
    ost: "409732",
    indirectOst: "409733",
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
