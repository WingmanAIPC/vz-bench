"use client";

import { useState } from "react";
import { Callout, Checkbox, StepHeading } from "@/components/ui";
import { getDevice } from "@/data/devices";
import { describeReason } from "@/lib/engine";
import type { BlockedPromo, EvaluatedPromo } from "@/lib/engine/types";
import { money } from "@/lib/quote/math";
import type { StepProps } from "@/lib/quote/stepProps";

export default function PromosStep({ state, dispatch, engine }: StepProps) {
  const [showBlocked, setShowBlocked] = useState(false);

  const stack = engine.byDevice.flatMap((d) => d.bestStack);
  const deviceName = (key: string) => {
    const entry = state.devices.find((d) => d.key === key);
    return entry ? (getDevice(entry.deviceId)?.name ?? "Device") : "This order";
  };

  // Only conflicts are interesting here. Everything else was never in play.
  const displaced = engine.blocked.filter((b) =>
    b.reasons.some((r) => r.kind === "conflict"),
  );
  const otherBlocked = engine.blocked.filter(
    (b) => !b.reasons.some((r) => r.kind === "conflict"),
  );

  if (state.devices.length === 0) {
    return (
      <div>
        <StepHeading title="What they qualify for" />
        <Callout tone="warn" title="No devices yet">
          Go back a step and add what they&apos;re buying. Offers attach to a
          purchase, so there is nothing to check against.
        </Callout>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <StepHeading
        title="What they qualify for"
        hint={`${stack.length} offer${stack.length === 1 ? "" : "s"} apply, worth ${money(engine.total)} in credits.`}
      />

      {stack.length === 0 && (
        <Callout tone="warn" title="Nothing applies to this combination">
          Check the near-misses below, or reconsider the plan and trade.
        </Callout>
      )}

      {engine.byDevice.map((device) => {
        if (!device.bestStack.length) return null;
        return (
          <section key={device.deviceKey}>
            <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
              {deviceName(device.deviceKey)}
            </h3>
            <div className="grid gap-2">
              {device.bestStack.map((item) => (
                <AppliedPromo
                  key={`${item.deviceKey}:${item.promo.id}`}
                  item={item}
                  checked={state.checkedNotes}
                  onToggleNote={(id) => dispatch({ type: "toggleNote", id })}
                />
              ))}
            </div>
          </section>
        );
      })}

      {engine.nearMisses.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-warn">
            One condition away
          </h3>
          <div className="grid gap-2">
            {engine.nearMisses.map((miss) => (
              <div
                key={`${miss.deviceKey}:${miss.promo.id}`}
                className="rounded-2xl border border-warn/30 bg-warn/10 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="font-medium">{miss.promo.title}</span>
                  <span className="shrink-0 font-semibold tabular-nums text-warn">
                    +{money(miss.valueIfUnblocked)}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted">{miss.fix}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {displaced.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
            Given up by this combination
          </h3>
          <div className="grid gap-2">
            {displaced.map((entry) => (
              <div
                key={`${entry.deviceKey}:${entry.promo.id}`}
                className="rounded-2xl border border-border bg-surface p-4"
              >
                <p className="font-medium text-muted line-through">
                  {entry.promo.title}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {describeReason(entry.reasons[0])}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {otherBlocked.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowBlocked((v) => !v)}
            className="w-full rounded-xl border border-dashed border-border py-3 text-sm text-muted transition-colors hover:text-foreground"
          >
            {showBlocked ? "Hide" : "Show"} {otherBlocked.length}{" "}
            that don&apos;t apply
          </button>
          {showBlocked && (
            <div className="mt-2 grid gap-2">
              {otherBlocked.map((entry) => (
                <BlockedRow
                  key={`${entry.deviceKey}:${entry.promo.id}`}
                  entry={entry}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function AppliedPromo({
  item,
  checked,
  onToggleNote,
}: {
  item: EvaluatedPromo;
  checked: string[];
  onToggleNote: (id: string) => void;
}) {
  const notes = item.promo.requires.notes ?? [];

  return (
    <div className="rounded-2xl border border-good/30 bg-good/5 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{item.promo.title}</p>
          <p className="mt-0.5 text-sm text-muted">OST {item.promo.ost}</p>
        </div>
        <span className="shrink-0 text-right">
          {item.promo.valuesPending ? (
            <span className="text-sm font-medium text-warn">check OST</span>
          ) : (
            <>
              <span className="text-lg font-semibold tabular-nums text-good">
                {item.value.isMaximum ? "up to " : ""}
                {money(item.value.amountOff)}
              </span>
              {item.value.termMonths > 0 && (
                <span className="block text-xs text-muted">
                  over {item.value.termMonths} mo
                </span>
              )}
            </>
          )}
        </span>
      </div>

      {item.promo.valuesPending && (
        <p className="mt-2 rounded-lg bg-warn/10 p-2.5 text-sm leading-relaxed text-warn">
          They qualify, but this offer&apos;s payout table has not been entered
          into the app yet. Look it up in OST {item.promo.ost} before quoting a
          number.
        </p>
      )}

      {notes.length > 0 && (
        <div className="mt-3 border-t border-border pt-2">
          <p className="mb-1 px-2 text-xs uppercase tracking-wider text-muted">
            Confirm by hand
          </p>
          {notes.map((note, index) => {
            const id = `${item.promo.id}::${index}`;
            return (
              <Checkbox
                key={id}
                checked={checked.includes(id)}
                onChange={() => onToggleNote(id)}
              >
                {note}
              </Checkbox>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BlockedRow({ entry }: { entry: BlockedPromo }) {
  return (
    <div className="rounded-xl border border-border bg-surface px-4 py-3">
      <p className="text-sm font-medium text-muted">{entry.promo.title}</p>
      <ul className="mt-1 grid gap-0.5">
        {entry.reasons.map((reason, index) => (
          <li key={index} className="text-sm text-muted/80">
            {describeReason(reason)}
          </li>
        ))}
      </ul>
    </div>
  );
}
