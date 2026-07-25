"use client";

import { useMemo, useState } from "react";
import { Callout, StepHeading } from "@/components/ui";
import { DEVICES, getDevice } from "@/data/devices";
import type { DeviceKind, TradeTier } from "@/lib/engine/types";
import { money } from "@/lib/quote/math";
import type { StepProps } from "@/lib/quote/stepProps";

const KIND_LABELS: Record<DeviceKind, string> = {
  phone: "Phones",
  tablet: "Tablets",
  watch: "Watches",
  hotspot: "Hotspots",
  other: "Other",
};

const KIND_ORDER: DeviceKind[] = ["phone", "tablet", "watch", "hotspot", "other"];

export default function DevicesStep({ state, dispatch }: StepProps) {
  const [picking, setPicking] = useState(state.devices.length === 0);
  const [query, setQuery] = useState("");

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
        hint="Add every device on the order. Attaches like an iPad or a watch only show their offers once the phone is here too."
      />

      {state.devices.map((entry) => {
        const device = getDevice(entry.deviceId);
        if (!device) return null;
        return (
          <div
            key={entry.key}
            className="rounded-2xl border border-border bg-surface p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{device.name}</p>
                <p className="text-sm text-muted">{KIND_LABELS[device.kind]}</p>
              </div>
              <button
                type="button"
                onClick={() => dispatch({ type: "removeDevice", key: entry.key })}
                className="rounded-lg px-2 py-1 text-sm text-muted transition-colors hover:text-accent"
              >
                Remove
              </button>
            </div>

            <div className="mt-3">
              <p className="mb-1.5 text-xs uppercase tracking-wider text-muted">
                Trade-in
              </p>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1">
                {([undefined, 1, 2] as (TradeTier | undefined)[]).map((tier) => (
                  <button
                    key={String(tier)}
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: "patchDevice",
                        key: entry.key,
                        patch: { tradeTier: tier },
                      })
                    }
                    className={`rounded-lg py-2 text-sm font-medium transition-colors ${
                      entry.tradeTier === tier
                        ? "bg-background text-foreground"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    {tier === undefined ? "None" : `Tier ${tier}`}
                  </button>
                ))}
              </div>
              {entry.tradeTier === 2 && (
                <p className="mt-1.5 text-xs text-muted">
                  Tier 2 is any smartphone not on the Tier 1 list. It typically
                  pays half.
                </p>
              )}
            </div>

            <label className="mt-3 block">
              <span className="mb-1.5 block text-xs uppercase tracking-wider text-muted">
                Full retail price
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
                  placeholder="Needed for the monthly payment"
                  className="w-full bg-transparent outline-none placeholder:text-muted/60"
                />
              </span>
            </label>
            {entry.retail ? (
              <p className="mt-1.5 text-xs text-muted">
                {money(entry.retail / 36)}/mo over 36 months before credits.
              </p>
            ) : null}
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
                        className="rounded-lg px-3 py-2.5 text-left text-sm transition-colors hover:bg-surface-2"
                      >
                        {device.name}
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

      {state.devices.some((d) => d.tradeTier) && (
        <Callout title="Tier 1 is roughly the last four generations">
          The full Tier 1 list lives in the OST and differs slightly between the
          Apple, Samsung, and Android offers. Anything not on it is Tier 2.
        </Callout>
      )}
    </div>
  );
}
