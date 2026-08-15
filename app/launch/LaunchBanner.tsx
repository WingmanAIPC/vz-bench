"use client";

import Link from "next/link";
import { useMemo } from "react";
import { PIXEL_11_LAUNCH } from "@/config/launch";
import { pixelSpiffSnapshot } from "@/lib/launch/pixelSpiff";
import { useSpiffLogs } from "@/lib/launch/pixelSpiffStore";
import { money } from "@/lib/quote/math";
import type { SavedQuote } from "@/lib/quotes/store";

export default function LaunchBanner({
  quotes,
  repId,
  asOf,
}: {
  quotes: SavedQuote[];
  repId: string;
  asOf: string;
}) {
  const { logs } = useSpiffLogs(repId);
  const snapshot = useMemo(
    () => pixelSpiffSnapshot(quotes, logs, asOf, PIXEL_11_LAUNCH),
    [quotes, logs, asOf],
  );
  const event = PIXEL_11_LAUNCH;

  return (
    <Link
      href="/launch"
      className="relative block overflow-hidden rounded-[18px] border border-white/20 bg-gradient-to-br from-[#c70d14] to-[#7a050a] p-[18px] text-white"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="rounded-full border border-white/55 bg-white/16 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide">
          Launch
        </span>
        <span className="text-white/70" aria-hidden>
          ›
        </span>
      </div>
      <p className="mt-2 text-lg font-semibold tracking-tight">{event.title}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-semibold">
          {snapshot.units} unit{snapshot.units === 1 ? "" : "s"}
        </span>
        {snapshot.nextStretch ? (
          <span className="text-white/85">
            {snapshot.nextStretch.need} to {money(snapshot.nextStretch.extra)}{" "}
            stretch
          </span>
        ) : (
          <span className="text-white/85">{money(snapshot.payout.total)}</span>
        )}
      </div>
      {snapshot.urgencyDaysLeft != null && snapshot.urgencyDaysLeft >= 0 ? (
        <p className="mt-1.5 text-xs font-medium text-white/90">
          {event.urgencyLabel ?? "Hot offer"} —{" "}
          {snapshot.urgencyDaysLeft === 0
            ? "ends today"
            : `${snapshot.urgencyDaysLeft} day${
                snapshot.urgencyDaysLeft === 1 ? "" : "s"
              } left`}
        </p>
      ) : null}
    </Link>
  );
}
