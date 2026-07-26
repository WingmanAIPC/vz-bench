"use client";

import { useMemo, useState } from "react";
import DeviceBadge from "@/components/DeviceBadge";
import { Callout, StepHeading } from "@/components/ui";
import { SIMPLICITY_FINANCING_TERMS } from "@/config/pricing";
import { DEVICES, getDevice } from "@/data/devices";
import {
  TRADE_DEVICES,
  getTradeDevice,
  tradeTierSummary,
} from "@/data/tradeTiers";
import type { DeviceKind } from "@/lib/engine/types";
import { money } from "@/lib/quote/math";
import type { DeviceMode, QuoteDeviceState } from "@/lib/quote/state";
import type { StepProps } from "@/lib/quote/stepProps";

const KIND_LABELS: Record<DeviceKind, string> = {
  phone: "Phones",
  tablet: "Tablets",
  watch: "Watches",
  hotspot: "Hotspots",
  other: "Other",
};

const KIND_ORDER: DeviceKind[] = ["phone", "tablet", "watch", "hotspot", "other"];

const MODE_OPTIONS: { id: DeviceMode; label: string; detail: string }[] = [
  {
    id: "keep-current",
    label: "Keep current phone",
    detail: "BYOD — switching carriers with the phone they already have.",
  },
  {
    id: "finance",
    label: "Finance new phone",
    detail: "Monthly payments on the Verizon or Best Buy bill.",
  },
  {
    id: "outright",
    label: "Pay outright",
    detail: "One-time purchase at Best Buy, before tax.",
  },
];

export default function DevicesStep({ state, dispatch }: StepProps) {
  const [picking, setPicking] = useState(state.devices.length === 0);
  const [query, setQuery] = useState("");
  const isSimplicity = state.planTier === "simplicity";
  const termMonths = isSimplicity ? state.simplicityFinancingMonths : 36;

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return DEVICES.filter(
      (d) => !needle || d.name.toLowerCase().includes(needle),
    );
  }, [query]);

  const grouped = useMemo(() => {
    const map = new Map<DeviceKind, typeof DEVICES>();
    for (const device of matches) {
      const list = map.get(device.kind) ?? [];
      list.push(device);
      map.set(device.kind, list);
    }
    return map;
  }, [matches]);

  return (
    <div className="grid gap-3">
      <StepHeading
        title="What are they buying?"
        hint="Add every device on the order. For each one, say whether they are keeping their current phone, financing a new one, or paying outright."
      />

      {state.devices.some((d) => {
        const kind = getDevice(d.deviceId)?.kind;
        return kind === "tablet" || kind === "watch";
      }) && (
        <Callout title="Connected-device service">
          Tablets and watches are not smartphone lines. Go back to Plan to pick
          the tablet tier (Welcome / Unlimited / Plus). Watches always use
          Number Share; 50% seats come from the phone plan automatically.
        </Callout>
      )}

      {isSimplicity && (
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="mb-2 text-xs uppercase tracking-wider text-muted">
            Simplicity financing term
          </p>
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-surface-2 p-1">
            {SIMPLICITY_FINANCING_TERMS.map((months) => (
              <button
                key={months}
                type="button"
                onClick={() =>
                  dispatch({
                    type: "set",
                    patch: { simplicityFinancingMonths: months },
                  })
                }
                className={`rounded-lg py-2 text-sm font-medium transition-colors ${
                  state.simplicityFinancingMonths === months
                    ? "bg-background text-foreground"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {months} mo
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">
            Handset payments go on the Best Buy bill over the term you pick.
          </p>
        </div>
      )}

      {state.devices.map((entry) => {
        const device = getDevice(entry.deviceId);
        if (!device) return null;
        const mode = entry.deviceMode ?? "finance";
        return (
          <div
            key={entry.key}
            className="rounded-2xl border border-border bg-surface p-4"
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
                onClick={() => dispatch({ type: "removeDevice", key: entry.key })}
                className="rounded-lg px-2 py-1 text-sm text-muted transition-colors hover:text-accent"
              >
                Remove
              </button>
            </div>

            <DeviceModePicker
              mode={mode}
              onChange={(deviceMode) =>
                dispatch({
                  type: "patchDevice",
                  key: entry.key,
                  patch: { deviceMode },
                })
              }
            />

            {mode !== "keep-current" && (
              <>
                {mode === "finance" && <TradeInPicker entry={entry} dispatch={dispatch} />}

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
                        dispatch({
                          type: "patchDevice",
                          key: entry.key,
                          patch: {
                            retail: event.target.value
                              ? Number(event.target.value)
                              : undefined,
                          },
                        })
                      }
                      placeholder={
                        mode === "outright"
                          ? "One-time at Best Buy"
                          : "Needed for the monthly payment"
                      }
                      className="w-full bg-transparent outline-none placeholder:text-muted/60"
                    />
                  </span>
                </label>
                {entry.retail && mode === "finance" ? (
                  <p className="mt-1.5 text-xs text-muted">
                    {money(entry.retail / termMonths)}/mo over {termMonths} months
                    before credits
                    {isSimplicity ? " on the Best Buy bill" : " on Verizon"}.
                  </p>
                ) : null}
                {entry.retail && mode === "outright" ? (
                  <p className="mt-1.5 text-xs text-muted">
                    {money(entry.retail)} one-time at Best Buy, before tax.
                  </p>
                ) : null}
              </>
            )}

            {mode === "keep-current" && (
              <p className="mt-3 text-sm text-muted">
                No device payment — they are keeping this phone and switching
                service only.
              </p>
            )}
          </div>
        );
      })}

      {!picking && (
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="rounded-2xl border border-dashed border-border py-4 text-sm font-medium text-muted transition-colors hover:text-foreground"
        >
          + Add a device
        </button>
      )}

      {picking && (
        <div className="rounded-2xl border border-border bg-surface p-3">
          <div className="mb-3 flex items-center gap-2">
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search devices…"
              className="w-full rounded-xl border border-border bg-background px-3 py-2.5 outline-none placeholder:text-muted/60"
            />
            <button
              type="button"
              onClick={() => setPicking(false)}
              className="shrink-0 rounded-lg px-3 py-2 text-sm text-muted"
            >
              Done
            </button>
          </div>

          <div className="max-h-96 overflow-y-auto">
            {KIND_ORDER.map((kind) => {
              const list = grouped.get(kind);
              if (!list?.length) return null;
              return (
                <div key={kind} className="mb-3">
                  <p className="mb-1 px-1 text-xs uppercase tracking-wider text-muted">
                    {KIND_LABELS[kind]}
                  </p>
                  <div className="grid gap-1">
                    {list.map((device) => (
                      <button
                        key={device.id}
                        type="button"
                        onClick={() => {
                          dispatch({ type: "addDevice", deviceId: device.id });
                          setQuery("");
                          setPicking(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-2"
                      >
                        <DeviceBadge
                          brand={device.brand}
                          kind={device.kind}
                          size="sm"
                        />
                        <span>{device.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            {matches.length === 0 && (
              <p className="py-6 text-center text-sm text-muted">
                No device matches “{query}”.
              </p>
            )}
          </div>
        </div>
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

function DeviceModePicker({
  mode,
  onChange,
}: {
  mode: DeviceMode;
  onChange: (mode: DeviceMode) => void;
}) {
  return (
    <div className="mt-3">
      <p className="mb-1.5 text-xs uppercase tracking-wider text-muted">
        What are they doing with this device?
      </p>
      <div className="grid gap-1 rounded-xl bg-surface-2 p-1">
        {MODE_OPTIONS.map((option) => (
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

function TradeInPicker({
  entry,
  dispatch,
}: {
  entry: QuoteDeviceState;
  dispatch: StepProps["dispatch"];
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

  function set(patch: Partial<QuoteDeviceState>) {
    dispatch({ type: "patchDevice", key: entry.key, patch });
  }

  return (
    <div className="mt-3">
      <p className="mb-1.5 text-xs uppercase tracking-wider text-muted">
        Trade-in
      </p>

      {traded ? (
        <div className="rounded-xl border border-border bg-surface-2 p-3">
          <div className="flex items-start justify-between gap-3">
            <p className="font-medium">{traded.name}</p>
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
                  <span className="font-medium text-foreground">Tier 1</span> on
                  the {summary.tier1.join(" and ")} offer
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
            className={`rounded-lg py-2 text-sm font-medium transition-colors ${
              entry.tradeTier === 2
                ? "bg-background text-foreground"
                : "text-muted hover:text-foreground"
            }`}
          >
            Other
          </button>
        </div>
      )}

      {open && !traded && (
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

      {entry.tradeTier === 2 && !traded && (
        <p className="mt-1.5 text-xs text-muted">
          Any smartphone not on a Tier 1 list. It typically pays about half.
        </p>
      )}
    </div>
  );
}
