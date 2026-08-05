import { DEVICES, getDevice } from "@/data/devices";
import {
  TIER1_LISTS,
  TIER1_LIST_LABELS,
  TRADE_DEVICES,
  getTradeDevice,
  type TradeDevice,
} from "@/data/tradeTiers";
import {
  evaluatePromo,
  planLabel,
  tradeTierFor,
  txnLabel,
} from "@/lib/engine/evaluate";
import type {
  Brand,
  Channel,
  EvalContext,
  PlanTier,
  Promo,
  PromoValue,
  QuoteDevice,
  TradeTier,
  TxnType,
} from "@/lib/engine/types";
import { isPlaceholderDevice } from "@/lib/quote/state";

export interface PlanCreditCell {
  value: PromoValue;
  monthly: number | null;
}

export interface PlanCreditRow {
  plan: PlanTier;
  tier1: PlanCreditCell | null;
  tier2: PlanCreditCell | null;
  noTrade: PlanCreditCell | null;
}

export interface QualifyingPhone {
  id: string;
  name: string;
  brand: Brand;
  retail?: number;
}

export interface TradeTierGroup {
  brand: Brand;
  devices: TradeDevice[];
}

export interface TradeTierChart {
  tier1Groups: TradeTierGroup[];
  tier2Groups: TradeTierGroup[];
  listLabel: string | null;
}

const BRAND_ORDER: Brand[] = [
  "apple",
  "samsung",
  "google",
  "motorola",
  "microsoft",
  "orbic",
  "other",
];

function cellFrom(value: PromoValue | null): PlanCreditCell | null {
  if (!value) return null;
  return {
    value,
    monthly:
      value.termMonths > 0 ? value.amountOff / value.termMonths : null,
  };
}

export function qualifyChips(promo: Promo): string[] {
  const req = promo.requires;
  const chips: string[] = [];

  const txns = req.txnTypes.map(txnLabel);
  if (txns.length) chips.push(txns.join(" · "));

  const plans = req.planTiers.map(planLabel);
  if (plans.length) chips.push(plans.join(" / "));

  if (req.newAccountOnly) chips.push("New accounts only");
  if (req.portIn) chips.push("Port-in");
  if (req.tradeRequired) {
    chips.push(req.tradeTier === 1 ? "Tier 1 trade" : "Trade required");
  } else if (promo.tags?.includes("no-trade")) {
    chips.push("No trade");
  }

  const basket = req.basketDeviceTags;
  if (basket?.length) {
    if (basket.includes("iphone-5g")) chips.push("With 5G iPhone");
    else if (basket.includes("iphone")) chips.push("With iPhone");
    else if (basket.includes("galaxy")) chips.push("With Galaxy phone");
    else chips.push("Basket phone required");
  }

  return chips;
}

export function showsTradeColumns(promo: Promo): boolean {
  return (
    promo.requires.tradeRequired === true ||
    promo.category === "trade" ||
    (promo.tags ?? []).includes("trade")
  );
}

export function planCredits(
  promo: Promo,
  buyDeviceId: string,
  asOf: string = new Date().toISOString().slice(0, 10),
): PlanCreditRow[] {
  const req = promo.requires;
  const channel: Channel = promo.channels.includes("omni")
    ? "omni"
    : (promo.channels[0] ?? "omni");
  const txn = preferredTxn(promo);
  const portIn = true;
  const needsTrade = showsTradeColumns(promo);
  const basketId = basketCompanionId(promo);
  const planOrder: PlanTier[] = ["ultimate", "plus", "welcome", "simplicity"];
  const plans = planOrder.filter((p) => req.planTiers.includes(p));

  return plans
    .map((plan): PlanCreditRow | null => {
      if (needsTrade) {
        const row: PlanCreditRow = {
          plan,
          tier1: cellFrom(
            probeValue(
              promo,
              channel,
              txn,
              portIn,
              plan,
              buyDeviceId,
              1,
              basketId,
              asOf,
            ),
          ),
          tier2: cellFrom(
            probeValue(
              promo,
              channel,
              txn,
              portIn,
              plan,
              buyDeviceId,
              2,
              basketId,
              asOf,
            ),
          ),
          noTrade: null,
        };
        return row.tier1 || row.tier2 ? row : null;
      }

      const row: PlanCreditRow = {
        plan,
        tier1: null,
        tier2: null,
        noTrade: cellFrom(
          probeValue(
            promo,
            channel,
            txn,
            portIn,
            plan,
            buyDeviceId,
            null,
            basketId,
            asOf,
          ),
        ),
      };
      return row.noTrade ? row : null;
    })
    .filter((row): row is PlanCreditRow => row !== null);
}

export function qualifyingBuyPhones(promo: Promo): QualifyingPhone[] {
  const req = promo.requires;
  let devices = DEVICES;

  if (req.deviceIds?.length) {
    devices = req.deviceIds
      .map((id) => getDevice(id))
      .filter((d): d is NonNullable<typeof d> => Boolean(d));
  } else if (req.deviceTags?.length) {
    const tagSet = new Set(req.deviceTags);
    devices = DEVICES.filter(
      (device) =>
        !isPlaceholderDevice(device.id) &&
        device.tags.some((t) => tagSet.has(t)),
    );
  } else {
    return [];
  }

  return devices
    .map((d) => ({
      id: d.id,
      name: d.name,
      brand: d.brand,
      retail: d.retail,
    }))
    .sort((lhs, rhs) => {
      const li = BRAND_ORDER.indexOf(lhs.brand);
      const ri = BRAND_ORDER.indexOf(rhs.brand);
      if (li !== ri) return (li === -1 ? 99 : li) - (ri === -1 ? 99 : ri);
      return lhs.name.localeCompare(rhs.name, undefined, { sensitivity: "base" });
    });
}

export function phonesByBrand(
  phones: QualifyingPhone[],
): Array<[Brand, QualifyingPhone[]]> {
  const grouped = new Map<Brand, QualifyingPhone[]>();
  for (const phone of phones) {
    const list = grouped.get(phone.brand) ?? [];
    list.push(phone);
    grouped.set(phone.brand, list);
  }
  return BRAND_ORDER.flatMap((brand) => {
    const list = grouped.get(brand);
    return list?.length ? ([[brand, list]] as Array<[Brand, QualifyingPhone[]]>) : [];
  });
}

export function tradeTierChart(promo: Promo): TradeTierChart | null {
  if (!showsTradeColumns(promo)) return null;
  const listKey = promo.requires.tier1List;
  if (!listKey) return null;
  const tier1Ids = TIER1_LISTS[listKey];
  if (!tier1Ids) return null;

  const tier1Set = new Set(tier1Ids);
  const tier1Devices: TradeDevice[] = [];
  const tier2Devices: TradeDevice[] = [];

  for (const device of TRADE_DEVICES) {
    if (tier1Set.has(device.id)) tier1Devices.push(device);
    else tier2Devices.push(device);
  }

  for (const id of tier1Ids) {
    if (!getTradeDevice(id)) {
      tier1Devices.push({
        id,
        name: prettyId(id),
        brand: inferBrand(id),
      });
    }
  }

  return {
    tier1Groups: groupTradeDevices(tier1Devices),
    tier2Groups: groupTradeDevices(tier2Devices),
    listLabel: TIER1_LIST_LABELS[listKey] ?? null,
  };
}

export function tradeRequiredNote(promo: Promo): string | null {
  if (!showsTradeColumns(promo) || promo.requires.tier1List) return null;
  if (promo.requires.tradeTier === 1) {
    return "Any qualifying trade · Tier 1 required";
  }
  if (promo.requires.tradeRequired) {
    return "Any qualifying trade · Tier 1 or Tier 2";
  }
  return "Trade-in may change the credit amount";
}

export function kindLabel(kind: PromoValue["kind"]): string {
  switch (kind) {
    case "bic":
      return "Bill incentive credit";
    case "giftcard":
      return "Gift card";
    case "rebate":
      return "Rebate";
  }
}

export function brandLabel(brand: Brand): string {
  switch (brand) {
    case "apple":
      return "Apple";
    case "samsung":
      return "Samsung";
    case "google":
      return "Google";
    case "motorola":
      return "Motorola";
    case "microsoft":
      return "Microsoft";
    case "orbic":
      return "Orbic";
    case "other":
      return "Other";
  }
}

export function defaultExpandedBrandKeys(): Set<string> {
  return new Set(
    (["Tier 1", "Tier 2"] as const).flatMap((tier) =>
      (["apple", "samsung", "google"] as Brand[]).map(
        (brand) => `${tier}-${brand}`,
      ),
    ),
  );
}

function preferredTxn(promo: Promo): TxnType {
  const order: TxnType[] = [
    "new-account",
    "aal",
    "upgrade",
    "pre-to-post",
    "byod",
  ];
  for (const txn of order) {
    if (promo.requires.txnTypes.includes(txn)) return txn;
  }
  return promo.requires.txnTypes[0] ?? "new-account";
}

function basketCompanionId(promo: Promo): string | null {
  const tags = promo.requires.basketDeviceTags;
  if (!tags?.length) return null;
  const tagSet = new Set(tags);
  return (
    DEVICES.find(
      (device) =>
        device.kind === "phone" &&
        !isPlaceholderDevice(device.id) &&
        device.tags.some((t) => tagSet.has(t)),
    )?.id ?? null
  );
}

function probeValue(
  promo: Promo,
  channel: Channel,
  txn: TxnType,
  portIn: boolean,
  plan: PlanTier,
  deviceId: string,
  trade: TradeTier | null,
  basketId: string | null,
  asOf: string,
): PromoValue | null {
  const quoteDevice: QuoteDevice = {
    key: `detail:${promo.id}`,
    deviceId,
    planTier: plan === "simplicity" ? undefined : plan,
    ...(trade != null ? { trade: { tier: trade } } : {}),
  };
  const devices: QuoteDevice[] = [quoteDevice];
  if (basketId) {
    devices.unshift({
      key: `detail-basket:${promo.id}`,
      deviceId: basketId,
      planTier: plan === "simplicity" ? undefined : plan,
    });
  }

  const evalCtx: EvalContext = {
    channel,
    planTier: plan,
    lines: Math.max(
      1,
      devices.filter((d) => getDevice(d.deviceId)?.kind === "phone").length,
    ),
    txnType: txn,
    portIn,
    newAccount: txn === "new-account",
    devices,
    asOf,
    device: quoteDevice,
  };

  const reasons = evaluatePromo(promo, evalCtx);
  // Soften trade-tier mismatches when probing the other tier for the chart.
  const blocking = reasons.filter((r) => r.kind !== "trade-tier");
  if (blocking.length) return null;

  if (promo.valuesPending) {
    return { amountOff: 0, termMonths: 36, kind: "bic" };
  }

  const resolved = trade ?? tradeTierFor(promo, evalCtx);
  return promo.value(evalCtx, resolved) ?? null;
}

function groupTradeDevices(devices: TradeDevice[]): TradeTierGroup[] {
  const grouped = new Map<Brand, TradeDevice[]>();
  for (const device of devices) {
    const list = grouped.get(device.brand) ?? [];
    list.push(device);
    grouped.set(device.brand, list);
  }
  return BRAND_ORDER.flatMap((brand) => {
    const list = grouped.get(brand);
    if (!list?.length) return [];
    list.sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );
    return [{ brand, devices: list }];
  });
}

function inferBrand(id: string): Brand {
  if (id.startsWith("iphone")) return "apple";
  if (id.startsWith("galaxy") || id.startsWith("watch")) return "samsung";
  if (id.startsWith("pixel")) return "google";
  if (id.startsWith("moto") || id.startsWith("razr")) return "motorola";
  if (id.startsWith("surface")) return "microsoft";
  if (id.startsWith("orbic")) return "orbic";
  return "other";
}

function prettyId(id: string): string {
  return id
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
