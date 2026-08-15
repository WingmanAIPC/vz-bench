"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { PixelSpiffLog } from "./pixelSpiff";

const KEY = "vzb:pixel-spiff:logs";
const EMPTY: PixelSpiffLog[] = [];

type Store = Record<string, PixelSpiffLog[]>;

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedStore: Store = {};

function readAll(): Store {
  if (typeof window === "undefined") return {};
  const raw = localStorage.getItem(KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cachedStore = raw ? (JSON.parse(raw) as Store) : {};
    } catch {
      cachedStore = {};
    }
  }
  return cachedStore;
}

function writeAll(store: Store): void {
  cachedStore = store;
  try {
    const raw = JSON.stringify(store);
    cachedRaw = raw;
    localStorage.setItem(KEY, raw);
  } catch {
    cachedRaw = null;
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window !== "undefined") {
    window.addEventListener("storage", listener);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", listener);
    }
  };
}

export function loadSpiffLogs(repId: string): PixelSpiffLog[] {
  if (!repId) return EMPTY;
  return readAll()[repId] ?? EMPTY;
}

export function addSpiffLog(repId: string, log: PixelSpiffLog): void {
  const logs = [log, ...loadSpiffLogs(repId)];
  writeAll({ ...readAll(), [repId]: logs });
}

export function removeSpiffLog(repId: string, id: string): void {
  writeAll({
    ...readAll(),
    [repId]: loadSpiffLogs(repId).filter((log) => log.id !== id),
  });
}

export function useSpiffLogs(repId: string): {
  logs: PixelSpiffLog[];
  add: (log: PixelSpiffLog) => void;
  remove: (id: string) => void;
} {
  const getSnapshot = useCallback(() => loadSpiffLogs(repId), [repId]);
  const logs = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
  return {
    logs,
    add: (log) => addSpiffLog(repId, log),
    remove: (id) => removeSpiffLog(repId, id),
  };
}
