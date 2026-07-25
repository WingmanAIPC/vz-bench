import { SIMPLICITY_EXCLUSIVE } from "@/config/pricing";
import type { ProtectionLevel } from "@/config/protection";
import { getDevice } from "@/data/devices";
import type {
  Channel,
  PlanTier,
  QuoteContext,
  TradeTier,
  TxnType,
} from "@/lib/engine/types";

export interface QuoteDeviceState {
  key: string;
  deviceId: string;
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
  planTier: PlanTier;
  devices: QuoteDeviceState[];
  perks: string[];
  /** Basic or Complete — AppleCare+ Theft & Loss, or Geek Squad Complete. */
  protectionLevel: ProtectionLevel;
  /** Buying My Best Buy Total instead of per-device plans. */
  membership: "none" | "plus" | "total";
  /** Simplicity-only discounts, by id. */
  simplicityDiscounts: string[];
  /** Home internet tier id, or none. */
  homeInternet: string;
  /** "promoId::index" for each hand-checked condition. */
  checkedNotes: string[];
}

export const INITIAL_STATE: QuoteState = {
  channel: "omni",
  txnType: "new-account",
  lines: 1,
  portIn: true,
  currentCarrier: "",
  planTier: "ultimate",
  devices: [],
  perks: [],
  protectionLevel: "complete",
  membership: "none",
  simplicityDiscounts: [],
  homeInternet: "",
  checkedNotes: [],
};

export type QuoteAction =
  | { type: "set"; patch: Partial<QuoteState> }
  | { type: "addDevice"; deviceId: string }
  | { type: "removeDevice"; key: string }
  | { type: "patchDevice"; key: string; patch: Partial<QuoteDeviceState> }
  | { type: "togglePerk"; id: string }
  | { type: "toggleSimplicityDiscount"; id: string }
  | { type: "toggleNote"; id: string }
  | { type: "reset" };

export function quoteReducer(state: QuoteState, action: QuoteAction): QuoteState {
  switch (action.type) {
    case "set":
      return { ...state, ...action.patch };

    case "addDevice":
      return {
        ...state,
        devices: [
          ...state.devices,
          {
            key: `${action.deviceId}-${Date.now().toString(36)}`,
            deviceId: action.deviceId,
            // Prefilled from the catalogue where we could derive it. The rep
            // can overwrite it, and the result step says which ones are guesses.
            retail: getDevice(action.deviceId)?.retail,
            protect: true,
          },
        ],
      };

    case "removeDevice":
      return {
        ...state,
        devices: state.devices.filter((d) => d.key !== action.key),
      };

    case "patchDevice":
      return {
        ...state,
        devices: state.devices.map((d) =>
          d.key === action.key ? { ...d, ...action.patch } : d,
        ),
      };

    case "togglePerk":
      return {
        ...state,
        perks: state.perks.includes(action.id)
          ? state.perks.filter((p) => p !== action.id)
          : [...state.perks, action.id],
      };

    case "toggleSimplicityDiscount": {
      const has = state.simplicityDiscounts.includes(action.id);
      if (has) {
        return {
          ...state,
          simplicityDiscounts: state.simplicityDiscounts.filter(
            (d) => d !== action.id,
          ),
        };
      }
      // Switch & Save and Bring a Number are the same $15 and are mutually
      // exclusive, so picking one clears the other rather than stacking to $30.
      const clearing = SIMPLICITY_EXCLUSIVE.includes(
        action.id as (typeof SIMPLICITY_EXCLUSIVE)[number],
      )
        ? state.simplicityDiscounts.filter(
            (d) =>
              !SIMPLICITY_EXCLUSIVE.includes(
                d as (typeof SIMPLICITY_EXCLUSIVE)[number],
              ),
          )
        : state.simplicityDiscounts;
      return { ...state, simplicityDiscounts: [...clearing, action.id] };
    }

    case "toggleNote":
      return {
        ...state,
        checkedNotes: state.checkedNotes.includes(action.id)
          ? state.checkedNotes.filter((n) => n !== action.id)
          : [...state.checkedNotes, action.id],
      };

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
