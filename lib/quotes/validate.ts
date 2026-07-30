import {
  type MyPlanTier,
  MYPLAN_TIER_ORDER,
  highestMyPlan,
  syncLinePlans,
} from "@/config/pricing";
import { getDevice } from "@/data/devices";
import { INITIAL_STATE, type QuoteDeviceState, type QuoteState } from "@/lib/quote/state";
import { QUOTE_OUTCOMES, type QuoteOutcome } from "./outcome";
import type { QuoteSnapshot } from "./store";

/**
 * Rebuilds a QuoteState from untrusted JSON rather than casting it.
 *
 * This lands in a jsonb column and comes back out to be rendered, so anything
 * unrecognised is dropped instead of stored. Casting would let a client write
 * arbitrary objects into the column and have them replayed into the UI later.
 */

const CHANNELS = ["coreblue", "omni"] as const;
const TXN_TYPES = ["new-account", "aal", "upgrade", "byod", "pre-to-post"] as const;
const PLAN_TIERS = ["ultimate", "plus", "welcome", "simplicity"] as const;
const PLAN_FAMILIES = ["myplan", "simplicity"] as const;
const MYPLAN_TIERS = MYPLAN_TIER_ORDER;
const TABLET_PLAN_TIERS = ["welcome", "unlimited", "plus"] as const;
const MYPLAN_ACCOUNT_DISCOUNTS = ["none", "those-who-serve", "student"] as const;
const ACCOUNT_PLANS = ["myplan", "grandfathered", "unknown"] as const;
const PROTECTION_LEVELS = ["basic", "complete"] as const;
const MEMBERSHIPS = ["none", "plus", "total"] as const;
const DEVICE_MODES = ["keep-current", "finance", "outright"] as const;
const DEVICE_INTENTS = ["byod", "keep", "upgrade"] as const;
const DEVICE_ROLES = ["line", "connected"] as const;

function financingMonths(value: unknown): 12 | 24 | 36 | 48 {
  const n = num(value);
  if (n === 12 || n === 24 || n === 36 || n === 48) return n;
  return INITIAL_STATE.simplicityFinancingMonths;
}

const MAX_DEVICES = 20;
const MAX_LINES = 30;
const MAX_STRING = 200;
const MAX_LIST = 100;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function oneOf<T extends readonly string[]>(
  value: unknown,
  allowed: T,
  fallback: T[number],
): T[number] {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T[number])
    : fallback;
}

function str(value: unknown, max = MAX_STRING): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
}

function num(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = num(value);
  if (n === undefined) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => str(entry))
    .filter((entry): entry is string => entry !== undefined)
    .slice(0, MAX_LIST);
}

function parseDevice(value: unknown): QuoteDeviceState | null {
  if (!isRecord(value)) return null;

  const deviceId = str(value.deviceId, 80);
  if (!deviceId) return null;

  const retail = num(value.retail);
  const tradeTier = value.tradeTier === 1 || value.tradeTier === 2 ? value.tradeTier : undefined;
  const tradeDeviceId = str(value.tradeDeviceId, 80);
  const tradeLabel = str(value.tradeLabel);
  const currentDeviceId = str(value.currentDeviceId, 80);
  const currentPhoneLabel = str(value.currentPhoneLabel, 80);
  const lineIndex = num(value.lineIndex);
  const connectedIndex = num(value.connectedIndex);
  const planTier = oneOf(value.planTier, PLAN_TIERS, "welcome");
  const hasPlanTier =
    typeof value.planTier === "string" &&
    (PLAN_TIERS as readonly string[]).includes(value.planTier);

  return {
    key: str(value.key, 80) ?? `${deviceId}-${Math.random().toString(36).slice(2)}`,
    deviceId,
    deviceMode: oneOf(value.deviceMode, DEVICE_MODES, "finance"),
    ...(typeof value.role === "string" &&
    (DEVICE_ROLES as readonly string[]).includes(value.role)
      ? { role: value.role as "line" | "connected" }
      : {}),
    ...(lineIndex !== undefined && lineIndex >= 0
      ? { lineIndex: Math.min(MAX_LINES, Math.round(lineIndex)) }
      : {}),
    ...(connectedIndex !== undefined && connectedIndex >= 0
      ? { connectedIndex: Math.min(MAX_LINES, Math.round(connectedIndex)) }
      : {}),
    ...(currentDeviceId ? { currentDeviceId } : {}),
    ...(currentPhoneLabel ? { currentPhoneLabel } : {}),
    ...(typeof value.intent === "string" &&
    (DEVICE_INTENTS as readonly string[]).includes(value.intent)
      ? { intent: value.intent as "byod" | "keep" | "upgrade" }
      : {}),
    ...(hasPlanTier ? { planTier } : {}),
    ...(tradeDeviceId ? { tradeDeviceId } : {}),
    ...(tradeTier ? { tradeTier } : {}),
    ...(tradeLabel ? { tradeLabel } : {}),
    retail: retail !== undefined && retail >= 0 ? Math.min(retail, 100_000) : undefined,
    protect: value.protect === true,
    ...(value.financingMonths === 12 ||
    value.financingMonths === 24 ||
    value.financingMonths === 36 ||
    value.financingMonths === 48
      ? { financingMonths: value.financingMonths }
      : {}),
  };
}

function parseLinePlans(value: unknown, lines: number, fallbackTier: MyPlanTier): MyPlanTier[] {
  if (!Array.isArray(value)) {
    return Array.from({ length: lines }, () => fallbackTier);
  }
  const parsed = value
    .map((entry) =>
      typeof entry === "string" && (MYPLAN_TIERS as readonly string[]).includes(entry)
        ? (entry as MyPlanTier)
        : null,
    )
    .filter((entry): entry is MyPlanTier => entry !== null);
  return syncLinePlans(lines, parsed, fallbackTier);
}

export function parseQuoteState(value: unknown): QuoteState | null {
  if (!isRecord(value)) return null;

  const devices = Array.isArray(value.devices)
    ? value.devices
        .map(parseDevice)
        .filter((d): d is QuoteDeviceState => d !== null)
        .slice(0, MAX_DEVICES)
    : [];

  const currentBill = num(value.currentBill);
  const lines = clampInt(value.lines, 1, MAX_LINES, INITIAL_STATE.lines);
  const planTier = oneOf(value.planTier, PLAN_TIERS, INITIAL_STATE.planTier);

  let planFamily = oneOf(
    value.planFamily,
    PLAN_FAMILIES,
    planTier === "simplicity" ? "simplicity" : "myplan",
  );

  // Legacy: only planTier was stored.
  if (value.planFamily === undefined && planTier === "simplicity") {
    planFamily = "simplicity";
  }

  const myPlanFallback: MyPlanTier =
    planTier === "plus" || planTier === "welcome" || planTier === "ultimate"
      ? planTier
      : "welcome";

  const linePlans =
    planFamily === "simplicity"
      ? []
      : parseLinePlans(value.linePlans, lines, myPlanFallback);

  const derivedTier =
    planFamily === "simplicity" ? "simplicity" : highestMyPlan(linePlans);

  let tabletFromDevices = 0;
  let watchFromDevices = 0;
  for (const device of devices) {
    const kind = getDevice(device.deviceId)?.kind;
    if (kind === "tablet" || device.deviceId === "customer-tablet") {
      tabletFromDevices += 1;
    } else if (kind === "watch" || device.deviceId === "customer-watch") {
      watchFromDevices += 1;
    }
  }

  const tabletLines = clampInt(
    value.tabletLines,
    0,
    MAX_LINES,
    value.tabletLines === undefined
      ? tabletFromDevices
      : INITIAL_STATE.tabletLines,
  );
  const watchLines = clampInt(
    value.watchLines,
    0,
    MAX_LINES,
    value.watchLines === undefined
      ? watchFromDevices
      : INITIAL_STATE.watchLines,
  );

  const txnType = oneOf(value.txnType, TXN_TYPES, INITIAL_STATE.txnType);
  const accountPlan =
    txnType === "new-account" || txnType === "pre-to-post"
      ? "myplan"
      : oneOf(value.accountPlan, ACCOUNT_PLANS, INITIAL_STATE.accountPlan);

  return {
    channel: oneOf(value.channel, CHANNELS, INITIAL_STATE.channel),
    txnType,
    accountPlan,
    lines,
    tabletLines,
    watchLines,
    portIn: value.portIn === true,
    currentCarrier: str(value.currentCarrier, 60) ?? "",
    currentBill:
      currentBill !== undefined && currentBill >= 0
        ? Math.min(currentBill, 100_000)
        : undefined,
    planFamily,
    linePlans,
    planTier: derivedTier,
    tabletPlanTier: oneOf(
      value.tabletPlanTier,
      TABLET_PLAN_TIERS,
      INITIAL_STATE.tabletPlanTier,
    ),
    devices,
    perks: stringList(value.perks),
    protectionLevel: oneOf(
      value.protectionLevel,
      PROTECTION_LEVELS,
      INITIAL_STATE.protectionLevel,
    ),
    membership: oneOf(value.membership, MEMBERSHIPS, INITIAL_STATE.membership),
    myPlanDiscount: oneOf(
      value.myPlanDiscount,
      MYPLAN_ACCOUNT_DISCOUNTS,
      INITIAL_STATE.myPlanDiscount,
    ),
    simplicityDiscounts: stringList(value.simplicityDiscounts),
    simplicityBillUploaded: value.simplicityBillUploaded === true,
    simplicityFinancingMonths: financingMonths(value.simplicityFinancingMonths),
    homeInternet: str(value.homeInternet, 60) ?? "",
    checkedNotes: stringList(value.checkedNotes),
    appliedPromos: stringList(value.appliedPromos),
  };
}

export function parseSnapshot(value: unknown): QuoteSnapshot | null {
  if (!isRecord(value)) return null;

  const money = (input: unknown): number => {
    const n = num(input);
    return n === undefined ? 0 : Math.round(n * 100) / 100;
  };

  return {
    planLabel: str(value.planLabel, 60) ?? "Unknown plan",
    lines: clampInt(value.lines, 1, MAX_LINES, 1),
    monthlyTotal: money(value.monthlyTotal),
    savingsMonthly: money(value.savingsMonthly),
    savingsAnnual: money(value.savingsAnnual),
    promoTotal: money(value.promoTotal),
    firstBillLow: money(value.firstBillLow),
    firstBillHigh: money(value.firstBillHigh),
    deviceNames: stringList(value.deviceNames).slice(0, MAX_DEVICES),
  };
}

/** ISO date, `YYYY-MM-DD`. Anything else falls back to today. */
export function parseAsOf(value: unknown): string {
  const raw = str(value, 10);
  return raw && /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? raw
    : new Date().toISOString().slice(0, 10);
}

/** ISO date or null. Invalid values become null. */
export function parseFollowUpAt(value: unknown): string | null {
  const raw = str(value, 10);
  return raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
}

export function parseOutcome(value: unknown): QuoteOutcome | null {
  return typeof value === "string" &&
    (QUOTE_OUTCOMES as readonly string[]).includes(value)
    ? (value as QuoteOutcome)
    : null;
}

/** Keeps digits and common phone punctuation; caps length. */
export function parsePhone(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string") return null;
  const trimmed = value.trim().slice(0, 30);
  if (!trimmed) return null;
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 7) return null;
  return trimmed;
}
