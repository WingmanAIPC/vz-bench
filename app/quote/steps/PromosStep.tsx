"use client";

import { useEffect, useRef, useState } from "react";
import { Callout, Checkbox, StepHeading } from "@/components/ui";
import { getDevice } from "@/data/devices";
import { describeReason } from "@/lib/engine";
import type {
  BlockedPromo,
  EvaluatedPromo,
  NearMiss,
} from "@/lib/engine/types";
import { money } from "@/lib/quote/math";
import {
  appliedFirmTotal,
  isPromoApplied,
  notesComplete,
} from "@/lib/quote/promoApply";
import type { StepProps } from "@/lib/quote/stepProps";

export default function PromosStep({ state, dispatch, engine }: StepProps) {
  const [showBlocked, setShowBlocked] = useState(false);
  const [justApplied, setJustApplied] = useState<string | null>(null);

  const stack = engine.byDevice.flatMap((d) => d.bestStack);
  const appliedTotal = appliedFirmTotal(stack, state.appliedPromos);
  const appliedCount = stack.filter((item) =>
    isPromoApplied(state.appliedPromos, item.deviceKey, item.promo.id),
  ).length;

  const deviceName = (key: string) => {
    const entry = state.devices.find((d) => d.key === key);
    return entry ? (getDevice(entry.deviceId)?.name ?? "Device") : "This order";
  };

  const displaced = engine.blocked.filter((b) =>
    b.reasons.some((r) => r.kind === "conflict"),
  );
  const otherBlocked = engine.blocked.filter(
    (b) => !b.reasons.some((r) => r.kind === "conflict"),
  );

  function markApplied(deviceKey: string, promoId: string) {
    const key = `${deviceKey}::${promoId}`;
    setJustApplied(key);
    if (!isPromoApplied(state.appliedPromos, deviceKey, promoId)) {
      dispatch({ type: "toggleAppliedPromo", deviceKey, promoId });
    }
  }

  function toggleApplied(deviceKey: string, promoId: string) {
    const applying = !isPromoApplied(state.appliedPromos, deviceKey, promoId);
    dispatch({ type: "toggleAppliedPromo", deviceKey, promoId });
    if (applying) setJustApplied(`${deviceKey}::${promoId}`);
  }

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
        hint={`${appliedCount} of ${stack.length} offer${stack.length === 1 ? "" : "s"} applied · ${money(appliedTotal)} in the total.`}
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
                  applied={isPromoApplied(
                    state.appliedPromos,
                    item.deviceKey,
                    item.promo.id,
                  )}
                  animate={
                    justApplied === `${item.deviceKey}::${item.promo.id}`
                  }
                  onToggleNote={(id) => dispatch({ type: "toggleNote", id })}
                  onApply={() => markApplied(item.deviceKey, item.promo.id)}
                  onToggle={() =>
                    toggleApplied(item.deviceKey, item.promo.id)
                  }
                  onAnimEnd={() => setJustApplied(null)}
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
          <p className="mb-2 text-sm text-muted">
            Tap to make the minimum change on that line — not the whole account.
          </p>
          <div className="grid gap-2">
            {engine.nearMisses.map((miss) => (
              <NearMissButton
                key={`${miss.deviceKey}:${miss.promo.id}`}
                miss={miss}
                deviceLabel={deviceName(miss.deviceKey)}
                onApply={() => {
                  dispatch({ type: "applyNearMiss", miss });
                  setJustApplied(`${miss.deviceKey}::${miss.promo.id}`);
                }}
              />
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
  applied,
  animate,
  onToggleNote,
  onApply,
  onToggle,
  onAnimEnd,
}: {
  item: EvaluatedPromo;
  checked: string[];
  applied: boolean;
  animate: boolean;
  onToggleNote: (id: string) => void;
  onApply: () => void;
  onToggle: () => void;
  onAnimEnd: () => void;
}) {
  const notes = item.promo.requires.notes ?? [];
  const ready = notesComplete(item.promo.id, notes.length, checked);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!animate) return;
    const node = cardRef.current;
    if (!node) return;
    const done = () => onAnimEnd();
    node.addEventListener("animationend", done);
    return () => node.removeEventListener("animationend", done);
  }, [animate, onAnimEnd]);

  return (
    <div
      ref={cardRef}
      className={`rounded-2xl border p-4 transition-colors ${
        applied
          ? "border-good/50 bg-good/10"
          : "border-good/30 bg-good/5"
      } ${animate ? "promo-apply-success" : ""}`}
    >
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
                onChange={() => {
                  const nextChecked = checked.includes(id)
                    ? checked.filter((n) => n !== id)
                    : [...checked, id];
                  onToggleNote(id);
                  if (
                    notesComplete(item.promo.id, notes.length, nextChecked) &&
                    !applied
                  ) {
                    onApply();
                  }
                }}
              >
                {note}
              </Checkbox>
            );
          })}
        </div>
      )}

      <div className="mt-3">
        {applied ? (
          <button
            type="button"
            onClick={onToggle}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-good/40 bg-good/20 px-4 py-2.5 text-sm font-medium text-good transition-opacity hover:opacity-90"
          >
            <span aria-hidden>✓</span>
            Applied to total — tap to remove
          </button>
        ) : notes.length > 0 && !ready ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-2.5 text-center text-sm text-muted">
            Check every box above to apply this offer
          </p>
        ) : (
          <button
            type="button"
            onClick={onApply}
            disabled={item.promo.valuesPending}
            className="w-full rounded-xl bg-good px-4 py-2.5 text-sm font-semibold text-background transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            Apply {money(item.value.amountOff)} to total
          </button>
        )}
      </div>
    </div>
  );
}

function NearMissButton({
  miss,
  deviceLabel,
  onApply,
}: {
  miss: NearMiss;
  deviceLabel: string;
  onApply: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onApply}
      className="w-full rounded-2xl border border-warn/40 bg-warn/10 p-4 text-left transition-colors hover:border-warn/70 hover:bg-warn/15 active:scale-[0.99]"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="font-medium">{miss.promo.title}</span>
        <span className="shrink-0 font-semibold tabular-nums text-warn">
          +{money(miss.valueIfUnblocked)}
        </span>
      </div>
      <p className="mt-1 text-sm text-muted">{miss.fix}</p>
      <p className="mt-2 text-xs font-medium text-warn">
        Apply on {deviceLabel} only →
      </p>
    </button>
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
