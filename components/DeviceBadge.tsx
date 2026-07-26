import type { Brand, DeviceKind } from "@/lib/engine/types";

const BRAND_STYLES: Record<
  Brand,
  { label: string; className: string }
> = {
  apple: { label: "A", className: "bg-zinc-200 text-zinc-900" },
  samsung: { label: "S", className: "bg-blue-500/25 text-blue-200" },
  google: { label: "G", className: "bg-emerald-500/25 text-emerald-200" },
  motorola: { label: "M", className: "bg-sky-500/25 text-sky-200" },
  microsoft: { label: "MS", className: "bg-cyan-500/20 text-cyan-200" },
  orbic: { label: "O", className: "bg-violet-500/25 text-violet-200" },
  other: { label: "?", className: "bg-surface-2 text-muted" },
};

const KIND_GLYPH: Record<DeviceKind, string> = {
  phone: "▣",
  tablet: "▭",
  watch: "◌",
  hotspot: "◈",
  other: "·",
};

export default function DeviceBadge({
  brand,
  kind,
  size = "md",
}: {
  brand: Brand;
  kind: DeviceKind;
  size?: "sm" | "md";
}) {
  const style = BRAND_STYLES[brand] ?? BRAND_STYLES.other;
  const dim = size === "sm" ? "h-8 w-8 text-xs" : "h-10 w-10 text-sm";

  return (
    <span
      className={`relative flex shrink-0 items-center justify-center rounded-xl font-semibold ${dim} ${style.className}`}
      title={`${brand} ${kind}`}
      aria-hidden
    >
      {style.label}
      <span className="absolute -bottom-0.5 -right-0.5 rounded bg-background/90 px-0.5 text-[9px] leading-none text-muted">
        {KIND_GLYPH[kind]}
      </span>
    </span>
  );
}
