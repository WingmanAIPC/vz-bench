import { getDevice } from "@/data/devices";
import type { EvaluatedPromo, Promo, QuoteDevice } from "./types";

export interface Conflict {
  via: "id" | "tag" | "group";
  detail: string;
}

/**
 * Conflicts are scoped, because Verizon's exclusions are scoped.
 *
 *   exclusivityGroup   same buy device only. "One BMSM of each device type"
 *                      means a tablet attach and a watch attach coexist, and
 *                      two smartphones in one order each keep their own offer.
 *
 *   conflictsWithTags  same buy device, OR the device this promo attaches to.
 *                      The Apple Watch BMSM's "does not stack with GTI or No
 *                      Trade Offers" is a statement about the iPhone the watch
 *                      hangs off, not about the watch. Scoping it per-device
 *                      would silently miss the forfeited attach.
 *
 *   conflictsWith      whole order. An explicit deny is never scoped down.
 */
export function conflictBetweenItems(
  a: EvaluatedPromo,
  b: EvaluatedPromo,
  devices: QuoteDevice[],
): Conflict | null {
  // The same promo on two handsets is normally two separate offers. Account-level
  // rebates are the exception — those pay once for the whole order.
  if (a.promo.id === b.promo.id) {
    return a.promo.oncePerOrder
      ? { via: "id", detail: "pays once per order" }
      : null;
  }

  if (
    a.promo.conflictsWith?.includes(b.promo.id) ||
    b.promo.conflictsWith?.includes(a.promo.id)
  ) {
    return { via: "id", detail: "cannot be combined with it" };
  }

  if (
    a.promo.stacksWith?.includes(b.promo.id) ||
    b.promo.stacksWith?.includes(a.promo.id)
  ) {
    return null;
  }

  const sameDevice = a.deviceKey === b.deviceKey;

  // Phrased subject-first without naming the promo, so the caller can compose
  // "Given up for X — does not stack with trade-in offers" without repeating
  // the title it has already rendered.
  const aTag = a.promo.conflictsWithTags?.find((t) => b.promo.tags?.includes(t));
  if (aTag && (sameDevice || anchoredOn(a.promo, b.deviceKey, devices))) {
    return {
      via: "tag",
      detail: `does not stack with ${tagLabel(aTag)} offers`,
    };
  }

  const bTag = b.promo.conflictsWithTags?.find((t) => a.promo.tags?.includes(t));
  if (bTag && (sameDevice || anchoredOn(b.promo, a.deviceKey, devices))) {
    return {
      via: "tag",
      detail: `does not stack with ${tagLabel(bTag)} offers`,
    };
  }

  if (
    sameDevice &&
    a.promo.exclusivityGroup &&
    a.promo.exclusivityGroup === b.promo.exclusivityGroup
  ) {
    return {
      via: "group",
      detail: `only one ${groupLabel(a.promo.exclusivityGroup)} offer per device`,
    };
  }

  return null;
}

/** True when `deviceKey` is a device that `promo` attaches to. */
function anchoredOn(
  promo: Promo,
  deviceKey: string,
  devices: QuoteDevice[],
): boolean {
  const tags = promo.requires.basketDeviceTags;
  if (!tags?.length) return false;
  const qd = devices.find((d) => d.key === deviceKey);
  if (!qd) return false;
  const device = getDevice(qd.deviceId);
  return device ? tags.some((t) => device.tags.includes(t)) : false;
}

function tagLabel(tag: string): string {
  switch (tag) {
    case "no-trade":
      return "no-trade";
    case "gti":
      return "guaranteed trade-in";
    case "trade":
      return "trade-in";
    case "standalone-device":
      return "standalone device";
    case "bmsm":
      return "buy-more-save-more";
    default:
      return tag;
  }
}

function groupLabel(group: string): string {
  return group;
}

/**
 * Highest-value set of promos that do not conflict with one another.
 *
 * This is maximum-weight independent set. NP-hard in general, trivial here:
 * conflicts cluster into components of two or three. We split into connected
 * components and solve each exactly. Greedy would be simpler and would
 * occasionally return the wrong answer — taking a lone $1,000 no-trade offer
 * over an $830 trade *plus* a $270 gift card, for instance.
 */
export function bestStack(
  items: EvaluatedPromo[],
  devices: QuoteDevice[],
): EvaluatedPromo[] {
  if (items.length <= 1) return [...items];

  const n = items.length;
  const adjacency: number[][] = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (conflictBetweenItems(items[i], items[j], devices)) {
        adjacency[i].push(j);
        adjacency[j].push(i);
      }
    }
  }

  const seen = new Array<boolean>(n).fill(false);
  const chosen: EvaluatedPromo[] = [];

  for (let start = 0; start < n; start++) {
    if (seen[start]) continue;

    const component: number[] = [];
    const queue = [start];
    seen[start] = true;
    while (queue.length) {
      const node = queue.pop()!;
      component.push(node);
      for (const next of adjacency[node]) {
        if (!seen[next]) {
          seen[next] = true;
          queue.push(next);
        }
      }
    }

    chosen.push(...solveComponent(component, adjacency, items));
  }

  return chosen;
}

const EXHAUSTIVE_LIMIT = 20;

function solveComponent(
  component: number[],
  adjacency: number[][],
  items: EvaluatedPromo[],
): EvaluatedPromo[] {
  if (component.length === 1) return [items[component[0]]];
  if (component.length > EXHAUSTIVE_LIMIT) {
    return greedy(component, adjacency, items);
  }

  const neighbors = adjacency.map((list) => new Set(list));
  let bestValue = -1;
  let best: number[] = [];

  for (let mask = 0; mask < 1 << component.length; mask++) {
    const picked: number[] = [];
    for (let bit = 0; bit < component.length; bit++) {
      if (mask & (1 << bit)) picked.push(component[bit]);
    }

    const valid = picked.every((node) =>
      picked.every((other) => other === node || !neighbors[node].has(other)),
    );
    if (!valid) continue;

    const value = picked.reduce(
      (sum, node) => sum + weight(items[node]),
      0,
    );
    if (value > bestValue) {
      bestValue = value;
      best = picked;
    }
  }

  return best.map((node) => items[node]);
}

/**
 * A capped offer is worth its ceiling for ranking but not for totalling — the
 * customer's actual loan balance decides. Ranking on the ceiling is right:
 * that's the best case we'd be giving up by choosing something else.
 */
function weight(item: EvaluatedPromo): number {
  return item.value.amountOff;
}

function greedy(
  component: number[],
  adjacency: number[][],
  items: EvaluatedPromo[],
): EvaluatedPromo[] {
  const order = [...component].sort((a, b) => weight(items[b]) - weight(items[a]));
  const taken = new Set<number>();
  for (const node of order) {
    if (adjacency[node].some((neighbor) => taken.has(neighbor))) continue;
    taken.add(node);
  }
  return [...taken].map((node) => items[node]);
}
