import { timingSafeEqual } from "node:crypto";

export interface Rep {
  id: string;
  name: string;
}

/**
 * Parses REP_PINS, formatted as `jake:4821,mj:9036,nekruz:2517`.
 * Server-only: this module must never be imported from a client component, or
 * the PINs end up in the JS bundle.
 */
function parsePins(): Map<string, string> {
  const raw = process.env.REP_PINS ?? "";
  const map = new Map<string, string>();
  for (const entry of raw.split(",")) {
    const [rep, pin] = entry.split(":").map((s) => s.trim());
    if (rep && pin) map.set(pin, rep);
  }
  return map;
}

/**
 * Constant-time comparison against every configured PIN. Comparing with `===`
 * and returning early leaks which digits matched through response timing —
 * a small leak, but free to avoid.
 */
export function repForPin(pin: string): string | null {
  const pins = parsePins();
  const candidate = Buffer.from(pin);
  let match: string | null = null;

  for (const [known, rep] of pins) {
    const knownBuf = Buffer.from(known);
    if (knownBuf.length !== candidate.length) continue;
    if (timingSafeEqual(knownBuf, candidate)) match = rep;
  }

  return match;
}

export function repNames(): string[] {
  return [...new Set(parsePins().values())];
}

export function displayName(repId: string): string {
  return repId.charAt(0).toUpperCase() + repId.slice(1);
}
