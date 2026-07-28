import type { MyPlanTier } from "@/config/pricing";
import { highestMyPlan, syncLinePlans } from "@/config/pricing";
import type {
  NearMiss,
  PlanTier,
  TradeTier,
} from "@/lib/engine/types";
import type { QuoteDeviceState, QuoteState } from "./state";
import { deviceRole } from "./state";

/** Stable key for an applied promo on a specific device. */
export function promoApplyKey(deviceKey: string, promoId: string): string {
  return `${deviceKey}::${promoId}`;
}

export function notesComplete(
  promoId: string,
  noteCount: number,
  checkedNotes: string[],
): boolean {
  if (noteCount === 0) return true;
  for (let i = 0; i < noteCount; i += 1) {
    if (!checkedNotes.includes(`${promoId}::${i}`)) return false;
  }
  return true;
}

export function isPromoApplied(
  appliedPromos: string[],
  deviceKey: string,
  promoId: string,
): boolean {
  return appliedPromos.includes(promoApplyKey(deviceKey, promoId));
}

/** Firm credit total for promos the rep has applied. */
export function appliedFirmTotal(
  items: { deviceKey: string; promo: { id: string; valuesPending?: boolean }; value: { amountOff: number; isMaximum?: boolean } }[],
  appliedPromos: string[],
): number {
  return items.reduce((sum, item) => {
    if (!isPromoApplied(appliedPromos, item.deviceKey, item.promo.id)) return sum;
    if (item.promo.valuesPending || item.value.isMaximum) return sum;
    return sum + item.value.amountOff;
  }, 0);
}

/** Lowest myPlan that still satisfies the near-miss need list. */
export function pickMinimalPlan(need: PlanTier[]): PlanTier {
  const order: PlanTier[] = ["welcome", "plus", "ultimate", "simplicity"];
  for (const tier of order) {
    if (need.includes(tier)) return tier;
  }
  return need[0] ?? "welcome";
}

/**
 * Applies only the blocking condition for a near-miss — never upgrades every
 * line to the target plan, never changes unrelated devices.
 */
export function applyNearMissFix(
  state: QuoteState,
  miss: NearMiss,
): QuoteState {
  const reason = miss.reason;
  let next: QuoteState = { ...state };

  switch (reason.kind) {
    case "port-in":
      next = { ...next, portIn: true };
      break;

    case "plan-tier": {
      const tier = pickMinimalPlan(reason.need);
      next = assignDevicePlan(next, miss.deviceKey, tier);
      break;
    }

    case "trade-required": {
      const tier: TradeTier = miss.promo.requires.tradeTier ?? 1;
      next = ensureTradeOnDevice(next, miss.deviceKey, tier);
      break;
    }

    case "trade-tier": {
      next = ensureTradeOnDevice(next, miss.deviceKey, reason.need);
      break;
    }

    default:
      break;
  }

  const key = promoApplyKey(miss.deviceKey, miss.promo.id);
  if (!next.appliedPromos.includes(key)) {
    next = { ...next, appliedPromos: [...next.appliedPromos, key] };
  }

  return next;
}

function assignDevicePlan(
  state: QuoteState,
  deviceKey: string,
  tier: PlanTier,
): QuoteState {
  const device = state.devices.find((d) => d.key === deviceKey);
  if (!device) return state;

  if (tier === "simplicity") {
    return {
      ...state,
      planFamily: "simplicity",
      linePlans: [],
      planTier: "simplicity",
      devices: state.devices.map((d) =>
        d.key === deviceKey ? { ...d, planTier: "simplicity" } : d,
      ),
    };
  }

  // Leaving Simplicity for one line: other lines stay Welcome, not the target.
  let linePlans =
    state.planFamily === "simplicity" || state.linePlans.length === 0
      ? Array.from({ length: state.lines }, () => "welcome" as MyPlanTier)
      : syncLinePlans(state.lines, state.linePlans, "welcome");

  const idx =
    device.lineIndex ??
    state.devices.filter((d) => deviceRole(d) === "line").findIndex((d) => d.key === deviceKey);

  if (idx >= 0 && idx < linePlans.length) {
    linePlans = linePlans.map((t, i) => (i === idx ? (tier as MyPlanTier) : t));
  }

  return {
    ...state,
    planFamily: "myplan",
    linePlans,
    planTier: highestMyPlan(linePlans),
    devices: state.devices.map((d) =>
      d.key === deviceKey ? { ...d, planTier: tier } : d,
    ),
  };
}

function ensureTradeOnDevice(
  state: QuoteState,
  deviceKey: string,
  tier: TradeTier,
): QuoteState {
  return {
    ...state,
    devices: state.devices.map((d) => {
      if (d.key !== deviceKey) return d;

      const patch: Partial<QuoteDeviceState> = {
        intent: "upgrade",
        deviceMode: "finance",
        protect: d.protect ?? true,
        tradeTier: tier,
      };

      // Prefer their current phone as the trade when we know it.
      if (d.currentDeviceId && !d.tradeDeviceId) {
        patch.tradeDeviceId = d.currentDeviceId;
        patch.tradeTier = undefined;
      } else if (!d.tradeDeviceId) {
        patch.tradeDeviceId = undefined;
        patch.tradeTier = tier;
      }

      return { ...d, ...patch };
    }),
  };
}
