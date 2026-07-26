"use client";

export function StepHeading({
  title,
  hint,
  eyebrow,
}: {
  title: string;
  hint?: string;
  /** e.g. "Step 2 of 6 — Plan" */
  eyebrow?: string;
}) {
  return (
    <div className="mb-5">
      {eyebrow && (
        <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted">
          {eyebrow}
        </p>
      )}
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {hint && <p className="mt-1 text-sm leading-relaxed text-muted">{hint}</p>}
    </div>
  );
}

export function Choice({
  selected,
  onClick,
  title,
  detail,
  right,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  detail?: string;
  right?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition-colors ${
        selected
          ? "border-accent bg-accent-soft/50"
          : "border-border bg-surface hover:bg-surface-2"
      }`}
    >
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{title}</span>
        {detail && (
          <span className="mt-0.5 block text-sm leading-relaxed text-muted">
            {detail}
          </span>
        )}
      </span>
      {right}
    </button>
  );
}

export function Stepper({
  value,
  min = 1,
  max = 10,
  onChange,
  label,
}: {
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
  label: string;
}) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-border bg-surface p-4">
      <span className="font-medium">{label}</span>
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          aria-label={`Decrease ${label}`}
          className="h-11 w-11 rounded-xl border border-border text-xl transition-colors active:bg-surface-2 disabled:opacity-30"
        >
          −
        </button>
        <span className="w-8 text-center text-lg font-semibold tabular-nums">
          {value}
        </span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          aria-label={`Increase ${label}`}
          className="h-11 w-11 rounded-xl border border-border text-xl transition-colors active:bg-surface-2 disabled:opacity-30"
        >
          +
        </button>
      </div>
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  detail,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  detail?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center gap-3 rounded-2xl border border-border bg-surface p-4 text-left transition-colors hover:bg-surface-2"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{label}</span>
        {detail && (
          <span className="mt-0.5 block text-sm text-muted">{detail}</span>
        )}
      </span>
      <span
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
          checked ? "bg-accent" : "bg-border"
        }`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </span>
    </button>
  );
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  prefix,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  type?: "text" | "number";
  prefix?: string;
}) {
  return (
    <label className="block rounded-2xl border border-border bg-surface p-4">
      <span className="mb-2 block text-sm text-muted">{label}</span>
      <span className="flex items-center gap-1.5">
        {prefix && <span className="text-lg text-muted">{prefix}</span>}
        <input
          type={type}
          inputMode={type === "number" ? "decimal" : undefined}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="w-full bg-transparent text-lg outline-none placeholder:text-muted/60"
        />
      </span>
    </label>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  options: readonly string[];
  placeholder?: string;
}) {
  return (
    <label className="block rounded-2xl border border-border bg-surface p-4">
      <span className="mb-2 block text-sm text-muted">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`w-full bg-transparent text-lg outline-none ${
          value ? "text-foreground" : "text-muted/60"
        }`}
      >
        <option value="">{placeholder ?? "Select…"}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Callout({
  tone = "muted",
  title,
  children,
}: {
  tone?: "muted" | "warn" | "good" | "accent";
  title?: string;
  children: React.ReactNode;
}) {
  const tones = {
    muted: "border-border bg-surface",
    warn: "border-warn/30 bg-warn/10",
    good: "border-good/30 bg-good/10",
    accent: "border-accent/40 bg-accent-soft/50",
  };
  return (
    <div className={`rounded-2xl border p-4 ${tones[tone]}`}>
      {title && <p className="mb-1 text-sm font-semibold">{title}</p>}
      <div className="text-sm leading-relaxed text-muted">{children}</div>
    </div>
  );
}

export function Checkbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-start gap-3 rounded-xl p-2 text-left transition-colors hover:bg-surface-2"
    >
      <span
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs ${
          checked
            ? "border-good bg-good text-black"
            : "border-border bg-transparent"
        }`}
      >
        {checked ? "✓" : ""}
      </span>
      <span
        className={`text-sm leading-relaxed ${checked ? "text-muted line-through" : "text-foreground"}`}
      >
        {children}
      </span>
    </button>
  );
}
