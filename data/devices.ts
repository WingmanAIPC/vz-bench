import type { Device } from "@/lib/engine/types";

/**
 * Buy devices only — what a customer walks out with. Trade-in eligibility is a
 * separate list (see data/tradeTiers.ts) because the two sets barely overlap.
 *
 * `retail` is intentionally absent. The promo guide does not carry pricing, and
 * a quote built on a guessed retail price is worse than one that asks. The
 * device step prompts for it and remembers the answer.
 */
export const DEVICES: Device[] = [
  // iPhone — current
  {
    id: "iphone-17",
    name: "iPhone 17",
    brand: "apple",
    kind: "phone",
    tags: ["iphone", "iphone-5g", "iphone-17"],
  },
  {
    id: "iphone-17-pro",
    name: "iPhone 17 Pro",
    brand: "apple",
    kind: "phone",
    tags: ["iphone", "iphone-5g", "iphone-17", "iphone-17-pro"],
  },
  {
    id: "iphone-17-pro-max",
    name: "iPhone 17 Pro Max",
    brand: "apple",
    kind: "phone",
    tags: ["iphone", "iphone-5g", "iphone-17", "iphone-17-pro"],
  },
  {
    id: "iphone-17e",
    name: "iPhone 17e",
    brand: "apple",
    kind: "phone",
    tags: ["iphone", "iphone-5g", "iphone-17"],
  },
  {
    id: "iphone-air",
    name: "iPhone Air",
    brand: "apple",
    kind: "phone",
    tags: ["iphone", "iphone-5g"],
  },

  // iPhone — carryover
  {
    id: "iphone-16",
    name: "iPhone 16",
    brand: "apple",
    kind: "phone",
    tags: ["iphone", "iphone-5g"],
  },
  {
    id: "iphone-16-plus",
    name: "iPhone 16 Plus",
    brand: "apple",
    kind: "phone",
    tags: ["iphone", "iphone-5g"],
  },
  {
    id: "iphone-16e",
    name: "iPhone 16e",
    brand: "apple",
    kind: "phone",
    tags: ["iphone", "iphone-5g"],
  },
  {
    id: "iphone-15",
    name: "iPhone 15",
    brand: "apple",
    kind: "phone",
    tags: ["iphone", "iphone-5g"],
  },
  {
    id: "iphone-15-plus",
    name: "iPhone 15 Plus",
    brand: "apple",
    kind: "phone",
    tags: ["iphone", "iphone-5g"],
  },

  // Samsung
  {
    id: "galaxy-s26",
    name: "Galaxy S26",
    brand: "samsung",
    kind: "phone",
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-s26-plus",
    name: "Galaxy S26+",
    brand: "samsung",
    kind: "phone",
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-s26-ultra",
    name: "Galaxy S26 Ultra",
    brand: "samsung",
    kind: "phone",
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-s25",
    name: "Galaxy S25",
    brand: "samsung",
    kind: "phone",
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-s25-edge",
    name: "Galaxy S25 Edge",
    brand: "samsung",
    kind: "phone",
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-z-fold8",
    name: "Galaxy Z Fold8",
    brand: "samsung",
    kind: "phone",
    tags: ["android", "galaxy", "galaxy-z-fold8"],
  },
  {
    id: "galaxy-z-fold8-ultra",
    name: "Galaxy Z Fold8 Ultra",
    brand: "samsung",
    kind: "phone",
    tags: ["android", "galaxy", "galaxy-z-fold8"],
  },
  {
    id: "galaxy-z-flip8",
    name: "Galaxy Z Flip8",
    brand: "samsung",
    kind: "phone",
    tags: ["android", "galaxy", "galaxy-z-flip8"],
  },
  {
    id: "galaxy-z-fold7",
    name: "Galaxy Z Fold7",
    brand: "samsung",
    kind: "phone",
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-z-flip7",
    name: "Galaxy Z Flip7",
    brand: "samsung",
    kind: "phone",
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-a36",
    name: "Galaxy A36",
    brand: "samsung",
    kind: "phone",
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-a37",
    name: "Galaxy A37",
    brand: "samsung",
    kind: "phone",
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-a17",
    name: "Galaxy A17",
    brand: "samsung",
    kind: "phone",
    tags: ["android", "galaxy"],
  },

  // Google
  {
    id: "pixel-10",
    name: "Pixel 10",
    brand: "google",
    kind: "phone",
    tags: ["android", "pixel"],
  },
  {
    id: "pixel-10-pro",
    name: "Pixel 10 Pro",
    brand: "google",
    kind: "phone",
    tags: ["android", "pixel"],
  },
  {
    id: "pixel-10-pro-xl",
    name: "Pixel 10 Pro XL",
    brand: "google",
    kind: "phone",
    tags: ["android", "pixel"],
  },
  {
    id: "pixel-10-pro-fold",
    name: "Pixel 10 Pro Fold",
    brand: "google",
    kind: "phone",
    tags: ["android", "pixel"],
  },
  {
    id: "pixel-10a",
    name: "Pixel 10a",
    brand: "google",
    kind: "phone",
    tags: ["android", "pixel"],
  },

  // Motorola / other
  {
    id: "moto-razr-2026",
    name: "Moto Razr (2026)",
    brand: "motorola",
    kind: "phone",
    tags: ["android", "moto"],
  },
  {
    id: "moto-razr",
    name: "Moto Razr",
    brand: "motorola",
    kind: "phone",
    tags: ["android", "moto"],
  },
  {
    id: "moto-razr-fifa",
    name: "Moto Razr (FIFA Edition)",
    brand: "motorola",
    kind: "phone",
    tags: ["android", "moto"],
  },
  {
    id: "moto-edge-2026",
    name: "Moto Edge (2026)",
    brand: "motorola",
    kind: "phone",
    tags: ["android", "moto"],
  },
  {
    id: "orbic-trophy",
    name: "Orbic Trophy",
    brand: "orbic",
    kind: "phone",
    tags: ["android"],
  },

  // iPads — the BMSM / trade eligible list
  {
    id: "ipad-pro-11-m5",
    name: 'iPad Pro 11" (M5)',
    brand: "apple",
    kind: "tablet",
    tags: ["ipad"],
  },
  {
    id: "ipad-pro-13-m5",
    name: 'iPad Pro 13" (M5)',
    brand: "apple",
    kind: "tablet",
    tags: ["ipad"],
  },
  {
    id: "ipad-a16",
    name: "iPad (A16)",
    brand: "apple",
    kind: "tablet",
    tags: ["ipad"],
  },
  {
    id: "ipad-pro-11-m4",
    name: 'iPad Pro 11" (M4)',
    brand: "apple",
    kind: "tablet",
    tags: ["ipad"],
  },
  {
    id: "ipad-pro-13-m4",
    name: 'iPad Pro 13" (M4)',
    brand: "apple",
    kind: "tablet",
    tags: ["ipad"],
  },
  {
    id: "ipad-mini-a17",
    name: "iPad Mini (A17)",
    brand: "apple",
    kind: "tablet",
    tags: ["ipad"],
  },
  {
    id: "ipad-air-11-m3",
    name: 'iPad Air 11" (M3)',
    brand: "apple",
    kind: "tablet",
    tags: ["ipad"],
  },
  {
    id: "ipad-air-13-m3",
    name: 'iPad Air 13" (M3)',
    brand: "apple",
    kind: "tablet",
    tags: ["ipad"],
  },
  {
    id: "ipad-air-11-m4",
    name: 'iPad Air 11" (M4)',
    brand: "apple",
    kind: "tablet",
    tags: ["ipad"],
  },
  {
    id: "ipad-air-13-m4",
    name: 'iPad Air 13" (M4)',
    brand: "apple",
    kind: "tablet",
    tags: ["ipad"],
  },

  // Apple Watch — the $120 BMSM eligible list
  {
    id: "watch-se2",
    name: "Apple Watch SE2",
    brand: "apple",
    kind: "watch",
    tags: ["apple-watch"],
  },
  {
    id: "watch-se3",
    name: "Apple Watch SE3",
    brand: "apple",
    kind: "watch",
    tags: ["apple-watch"],
  },
  {
    id: "watch-s10",
    name: "Apple Watch Series 10",
    brand: "apple",
    kind: "watch",
    tags: ["apple-watch"],
  },
  {
    id: "watch-s11",
    name: "Apple Watch Series 11",
    brand: "apple",
    kind: "watch",
    tags: ["apple-watch"],
  },
  {
    id: "watch-ultra-3",
    name: "Apple Watch Ultra 3",
    brand: "apple",
    kind: "watch",
    tags: ["apple-watch"],
  },
];

const BY_ID = new Map(DEVICES.map((d) => [d.id, d]));

export function getDevice(id: string): Device | undefined {
  return BY_ID.get(id);
}

export function devicesByKind(kind: Device["kind"]): Device[] {
  return DEVICES.filter((d) => d.kind === kind);
}
