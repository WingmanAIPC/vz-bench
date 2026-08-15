"use client";

import { useMemo, useState, type ReactNode } from "react";
import {
  IconConnected,
  IconNewLine,
  IconRebate,
  IconStandalone,
  IconTrade,
} from "@/components/NavIcons";
import {
  GROUP_LABELS,
  GROUP_ORDER,
  type PromoGroup,
  type PromoView,
} from "@/lib/promoView";
import type { Channel } from "@/lib/engine/types";

const GROUP_ICONS: Record<PromoGroup, ReactNode> = {
  trade: <IconTrade />,
  "new-line": <IconNewLine />,
  "connected-device": <IconConnected />,
  standalone: <IconStandalone />,
  rebate: <IconRebate />,
};

const DEVICE_PREVIEW = 8;

export default function PromoBrowser({
  promos,
  asOf,
}: {
  promos: PromoView[];
  asOf: string;
}) {
  const [channel, setChannel] = useState<Channel>("omni");
  const [query, setQuery] = useState("");
  const [showExpired, setShowExpired] = useState(false);
  const [endingOnly, setEndingOnly] = useState(false);
  const [open, setOpen] = useState<Set<string>>(new Set());

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return promos.filter((promo) => {
      if (!promo.channels.includes(channel)) return false;
      if ((promo.expired || promo.notYetActive) && !showExpired) return false;
      if (endingOnly && !promo.endingSoon) return false;
      if (needle && !promo.search.includes(needle)) return false;
      return true;
    });
  }, [promos, channel, query, showExpired, endingOnly]);

  const endingCount = promos.filter(
    (p) => p.endingSoon && !p.expired && p.channels.includes(channel),
  ).length;

  const grouped = useMemo(() => {
    const map = new Map<PromoGroup, PromoView[]>();
    for (const promo of visible) {
      const list = map.get(promo.group) ?? [];
      list.push(promo);
      map.set(promo.group, list);
    }
    return map;
  }, [visible]);

  const expiredCount = promos.filter(
    (p) => p.expired && p.channels.includes(channel),
  ).length;

  const toggle = (id: string) =>
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div>
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-surface p-1">
        {(["coreblue", "omni"] as Channel[]).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setChannel(option)}
            className={`rounded-lg py-2.5 text-sm font-medium transition-colors ${
              channel === option
                ? "bg-surface-2 text-foreground"
                : "text-muted hover:text-foreground"
            }`}
          >
            {option === "coreblue" ? "CoreBlue" : "Omni"}
          </button>
        ))}
      </div>

      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search device, OST, condition…"
        className="mb-3 w-full rounded-xl border border-border bg-surface px-4 py-3 text-base outline-none placeholder:text-muted focus:border-muted"
      />

      {endingCount > 0 && (
        <button
          type="button"
          onClick={() => setEndingOnly((v) => !v)}
          aria-pressed={endingOnly}
          className={`mb-5 rounded-full border px-3 py-1.5 text-sm transition-colors ${
            endingOnly
              ? "border-warn bg-warn/15 text-warn"
              : "border-border text-muted hover:text-foreground"
          }`}
        >
          Ending soon · {endingCount}
        </button>
      )}

      {visible.length === 0 && (
        <p className="py-10 text-center text-sm text-muted">
          Nothing matches in {channel === "coreblue" ? "CoreBlue" : "Omni"}.
        </p>
      )}

      {GROUP_ORDER.map((group) => {
        const list = grouped.get(group);
        if (!list?.length) return null;
        return (
          <section key={group} className="mb-6">
            <h2 className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted">
              <span className="text-muted/80">{GROUP_ICONS[group]}</span>
              {GROUP_LABELS[group]}
              <span className="text-border">·</span>
              <span className="normal-case tracking-normal">{list.length}</span>
            </h2>
            <div className="grid gap-2">
              {list.map((promo) => (
                <PromoCard
                  key={promo.id}
                  promo={promo}
                  asOf={asOf}
                  open={open.has(promo.id)}
                  onToggle={() => toggle(promo.id)}
                />
              ))}
            </div>
          </section>
        );
      })}

      {expiredCount > 0 && (
        <button
          type="button"
          onClick={() => setShowExpired((v) => !v)}
          className="mt-2 w-full rounded-xl border border-dashed border-border py-3 text-sm text-muted transition-colors hover:text-foreground"
        >
          {showExpired ? "Hide" : "Show"} {expiredCount} expired
        </button>
      )}
    </div>
  );
}

function PromoCard({
  promo,
  asOf,
  open,
  onToggle,
}: {
  promo: PromoView;
  asOf: string;
  open: boolean;
  onToggle: () => void;
}) {
  const [showAllDevices, setShowAllDevices] = useState(false);
  const daysLeft = promo.effectiveThrough
    ? Math.round(
        (Date.parse(promo.effectiveThrough) - Date.parse(asOf)) / 86_400_000,
      )
    : null;

  const deviceNames = promo.deviceNames;
  const truncated =
    !showAllDevices && deviceNames.length > DEVICE_PREVIEW
      ? deviceNames.slice(0, DEVICE_PREVIEW)
      : deviceNames;

  return (
    <div
      className={`overflow-hidden rounded-2xl border bg-surface ${
        promo.expired ? "border-border opacity-50" : "border-border"
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-surface-2"
        aria-expanded={open}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold tracking-tight">{promo.title}</span>
            {!promo.expired && daysLeft !== null && (
              <Tag tone={endsInTone(daysLeft)}>
                {daysLeft <= 0
                  ? "ends today"
                  : daysLeft === 1
                    ? "ends in 1 day"
                    : `ends in ${daysLeft} days`}
              </Tag>
            )}
            {!promo.expired && daysLeft === null && promo.endingSoon && (
              <Tag tone="warn">ending soon</Tag>
            )}
            {promo.valuesPending && (
              <Tag tone="warn">amount not encoded</Tag>
            )}
            {!promo.verified && !promo.valuesPending && (
              <Tag tone="warn">unverified</Tag>
            )}
          </div>
          <p className="mt-1 text-sm text-muted">
            OST {promo.ost}
            {promo.indirectOst && promo.indirectOst !== promo.ost
              ? ` · Indirect ${promo.indirectOst}`
              : ""}
            {promo.expired && ` · ended ${promo.effectiveThrough}`}
            {promo.notYetActive &&
              promo.effectiveFrom &&
              ` · starts ${promo.effectiveFrom}`}
          </p>
        </div>
        <span
          className={`mt-1 shrink-0 text-muted transition-transform ${
            open ? "rotate-45" : ""
          }`}
          aria-hidden
        >
          +
        </span>
      </button>

      {open && (
        <div className="border-t border-border px-4 pb-4 pt-3">
          <ul className="grid gap-1.5">
            {promo.conditions.map((condition) => (
              <li key={condition} className="text-sm text-foreground">
                {condition}
              </li>
            ))}
          </ul>

          {deviceNames.length > 0 && (
            <div className="mt-3">
              <p className="mb-1 text-xs uppercase tracking-wider text-muted">
                Eligible devices
              </p>
              <p className="text-sm leading-relaxed text-foreground">
                {truncated.join(" · ")}
              </p>
              {deviceNames.length > DEVICE_PREVIEW && (
                <button
                  type="button"
                  onClick={() => setShowAllDevices((v) => !v)}
                  className="mt-1.5 text-sm text-muted underline-offset-2 hover:text-foreground hover:underline"
                >
                  {showAllDevices
                    ? "Show fewer"
                    : `Show all ${deviceNames.length} devices`}
                </button>
              )}
            </div>
          )}

          {promo.notes.length > 0 && (
            <div className="mt-3 rounded-xl bg-surface-2 p-3">
              <p className="mb-1.5 text-xs uppercase tracking-wider text-muted">
                Check by hand
              </p>
              <ul className="grid gap-1.5">
                {promo.notes.map((note) => (
                  <li key={note} className="text-sm leading-relaxed text-muted">
                    {note}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {promo.source && (
            <p className="mt-3 text-xs text-muted">Source: {promo.source}</p>
          )}
        </div>
      )}
    </div>
  );
}

function endsInTone(daysLeft: number): "good" | "warn" | "danger" {
  if (daysLeft > 7) return "good";
  if (daysLeft < 3) return "danger";
  return "warn";
}

function Tag({
  children,
  tone = "muted",
}: {
  children: React.ReactNode;
  tone?: "muted" | "warn" | "good" | "danger";
}) {
  const tones = {
    muted: "bg-surface-2 text-muted",
    warn: "bg-warn/15 text-warn",
    good: "bg-good/15 text-good",
    danger: "bg-accent/15 text-accent",
  };

  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
