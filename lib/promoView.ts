import { DEVICES, getDevice } from "@/data/devices";
import { PROMOS } from "@/data/promos";
import { planLabel, txnLabel } from "@/lib/engine/evaluate";
import { MYPLAN_TIERS } from "@/lib/engine/types";
import type { Channel, Promo, PromoCategory } from "@/lib/engine/types";

/**
 * Grouping follows the four buckets reps actually sort offers into on the
 * floor, plus rebates for the account-level gift cards that are not device
 * discounts. "Ending soon" used to be a group of its own; it is a badge and a
 * filter now, because an offer that is both a trade and ending this week should
 * appear under trades rather than vanish from them.
 */
export type PromoGroup = PromoCategory;

export const GROUP_LABELS: Record<PromoGroup, string> = {
  trade: "Trade-in offers",
  "new-line": "New line required",
  "connected-device": "Connected devices",
  standalone: "Standalone offers",
  rebate: "Rebates & gift cards",
};

export const GROUP_ORDER: PromoGroup[] = [
  "trade",
  "new-line",
  "connected-device",
  "standalone",
  "rebate",
];

/**
 * Promos hold `value` closures, which cannot cross the server/client boundary.
 * This flattens one into something renderable.
 */
export interface PromoView {
  id: string;
  title: string;
  ost: string;
  indirectOst?: string;
  channels: Channel[];
  group: PromoGroup;
  endingSoon: boolean;
  effectiveFrom?: string;
  effectiveThrough?: string;
  expired: boolean;
  notYetActive: boolean;
  verified: boolean;
  valuesPending: boolean;
  source?: string;
  conditions: string[];
  notes: string[];
  deviceNames: string[];
  /** Lowercased haystack for the search box. */
  search: string;
}

export function toPromoView(promo: Promo, asOf: string): PromoView {
  const deviceNames = eligibleDeviceNames(promo);

  const expired = Boolean(
    promo.effectiveThrough && promo.effectiveThrough < asOf,
  );
  const notYetActive = Boolean(
    promo.effectiveFrom && asOf < promo.effectiveFrom,
  );

  const view: PromoView = {
    id: promo.id,
    title: promo.title,
    ost: promo.ost,
    indirectOst: promo.indirectOst,
    channels: promo.channels,
    group: promo.category,
    endingSoon: promo.endingSoon,
    effectiveFrom: promo.effectiveFrom,
    effectiveThrough: promo.effectiveThrough,
    expired,
    notYetActive,
    verified: promo.verified,
    valuesPending: Boolean(promo.valuesPending),
    source: promo.source,
    conditions: conditionsFor(promo),
    notes: promo.requires.notes ?? [],
    deviceNames,
    search: "",
  };

  view.search = [
    promo.title,
    promo.ost,
    promo.indirectOst ?? "",
    ...deviceNames,
    ...view.conditions,
  ]
    .join(" ")
    .toLowerCase();

  return view;
}

/**
 * Half the offers name their devices explicitly and half match on a tag. The
 * rep needs the same answer either way — "which phones does this cover" is the
 * question the card exists to answer.
 */
function eligibleDeviceNames(promo: Promo): string[] {
  const req = promo.requires;

  if (req.deviceIds?.length) {
    return req.deviceIds
      .map((id) => getDevice(id)?.name)
      .filter((name): name is string => Boolean(name));
  }

  if (req.deviceTags?.length) {
    const tags = new Set(req.deviceTags);
    return DEVICES.filter((d) => d.tags.some((t) => tags.has(t))).map(
      (d) => d.name,
    );
  }

  return [];
}

function conditionsFor(promo: Promo): string[] {
  const req = promo.requires;
  const out: string[] = [];

  out.push(`Transactions: ${req.txnTypes.map(txnLabel).join(", ")}`);
  out.push(planCondition(promo));

  if (req.portIn) out.push("Port-in required");
  if (req.newAccountOnly) out.push("New accounts only");
  if (req.tradeRequired) {
    out.push(
      req.tradeTier === 1
        ? "Tier 1 trade-in required"
        : "Trade-in required (Tier 1 or 2)",
    );
  }
  if (req.basketDeviceTags?.length) {
    out.push(
      req.basketDeviceTags.includes("iphone-5g")
        ? "Must be bought with a 5G iPhone"
        : "Must be bought with an iPhone",
    );
  }

  return out;
}

/** "Any plan" has to mean the three myPlan tiers, since Simplicity is separate. */
function planCondition(promo: Promo): string {
  const tiers = new Set(promo.requires.planTiers);
  const allMyPlan = MYPLAN_TIERS.every((t) => tiers.has(t));

  if (allMyPlan) {
    return tiers.has("simplicity") ? "Any plan, including Simplicity" : "Any myPlan tier";
  }
  return `${promo.requires.planTiers.map(planLabel).join(" or ")} only`;
}

export function allPromoViews(asOf: string): PromoView[] {
  return PROMOS.map((promo) => toPromoView(promo, asOf));
}
