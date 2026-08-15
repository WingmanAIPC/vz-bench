import { getDevice } from "@/data/devices";
import { getPromo } from "@/data/promos";
import { promoApplyKey } from "@/lib/quote/promoApply";
import {
  INITIAL_STATE,
  type QuoteDeviceState,
  type QuoteState,
} from "@/lib/quote/state";
import type { PlanTier, TradeTier, TxnType } from "@/lib/engine/types";

export interface PixelLaunchDeal {
  id: string;
  title: string;
  detail: string;
  pitch: string;
  urgency: string | null;
  promoId: string;
  seedState: QuoteState;
  attachWatch: boolean;
}

export const DEFAULT_PIXEL_PHONE_ID = "pixel-11-pro";

export function pixelLaunchDeals(attachWatch = false): PixelLaunchDeal[] {
  return [
    newLineTrade(attachWatch),
    upgradeTrade(attachWatch),
    standalone(attachWatch),
    simplicity(),
  ];
}

function newLineTrade(attachWatch: boolean): PixelLaunchDeal {
  return {
    id: "newline-1100",
    title: "New line + any trade",
    detail: "Up to $1,100 off on Ultimate",
    pitch:
      "Pixel 11 Pro is $1,100 off on Ultimate with any Apple, Samsung, Google, or Moto trade — any model, any condition. New line on myPlan.",
    urgency: "Ends Sep 2",
    promoId: "trade-pixel-11-1100-newline",
    seedState: seed({
      txnType: "new-account",
      plan: "ultimate",
      promoId: "trade-pixel-11-1100-newline",
      tradeTier: 2,
      attachWatch,
    }),
    attachWatch,
  };
}

function upgradeTrade(attachWatch: boolean): PixelLaunchDeal {
  return {
    id: "upgrade-900",
    title: "Upgrade + Tier 1 trade",
    detail: "$900 off on Ultimate / Plus",
    pitch:
      "Upgrade to Pixel 11 Pro with a Pixel 8 or newer trade and it's $900 off on Ultimate or Plus. Line must be active 60 days.",
    urgency: null,
    promoId: "tiered-trade-pixel-11-900-upgrade",
    seedState: seed({
      txnType: "upgrade",
      plan: "ultimate",
      promoId: "tiered-trade-pixel-11-900-upgrade",
      tradeTier: 1,
      attachWatch,
    }),
    attachWatch,
  };
}

function standalone(attachWatch: boolean): PixelLaunchDeal {
  return {
    id: "standalone-5mo",
    title: "No trade — as low as $5/mo",
    detail: "Pixel 11 Pro is $10/mo on Ultimate",
    pitch:
      "Pixel 11 Pro is $10/mo on Ultimate, $739.99 off, no trade needed. Pixel 11 is $5/mo.",
    urgency: null,
    promoId: "standalone-pixel-11-5mo",
    seedState: seed({
      txnType: "new-account",
      plan: "ultimate",
      promoId: "standalone-pixel-11-5mo",
      attachWatch,
    }),
    attachWatch,
  };
}

function simplicity(): PixelLaunchDeal {
  return {
    id: "simplicity-380",
    title: "Simplicity Pro / Pro XL",
    detail: "$340 / $380 instant at POS",
    pitch:
      "On Simplicity, Pixel 11 Pro XL is $380 off instantly at POS. Pixel 11 Pro is $340. myPlan is not eligible.",
    urgency: null,
    promoId: "pixel-11-simplicity-380",
    seedState: seed({
      txnType: "new-account",
      plan: "simplicity",
      promoId: "pixel-11-simplicity-380",
      deviceId: "pixel-11-pro-xl",
      attachWatch: false,
    }),
    attachWatch: false,
  };
}

function noteIds(promoId: string): string[] {
  const notes = getPromo(promoId)?.requires.notes ?? [];
  return notes.map((_, i) => `${promoId}::${i}`);
}

function withWatch(state: QuoteState): QuoteState {
  if (state.devices.some((d) => d.deviceId === "pixel-watch-5")) return state;
  const watchPromo = "bmsm-pixel-watch5-0mo";
  const watch: QuoteDeviceState = {
    key: "launch:pixel-watch-5",
    deviceId: "pixel-watch-5",
    deviceMode: "finance",
    role: "connected",
    connectedIndex: 0,
    intent: "upgrade",
    planTier: state.planTier === "simplicity" ? "simplicity" : state.planTier,
    retail: getDevice("pixel-watch-5")?.retail,
    protect: true,
  };
  const checkedNotes = [...state.checkedNotes];
  for (const id of noteIds(watchPromo)) {
    if (!checkedNotes.includes(id)) checkedNotes.push(id);
  }
  const applyKey = promoApplyKey("launch:pixel-watch-5", watchPromo);
  const appliedPromos = state.appliedPromos.includes(applyKey)
    ? state.appliedPromos
    : [...state.appliedPromos, applyKey];
  return {
    ...state,
    watchLines: Math.max(state.watchLines, 1),
    devices: [...state.devices, watch],
    checkedNotes,
    appliedPromos,
  };
}

function seed({
  txnType,
  plan,
  promoId,
  deviceId = DEFAULT_PIXEL_PHONE_ID,
  tradeTier,
  attachWatch,
}: {
  txnType: TxnType;
  plan: PlanTier;
  promoId: string;
  deviceId?: string;
  tradeTier?: TradeTier;
  attachWatch: boolean;
}): QuoteState {
  const isSimplicity = plan === "simplicity";
  const phoneKey = `launch:${deviceId}`;
  const checkedNotes = noteIds(promoId);
  const devices: QuoteDeviceState[] = [
    {
      key: phoneKey,
      deviceId,
      deviceMode: "finance",
      role: "line",
      lineIndex: 0,
      intent: "upgrade",
      planTier: plan,
      tradeTier,
      tradeLabel: tradeTier != null ? `Tier ${tradeTier} trade` : undefined,
      retail: getDevice(deviceId)?.retail,
      protect: true,
    },
  ];
  const applied = [promoApplyKey(phoneKey, promoId)];
  let watchLines = 0;

  let state: QuoteState = {
    ...INITIAL_STATE,
    channel: "omni",
    txnType,
    lines: 1,
    tabletLines: 0,
    watchLines,
    portIn: txnType !== "upgrade",
    currentCarrier: "",
    accountPlan: "myplan",
    planFamily: isSimplicity ? "simplicity" : "myplan",
    linePlans: isSimplicity
      ? []
      : [plan === "plus" || plan === "welcome" ? plan : "ultimate"],
    planTier: plan,
    devices,
    checkedNotes,
    appliedPromos: applied,
    protectionLevel: "complete",
  };

  if (attachWatch && !isSimplicity) {
    watchLines = 1;
    state = { ...state, watchLines };
    state = withWatch(state);
  }

  return state;
}
