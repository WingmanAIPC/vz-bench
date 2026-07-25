import { getDevice } from "@/data/devices";
import { PROMOS } from "@/data/promos";
import { planLabel, txnLabel } from "@/lib/engine/evaluate";
import type { Channel, Promo } from "@/lib/engine/types";

export type PromoGroup = "ending-soon" | "device" | "plan" | "rebate";

export const GROUP_LABELS: Record<PromoGroup, string> = {
  "ending-soon": "Ending soon",
  device: "Device offers",
  plan: "Plan offers",
  rebate: "Rebates & gift cards",
};

export const GROUP_ORDER: PromoGroup[] = [
  "ending-soon",
  "device",
  "plan",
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
  effectiveThrough?: string;
  expired: boolean;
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
  const deviceNames = (promo.requires.deviceIds ?? [])
    .map((id) => getDevice(id)?.name)
    .filter((name): name is string => Boolean(name));

  const expired = Boolean(
    promo.effectiveThrough && promo.effectiveThrough < asOf,
  );

  const view: PromoView = {
    id: promo.id,
    title: promo.title,
    ost: promo.ost,
    indirectOst: promo.indirectOst,
    channels: promo.channels,
    group: groupFor(promo, expired),
    endingSoon: promo.endingSoon,
    effectiveThrough: promo.effectiveThrough,
    expired,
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

function groupFor(promo: Promo, expired: boolean): PromoGroup {
  if (promo.endingSoon && !expired) return "ending-soon";
  if (promo.tags?.some((t) => t === "rebate" || t === "giftcard")) return "rebate";
  if (promo.exclusivityGroup) return "device";
  return "plan";
}

function conditionsFor(promo: Promo): string[] {
  const req = promo.requires;
  const out: string[] = [];

  out.push(`Transactions: ${req.txnTypes.map(txnLabel).join(", ")}`);

  out.push(
    req.planTiers.length === 3
      ? "Any plan"
      : `${req.planTiers.map(planLabel).join(" or ")} only`,
  );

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

export function allPromoViews(asOf: string): PromoView[] {
  return PROMOS.map((promo) => toPromoView(promo, asOf));
}
