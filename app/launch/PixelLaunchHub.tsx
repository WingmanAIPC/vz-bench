"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { PIXEL_11_LAUNCH } from "@/config/launch";
import { getDevice } from "@/data/devices";
import { daysLabel } from "@/lib/launch/dates";
import {
  pixelLaunchDeals,
  type PixelLaunchDeal,
} from "@/lib/launch/pixelSeeds";
import {
  pixelSpiffSnapshot,
  type PixelSpiffKind,
  type PixelSpiffLog,
} from "@/lib/launch/pixelSpiff";
import { useSpiffLogs } from "@/lib/launch/pixelSpiffStore";
import { dispatchDraft } from "@/lib/quote/draftStore";
import { money } from "@/lib/quote/math";
import type { SavedQuote } from "@/lib/quotes/store";

export default function PixelLaunchHub({
  quotes,
  repId,
  asOf,
}: {
  quotes: SavedQuote[];
  repId: string;
  asOf: string;
}) {
  const router = useRouter();
  const [attachWatch, setAttachWatch] = useState(false);
  const { logs, add, remove } = useSpiffLogs(repId);
  const [showLog, setShowLog] = useState(false);

  const event = PIXEL_11_LAUNCH;
  const snapshot = useMemo(
    () => pixelSpiffSnapshot(quotes, logs, asOf, event),
    [quotes, logs, asOf, event],
  );
  const deals = useMemo(() => pixelLaunchDeals(attachWatch), [attachWatch]);

  const startDeal = (deal: PixelLaunchDeal) => {
    dispatchDraft({ type: "seedFromPitch", state: deal.seedState });
    router.push("/quote?s=devices");
  };

  const maxStretch = event.spiff.stretch.at(-1)?.units ?? 10;
  const progress = Math.min(1, snapshot.units / maxStretch);

  return (
    <div className="grid gap-5">
      <section>
        <h2 className="text-xl font-semibold tracking-tight">Push Pixel 11</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted">
          Preorder is live. SPIFF pays $30 a unit after 2, plus stretch at 5 and
          10.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <ClockCard
            label="SPIFF"
            value={daysLabel(snapshot.daysLeft)}
            detail="through Sep 8"
            warn={(snapshot.daysLeft ?? 99) < 7}
          />
          <ClockCard
            label="$1,100 trade"
            value={daysLabel(snapshot.urgencyDaysLeft)}
            detail="new line · Sep 2"
            warn
          />
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Your SPIFF
          </p>
          <p className="text-xs font-semibold">
            {snapshot.units} unit{snapshot.units === 1 ? "" : "s"}
          </p>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-border">
          <div
            className="h-full rounded-full bg-accent"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
        <div className="mt-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-3xl font-semibold tabular-nums">
              {money(snapshot.payout.total)}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {snapshot.units < event.spiff.qualifyingThreshold
                ? `${event.spiff.qualifyingThreshold - snapshot.units} more to unlock $30/unit`
                : `${money(snapshot.payout.perUnit)} per-unit${
                    snapshot.payout.stretch
                      ? ` + ${money(snapshot.payout.stretch)} stretch`
                      : ""
                  }`}
            </p>
          </div>
          {snapshot.nextStretch ? (
            <div className="text-right">
              <p className="text-sm font-semibold text-warn">
                {snapshot.nextStretch.need} to stretch
              </p>
              <p className="text-xs text-muted">
                +{money(snapshot.nextStretch.extra)} at the next tier
              </p>
            </div>
          ) : snapshot.units >= 10 ? (
            <p className="text-xs font-semibold text-good">
              10-unit stretch unlocked
            </p>
          ) : null}
        </div>
      </section>

      <section className="grid gap-2.5">
        {deals.map((deal) => (
          <button
            key={deal.id}
            type="button"
            onClick={() => startDeal(deal)}
            className="rounded-2xl border border-border bg-surface p-4 text-left transition-colors hover:bg-surface-2"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold tracking-tight">{deal.title}</p>
              {deal.urgency ? (
                <span className="shrink-0 rounded-full bg-warn/15 px-2 py-0.5 text-xs font-medium text-warn">
                  {deal.urgency}
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-sm text-muted">{deal.detail}</p>
            <p className="mt-2 text-sm leading-relaxed">{deal.pitch}</p>
          </button>
        ))}
      </section>

      <label className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-4">
        <input
          type="checkbox"
          className="mt-1 h-4 w-4 accent-[var(--accent)]"
          checked={attachWatch}
          onChange={(event) => setAttachWatch(event.target.checked)}
        />
        <span>
          <span className="block font-semibold">Add Pixel Watch 5 at $0/mo</span>
          <span className="mt-0.5 block text-sm leading-relaxed text-muted">
            BMSM: one Pixel/Moto phone covers one watch and one tablet. Ends Sep
            2.
          </span>
        </span>
      </label>

      <section>
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            Quick-log a sale
          </p>
          <button
            type="button"
            className="text-sm font-semibold text-accent"
            onClick={() => setShowLog(true)}
          >
            Log unlocked / POS
          </button>
        </div>
        <p className="text-xs leading-relaxed text-muted">
          Fulfilled Pixel 11 quotes count automatically. Use this for unlocked
          activations or deals that never went through the wizard.
        </p>
        <ul className="mt-3 grid gap-2">
          {logs.length === 0 ? (
            <li className="text-sm text-muted">No manual logs yet.</li>
          ) : (
            logs.map((log) => (
              <li
                key={log.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2.5"
              >
                <div>
                  <p className="text-sm font-semibold">
                    {getDevice(log.deviceId)?.name ?? log.deviceId}
                  </p>
                  <p className="text-xs text-muted">
                    {log.kind === "unlocked" ? "Unlocked" : "Postpaid"} ·{" "}
                    {log.soldOnISO}
                  </p>
                </div>
                <button
                  type="button"
                  className="text-xs font-medium text-muted hover:text-accent"
                  onClick={() => remove(log.id)}
                >
                  Remove
                </button>
              </li>
            ))
          )}
        </ul>
      </section>

      <p className="rounded-xl bg-surface/60 p-3.5 text-xs leading-relaxed text-muted">
        {event.spiff.topPerformerNote}
      </p>

      {showLog ? (
        <LogSaleSheet
          asOf={asOf}
          onClose={() => setShowLog(false)}
          onSave={(log) => {
            add(log);
            setShowLog(false);
          }}
        />
      ) : null}
    </div>
  );
}

function ClockCard({
  label,
  value,
  detail,
  warn,
}: {
  label: string;
  value: string;
  detail: string;
  warn?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-3.5 ${
        warn
          ? "border-accent/35 bg-accent-soft/45"
          : "border-border bg-surface"
      }`}
    >
      <p className="text-xs font-medium uppercase tracking-wider text-muted">
        {label}
      </p>
      <p
        className={`mt-1 text-base font-semibold ${warn ? "text-accent" : ""}`}
      >
        {value}
      </p>
      <p className="mt-0.5 text-xs text-muted">{detail}</p>
    </div>
  );
}

function LogSaleSheet({
  asOf,
  onClose,
  onSave,
}: {
  asOf: string;
  onClose: () => void;
  onSave: (log: PixelSpiffLog) => void;
}) {
  const [deviceId, setDeviceId] = useState(PIXEL_11_LAUNCH.deviceIds[1]);
  const [kind, setKind] = useState<PixelSpiffKind>("unlocked");
  const [soldOnISO, setSoldOnISO] = useState(asOf);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center">
      <form
        className="w-full max-w-md rounded-2xl border border-border bg-background p-5"
        onSubmit={(event) => {
          event.preventDefault();
          onSave({
            id: crypto.randomUUID(),
            soldOnISO,
            deviceId,
            kind,
          });
        }}
      >
        <h3 className="text-lg font-semibold">Log Pixel sale</h3>
        <label className="mt-4 block text-sm">
          <span className="text-muted">Device</span>
          <select
            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2"
            value={deviceId}
            onChange={(event) => setDeviceId(event.target.value)}
          >
            {PIXEL_11_LAUNCH.deviceIds.map((id) => (
              <option key={id} value={id}>
                {getDevice(id)?.name ?? id}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-3 block text-sm">
          <span className="text-muted">Type</span>
          <select
            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2"
            value={kind}
            onChange={(event) =>
              setKind(event.target.value as PixelSpiffKind)
            }
          >
            <option value="unlocked">Activated unlocked</option>
            <option value="postpaid">Postpaid</option>
          </select>
        </label>
        <label className="mt-3 block text-sm">
          <span className="text-muted">Sold on</span>
          <input
            type="date"
            className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2"
            value={soldOnISO}
            onChange={(event) => setSoldOnISO(event.target.value)}
          />
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            className="rounded-xl px-4 py-2 text-sm font-medium text-muted"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white"
          >
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
