"use client";

import { useMemo, useState } from "react";
import { GROUP_LABELS, GROUP_ORDER, type PromoGroup, type PromoView } from "@/lib/promoView";
import type { Channel } from "@/lib/engine/types";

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
      if (promo.expired && !showExpired) return false;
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
  const daysLeft = promo.effectiveThrough
    ? Math.round(
        (Date.parse(promo.effectiveThrough) - Date.parse(asOf)) / 86_400_000,
      )
    : null;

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
            {promo.endingSoon && !promo.expired && (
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
            {daysLeft !== null &&
              !promo.expired &&
              ` · ${daysLeft <= 0 ? "ends today" : `${daysLeft}d left`}`}
            {promo.expired && ` · ended ${promo.effectiveThrough}`}
          </p>
        </div>
        <span className="mt-1 shrink-0 text-muted">{open ? "−" : "+"}</span>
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

          {promo.deviceNames.length > 0 && (
            <div className="mt-3">
              <p className="mb-1 text-xs uppercase tracking-wider text-muted">
                Eligible devices
              </p>
              <p className="text-sm leading-relaxed text-foreground">
                {promo.deviceNames.join(" · ")}
              </p>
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

function Tag({
  children,
  tone = "muted",
}: {
  children: React.ReactNode;
  tone?: "muted" | "warn";
}) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
        tone === "warn" ? "bg-warn/15 text-warn" : "bg-surface-2 text-muted"
      }`}
    >
      {children}
    </span>
  );
}
