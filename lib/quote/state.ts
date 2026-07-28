import {
  type MyPlanTier,
  type SimplicityFinancingTerm,
  type TabletPlanTier,
  highestMyPlan,
  syncLinePlans,
} from "@/config/pricing";
import type { ProtectionLevel } from "@/config/protection";
import { getDevice } from "@/data/devices";
import type {
  Channel,
  NearMiss,
  PlanTier,
  QuoteContext,
  TradeTier,
  TxnType,
} from "@/lib/engine/types";
import { applyNearMissFix, promoApplyKey } from "./promoApply";

export type DeviceMode = "keep-current" | "finance" | "outright";
export type PlanFamily = "myplan" | "simplicity";
export type DeviceIntent = "byod" | "keep" | "upgrade";
export type DeviceRole = "line" | "connected";

export interface QuoteDeviceState {
  key: string;
  deviceId: string;
  /** Keep their current phone, finance a new one, or pay outright at Best Buy. */
  deviceMode: DeviceMode;
  /** Smartphone line vs tablet/watch/hotspot add-on. */
  role?: DeviceRole;
  /** 0-based smartphone line index when role is line. */
  lineIndex?: number;
  /** What they walked in with — trade catalogue id when known. */
  currentDeviceId?: string;
  /** Free-text current phone when not in any catalogue. */
  currentPhoneLabel?: string;
  /** BYOD / keep as-is / buy or upgrade to a new handset. */
  intent?: DeviceIntent;
  /** Per-line myPlan tier for promo eligibility (ignored on Simplicity). */
  planTier?: PlanTier;
  /**
   * Simplicity Best Buy financing term for this handset. Falls back to
   * account-level simplicityFinancingMonths when unset.
   */
  financingMonths?: SimplicityFinancingTerm;
  /** What they're trading, from the trade catalogue. Resolves tier per offer. */
  tradeDeviceId?: string;
  /** Fallback for a phone not in the catalogue. Ignored when tradeDeviceId is set. */
  tradeTier?: TradeTier;
  tradeLabel?: string;
  /** Full retail, prefilled from the catalogue and editable by the rep. */
  retail?: number;
  /** Whether this device is getting a Best Buy protection plan. */
  protect?: boolean;
}

export interface QuoteState {
  channel: Channel;
  txnType: TxnType;
  lines: number;
  portIn: boolean;
  currentCarrier: string;
  currentBill?: number;
  /** myPlan mix vs flat Simplicity — drives Plan step UI. */
  planFamily: PlanFamily;
  /**
   * Per-smartphone-line myPlan assignment. Length matches `lines` when
   * planFamily is myplan; empty when Simplicity.
   */
  linePlans: MyPlanTier[];
  /**
   * Derived account plan for connected seats / legacy callers: Simplicity, or
   * the highest myPlan present on the account.
   */
  planTier: PlanTier;
  /**
   * Tablet service tier for every tablet in the basket. Watches always use
   * Number Share — there is no picker for them.
   */
  tabletPlanTier: TabletPlanTier;
  devices: QuoteDeviceState[];
  perks: string[];
  /** Basic or Complete — AppleCare+ Theft & Loss, or Geek Squad Complete. */
  protectionLevel: ProtectionLevel;
  /** Buying My Best Buy Total instead of per-device plans. */
  membership: "none" | "plus" | "total";
  /** Simplicity-only discounts, by id. */
  simplicityDiscounts: string[];
  /** Rep confirmed the customer uploaded their previous carrier bill. */
  simplicityBillUploaded: boolean;
  /**
   * Default Best Buy financing term for new Simplicity handsets. Each device
   * can override via QuoteDeviceState.financingMonths.
   */
  simplicityFinancingMonths: SimplicityFinancingTerm;
  /** Home internet tier id, or none. */
  homeInternet: string;
  /** "promoId::index" for each hand-checked condition. */
  checkedNotes: string[];
  /**
   * Promos the rep has applied to the quote total.
   * Keys are `${deviceKey}::${promoId}` via promoApplyKey().
   */
  appliedPromos: string[];
}

export const CUSTOMER_PHONE_ID = "customer-phone";

export const INITIAL_STATE: QuoteState = {
  channel: "omni",
  txnType: "new-account",
  lines: 1,
  portIn: true,
  currentCarrier: "",
  planFamily: "myplan",
  linePlans: ["ultimate"],
  planTier: "ultimate",
  tabletPlanTier: "unlimited",
  devices: [],
  perks: [],
  protectionLevel: "complete",
  membership: "none",
  simplicityDiscounts: [],
  simplicityBillUploaded: false,
  simplicityFinancingMonths: 36,
  homeInternet: "",
  checkedNotes: [],
  appliedPromos: [],
};

export type QuoteAction =
  | { type: "set"; patch: Partial<QuoteState> }
  | { type: "addDevice"; deviceId: string; role?: DeviceRole }
  | { type: "removeDevice"; key: string }
  | { type: "patchDevice"; key: string; patch: Partial<QuoteDeviceState> }
  | { type: "ensurePhoneLines" }
  | { type: "togglePerk"; id: string }
  | { type: "toggleSimplicityDiscount"; id: string }
  | { type: "toggleNote"; id: string }
  | { type: "toggleAppliedPromo"; deviceKey: string; promoId: string }
  | { type: "applyNearMiss"; miss: NearMiss }
  | { type: "reset" };

export function deviceRole(device: QuoteDeviceState): DeviceRole {
  if (device.role) return device.role;
  const kind = getDevice(device.deviceId)?.kind;
  if (kind === "tablet" || kind === "watch" || kind === "hotspot") {
    return "connected";
  }
  return "line";
}

/** Effective financing term for a financed handset. */
export function deviceFinancingMonths(
  device: QuoteDeviceState,
  state: Pick<QuoteState, "planFamily" | "planTier" | "simplicityFinancingMonths">,
): number {
  const isSimplicity =
    state.planFamily === "simplicity" || state.planTier === "simplicity";
  if (!isSimplicity) return 36;
  return device.financingMonths ?? state.simplicityFinancingMonths;
}

export function normalizePlanFields(
  state: QuoteState,
  patch: Partial<QuoteState> = {},
): Pick<QuoteState, "planFamily" | "linePlans" | "planTier" | "lines"> {
  const lines = patch.lines ?? state.lines;
  let planFamily = patch.planFamily ?? state.planFamily;
  let linePlans = patch.linePlans ?? state.linePlans;
  let planTier = patch.planTier ?? state.planTier;

  // Legacy drafts / callers that only set planTier.
  if (patch.planTier !== undefined && patch.planFamily === undefined) {
    planFamily = patch.planTier === "simplicity" ? "simplicity" : "myplan";
  }
  if (
    patch.planFamily === undefined &&
    patch.linePlans === undefined &&
    patch.planTier === undefined &&
    patch.lines === undefined
  ) {
    return { planFamily, linePlans, planTier, lines };
  }

  // Explicit Simplicity family (or legacy planTier-only switch) wins.
  // Do NOT trap on a leftover planTier === "simplicity" when the rep is
  // switching back to myPlans — that made the myPlans toggle a no-op.
  if (planFamily === "simplicity") {
    return {
      planFamily: "simplicity",
      linePlans: [],
      planTier: "simplicity",
      lines,
    };
  }

  // Leaving Simplicity: drop the simplicity planTier so fill/highest work.
  if (planTier === "simplicity") {
    planTier = "ultimate";
  }

  const fill: MyPlanTier =
    planTier === "plus" || planTier === "welcome" || planTier === "ultimate"
      ? planTier
      : linePlans[linePlans.length - 1] ?? "welcome";

  if (patch.planFamily === "myplan" && linePlans.length === 0) {
    linePlans = Array.from({ length: lines }, () => fill);
  }

  linePlans = syncLinePlans(lines, linePlans, fill);
  planTier = highestMyPlan(linePlans);

  return { planFamily: "myplan", linePlans, planTier, lines };
}

/** Keep smartphone line cards in sync with Who-step line count. */
export function syncPhoneLineDevices(state: QuoteState): QuoteDeviceState[] {
  const connected = state.devices.filter((d) => deviceRole(d) === "connected");
  const lines = state.devices
    .filter((d) => deviceRole(d) === "line")
    .sort((a, b) => (a.lineIndex ?? 0) - (b.lineIndex ?? 0));

  const next: QuoteDeviceState[] = [];
  for (let i = 0; i < state.lines; i += 1) {
    const existing = lines[i];
    const planTier: PlanTier =
      state.planFamily === "simplicity"
        ? "simplicity"
        : (state.linePlans[i] ?? "welcome");

    if (existing) {
      next.push({
        ...existing,
        role: "line",
        lineIndex: i,
        planTier,
      });
    } else {
      next.push({
        key: `line-${i}-${Date.now().toString(36)}-${i}`,
        deviceId: CUSTOMER_PHONE_ID,
        deviceMode: "keep-current",
        role: "line",
        lineIndex: i,
        planTier,
        protect: false,
      });
    }
  }

  return [...next, ...connected];
}

function syncDevicePlansFromLinePlans(
  devices: QuoteDeviceState[],
  state: Pick<QuoteState, "planFamily" | "linePlans">,
): QuoteDeviceState[] {
  return devices.map((d) => {
    if (deviceRole(d) !== "line") return d;
    const idx = d.lineIndex ?? 0;
    const planTier: PlanTier =
      state.planFamily === "simplicity"
        ? "simplicity"
        : (state.linePlans[idx] ?? d.planTier ?? "welcome");
    return { ...d, planTier };
  });
}

export function quoteReducer(state: QuoteState, action: QuoteAction): QuoteState {
  switch (action.type) {
    case "set": {
      const planFields = normalizePlanFields(state, action.patch);
      let next: QuoteState = { ...state, ...action.patch, ...planFields };

      const linesChanged =
        action.patch.lines !== undefined && action.patch.lines !== state.lines;
      const planMixChanged =
        action.patch.linePlans !== undefined ||
        action.patch.planFamily !== undefined ||
        (action.patch.planTier !== undefined &&
          action.patch.planTier !== state.planTier);

      if (linesChanged) {
        next = { ...next, devices: syncPhoneLineDevices(next) };
      } else if (planMixChanged) {
        next = {
          ...next,
          devices: syncDevicePlansFromLinePlans(next.devices, next),
        };
      }
      return next;
    }

    case "ensurePhoneLines":
      return { ...state, devices: syncPhoneLineDevices(state) };

    case "addDevice": {
      const role =
        action.role ??
        (getDevice(action.deviceId)?.kind === "phone" ||
        action.deviceId === CUSTOMER_PHONE_ID
          ? "line"
          : "connected");
      return {
        ...state,
        devices: [
          ...state.devices,
          {
            key: `${action.deviceId}-${Date.now().toString(36)}`,
            deviceId: action.deviceId,
            deviceMode: "finance",
            role,
            retail: getDevice(action.deviceId)?.retail,
            protect: true,
            financingMonths:
              state.planFamily === "simplicity"
                ? state.simplicityFinancingMonths
                : undefined,
            planTier:
              state.planFamily === "simplicity"
                ? "simplicity"
                : state.planTier === "simplicity"
                  ? "welcome"
                  : state.planTier,
          },
        ],
      };
    }

    case "removeDevice":
      return {
        ...state,
        devices: state.devices.filter((d) => d.key !== action.key),
      };

    case "patchDevice": {
      const devices = state.devices.map((d) =>
        d.key === action.key ? { ...d, ...action.patch } : d,
      );

      // Keep linePlans in sync when a line's myPlan assignment changes.
      let linePlans = state.linePlans;
      let planTier = state.planTier;
      const patched = devices.find((d) => d.key === action.key);
      if (
        patched &&
        deviceRole(patched) === "line" &&
        action.patch.planTier &&
        action.patch.planTier !== "simplicity" &&
        state.planFamily === "myplan"
      ) {
        const idx = patched.lineIndex ?? 0;
        linePlans = syncLinePlans(state.lines, state.linePlans);
        if (idx >= 0 && idx < linePlans.length) {
          linePlans = linePlans.map((t, i) =>
            i === idx ? (action.patch.planTier as MyPlanTier) : t,
          );
          planTier = highestMyPlan(linePlans);
        }
      }

      return { ...state, devices, linePlans, planTier };
    }

    case "togglePerk":
      return {
        ...state,
        perks: state.perks.includes(action.id)
          ? state.perks.filter((id) => id !== action.id)
          : [...state.perks, action.id],
      };

    case "toggleSimplicityDiscount": {
      const has = state.simplicityDiscounts.includes(action.id);
      return {
        ...state,
        simplicityDiscounts: has
          ? state.simplicityDiscounts.filter((d) => d !== action.id)
          : [...state.simplicityDiscounts, action.id],
      };
    }

    case "toggleNote":
      return {
        ...state,
        checkedNotes: state.checkedNotes.includes(action.id)
          ? state.checkedNotes.filter((n) => n !== action.id)
          : [...state.checkedNotes, action.id],
      };

    case "toggleAppliedPromo": {
      const key = promoApplyKey(action.deviceKey, action.promoId);
      const has = state.appliedPromos.includes(key);
      return {
        ...state,
        appliedPromos: has
          ? state.appliedPromos.filter((k) => k !== key)
          : [...state.appliedPromos, key],
      };
    }

    case "applyNearMiss":
      return applyNearMissFix(state, action.miss);

    case "reset":
      return INITIAL_STATE;
  }
}

/** Projects wizard state into what the eligibility engine expects. */
export function toQuoteContext(state: QuoteState, asOf: string): QuoteContext {
  return {
    channel: state.channel,
    planTier: state.planTier,
    lines: state.lines,
    txnType: state.txnType,
    portIn: state.portIn,
    newAccount: state.txnType === "new-account",
    asOf,
    devices: state.devices.map((d) => ({
      key: d.key,
      deviceId: d.deviceId,
      ...(d.planTier ? { planTier: d.planTier } : {}),
      ...(d.tradeDeviceId || d.tradeTier
        ? {
            trade: {
              deviceId: d.tradeDeviceId,
              tier: d.tradeTier,
              label: d.tradeLabel,
            },
          }
        : {}),
    })),
  };
}

export const STEPS = [
  { id: "who", label: "Who" },
  { id: "plan", label: "Plan" },
  { id: "devices", label: "Devices" },
  { id: "promos", label: "Promos" },
  { id: "addons", label: "Add-ons" },
  { id: "result", label: "Result" },
] as const;

export type StepId = (typeof STEPS)[number]["id"];

export const STORAGE_KEY = "vzb:quote:draft";
