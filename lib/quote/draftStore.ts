"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  INITIAL_STATE,
  STORAGE_KEY,
  quoteReducer,
  type QuoteAction,
  type QuoteState,
} from "./state";

/**
 * The in-progress quote lives outside React so it can be restored from
 * sessionStorage without an effect, which keeps the server and client renders
 * in agreement. A phone locking mid-conversation should not cost the rep the
 * customer.
 */
const listeners = new Set<() => void>();
let current: QuoteState = INITIAL_STATE;
let hydrated = false;

function hydrate(): void {
  hydrated = true;
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<QuoteState>;
      current = quoteReducer(INITIAL_STATE, { type: "set", patch: parsed });
    }
  } catch {
    // A corrupt draft is not worth failing the page over.
  }
}

function getSnapshot(): QuoteState {
  if (!hydrated) hydrate();
  return current;
}

function getServerSnapshot(): QuoteState {
  return INITIAL_STATE;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function dispatchDraft(action: QuoteAction): void {
  if (!hydrated) hydrate();
  current = quoteReducer(current, action);
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Storage unavailable; the draft still works for this session.
  }
  for (const listener of listeners) listener();
}

export function useQuoteDraft(): [QuoteState, (action: QuoteAction) => void] {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const dispatch = useCallback((action: QuoteAction) => dispatchDraft(action), []);
  return [state, dispatch];
}
