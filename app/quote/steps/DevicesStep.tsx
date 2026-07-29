"use client";

import { useEffect, useMemo, useState } from "react";
import DeviceBadge from "@/components/DeviceBadge";
import { Callout, StepHeading } from "@/components/ui";
import {
  MYPLAN_TIER_ORDER,
  PLAN_LABELS,
  SIMPLICITY_FINANCING_TERMS,
  type SimplicityFinancingTerm,
} from "@/config/pricing";
import { DEVICES, getDevice } from "@/data/devices";
import {
  BUY_PHONE_DEVICES,
  currentPhoneLabel,
  getCurrentPhoneOption,
  searchCurrentPhones,
} from "@/data/phoneCatalog";
import {
  TRADE_DEVICES,
  getTradeDevice,
  tradeTierSummary,
} from "@/data/tradeTiers";
import type { Brand, DeviceKind, DeviceResult, PlanTier } from "@/lib/engine/types";
import { money } from "@/lib/quote/math";
import {
  CUSTOMER_PHONE_ID,
  CUSTOMER_TABLET_ID,
  CUSTOMER_WATCH_ID,
  connectedKindOf,
  deviceFinancingMonths,
  isPlaceholderDevice,
  type DeviceIntent,
  type DeviceMode,
  type QuoteDeviceState,
  deviceRole,
} from "@/lib/quote/state";
import type { StepProps } from "@/lib/quote/stepProps";

const KIND_LABELS: Record<DeviceKind, string> = {
  phone: "Phones",
  tablet: "Tablets",
  watch: "Watches",
  hotspot: "Hotspots",
  other: "Other",
};

const HOTSPOT_KINDS: DeviceKind[] = ["hotspot", "other"];

const BRAND_FILTERS: { id: Brand | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "apple", label: "Apple" },
  { id: "samsung", label: "Samsung" },
  { id: "google", label: "Google" },
  { id: "motorola", label: "Motorola" },
];

export default function DevicesStep({ state, dispatch, engine }: StepProps) {
  const isSimplicity = state.planFamily === "simplicity";

  useEffect(() => {
    dispatch({ type: "ensurePhoneLines" });
  }, [
    dispatch,
    state.lines,
    state.tabletLines,
    state.watchLines,
    state.planFamily,
    state.linePlans.length,
  ]);

  const phoneLines = state.devices
    .filter((d) => deviceRole(d) === "line")
    .sort((a, b) => (a.lineIndex ?? 0) - (b.lineIndex ?? 0));

  const tablets = state.devices
    .filter(
      (d) => deviceRole(d) === "connected" && connectedKindOf(d) === "tablet",
    )
    .sort((a, b) => (a.connectedIndex ?? 0) - (b.connectedIndex ?? 0));

  const watches = state.devices
    .filter(
      (d) => deviceRole(d) === "connected" && connectedKindOf(d) === "watch",
    )
    .sort((a, b) => (a.connectedIndex ?? 0) - (b.connectedIndex ?? 0));

  const hotspots = state.devices.filter(
    (d) => deviceRole(d) === "connected" && connectedKindOf(d) === "other",
  );

  const [addingHotspot, setAddingHotspot] = useState(false);
  const [hotspotQuery, setHotspotQuery] = useState("");

  const hotspotMatches = useMemo(() => {
    const needle = hotspotQuery.trim().toLowerCase();
    return DEVICES.filter(
      (d) =>
        HOTSPOT_KINDS.includes(d.kind) &&
        !isPlaceholderDevice(d.id) &&
        (!needle || d.name.toLowerCase().includes(needle)),
    );
  }, [hotspotQuery]);

  const resultFor = (key: string) =>
    engine.byDevice.find((d) => d.deviceKey === key);

  return (
    <div className="grid gap-3">
      <StepHeading
        title="What devices do they have?"
        hint="Phones first — then each tablet and watch line from Who. BYOD skips hardware payment; Buying needs a model."
      />

      {phoneLines.map((entry, index) => (
        <PhoneLineCard
          key={entry.key}
          entry={entry}
          lineNumber={index + 1}
          state={state}
          dispatch={dispatch}
          isSimplicity={isSimplicity}
          deviceResult={resultFor(entry.key)}
        />
      ))}

      {tablets.length > 0 && (
        <StepHeading
          title="Tablet lines"
          hint={`${tablets.length} tablet line${tablets.length > 1 ? "s" : ""} — BYOD skips hardware; Buying needs a model.`}
        />
      )}
      {tablets.map((entry, index) => (
        <ConnectedLineCard
          key={entry.key}
          entry={entry}
          lineNumber={index + 1}
          kind="tablet"
          state={state}
          dispatch={dispatch}
          isSimplicity={isSimplicity}
          deviceResult={resultFor(entry.key)}
        />
      ))}

      {watches.length > 0 && (
        <StepHeading
          title="Watch lines"
          hint={`${watches.length} watch line${watches.length > 1 ? "s" : ""} — BYOD skips hardware; Buying needs a model.`}
        />
      )}
      {watches.map((entry, index) => (
        <ConnectedLineCard
          key={entry.key}
          entry={entry}
          lineNumber={index + 1}
          kind="watch"
          state={state}
          dispatch={dispatch}
          isSimplicity={isSimplicity}
          deviceResult={resultFor(entry.key)}
        />
      ))}

      {hotspots.map((entry) => {
        const device = getDevice(entry.deviceId);
        if (!device) return null;
        const deviceResult = resultFor(entry.key);
        const hasSavings = Boolean(
          deviceResult &&
            (deviceResult.bestStackTotal > 0 || deviceResult.bestStack.length > 0),
        );
        return (
          <div
            key={entry.key}
            className={`rounded-2xl border p-4 transition-colors ${
              hasSavings
                ? "border-good/50 bg-good/5 shadow-[0_0_0_1px_rgba(34,197,94,0.25)]"
                : "border-border bg-surface"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <DeviceBadge brand={device.brand} kind={device.kind} />
                <div className="min-w-0">
                  <p className="font-semibold">{device.name}</p>
                  <p className="text-sm text-muted">{KIND_LABELS[device.kind]}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  dispatch({ type: "removeDevice", key: entry.key })
                }
                className="rounded-lg px-2 py-1 text-sm text-muted transition-colors hover:text-accent"
              >
                Remove
              </button>
            </div>
            <ConnectedPayment
              entry={entry}
              dispatch={dispatch}
              state={state}
              isSimplicity={isSimplicity}
            />
            {deviceResult && <DeviceSavingsBanner result={deviceResult} />}
          </div>
        );
      })}

      {!addingHotspot && (
        <button
          type="button"
          onClick={() => setAddingHotspot(true)}
          className="rounded-2xl border border-dashed border-border py-4 text-sm font-medium text-muted transition-colors hover:text-foreground"
        >
          + Add hotspot
        </button>
      )}

      {addingHotspot && (
        <div className="rounded-2xl border border-border bg-surface p-3">
          <div className="mb-3 flex items-center gap-2">
            <input
              type="search"
              autoFocus
              value={hotspotQuery}
              onChange={(event) => setHotspotQuery(event.target.value)}
              placeholder="Search hotspots…"
              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none placeholder:text-muted/60"
            />
            <button
              type="button"
              onClick={() => setAddingHotspot(false)}
              className="shrink-0 rounded-lg px-3 py-2 text-sm text-muted"
            >
              Done
            </button>
          </div>
          <div className="max-h-72 overflow-y-auto">
            {hotspotMatches.map((device) => (
              <button
                key={device.id}
                type="button"
                onClick={() => {
                  dispatch({
                    type: "addDevice",
                    deviceId: device.id,
                    role: "connected",
                  });
                  setHotspotQuery("");
                  setAddingHotspot(false);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-2"
              >
                <DeviceBadge brand={device.brand} kind={device.kind} size="sm" />
                <span>{device.name}</span>
              </button>
            ))}
            {hotspotMatches.length === 0 && (
              <p className="py-6 text-center text-sm text-muted">
                No matches for “{hotspotQuery}”.
              </p>
            )}
          </div>
        </div>
      )}

      {(state.tabletLines > 0 || state.watchLines > 0) && (
        <Callout title="Connected-device service">
          Tablet tier, watch Number Share, and BYOD vs Buying were set on Plan.
          Change line counts on Who if you need more or fewer slots.
        </Callout>
      )}

      {state.devices.some((d) => d.tradeTier && !d.tradeDeviceId) && (
        <Callout title="Tier set by hand">
          Pick the actual handset instead where you can. The three tiered-trade
          offers keep slightly different Tier 1 lists, so a fixed tier can be
          right on one offer and wrong on the next.
        </Callout>
      )}
    </div>
  );
}

function ConnectedLineCard({
  entry,
  lineNumber,
  kind,
  state,
  dispatch,
  isSimplicity,
  deviceResult,
}: {
  entry: QuoteDeviceState;
  lineNumber: number;
  kind: "tablet" | "watch";
  state: StepProps["state"];
  dispatch: StepProps["dispatch"];
  isSimplicity: boolean;
  deviceResult?: DeviceResult;
}) {
  const placeholderId =
    kind === "tablet" ? CUSTOMER_TABLET_ID : CUSTOMER_WATCH_ID;
  const noun = kind === "tablet" ? "tablet" : "watch";
  const device = getDevice(entry.deviceId);
  const chosen =
    Boolean(device) &&
    entry.deviceId !== placeholderId &&
    !isPlaceholderDevice(entry.deviceId);
  const isByod = entry.intent === "byod";
  const isBuying = entry.intent === "upgrade";
  const [picking, setPicking] = useState(isBuying && !chosen);
  const [query, setQuery] = useState("");
  const [brand, setBrand] = useState<Brand | "all">("all");

  const hasSavings = Boolean(
    deviceResult &&
      (deviceResult.bestStackTotal > 0 || deviceResult.bestStack.length > 0),
  );

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    let list = DEVICES.filter(
      (d) => d.kind === kind && !isPlaceholderDevice(d.id),
    );
    if (brand !== "all") list = list.filter((d) => d.brand === brand);
    if (needle) list = list.filter((d) => d.name.toLowerCase().includes(needle));
    return list.slice(0, 40);
  }, [kind, query, brand]);

  function setIntent(intent: DeviceIntent) {
    if (intent === "byod") {
      dispatch({
        type: "patchDevice",
        key: entry.key,
        patch: {
          deviceId: isPlaceholderDevice(entry.deviceId)
            ? placeholderId
            : entry.deviceId,
          deviceMode: "keep-current",
          intent: "byod",
          financingMonths: undefined,
          tradeDeviceId: undefined,
          tradeTier: undefined,
          retail: undefined,
          protect: false,
        },
      });
      setPicking(false);
      return;
    }
    dispatch({
      type: "patchDevice",
      key: entry.key,
      patch: {
        deviceMode: "finance",
        intent: "upgrade",
        protect: true,
      },
    });
    if (!chosen) setPicking(true);
  }

  function pickByodModel(id: string) {
    dispatch({
      type: "patchDevice",
      key: entry.key,
      patch: {
        deviceId: id,
        deviceMode: "keep-current",
        intent: "byod",
        financingMonths: undefined,
        retail: undefined,
        protect: false,
      },
    });
    setPicking(false);
    setQuery("");
  }

  function pickBuyModel(id: string) {
    const next = getDevice(id);
    dispatch({
      type: "patchDevice",
      key: entry.key,
      patch: {
        deviceId: id,
        retail: next?.retail,
        intent: "upgrade",
        deviceMode:
          entry.deviceMode === "outright" ? "outright" : "finance",
        protect: true,
        financingMonths:
          entry.financingMonths ??
          (isSimplicity ? state.simplicityFinancingMonths : undefined),
      },
    });
    setPicking(false);
    setQuery("");
  }

  function clearModel() {
    dispatch({
      type: "patchDevice",
      key: entry.key,
      patch: {
        deviceId: placeholderId,
        deviceMode: "keep-current",
        intent: "byod",
        retail: undefined,
        protect: false,
      },
    });
    setPicking(false);
    setQuery("");
  }

  return (
    <div
      className={`rounded-2xl border p-4 transition-colors ${
        hasSavings
          ? "border-good/50 bg-good/5 shadow-[0_0_0_1px_rgba(34,197,94,0.25)]"
          : "border-border bg-surface"
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <p
          className={`text-xs font-medium uppercase tracking-wider ${
            hasSavings ? "text-good" : "text-muted"
          }`}
        >
          {kind === "tablet" ? "Tablet" : "Watch"} {lineNumber}
          {hasSavings && deviceResult
            ? ` · ${money(deviceResult.bestStackTotal)} in offers`
            : ""}
        </p>
      </div>

      <div className="mb-3">
        <p className="mb-1.5 text-xs uppercase tracking-wider text-muted">
          What are they doing?
        </p>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1">
          <button
            type="button"
            onClick={() => setIntent("byod")}
            className={`rounded-lg px-3 py-2.5 text-left transition-colors ${
              isByod
                ? "bg-background text-foreground"
                : "text-muted hover:text-foreground"
            }`}
          >
            <span className="block text-sm font-medium">BYOD</span>
            <span className="mt-0.5 block text-xs text-muted">
              Bring their own
            </span>
          </button>
          <button
            type="button"
            onClick={() => setIntent("upgrade")}
            className={`rounded-lg px-3 py-2.5 text-left transition-colors ${
              isBuying
                ? "bg-background text-foreground"
                : "text-muted hover:text-foreground"
            }`}
          >
            <span className="block text-sm font-medium">Buying</span>
            <span className="mt-0.5 block text-xs text-muted">
              New at Best Buy
            </span>
          </button>
        </div>
      </div>

      {isByod && (
        <>
          <p className="mb-3 text-sm text-muted">
            No device payment — they are bringing this {noun} onto the plan.
            Service still bills from Plan.
          </p>
          <div className="mb-3">
            <p className="mb-1.5 text-xs uppercase tracking-wider text-muted">
              Which {noun} do they have? (optional)
            </p>
            {chosen && device && !picking ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2 px-3 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <DeviceBadge brand={device.brand} kind={device.kind} />
                  <p className="font-medium">{device.name}</p>
                </div>
                <div className="flex shrink-0 gap-3">
                  <button
                    type="button"
                    onClick={() => setPicking(true)}
                    className="text-sm text-muted hover:text-accent"
                  >
                    Change
                  </button>
                  <button
                    type="button"
                    onClick={clearModel}
                    className="text-sm text-muted hover:text-accent"
                  >
                    Clear
                  </button>
                </div>
              </div>
            ) : (
              <PhonePicker
                query={query}
                onQuery={setQuery}
                brand={brand}
                onBrand={setBrand}
                matches={matches}
                onPick={pickByodModel}
                searchPlaceholder={
                  kind === "tablet" ? "Search tablets…" : "Search watches…"
                }
                onCancel={
                  chosen || isByod
                    ? () => {
                        setPicking(false);
                        setQuery("");
                      }
                    : undefined
                }
              />
            )}
          </div>
        </>
      )}

      {isBuying && (
        <>
          <div className="mb-3">
            <p className="mb-1.5 text-xs uppercase tracking-wider text-muted">
              {noun.charAt(0).toUpperCase() + noun.slice(1)} model
            </p>
            {chosen && device && !picking ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2 px-3 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <DeviceBadge brand={device.brand} kind={device.kind} />
                  <p className="font-medium">{device.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPicking(true)}
                  className="shrink-0 text-sm text-muted hover:text-accent"
                >
                  Change
                </button>
              </div>
            ) : (
              <PhonePicker
                query={query}
                onQuery={setQuery}
                brand={brand}
                onBrand={setBrand}
                matches={matches}
                onPick={pickBuyModel}
                searchPlaceholder={
                  kind === "tablet" ? "Search tablets…" : "Search watches…"
                }
                onCancel={
                  chosen
                    ? () => {
                        setPicking(false);
                        setQuery("");
                      }
                    : undefined
                }
              />
            )}
          </div>
          {chosen && (
            <ConnectedPayment
              entry={entry}
              dispatch={dispatch}
              state={state}
              isSimplicity={isSimplicity}
            />
          )}
        </>
      )}

      {!isByod && !isBuying && (
        <p className="text-sm text-warn">
          Set BYOD or Buying on Plan for this {noun} line.
        </p>
      )}

      {deviceResult && <DeviceSavingsBanner result={deviceResult} />}
    </div>
  );
}

function PhoneLineCard({
  entry,
  lineNumber,
  state,
  dispatch,
  isSimplicity,
  deviceResult,
}: {
  entry: QuoteDeviceState;
  lineNumber: number;
  state: StepProps["state"];
  dispatch: StepProps["dispatch"];
  isSimplicity: boolean;
  deviceResult?: DeviceResult;
}) {
  const [pickingCurrent, setPickingCurrent] = useState(
    !entry.currentDeviceId && !entry.currentPhoneLabel,
  );
  const [pickingNew, setPickingNew] = useState(false);
  const [query, setQuery] = useState("");
  const [brand, setBrand] = useState<Brand | "all">("all");
  const [customName, setCustomName] = useState(entry.currentPhoneLabel ?? "");

  const currentLabel = currentPhoneLabel(entry);
  const newDevice = getDevice(entry.deviceId);
  const intent = entry.intent;
  const upgrading = intent === "upgrade";
  const termMonths = deviceFinancingMonths(entry, state);

  const hasSavings = Boolean(
    deviceResult &&
      (deviceResult.bestStackTotal > 0 || deviceResult.bestStack.length > 0),
  );
  const tradeSavings = deviceResult
    ? tradePromoSavings(deviceResult)
    : { total: 0, titles: [] as string[] };

  const currentMatches = useMemo(() => {
    let list = searchCurrentPhones(query);
    if (brand !== "all") list = list.filter((d) => d.brand === brand);
    return list.slice(0, 40);
  }, [query, brand]);

  const buyMatches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    let list = BUY_PHONE_DEVICES;
    if (brand !== "all") list = list.filter((d) => d.brand === brand);
    if (needle) list = list.filter((d) => d.name.toLowerCase().includes(needle));
    return list.slice(0, 40);
  }, [query, brand]);

  function patch(next: Partial<QuoteDeviceState>) {
    dispatch({ type: "patchDevice", key: entry.key, patch: next });
  }

  function setCurrentPhone(id: string) {
    const option = getCurrentPhoneOption(id);
    const inBuy = Boolean(getDevice(id));
    patch({
      currentDeviceId: id,
      currentPhoneLabel: undefined,
      ...(entry.intent === "byod" || entry.intent === "keep" || !entry.intent
        ? {
            deviceId: inBuy ? id : CUSTOMER_PHONE_ID,
            deviceMode: "keep-current" as const,
          }
        : {
            tradeDeviceId: option?.inTradeCatalog ? id : entry.tradeDeviceId,
          }),
    });
    setPickingCurrent(false);
    setQuery("");
  }

  function setCustomCurrent() {
    const name = customName.trim();
    if (!name) return;
    patch({
      currentDeviceId: undefined,
      currentPhoneLabel: name,
      deviceId: CUSTOMER_PHONE_ID,
      ...(upgrading
        ? {}
        : { deviceMode: "keep-current" as const }),
    });
    setPickingCurrent(false);
  }

  function setIntent(next: DeviceIntent) {
    if (next === "byod" || next === "keep") {
      const currentId = entry.currentDeviceId;
      const buyId =
        currentId && getDevice(currentId) ? currentId : CUSTOMER_PHONE_ID;
      patch({
        intent: next,
        deviceMode: "keep-current",
        deviceId: buyId,
        retail: undefined,
        tradeDeviceId: undefined,
        tradeTier: undefined,
        protect: false,
      });
      setPickingNew(false);
      return;
    }

    const tradeId =
      entry.currentDeviceId &&
      getTradeDevice(entry.currentDeviceId)
        ? entry.currentDeviceId
        : undefined;
    patch({
      intent: "upgrade",
      deviceMode: "finance",
      protect: true,
      financingMonths:
        entry.financingMonths ??
        (isSimplicity ? state.simplicityFinancingMonths : undefined),
      ...(tradeId ? { tradeDeviceId: tradeId, tradeTier: undefined } : {}),
    });
    if (!newDevice || entry.deviceId === CUSTOMER_PHONE_ID) {
      setPickingNew(true);
    }
  }

  function pickNewPhone(id: string) {
    const device = getDevice(id);
    patch({
      deviceId: id,
      retail: device?.retail,
      intent: "upgrade",
      deviceMode: entry.deviceMode === "outright" ? "outright" : "finance",
      protect: true,
      financingMonths:
        entry.financingMonths ??
        (isSimplicity ? state.simplicityFinancingMonths : undefined),
      ...(entry.currentDeviceId && getTradeDevice(entry.currentDeviceId)
        ? { tradeDeviceId: entry.currentDeviceId, tradeTier: undefined }
        : {}),
    });
    setPickingNew(false);
    setQuery("");
  }

  const intentOptions = intentOptionsFor(state.txnType);

  return (
    <div
      className={`rounded-2xl border p-4 transition-colors ${
        hasSavings
          ? "border-good/50 bg-good/5 shadow-[0_0_0_1px_rgba(34,197,94,0.25)]"
          : "border-border bg-surface"
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <p
          className={`text-xs font-medium uppercase tracking-wider ${
            hasSavings ? "text-good" : "text-muted"
          }`}
        >
          Line {lineNumber}
          {hasSavings && deviceResult
            ? ` · ${money(deviceResult.bestStackTotal)} in offers`
            : ""}
        </p>
        {!isSimplicity && (
          <select
            value={
              entry.planTier && entry.planTier !== "simplicity"
                ? entry.planTier
                : state.linePlans[entry.lineIndex ?? 0] ?? "welcome"
            }
            onChange={(event) =>
              patch({ planTier: event.target.value as PlanTier })
            }
            className="rounded-lg border border-border bg-background px-2 py-1.5 text-sm"
            aria-label={`Plan for line ${lineNumber}`}
          >
            {MYPLAN_TIER_ORDER.map((tier) => (
              <option key={tier} value={tier}>
                {PLAN_LABELS[tier]}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="mb-3">
        <p className="mb-1.5 text-xs uppercase tracking-wider text-muted">
          Current phone
        </p>
        {currentLabel && !pickingCurrent ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2 px-3 py-3">
            <div className="min-w-0">
              <p className="font-medium">{currentLabel}</p>
              {entry.currentDeviceId &&
                getCurrentPhoneOption(entry.currentDeviceId)?.inTradeCatalog && (
                  <p className="text-xs text-muted">
                    In trade catalogue — usable for upgrade offers
                  </p>
                )}
            </div>
            <button
              type="button"
              onClick={() => setPickingCurrent(true)}
              className="shrink-0 text-sm text-muted hover:text-accent"
            >
              Change
            </button>
          </div>
        ) : (
          <PhonePicker
            query={query}
            onQuery={setQuery}
            brand={brand}
            onBrand={setBrand}
            matches={currentMatches.map((d) => ({
              id: d.id,
              name: d.name,
              brand: d.brand,
              kind: "phone" as const,
            }))}
            onPick={setCurrentPhone}
            customName={customName}
            onCustomName={setCustomName}
            onCustomSubmit={setCustomCurrent}
            customHint="Phone not listed? Type the name."
            onCancel={
              currentLabel
                ? () => {
                    setPickingCurrent(false);
                    setQuery("");
                  }
                : undefined
            }
          />
        )}
      </div>

      <div className="mb-3">
        <p className="mb-1.5 text-xs uppercase tracking-wider text-muted">
          What are they doing?
        </p>
        <div className="grid gap-1 rounded-xl bg-surface-2 p-1">
          {intentOptions.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setIntent(option.id)}
              className={`rounded-lg px-3 py-2.5 text-left transition-colors ${
                intent === option.id
                  ? "bg-background text-foreground"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <span className="block text-sm font-medium">{option.label}</span>
              <span className="mt-0.5 block text-xs text-muted">
                {option.detail}
              </span>
            </button>
          ))}
        </div>
      </div>

      {upgrading && (
        <>
          <div className="mb-3">
            <p className="mb-1.5 text-xs uppercase tracking-wider text-muted">
              New phone
            </p>
            {newDevice &&
            entry.deviceId !== CUSTOMER_PHONE_ID &&
            !pickingNew ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface-2 px-3 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <DeviceBadge brand={newDevice.brand} kind={newDevice.kind} />
                  <p className="font-medium">{newDevice.name}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setPickingNew(true)}
                  className="shrink-0 text-sm text-muted hover:text-accent"
                >
                  Change
                </button>
              </div>
            ) : (
              <PhonePicker
                query={query}
                onQuery={setQuery}
                brand={brand}
                onBrand={setBrand}
                matches={buyMatches}
                onPick={pickNewPhone}
                onCancel={
                  newDevice && entry.deviceId !== CUSTOMER_PHONE_ID
                    ? () => setPickingNew(false)
                    : undefined
                }
              />
            )}
          </div>

          <PaymentModePicker
            mode={entry.deviceMode ?? "finance"}
            onChange={(deviceMode) => patch({ deviceMode })}
          />

          {(entry.deviceMode ?? "finance") === "finance" && isSimplicity && (
            <FinancingTermPicker
              value={termMonths as SimplicityFinancingTerm}
              onChange={(financingMonths) => patch({ financingMonths })}
            />
          )}

          {(entry.deviceMode ?? "finance") === "finance" && (
            <TradeInPicker
              entry={entry}
              dispatch={dispatch}
              tradeSavings={tradeSavings}
            />
          )}

          {(entry.deviceMode ?? "finance") !== "keep-current" && (
            <RetailField
              entry={entry}
              mode={entry.deviceMode ?? "finance"}
              termMonths={termMonths}
              isSimplicity={isSimplicity}
              onChange={(retail) => patch({ retail })}
            />
          )}
        </>
      )}

      {deviceResult && <DeviceSavingsBanner result={deviceResult} />}

      {(intent === "byod" || intent === "keep") && (
        <p className="text-sm text-muted">
          No device payment — they are keeping this phone
          {intent === "byod" ? " and bringing it onto the plan" : ""}.
        </p>
      )}
    </div>
  );
}

function tradePromoSavings(result: DeviceResult): {
  total: number;
  titles: string[];
} {
  const tradeItems = result.bestStack.filter(
    (item) =>
      item.promo.category === "trade" ||
      item.promo.requires.tradeRequired ||
      item.promo.tags?.includes("trade"),
  );
  const total = tradeItems.reduce((sum, item) => {
    if (item.value.isMaximum || item.promo.valuesPending) return sum;
    return sum + item.value.amountOff;
  }, 0);
  return {
    total,
    titles: tradeItems.map((item) => item.promo.title),
  };
}

function DeviceSavingsBanner({ result }: { result: DeviceResult }) {
  if (!result.bestStack.length) return null;

  const firm = result.bestStack.filter(
    (item) => !item.value.isMaximum && !item.promo.valuesPending,
  );
  const upTo = result.bestStack.filter((item) => item.value.isMaximum);
  const pending = result.bestStack.filter((item) => item.promo.valuesPending);

  return (
    <div className="mt-3 rounded-2xl border border-good/40 bg-good/10 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-good">
            Qualifies for savings
          </p>
          <p className="mt-1 text-sm leading-snug text-foreground">
            {result.bestStack.map((item) => item.promo.title).join(" · ")}
          </p>
        </div>
        {result.bestStackTotal > 0 && (
          <span className="shrink-0 text-right">
            <span className="text-lg font-semibold tabular-nums text-good">
              {money(result.bestStackTotal)}
            </span>
            <span className="block text-xs text-muted">in credits</span>
          </span>
        )}
      </div>
      {(upTo.length > 0 || pending.length > 0) && (
        <p className="mt-2 text-xs text-muted">
          {upTo.length > 0 && (
            <>
              Up to{" "}
              {money(upTo.reduce((sum, item) => sum + item.value.amountOff, 0))}{" "}
              more depends on loan balance.
            </>
          )}
          {upTo.length > 0 && pending.length > 0 ? " " : ""}
          {pending.length > 0 && <>Some offers still need an OST lookup.</>}
        </p>
      )}
      {firm.length > 0 && result.bestStackTotal === 0 && (
        <p className="mt-2 text-xs text-good">Offers applied — confirm amounts.</p>
      )}
    </div>
  );
}

function intentOptionsFor(
  txnType: StepProps["state"]["txnType"],
): { id: DeviceIntent; label: string; detail: string }[] {
  if (txnType === "upgrade") {
    return [
      {
        id: "keep",
        label: "Keep current phone",
        detail: "No hardware change on this line.",
      },
      {
        id: "upgrade",
        label: "Upgrade to a new phone",
        detail: "Finance or pay outright, with optional trade-in.",
      },
    ];
  }
  if (txnType === "aal") {
    return [
      {
        id: "byod",
        label: "Bring their phone (BYOD)",
        detail: "New line on the phone they already have.",
      },
      {
        id: "keep",
        label: "Keep phone as-is",
        detail: "Existing handset stays; no new device payment.",
      },
      {
        id: "upgrade",
        label: "New phone on this line",
        detail: "Finance or pay outright for a new handset.",
      },
    ];
  }
  return [
    {
      id: "byod",
      label: "Bring their phone (BYOD)",
      detail: "Switching carriers with the phone they already have.",
    },
    {
      id: "upgrade",
      label: "Get a new phone",
      detail: "Finance or pay outright at Best Buy.",
    },
  ];
}

function PhonePicker({
  query,
  onQuery,
  brand,
  onBrand,
  matches,
  onPick,
  customName,
  onCustomName,
  onCustomSubmit,
  customHint,
  onCancel,
  searchPlaceholder = "Search phones…",
}: {
  query: string;
  onQuery: (value: string) => void;
  brand: Brand | "all";
  onBrand: (value: Brand | "all") => void;
  matches: { id: string; name: string; brand: Brand; kind?: DeviceKind }[];
  onPick: (id: string) => void;
  customName?: string;
  onCustomName?: (value: string) => void;
  onCustomSubmit?: () => void;
  customHint?: string;
  onCancel?: () => void;
  searchPlaceholder?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface-2 p-2">
      <div className="mb-2 flex flex-wrap gap-1">
        {BRAND_FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onBrand(item.id)}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              brand === item.id
                ? "bg-background text-foreground"
                : "text-muted hover:text-foreground"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="mb-2 flex items-center gap-2">
        <input
          type="search"
          autoFocus
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder={searchPlaceholder}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none placeholder:text-muted/60"
        />
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="shrink-0 rounded-lg px-2 py-2 text-sm text-muted"
          >
            Cancel
          </button>
        )}
      </div>
      <div className="max-h-56 overflow-y-auto">
        {matches.map((device) => (
          <button
            key={device.id}
            type="button"
            onClick={() => onPick(device.id)}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-background"
          >
            <DeviceBadge
              brand={device.brand}
              kind={device.kind ?? "phone"}
              size="sm"
            />
            <span>{device.name}</span>
          </button>
        ))}
        {matches.length === 0 && (
          <p className="py-4 text-center text-sm text-muted">
            No matches for “{query}”.
          </p>
        )}
      </div>
      {onCustomName && onCustomSubmit && (
        <div className="mt-2 border-t border-border pt-2">
          <p className="mb-1.5 px-1 text-xs text-muted">{customHint}</p>
          <div className="flex gap-2">
            <input
              type="text"
              value={customName}
              onChange={(event) => onCustomName(event.target.value)}
              placeholder="e.g. iPhone 12 Pro Max"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none placeholder:text-muted/60"
            />
            <button
              type="button"
              onClick={onCustomSubmit}
              disabled={!customName?.trim()}
              className="shrink-0 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-white disabled:opacity-40"
            >
              Use
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function FinancingTermPicker({
  value,
  onChange,
}: {
  value: SimplicityFinancingTerm;
  onChange: (months: SimplicityFinancingTerm) => void;
}) {
  return (
    <div className="mt-3">
      <p className="mb-1.5 text-xs uppercase tracking-wider text-muted">
        Financing term
      </p>
      <div className="grid grid-cols-4 gap-1 rounded-xl bg-surface-2 p-1">
        {SIMPLICITY_FINANCING_TERMS.map((months) => (
          <button
            key={months}
            type="button"
            onClick={() => onChange(months)}
            className={`rounded-lg py-2 text-sm font-medium transition-colors ${
              value === months
                ? "bg-background text-foreground"
                : "text-muted hover:text-foreground"
            }`}
          >
            {months} mo
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-xs text-muted">
        Best Buy bill for this handset only.
      </p>
    </div>
  );
}

function PaymentModePicker({
  mode,
  onChange,
}: {
  mode: DeviceMode;
  onChange: (mode: DeviceMode) => void;
}) {
  const options: { id: DeviceMode; label: string; detail: string }[] = [
    {
      id: "finance",
      label: "Finance",
      detail: "Monthly payments on the Verizon or Best Buy bill.",
    },
    {
      id: "outright",
      label: "Pay outright",
      detail: "One-time purchase at Best Buy, before tax.",
    },
  ];
  return (
    <div className="mt-3">
      <p className="mb-1.5 text-xs uppercase tracking-wider text-muted">
        Payment
      </p>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            className={`rounded-lg px-3 py-2.5 text-left transition-colors ${
              mode === option.id
                ? "bg-background text-foreground"
                : "text-muted hover:text-foreground"
            }`}
          >
            <span className="block text-sm font-medium">{option.label}</span>
            <span className="mt-0.5 block text-xs text-muted">{option.detail}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function RetailField({
  entry,
  mode,
  termMonths,
  isSimplicity,
  onChange,
}: {
  entry: QuoteDeviceState;
  mode: DeviceMode;
  termMonths: number;
  isSimplicity: boolean;
  onChange: (retail: number | undefined) => void;
}) {
  return (
    <label className="mt-3 block">
      <span className="mb-1.5 block text-xs uppercase tracking-wider text-muted">
        {mode === "outright" ? "Purchase price" : "Full retail price"}
      </span>
      <span className="flex items-center gap-1.5 rounded-xl border border-border px-3 py-2.5">
        <span className="text-muted">$</span>
        <input
          type="number"
          inputMode="decimal"
          value={entry.retail?.toString() ?? ""}
          onChange={(event) =>
            onChange(
              event.target.value ? Number(event.target.value) : undefined,
            )
          }
          placeholder={
            mode === "outright"
              ? "One-time at Best Buy"
              : "Needed for the monthly payment"
          }
          className="w-full bg-transparent outline-none placeholder:text-muted/60"
        />
      </span>
      {entry.retail && mode === "finance" ? (
        <p className="mt-1.5 text-xs text-muted">
          {money(entry.retail / termMonths)}/mo over {termMonths} months before
          credits
          {isSimplicity ? " on the Best Buy bill" : " on Verizon"}.
        </p>
      ) : null}
      {entry.retail && mode === "outright" ? (
        <p className="mt-1.5 text-xs text-muted">
          {money(entry.retail)} one-time at Best Buy, before tax.
        </p>
      ) : null}
    </label>
  );
}

function ConnectedPayment({
  entry,
  dispatch,
  state,
  isSimplicity,
}: {
  entry: QuoteDeviceState;
  dispatch: StepProps["dispatch"];
  state: StepProps["state"];
  isSimplicity: boolean;
}) {
  const mode = entry.deviceMode ?? "finance";
  const termMonths = deviceFinancingMonths(entry, state);
  return (
    <>
      <PaymentModePicker
        mode={mode === "keep-current" ? "finance" : mode}
        onChange={(deviceMode) =>
          dispatch({
            type: "patchDevice",
            key: entry.key,
            patch: { deviceMode },
          })
        }
      />
      {mode === "finance" && isSimplicity && (
        <FinancingTermPicker
          value={termMonths as SimplicityFinancingTerm}
          onChange={(financingMonths) =>
            dispatch({
              type: "patchDevice",
              key: entry.key,
              patch: { financingMonths },
            })
          }
        />
      )}
      <RetailField
        entry={entry}
        mode={mode === "keep-current" ? "finance" : mode}
        termMonths={termMonths}
        isSimplicity={isSimplicity}
        onChange={(retail) =>
          dispatch({
            type: "patchDevice",
            key: entry.key,
            patch: { retail },
          })
        }
      />
    </>
  );
}

function TradeInPicker({
  entry,
  dispatch,
  tradeSavings,
}: {
  entry: QuoteDeviceState;
  dispatch: StepProps["dispatch"];
  tradeSavings: { total: number; titles: string[] };
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const traded = entry.tradeDeviceId
    ? getTradeDevice(entry.tradeDeviceId)
    : undefined;

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return TRADE_DEVICES;
    return TRADE_DEVICES.filter((d) => d.name.toLowerCase().includes(needle));
  }, [query]);

  const summary = entry.tradeDeviceId
    ? tradeTierSummary(entry.tradeDeviceId)
    : null;

  const qualifies =
    Boolean(traded || entry.tradeTier) &&
    (tradeSavings.total > 0 || tradeSavings.titles.length > 0);

  function set(patch: Partial<QuoteDeviceState>) {
    dispatch({ type: "patchDevice", key: entry.key, patch });
  }

  return (
    <div className="mt-3">
      <p
        className={`mb-1.5 text-xs uppercase tracking-wider ${
          qualifies ? "text-good" : "text-muted"
        }`}
      >
        Trade-in
        {qualifies && tradeSavings.total > 0
          ? ` · ${money(tradeSavings.total)} unlocked`
          : qualifies
            ? " · offer unlocked"
            : ""}
      </p>

      {traded ? (
        <div
          className={`rounded-xl border p-3 transition-colors ${
            qualifies
              ? "border-good/50 bg-good/10 shadow-[0_0_24px_rgba(34,197,94,0.18)]"
              : "border-border bg-surface-2"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium">{traded.name}</p>
              {qualifies && (
                <p className="mt-0.5 text-sm font-medium text-good">
                  {tradeSavings.total > 0
                    ? `${money(tradeSavings.total)} trade-in promo value`
                    : "Qualifies for a trade offer"}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() =>
                set({ tradeDeviceId: undefined, tradeTier: undefined })
              }
              className="shrink-0 rounded-lg px-2 py-0.5 text-sm text-muted transition-colors hover:text-accent"
            >
              Clear
            </button>
          </div>
          {summary && (
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              {summary.tier1.length > 0 && (
                <>
                  <span
                    className={`font-medium ${qualifies ? "text-good" : "text-foreground"}`}
                  >
                    Tier 1
                  </span>{" "}
                  on the {summary.tier1.join(" and ")} offer
                  {summary.tier1.length > 1 ? "s" : ""}.{" "}
                </>
              )}
              {summary.tier2.length > 0 && (
                <>
                  Tier 2 on the {summary.tier2.join(" and ")} offer
                  {summary.tier2.length > 1 ? "s" : ""}.
                </>
              )}
            </p>
          )}
          {qualifies && tradeSavings.titles.length > 0 && (
            <p className="mt-1.5 text-xs text-good">
              {tradeSavings.titles.join(" · ")}
            </p>
          )}
        </div>
      ) : entry.tradeTier === 2 ? (
        <div
          className={`rounded-xl border p-3 transition-colors ${
            qualifies
              ? "border-good/50 bg-good/10 shadow-[0_0_24px_rgba(34,197,94,0.18)]"
              : "border-border bg-surface-2"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-medium">Other smartphone (Tier 2)</p>
              {qualifies && (
                <p className="mt-0.5 text-sm font-medium text-good">
                  {tradeSavings.total > 0
                    ? `${money(tradeSavings.total)} trade-in promo value`
                    : "Qualifies for a trade offer"}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() =>
                set({ tradeTier: undefined, tradeDeviceId: undefined })
              }
              className="shrink-0 rounded-lg px-2 py-0.5 text-sm text-muted transition-colors hover:text-accent"
            >
              Clear
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1">
          <button
            type="button"
            onClick={() => {
              set({ tradeTier: undefined, tradeDeviceId: undefined });
              setOpen(false);
            }}
            className={`rounded-lg py-2 text-sm font-medium transition-colors ${
              !entry.tradeTier
                ? "bg-background text-foreground"
                : "text-muted hover:text-foreground"
            }`}
          >
            None
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="rounded-lg py-2 text-sm font-medium text-muted transition-colors hover:text-foreground"
          >
            Pick phone
          </button>
          <button
            type="button"
            onClick={() => {
              set({ tradeTier: 2, tradeDeviceId: undefined });
              setOpen(false);
            }}
            className="rounded-lg py-2 text-sm font-medium text-muted transition-colors hover:text-foreground"
          >
            Other
          </button>
        </div>
      )}

      {open && !traded && entry.tradeTier !== 2 && (
        <div className="mt-2 rounded-xl border border-border bg-surface-2 p-2">
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="What are they trading in?"
            className="mb-2 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none placeholder:text-muted/60"
          />
          <div className="max-h-64 overflow-y-auto">
            {matches.map((device) => (
              <button
                key={device.id}
                type="button"
                onClick={() => {
                  set({ tradeDeviceId: device.id, tradeTier: undefined });
                  setQuery("");
                  setOpen(false);
                }}
                className="block w-full rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-background"
              >
                {device.name}
              </button>
            ))}
            {matches.length === 0 && (
              <p className="py-4 text-center text-sm text-muted">
                Not listed — use “Other”, which the guide treats as Tier 2.
              </p>
            )}
          </div>
        </div>
      )}

      {entry.tradeTier === 2 && !traded && !qualifies && (
        <p className="mt-1.5 text-xs text-muted">
          Any smartphone not on a Tier 1 list. It typically pays about half.
        </p>
      )}
    </div>
  );
}
