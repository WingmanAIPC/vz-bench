import type { TabletPlanTier } from "@/config/pricing";
import type { ProtectionLevel } from "@/config/protection";
import { getDevice } from "@/data/devices";
import type {
  Channel,
  PlanTier,
  QuoteContext,
  TradeTier,
  TxnType,
} from "@/lib/engine/types";

export type DeviceMode = "keep-current" | "finance" | "outright";

export interface QuoteDeviceState {
  key: string;
  deviceId: string;
  /** Keep their current phone, finance a new one, or pay outright at Best Buy. */
  deviceMode: DeviceMode;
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
  /** Best Buy financing term for Simplicity handset payments. */
  simplicityFinancingMonths: 12 | 24 | 36 | 48;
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
            deviceMode: "finance",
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
