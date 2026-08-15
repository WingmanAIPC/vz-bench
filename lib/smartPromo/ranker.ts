import { DEVICES, getDevice } from "@/data/devices";
import { PROMOS } from "@/data/promos";
import {
  evaluatePromo,
  planLabel,
  tradeTierFor,
  txnLabel,
} from "@/lib/engine/evaluate";
import { runEngine } from "@/lib/engine";
import type {
  Channel,
  EvalContext,
  PlanTier,
  Promo,
  PromoValue,
  QuoteDevice,
  TradeTier,
  TxnType,
} from "@/lib/engine/types";
import { toPromoView } from "@/lib/promoView";
import { promoApplyKey } from "@/lib/quote/promoApply";
import {
  isPlaceholderDevice,
  toQuoteContext,
  type QuoteDeviceState,
  type QuoteState,
} from "@/lib/quote/state";
import {
  SMART_PITCH_CATEGORY_LABELS,
  type SmartPitch,
  type SmartPitchCategory,
} from "./types";

interface Scenario {
  channel: Channel;
  txnType: TxnType;
  portIn: boolean;
  planTier: PlanTier;
  deviceId: string;
  tradeTier: TradeTier | null;
  basketDeviceId: string | null;
  value: PromoValue;
  assumptions: string[];
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function categoriesForPromo(promo: Promo): SmartPitchCategory[] {
  const cats = new Set<SmartPitchCategory>();
  const req = promo.requires;
  const tags = new Set(promo.tags ?? []);

  if (req.newAccountOnly || req.txnTypes.includes("new-account")) {
    cats.add("newAccounts");
  }
  if (
    promo.category === "trade" ||
    tags.has("trade") ||
    req.tradeRequired
  ) {
    cats.add("tradeIns");
  }
  if (tags.has("no-trade")) {
    cats.add("noTrade");
  }
  if (req.planTiers.length === 1 && req.planTiers[0] === "simplicity") {
    cats.add("simplicity");
  }
  if (req.portIn || tags.has("giftcard") || promo.id.includes("switcher")) {
    cats.add("portInSwitcher");
  }
  if (promo.category === "connected-device") {
    cats.add("connectedDevices");
  }
  if (
    promo.category === "standalone" ||
    tags.has("standalone-device") ||
    req.txnTypes.includes("byod")
  ) {
    cats.add("standaloneByod");
  }
  if (
    promo.category === "rebate" ||
    tags.has("rebate") ||
    tags.has("giftcard")
  ) {
    cats.add("rebatesGiftCards");
  }

  return [...cats].sort((a, b) =>
    SMART_PITCH_CATEGORY_LABELS[a].localeCompare(SMART_PITCH_CATEGORY_LABELS[b]),
  );
}

/** Rank catalog promos for study, optionally filtered by category. */
export function rankSmartPitches(
  filter: SmartPitchCategory = "all",
  asOf: string = todayISO(),
  promos: Promo[] = PROMOS,
): SmartPitch[] {
  const pitches = promos
    .map((promo) => pitchFor(promo, asOf))
    .filter((p): p is SmartPitch => p !== null);

  const filtered =
    filter === "all"
      ? pitches
      : pitches.filter((p) => p.categories.includes(filter));

  return filtered.sort((lhs, rhs) => {
    if (lhs.firmSortValue !== rhs.firmSortValue) {
      return rhs.firmSortValue - lhs.firmSortValue;
    }
    if (lhs.amountOff !== rhs.amountOff) {
      return rhs.amountOff - lhs.amountOff;
    }
    if (lhs.endingSoon !== rhs.endingSoon) {
      return lhs.endingSoon && !rhs.endingSoon ? -1 : 1;
    }
    return lhs.promo.title.localeCompare(rhs.promo.title, undefined, {
      sensitivity: "base",
    });
  });
}

export function getSmartPitch(
  promoId: string,
  asOf: string = todayISO(),
): SmartPitch | null {
  return rankSmartPitches("all", asOf).find((p) => p.id === promoId) ?? null;
}

function pitchFor(promo: Promo, asOf: string): SmartPitch | null {
  if (promo.effectiveFrom && asOf < promo.effectiveFrom) return null;
  if (promo.effectiveThrough && promo.effectiveThrough < asOf) return null;
  const best = bestScenario(promo, asOf);
  if (!best) return null;

  const isMaximum = best.value.isMaximum === true;
  const valuesPending = promo.valuesPending === true;
  const firmSortValue = valuesPending || isMaximum ? 0 : best.value.amountOff;
  const deviceName = getDevice(best.deviceId)?.name ?? best.deviceId;
  const seedState = makeSeedState(promo, best);
  const stackInfo = stackCompanions(promo, seedState, asOf);

  return {
    id: promo.id,
    promo,
    categories: categoriesForPromo(promo),
    amountOff: best.value.amountOff,
    termMonths: best.value.termMonths,
    valueKind: best.value.kind,
    isMaximum,
    valuesPending,
    firmSortValue,
    assumptions: best.assumptions,
    requirements: toPromoView(promo, asOf).conditions,
    stackCompanionTitles: stackInfo.titles,
    stackFirmTotal: stackInfo.firmTotal,
    deviceName,
    endingSoon: Boolean(promo.endingSoon || promo.effectiveThrough),
    seedState,
  };
}

function bestScenario(promo: Promo, asOf: string): Scenario | null {
  const req = promo.requires;
  const channel: Channel = promo.channels.includes("omni")
    ? "omni"
    : (promo.channels[0] ?? "omni");
  const txnOrder: TxnType[] = [
    "new-account",
    "aal",
    "upgrade",
    "pre-to-post",
    "byod",
  ];
  const txns = [
    ...txnOrder.filter((t) => req.txnTypes.includes(t)),
    ...req.txnTypes.filter((t) => !txnOrder.includes(t)),
  ];
  const planOrder: PlanTier[] = ["ultimate", "plus", "welcome", "simplicity"];
  const plans = planOrder.filter((p) => req.planTiers.includes(p));
  const devices = candidateDevices(promo);
  if (!devices.length || !txns.length || !plans.length) return null;

  const portIns = req.portIn ? [true] : [true, false];
  const trades = tradeCandidates(promo);
  const basketId = basketCompanionId(promo);

  let best: Scenario | null = null;

  for (const txn of txns) {
    for (const portIn of portIns) {
      for (const plan of plans) {
        for (const deviceId of devices) {
          for (const trade of trades) {
            if (req.tradeRequired && trade === null) continue;
            if (trade === null && req.tradeTier != null) continue;

            const quoteDevice: QuoteDevice = {
              key: `pitch:${promo.id}`,
              deviceId,
              planTier: plan === "simplicity" ? undefined : plan,
              ...(trade != null
                ? { trade: { tier: trade } }
                : {}),
            };
            const basketDevices: QuoteDevice[] = [quoteDevice];
            if (basketId) {
              basketDevices.unshift({
                key: `pitch-basket:${promo.id}`,
                deviceId: basketId,
                planTier: plan === "simplicity" ? undefined : plan,
              });
            }

            const evalCtx: EvalContext = {
              channel,
              planTier: plan,
              lines: Math.max(
                1,
                basketDevices.filter(
                  (d) => getDevice(d.deviceId)?.kind === "phone",
                ).length,
              ),
              txnType: txn,
              portIn,
              newAccount: txn === "new-account",
              devices: basketDevices,
              asOf,
              device: quoteDevice,
            };

            const reasons = evaluatePromo(promo, evalCtx);
            if (reasons.length) continue;

            const resolvedTier = tradeTierFor(promo, evalCtx);
            let value: PromoValue;
            if (promo.valuesPending) {
              value = { amountOff: 0, termMonths: 36, kind: "bic" };
            } else {
              const computed = promo.value(evalCtx, resolvedTier);
              if (!computed) continue;
              value = computed;
            }

            const firm =
              promo.valuesPending || value.isMaximum ? 0 : value.amountOff;
            const bestFirm = best
              ? best.value.isMaximum || promo.valuesPending
                ? 0
                : best.value.amountOff
              : -1;

            const betterFirm = firm > bestFirm;
            const betterDisplay =
              firm === bestFirm && value.amountOff > (best?.value.amountOff ?? -1);
            if (best && !betterFirm && !betterDisplay) continue;

            best = {
              channel,
              txnType: txn,
              portIn,
              planTier: plan,
              deviceId,
              tradeTier: trade,
              basketDeviceId: basketId,
              value,
              assumptions: assumptions(
                channel,
                txn,
                portIn,
                plan,
                deviceId,
                trade,
                basketId,
              ),
            };
          }
        }
      }
    }
  }

  return best;
}

function candidateDevices(promo: Promo): string[] {
  const req = promo.requires;
  if (req.deviceIds?.length) {
    return req.deviceIds.slice(0, 8);
  }
  if (req.deviceTags?.length) {
    const tagSet = new Set(req.deviceTags);
    return DEVICES.filter(
      (device) =>
        !isPlaceholderDevice(device.id) &&
        device.tags.some((t) => tagSet.has(t)),
    )
      .slice(0, 8)
      .map((d) => d.id);
  }
  return ["iphone-17-pro", "galaxy-s26-ultra", "pixel-11-pro"].filter(
    (id) => getDevice(id) != null,
  );
}

function tradeCandidates(promo: Promo): Array<TradeTier | null> {
  const req = promo.requires;
  if (req.tradeRequired) {
    if (req.tradeTier) return [req.tradeTier];
    return [1, 2];
  }
  if (req.tradeTier) return [req.tradeTier];
  const tags = new Set(promo.tags ?? []);
  if (tags.has("trade") || promo.category === "trade") {
    return [1, 2];
  }
  return [null];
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

function assumptions(
  channel: Channel,
  txn: TxnType,
  portIn: boolean,
  plan: PlanTier,
  deviceId: string,
  trade: TradeTier | null,
  basketId: string | null,
): string[] {
  const lines: string[] = [];
  lines.push(`Txn: ${txnLabel(txn)}`);
  lines.push(`Plan: ${planLabel(plan)}`);
  lines.push(`Device: ${getDevice(deviceId)?.name ?? deviceId}`);
  lines.push(trade != null ? `Trade: Tier ${trade}` : "Trade: none");
  if (portIn) lines.push("Port-in: yes");
  if (basketId) {
    lines.push(`With: ${getDevice(basketId)?.name ?? basketId}`);
  }
  lines.push(`Channel: ${channel === "omni" ? "Omni" : "CoreBlue"}`);
  return lines;
}

function makeSeedState(promo: Promo, scenario: Scenario): QuoteState {
  const isSimplicity = scenario.planTier === "simplicity";
  const buyKind = getDevice(scenario.deviceId)?.kind ?? "phone";
  const isConnected =
    buyKind === "tablet" || buyKind === "watch" || buyKind === "hotspot";

  const deviceKey = `pitch:${promo.id}`;
  const devices: QuoteDeviceState[] = [];

  if (scenario.basketDeviceId) {
    devices.push({
      key: `pitch-basket:${promo.id}`,
      deviceId: scenario.basketDeviceId,
      deviceMode: "finance",
      role: "line",
      lineIndex: 0,
      intent: "upgrade",
      planTier: isSimplicity ? "simplicity" : scenario.planTier,
      retail: getDevice(scenario.basketDeviceId)?.retail,
      protect: true,
    });
  }

  const resolvedRole: "line" | "connected" = scenario.basketDeviceId
    ? "connected"
    : isConnected
      ? "connected"
      : "line";
  const resolvedLineIndex = resolvedRole === "line" ? 0 : undefined;
  const connectedIndex = resolvedRole === "connected" ? 0 : undefined;

  devices.push({
    key: deviceKey,
    deviceId: scenario.deviceId,
    deviceMode: "finance",
    role: resolvedRole,
    lineIndex: resolvedLineIndex,
    connectedIndex,
    intent: "upgrade",
    planTier: isSimplicity ? "simplicity" : scenario.planTier,
    tradeTier: scenario.tradeTier ?? undefined,
    tradeLabel:
      scenario.tradeTier != null
        ? `Tier ${scenario.tradeTier} trade`
        : undefined,
    retail: getDevice(scenario.deviceId)?.retail,
    protect: true,
  });

  if (isConnected && !scenario.basketDeviceId) {
    devices.unshift({
      key: `pitch-line:${promo.id}`,
      deviceId: "iphone-17-pro",
      deviceMode: "finance",
      role: "line",
      lineIndex: 0,
      intent: "upgrade",
      planTier: isSimplicity ? "simplicity" : scenario.planTier,
      retail: getDevice("iphone-17-pro")?.retail,
      protect: true,
    });
  }

  const phoneCount = devices.filter((d) => d.role === "line").length;
  const tabletCount = devices.filter(
    (d) => getDevice(d.deviceId)?.kind === "tablet",
  ).length;
  const watchCount = devices.filter(
    (d) => getDevice(d.deviceId)?.kind === "watch",
  ).length;

  const checkedNotes = (promo.requires.notes ?? []).map(
    (_, i) => `${promo.id}::${i}`,
  );

  return {
    channel: scenario.channel,
    txnType: scenario.txnType,
    lines: Math.max(1, phoneCount),
    tabletLines: tabletCount,
    watchLines: watchCount,
    portIn: scenario.portIn,
    currentCarrier: "",
    accountPlan: "myplan",
    planFamily: isSimplicity ? "simplicity" : "myplan",
    linePlans: isSimplicity
      ? []
      : Array.from(
          { length: Math.max(1, phoneCount) },
          () =>
            scenario.planTier === "simplicity"
              ? "ultimate"
              : scenario.planTier,
        ),
    planTier: scenario.planTier,
    tabletPlanTier: "unlimited",
    devices,
    perks: [],
    protectionLevel: "complete",
    membership: "none",
    simplicityDiscounts: [],
    simplicityBillUploaded: false,
    simplicityFinancingMonths: 36,
    myPlanDiscount: "none",
    homeInternet: "",
    checkedNotes,
    appliedPromos: [promoApplyKey(deviceKey, promo.id)],
  };
}

function stackCompanions(
  promo: Promo,
  state: QuoteState,
  asOf: string,
): { titles: string[]; firmTotal: number } {
  const result = runEngine(toQuoteContext(state, asOf));
  const stack = result.byDevice.flatMap((d) => d.bestStack);
  const companions = stack
    .filter((item) => item.promo.id !== promo.id)
    .map((item) => item.promo.title);
  return { titles: companions, firmTotal: result.total };
}
