import { getDevice } from "@/data/devices";
import { resolveTradeTier } from "@/data/tradeTiers";
import type { BlockReason, EvalContext, Promo, TradeTier } from "./types";

const PLAN_LABEL: Record<string, string> = {
  ultimate: "Ultimate",
  plus: "Plus",
  welcome: "Welcome",
  simplicity: "Simplicity",
};

const TXN_LABEL: Record<string, string> = {
  "new-account": "new account",
  aal: "add a line",
  upgrade: "upgrade",
  byod: "BYOD",
  "pre-to-post": "prepaid to postpaid",
};

export function planLabel(tier: string): string {
  return PLAN_LABEL[tier] ?? tier;
}

export function txnLabel(txn: string): string {
  return TXN_LABEL[txn] ?? txn;
}

/**
 * Checks every precondition and returns all the reasons a promo does not apply.
 * Returning the full list rather than short-circuiting is what makes near-miss
 * detection possible — "blocked by exactly one thing" is only knowable if you
 * counted them all.
 */
export function evaluatePromo(promo: Promo, ctx: EvalContext): BlockReason[] {
  const reasons: BlockReason[] = [];
  const req = promo.requires;

  if (!promo.channels.includes(ctx.channel)) {
    reasons.push({ kind: "channel", need: promo.channels, got: ctx.channel });
  }

  if (promo.effectiveFrom && ctx.asOf < promo.effectiveFrom) {
    reasons.push({ kind: "not-yet-active", from: promo.effectiveFrom });
  }

  if (promo.effectiveThrough && promo.effectiveThrough < ctx.asOf) {
    reasons.push({ kind: "expired", through: promo.effectiveThrough });
  }

  if (!req.txnTypes.includes(ctx.txnType)) {
    reasons.push({ kind: "txn-type", need: req.txnTypes, got: ctx.txnType });
  }

  if (!req.planTiers.includes(ctx.planTier)) {
    reasons.push({
      kind: "plan-tier",
      need: req.planTiers,
      got: ctx.planTier,
    });
  }

  const deviceReason = checkDevice(promo, ctx);
  if (deviceReason) reasons.push(deviceReason);

  const basketReason = checkBasket(promo, ctx);
  if (basketReason) reasons.push(basketReason);

  const trade = ctx.device.trade;
  if (req.tradeRequired && !trade) {
    reasons.push({ kind: "trade-required" });
  }
  if (req.tradeTier && trade) {
    const got = tradeTierFor(promo, ctx);
    if (got && got > req.tradeTier) {
      reasons.push({ kind: "trade-tier", need: req.tradeTier, got });
    }
  }

  if (req.portIn && !ctx.portIn) {
    reasons.push({ kind: "port-in" });
  }

  if (req.newAccountOnly && !ctx.newAccount) {
    reasons.push({ kind: "new-account" });
  }

  // Only ask the promo what it pays once it otherwise qualifies. A value
  // function is allowed to assume its own preconditions hold.
  if (
    reasons.length === 0 &&
    !promo.valuesPending &&
    !promo.value(ctx, tradeTierFor(promo, ctx))
  ) {
    reasons.push({ kind: "no-value" });
  }

  return reasons;
}

/**
 * The trade tier this offer would assign to what the customer is holding.
 * Null when there is no trade-in at all. Value functions use this rather than
 * reading `trade.tier`, so the same handset can pay two different amounts on
 * two different offers in the same basket.
 */
export function tradeTierFor(promo: Promo, ctx: EvalContext): TradeTier | null {
  const trade = ctx.device.trade;
  if (!trade) return null;
  if (trade.deviceId) {
    return resolveTradeTier(trade.deviceId, promo.requires.tier1List);
  }
  return trade.tier ?? 2;
}

function checkDevice(promo: Promo, ctx: EvalContext): BlockReason | null {
  const { deviceIds, deviceTags } = promo.requires;
  if (!deviceIds?.length && !deviceTags?.length) return null;

  const device = getDevice(ctx.device.deviceId);
  if (!device) {
    return { kind: "device", detail: `Unknown device ${ctx.device.deviceId}` };
  }

  if (deviceIds?.includes(device.id)) return null;
  if (deviceTags?.some((t) => device.tags.includes(t))) return null;

  return {
    kind: "device",
    detail: `${device.name} is not on this offer's device list`,
  };
}

function checkBasket(promo: Promo, ctx: EvalContext): BlockReason | null {
  const tags = promo.requires.basketDeviceTags;
  if (!tags?.length) return null;

  // Must be a *different* device — an iPad cannot be its own qualifying iPhone.
  const found = ctx.devices.some((qd) => {
    if (qd.key === ctx.device.key) return false;
    const d = getDevice(qd.deviceId);
    return d ? tags.some((t) => d.tags.includes(t)) : false;
  });
  if (found) return null;

  const need = tags.includes("iphone-5g")
    ? "a 5G iPhone"
    : tags.includes("iphone")
      ? "an iPhone"
      : tags.join(" or ");
  return {
    kind: "basket-device",
    detail: `Requires ${need} on the same order`,
  };
}

export function describeReason(reason: BlockReason): string {
  switch (reason.kind) {
    case "channel":
      return `Not available in ${reason.got === "coreblue" ? "CoreBlue" : "Omni"}`;
    case "not-yet-active":
      return `Starts ${reason.from}`;
    case "expired":
      return `Ended ${reason.through}`;
    case "txn-type":
      return `Needs ${reason.need.map(txnLabel).join(" or ")} — this is an ${txnLabel(reason.got)}`;
    case "plan-tier":
      return `${reason.need.map(planLabel).join(" or ")} only — they're on ${planLabel(reason.got)}`;
    case "device":
      return reason.detail;
    case "basket-device":
      return reason.detail;
    case "trade-required":
      return "Requires a trade-in";
    case "trade-tier":
      return `Needs a Tier ${reason.need} trade — theirs is Tier ${reason.got}`;
    case "port-in":
      return "Requires a port-in from another carrier";
    case "new-account":
      return "New accounts only";
    case "no-value":
      return "No discount for this combination";
    case "conflict":
      return `Given up for ${reason.withTitle} — ${reason.detail}`;
  }
}
