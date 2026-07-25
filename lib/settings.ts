"use client";

import { useCallback, useSyncExternalStore } from "react";
import { DEFAULT_WITHHOLDING_RATE } from "@/config/comp";
import { FEES } from "@/config/pricing";

const KEY = "vzb:settings";

/**
 * The numbers the promo guide does not carry. Stored per device for now —
 * they are small, personal, and not worth a round trip. When Supabase is
 * configured these move server-side so a rep's phone and laptop agree.
 */
export interface Settings {
  activationPerLine: number;
  upgradeFee: number;
  protectionPerDevice: number;
  withholdingRate: number;
  /** Which fields the rep has confirmed against a real source. */
  confirmed: string[];
}

export const DEFAULT_SETTINGS: Settings = {
  activationPerLine: FEES.activationPerLine.value,
  upgradeFee: FEES.upgradeFee.value,
  protectionPerDevice: 0,
  withholdingRate: DEFAULT_WITHHOLDING_RATE,
  confirmed: [],
};

/**
 * localStorage is an external store, so it is read through
 * useSyncExternalStore rather than an effect. That keeps the server render and
 * the hydrated client render consistent without a "loading" flash.
 *
 * getSnapshot must return a stable reference or React re-renders forever, hence
 * the parse cache keyed on the raw string.
 */
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedValue: Settings = DEFAULT_SETTINGS;

function getSnapshot(): Settings {
  const raw = localStorage.getItem(KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedValue = raw
        ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) }
        : DEFAULT_SETTINGS;
    } catch {
      cachedValue = DEFAULT_SETTINGS;
    }
  }
  return cachedValue;
}

function getServerSnapshot(): Settings {
  return DEFAULT_SETTINGS;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function write(next: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private browsing or a full quota. Keep the in-memory value so the
    // session still behaves, and let the next read fall back to defaults.
    cachedValue = next;
    cachedRaw = null;
  }
  for (const listener of listeners) listener();
}

export function loadSettings(): Settings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  return getSnapshot();
}

export function useSettings() {
  const settings = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const update = useCallback(
    (patch: Partial<Settings>) => write({ ...loadSettings(), ...patch }),
    [],
  );

  const toggleConfirmed = useCallback((field: string) => {
    const current = loadSettings();
    write({
      ...current,
      confirmed: current.confirmed.includes(field)
        ? current.confirmed.filter((f) => f !== field)
        : [...current.confirmed, field],
    });
  }, []);

  return { settings, update, toggleConfirmed };
}
