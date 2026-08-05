import type { Promo, PromoValue } from "@/lib/engine/types";
import type { QuoteState } from "@/lib/quote/state";

/** Study-oriented pitch filters (not raw PromoCategory alone). */
export type SmartPitchCategory =
  | "all"
  | "newAccounts"
  | "tradeIns"
  | "noTrade"
  | "simplicity"
  | "portInSwitcher"
  | "connectedDevices"
  | "standaloneByod"
  | "rebatesGiftCards";

export const SMART_PITCH_CATEGORIES: SmartPitchCategory[] = [
  "all",
  "newAccounts",
  "tradeIns",
  "noTrade",
  "simplicity",
  "portInSwitcher",
  "connectedDevices",
  "standaloneByod",
  "rebatesGiftCards",
];

export const SMART_PITCH_CATEGORY_LABELS: Record<SmartPitchCategory, string> = {
  all: "All",
  newAccounts: "New Accounts",
  tradeIns: "Trade-ins",
  noTrade: "No trade",
  simplicity: "Simplicity",
  portInSwitcher: "Port-in / Switcher",
  connectedDevices: "Connected devices",
  standaloneByod: "Standalone / BYOD",
  rebatesGiftCards: "Rebates & gift cards",
};

export interface SmartPitch {
  id: string;
  promo: Promo;
  categories: SmartPitchCategory[];
  amountOff: number;
  termMonths: number;
  valueKind: PromoValue["kind"];
  isMaximum: boolean;
  valuesPending: boolean;
  /** Firm dollars used for ranking (0 when max-only or pending). */
  firmSortValue: number;
  assumptions: string[];
  requirements: string[];
  stackCompanionTitles: string[];
  stackFirmTotal: number;
  deviceName: string;
  endingSoon: boolean;
  seedState: QuoteState;
}
