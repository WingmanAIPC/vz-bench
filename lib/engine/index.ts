import { PROMOS } from "@/data/promos";
import { evaluatePromo, planLabel, tradeTierFor } from "./evaluate";
import { bestStack, conflictBetweenItems } from "./stack";
import type {
  BlockReason,
  BlockedPromo,
  DeviceResult,
  EngineResult,
  EvalContext,
  EvaluatedPromo,
  NearMiss,
  PlanTier,
  Promo,
  PromoValue,
  QuoteContext,
  QuoteDevice,
  TradeTier,
} from "./types";

export * from "./types";
export { conflictBetweenItems } from "./stack";
export { describeReason, planLabel, txnLabel } from "./evaluate";

const PENDING_VALUE: PromoValue = { amountOff: 0, termMonths: 36, kind: "bic" };

/** Conditions a rep can actually change while the customer is standing there. */
const FIXABLE: BlockReason["kind"][] = [
  "plan-tier",
  "port-in",
  "trade-tier",
  "trade-required",
];

export function runEngine(
  ctx: QuoteContext,
  promos: Promo[] = PROMOS,
): EngineResult {
  const devices: QuoteDevice[] = ctx.devices.length
    ? ctx.devices
    : [{ key: "__none__", deviceId: "" }];

  const eligible: EvaluatedPromo[] = [];
  const blocked: BlockedPromo[] = [];

  for (const device of devices) {
    const evalCtx: EvalContext = {
      ...ctx,
      device,
      planTier: device.planTier ?? ctx.planTier,
    };
    for (const promo of promos) {
      const reasons = evaluatePromo(promo, evalCtx);
      if (reasons.length) {
        blocked.push({ promo, deviceKey: device.key, reasons });
        continue;
      }
      eligible.push({
        promo,
        deviceKey: device.key,
        value: promo.valuesPending
          ? PENDING_VALUE
          : (promo.value(evalCtx, tradeTierFor(promo, evalCtx)) as PromoValue),
      });
    }
  }

  const stack = bestStack(eligible, devices);
  const stackSet = new Set(stack);

  // Anything eligible but displaced by something better should say so. Silently
  // dropping it is how a rep ends up wondering where the watch offer went.
  for (const item of eligible) {
    if (stackSet.has(item)) continue;
    for (const winner of stack) {
      const conflict = conflictBetweenItems(item, winner, devices);
      if (!conflict) continue;
      blocked.push({
        promo: item.promo,
        deviceKey: item.deviceKey,
        reasons: [
          {
            kind: "conflict",
            withId: winner.promo.id,
            withTitle: winner.promo.title,
            via: conflict.via,
            detail: conflict.detail,
          },
        ],
      });
      break;
    }
  }

  const byDevice: DeviceResult[] = devices.map((device) => {
    const mine = stack.filter((item) => item.deviceKey === device.key);
    return {
      deviceKey: device.key,
      deviceId: device.deviceId,
      eligible: eligible.filter((item) => item.deviceKey === device.key),
      blocked: blocked.filter((item) => item.deviceKey === device.key),
      bestStack: mine,
      bestStackTotal: mine.reduce((sum, item) => sum + firm(item), 0),
    };
  });

  return {
    byDevice,
    eligible,
    blocked,
    nearMisses: findNearMisses(ctx, blocked, stack, devices),
    total: stack.reduce((sum, item) => sum + firm(item), 0),
    upTo: stack.reduce(
      (sum, item) => sum + (item.value.isMaximum ? item.value.amountOff : 0),
      0,
    ),
    pending: stack.filter((item) => item.promo.valuesPending),
  };
}

/** Credits we can put on a tape. Capped and un-transcribed offers are excluded. */
function firm(item: EvaluatedPromo): number {
  if (item.value.isMaximum) return 0;
  if (item.promo.valuesPending) return 0;
  return item.value.amountOff;
}

/**
 * A promo blocked by exactly one changeable condition is a sales prompt, not an
 * error. "$270 more if they move to Ultimate" is the most valuable thing this
 * engine can say, and a plain eligible/ineligible split cannot say it.
 */
function findNearMisses(
  ctx: QuoteContext,
  blocked: BlockedPromo[],
  stack: EvaluatedPromo[],
  devices: QuoteDevice[],
): NearMiss[] {
  const misses: NearMiss[] = [];
  const alreadyWon = new Set(stack.map((item) => item.promo.id));

  for (const entry of blocked) {
    if (entry.reasons.length !== 1) continue;
    const reason = entry.reasons[0];
    if (!FIXABLE.includes(reason.kind)) continue;
    if (alreadyWon.has(entry.promo.id)) continue;

    const device = devices.find((d) => d.key === entry.deviceKey);
    if (!device) continue;

    const relaxed = relax(ctx, device, reason, entry.promo);
    if (!relaxed) continue;
    if (evaluatePromo(entry.promo, relaxed).length) continue;

    const value = entry.promo.valuesPending
      ? PENDING_VALUE
      : entry.promo.value(relaxed, tradeTierFor(entry.promo, relaxed));
    if (!value) continue;
    if (!entry.promo.valuesPending && value.amountOff <= 0) continue;

    misses.push({
      promo: entry.promo,
      deviceKey: entry.deviceKey,
      reason,
      valueIfUnblocked: value.amountOff,
      fix: describeFix(reason, entry.promo, value.amountOff),
    });
  }

  const bestPerPromo = new Map<string, NearMiss>();
  for (const miss of misses) {
    const existing = bestPerPromo.get(miss.promo.id);
    if (!existing || miss.valueIfUnblocked > existing.valueIfUnblocked) {
      bestPerPromo.set(miss.promo.id, miss);
    }
  }

  return [...bestPerPromo.values()].sort(
    (a, b) => b.valueIfUnblocked - a.valueIfUnblocked,
  );
}

/**
 * Rebuilds the context with the blocking condition met, so a near-miss quotes a
 * real number rather than the promo's headline maximum.
 */
function relax(
  ctx: QuoteContext,
  device: QuoteDevice,
  reason: BlockReason,
  promo: Promo,
): EvalContext | null {
  const base: EvalContext = {
    ...ctx,
    device,
    planTier: device.planTier ?? ctx.planTier,
  };

  switch (reason.kind) {
    case "plan-tier": {
      let best: EvalContext | null = null;
      let bestAmount = -1;
      for (const tier of reason.need) {
        const candidate: EvalContext = { ...base, planTier: tier };
        if (evaluatePromo(promo, candidate).length) continue;
        const amount = promo.valuesPending
          ? 0
          : (promo.value(candidate, tradeTierFor(promo, candidate))?.amountOff ??
            -1);
        if (amount > bestAmount) {
          bestAmount = amount;
          best = candidate;
        }
      }
      return best;
    }
    case "port-in":
      return { ...base, portIn: true };
    case "trade-tier":
      return withTrade(base, reason.need);
    case "trade-required":
      return withTrade(base, promo.requires.tradeTier ?? 1);
    default:
      return null;
  }
}

/**
 * Forces a hypothetical tier. `deviceId` is dropped rather than kept, because
 * the question being answered is "what if they had a Tier 1 trade" — leaving
 * the real handset on would just re-resolve to the tier we are trying to escape.
 */
function withTrade(ctx: EvalContext, tier: TradeTier): EvalContext {
  const device: QuoteDevice = {
    ...ctx.device,
    trade: { label: ctx.device.trade?.label, tier },
  };
  return {
    ...ctx,
    device,
    devices: ctx.devices.map((d) => (d.key === device.key ? device : d)),
  };
}

function describeFix(
  reason: BlockReason,
  promo: Promo,
  amount: number,
): string {
  const worth = promo.valuesPending
    ? "unlocks this offer"
    : `adds $${formatAmount(amount)}`;

  switch (reason.kind) {
    case "plan-tier":
      return `Move to ${reason.need.map(planLabel).join(" or ")} — ${worth}`;
    case "port-in":
      return `Port their number in — ${worth}`;
    case "trade-tier":
      return `A Tier ${reason.need} trade instead — ${worth}`;
    case "trade-required":
      return `Add a trade-in — ${worth}`;
    default:
      return worth;
  }
}

function formatAmount(amount: number): string {
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
}

export type { PlanTier };
