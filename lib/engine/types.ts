export type Channel = "coreblue" | "omni";

/**
 * `simplicity` is a separate plan family, not a fourth myPlan tier. It is here
 * because live offers gate on it, but no pricing for it has been supplied — see
 * PLAN_PER_LINE, which deliberately has no row for it.
 */
export type PlanTier = "ultimate" | "plus" | "welcome" | "simplicity";

/** The myPlan tiers, which are the ones we can actually price. */
export const MYPLAN_TIERS = ["ultimate", "plus", "welcome"] as const;

/**
 * Port-in is deliberately NOT a transaction type. The guide treats it as a flag
 * that modifies a transaction ("New account/AAL • Port in (not required)") and
 * several promos pay different amounts for ports vs non-ports on the same
 * transaction type. Modelling it as a peer of `new-account` would make those
 * cases unrepresentable.
 */
export type TxnType = "new-account" | "aal" | "upgrade" | "byod" | "pre-to-post";

/** Tier 1 is the better trade tier. Tier 2 is "any other smartphone". */
export type TradeTier = 1 | 2;

/**
 * The floor taxonomy. Reps sort every offer into one of four buckets, and the
 * guide's exclusion language is written in those terms — "not stackable with
 * trade offers or other standalone device offers".
 *
 * Category is deliberately NOT used to derive conflicts. Two promos in the same
 * bucket usually clash, but the exceptions are real: the Switcher gift card is
 * new-line and rides on top of a trade. Conflicts stay explicit via
 * `exclusivityGroup` and `conflictsWithTags`; a test asserts that every
 * device-discount promo carries an exclusivity group, so the rule is enforced
 * once at build time instead of guessed at runtime.
 *
 * `rebate` is the app's own fifth bucket for account-level gift cards, which
 * are not device discounts and do not belong in any of the four.
 */
export type PromoCategory =
  | "trade"
  | "new-line"
  | "connected-device"
  | "standalone"
  | "rebate";

export type PromoTag =
  | "trade"
  | "no-trade"
  | "gti"
  | "bmsm"
  | "standalone-device"
  | "rebate"
  | "giftcard";

export type DeviceKind = "phone" | "tablet" | "watch" | "hotspot" | "other";

export type Brand =
  | "apple"
  | "samsung"
  | "google"
  | "motorola"
  | "microsoft"
  | "orbic"
  | "other";

export type DeviceTag =
  | "iphone"
  | "iphone-5g"
  | "iphone-17"
  | "iphone-17-pro"
  | "ipad"
  | "apple-watch"
  | "android-tablet"
  | "android-watch"
  | "android"
  | "galaxy"
  | "galaxy-z-fold8"
  | "galaxy-z-flip8"
  | "pixel"
  | "moto";

export interface Device {
  id: string;
  name: string;
  brand: Brand;
  kind: DeviceKind;
  tags: DeviceTag[];
  /** Full retail price, used for device-payment math. Unverified where absent. */
  retail?: number;
}

export interface TradeIn {
  /**
   * What they're handing over, from data/tradeTiers.ts. Preferred over `tier`,
   * because tier is a property of the (phone, offer) pair rather than of the
   * phone: a Galaxy S21 is Tier 1 on the $830 iPhone offer and Tier 2 on the
   * $1100 Samsung offer.
   */
  deviceId?: string;
  /**
   * Manual override for a phone not in the catalogue. Ignored when `deviceId`
   * is set. A rep holding an unlisted Android can still quote it as Tier 2.
   */
  tier?: TradeTier;
  /** Free-text label of what they're trading, for the quote tape only. */
  label?: string;
}

export interface QuoteDevice {
  /** Stable key within the quote, so two of the same model stay distinct. */
  key: string;
  deviceId: string;
  /** Per-line plan when mixed myPlans; falls back to QuoteContext.planTier. */
  planTier?: PlanTier;
  trade?: TradeIn;
}

export interface QuoteContext {
  channel: Channel;
  planTier: PlanTier;
  /** Total lines on the account after this transaction. */
  lines: number;
  txnType: TxnType;
  portIn: boolean;
  newAccount: boolean;
  devices: QuoteDevice[];
  /** ISO date used to evaluate `effectiveFrom` / `effectiveThrough`. */
  asOf: string;
}

/**
 * A promo is always evaluated against one "buy device" in the basket, because
 * Verizon's offers attach to a purchase, not to an order. The full basket stays
 * visible so cross-device conditions ("with the purchase of any 5G iPhone")
 * can be checked.
 */
export interface EvalContext extends QuoteContext {
  device: QuoteDevice;
}

export interface PromoValue {
  amountOff: number;
  termMonths: number;
  kind: "bic" | "giftcard" | "rebate";
  /**
   * True when `amountOff` is a ceiling rather than the amount this customer
   * gets — Pay Off Your Phone pays their actual loan balance up to $800. The
   * tape renders these as "up to $X" and excludes them from firm totals.
   */
  isMaximum?: boolean;
}

export interface PromoRequires {
  txnTypes: TxnType[];
  planTiers: PlanTier[];
  /** Explicit buy-device allow-list. */
  deviceIds?: string[];
  /** Tag-based buy-device match. Satisfied if the device carries ANY listed tag. */
  deviceTags?: DeviceTag[];
  tradeRequired?: boolean;
  /** Best tier accepted. `1` means Tier 1 only; `2` accepts Tier 1 or Tier 2. */
  tradeTier?: TradeTier;
  /**
   * Key into TIER1_LISTS. Which trade-ins this offer calls Tier 1 — the lists
   * differ per offer, so this cannot live on the device.
   */
  tier1List?: string;
  portIn?: boolean;
  newAccountOnly?: boolean;
  /**
   * Cross-device condition: some other device in the basket must carry one of
   * these tags. Encodes "buy X, save on Y" without a second promo record.
   */
  basketDeviceTags?: DeviceTag[];
  /**
   * Conditions the engine cannot evaluate. Rendered as a checklist the rep ticks
   * off, so the app never implies it verified something it did not.
   */
  notes?: string[];
}

export interface Promo {
  id: string;
  /** Short and floor-readable, not the guide's title. */
  title: string;
  ost: string;
  indirectOst?: string;
  category: PromoCategory;
  channels: Channel[];
  endingSoon: boolean;
  /** ISO date. Future dates keep the promo in the file but out of results. */
  effectiveFrom?: string;
  /** ISO date. Past dates keep the promo in the file but out of results. */
  effectiveThrough?: string;
  /** Which page of which guide this came from, for the weekly reconcile. */
  source?: string;
  /** False when transcribed from a source too poor to trust. Surfaced in the UI. */
  verified: boolean;
  /**
   * Eligibility is encoded but the payout table was not legible. The promo still
   * shows up so the rep knows to check it, and the tape refuses to total it.
   * Strictly better than guessing a number a customer will hold us to.
   */
  valuesPending?: boolean;

  requires: PromoRequires;

  /**
   * Returns null when the promo does not pay anything in this context.
   *
   * `tradeTier` arrives resolved against *this* promo's Tier 1 list rather than
   * being read off the trade-in, because the same handset can be Tier 1 here
   * and Tier 2 on the next offer in the same basket.
   */
  value: (ctx: EvalContext, tradeTier: TradeTier | null) => PromoValue | null;

  /** Affirms a pair stacks. Suppresses tag/group conflicts, loses to conflictsWith. */
  stacksWith?: string[];
  /** Explicit deny-list. Beats everything. */
  conflictsWith?: string[];
  /**
   * Conflicts against a category rather than an id, so a promo added next week
   * that carries the tag is caught without anyone remembering to update this.
   */
  conflictsWithTags?: PromoTag[];
  /** At most one promo per group may attach to the same buy device. */
  exclusivityGroup?: string;
  /**
   * Account-level offers that pay once no matter how many qualifying handsets
   * are on the order. Without this a four-line family order would show four
   * Pay Off Your Phone rebates.
   */
  oncePerOrder?: boolean;
  tags?: PromoTag[];
}

export type BlockReason =
  | { kind: "channel"; need: Channel[]; got: Channel }
  | { kind: "not-yet-active"; from: string }
  | { kind: "expired"; through: string }
  | { kind: "txn-type"; need: TxnType[]; got: TxnType }
  | { kind: "plan-tier"; need: PlanTier[]; got: PlanTier }
  | { kind: "device"; detail: string }
  | { kind: "basket-device"; detail: string }
  | { kind: "trade-required" }
  | { kind: "trade-tier"; need: TradeTier; got: TradeTier }
  | { kind: "port-in" }
  | { kind: "new-account" }
  | { kind: "no-value" }
  | {
      kind: "conflict";
      withId: string;
      withTitle: string;
      via: "id" | "tag" | "group";
      detail: string;
    };

export interface EvaluatedPromo {
  promo: Promo;
  deviceKey: string;
  value: PromoValue;
}

export interface BlockedPromo {
  promo: Promo;
  deviceKey: string;
  reasons: BlockReason[];
}

export interface NearMiss {
  promo: Promo;
  deviceKey: string;
  reason: BlockReason;
  /** What the promo would pay if the one blocking condition were met. */
  valueIfUnblocked: number;
  /** Floor-readable instruction, e.g. "Move to Ultimate to add $270". */
  fix: string;
}

export interface DeviceResult {
  deviceKey: string;
  deviceId: string;
  eligible: EvaluatedPromo[];
  blocked: BlockedPromo[];
  /** Highest-value set of eligible promos that do not conflict with each other. */
  bestStack: EvaluatedPromo[];
  bestStackTotal: number;
}

export interface EngineResult {
  byDevice: DeviceResult[];
  /** Every eligible promo across devices, flattened for list rendering. */
  eligible: EvaluatedPromo[];
  blocked: BlockedPromo[];
  nearMisses: NearMiss[];
  /** Firm credits only — excludes anything capped or not yet transcribed. */
  total: number;
  /** Additional ceiling from "up to" offers, kept out of `total` on purpose. */
  upTo: number;
  /** Eligible promos whose payout tables are not encoded yet. */
  pending: EvaluatedPromo[];
}
