import Link from "next/link";
import type { ReactNode } from "react";

export default function NavCard({
  href,
  title,
  detail,
  icon,
  badge,
  badgeTone = "muted",
  primary,
}: {
  href: string;
  title: string;
  detail?: string;
  icon: ReactNode;
  badge?: string;
  badgeTone?: "muted" | "warn";
  primary?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`group block rounded-2xl border p-5 transition-colors ${
        primary
          ? "border-accent/40 bg-accent-soft/40 shadow-[0_0_0_1px_rgba(238,0,0,0.08)] hover:bg-accent-soft/60"
          : "border-border bg-surface hover:bg-surface-2"
      }`}
    >
      <div className="flex items-start gap-3.5">
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
            primary
              ? "bg-accent/20 text-accent"
              : "bg-surface-2 text-muted group-hover:text-foreground"
          }`}
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <span className="text-lg font-semibold tracking-tight">{title}</span>
            {badge && (
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${
                  badgeTone === "warn"
                    ? "bg-warn/15 text-warn"
                    : "bg-surface-2 text-muted"
                }`}
              >
                {badge}
              </span>
            )}
          </div>
          {detail ? (
            <p className="mt-1 text-sm leading-relaxed text-muted">{detail}</p>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
