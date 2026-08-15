import type { Device } from "@/lib/engine/types";

/**
 * Buy devices only — what a customer walks out with. Trade-in eligibility is a
 * separate list (see data/tradeTiers.ts) because the two sets barely overlap.
 *
 * `retail` is *derived*, not published. The promo guide carries no pricing, but
 * its offer tables print both a discount and the resulting "as low as $X/mo",
 * and 36 payments of that plus the discount is the retail price. Where two plan
 * columns agreed on the same answer the number is solid; where only one column
 * constrained it, the rep can still correct it in the device step.
 *
 * Prefilling matters more than it looks: a rep who has to type a price for
 * every handset will stop using the tool by the third quote.
 */
export const DEVICES: Device[] = [
  // iPhone — current
  {
    id: "iphone-17",
    name: "iPhone 17",
    brand: "apple",
    kind: "phone",
    retail: 829.99,
    tags: ["iphone", "iphone-5g", "iphone-17"],
  },
  {
    id: "iphone-17-pro",
    name: "iPhone 17 Pro",
    brand: "apple",
    kind: "phone",
    retail: 1099.99,
    tags: ["iphone", "iphone-5g", "iphone-17", "iphone-17-pro"],
  },
  {
    id: "iphone-17-pro-max",
    name: "iPhone 17 Pro Max",
    brand: "apple",
    kind: "phone",
    retail: 1199.99,
    tags: ["iphone", "iphone-5g", "iphone-17", "iphone-17-pro"],
  },
  {
    id: "iphone-17e",
    name: "iPhone 17e",
    brand: "apple",
    kind: "phone",
    retail: 599.99,
    tags: ["iphone", "iphone-5g", "iphone-17"],
  },
  {
    id: "iphone-air",
    name: "iPhone Air",
    brand: "apple",
    kind: "phone",
    retail: 999.99,
    tags: ["iphone", "iphone-5g"],
  },

  // iPhone — carryover
  {
    id: "iphone-16-pro-max",
    name: "iPhone 16 Pro Max",
    brand: "apple",
    kind: "phone",
    retail: 1199.99,
    tags: ["iphone", "iphone-5g"],
  },
  {
    id: "iphone-16-pro",
    name: "iPhone 16 Pro",
    brand: "apple",
    kind: "phone",
    retail: 999.99,
    tags: ["iphone", "iphone-5g"],
  },
  {
    id: "iphone-16",
    name: "iPhone 16",
    brand: "apple",
    kind: "phone",
    retail: 729.99,
    tags: ["iphone", "iphone-5g"],
  },
  {
    id: "iphone-16-plus",
    name: "iPhone 16 Plus",
    brand: "apple",
    kind: "phone",
    retail: 829.99,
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
    id: "iphone-15-pro-max",
    name: "iPhone 15 Pro Max",
    brand: "apple",
    kind: "phone",
    retail: 999.99,
    tags: ["iphone", "iphone-5g"],
  },
  {
    id: "iphone-15-pro",
    name: "iPhone 15 Pro",
    brand: "apple",
    kind: "phone",
    retail: 899.99,
    tags: ["iphone", "iphone-5g"],
  },
  {
    id: "iphone-15",
    name: "iPhone 15",
    brand: "apple",
    kind: "phone",
    retail: 629.99,
    tags: ["iphone", "iphone-5g"],
  },
  {
    id: "iphone-15-plus",
    name: "iPhone 15 Plus",
    brand: "apple",
    kind: "phone",
    retail: 729.99,
    tags: ["iphone", "iphone-5g"],
  },

  // Samsung
  {
    id: "galaxy-s26",
    name: "Galaxy S26",
    brand: "samsung",
    kind: "phone",
    retail: 899.99,
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-s26-plus",
    name: "Galaxy S26+",
    brand: "samsung",
    kind: "phone",
    retail: 1099.99,
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-s26-ultra",
    name: "Galaxy S26 Ultra",
    brand: "samsung",
    kind: "phone",
    retail: 1299.99,
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-s25-ultra",
    name: "Galaxy S25 Ultra",
    brand: "samsung",
    kind: "phone",
    retail: 1299.99,
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-s25-plus",
    name: "Galaxy S25+",
    brand: "samsung",
    kind: "phone",
    retail: 999.99,
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-s25",
    name: "Galaxy S25",
    brand: "samsung",
    kind: "phone",
    retail: 799.99,
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-s25-fe",
    name: "Galaxy S25 FE",
    brand: "samsung",
    kind: "phone",
    retail: 649.99,
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-s25-edge",
    name: "Galaxy S25 Edge",
    brand: "samsung",
    kind: "phone",
    retail: 1099.99,
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-s24-ultra",
    name: "Galaxy S24 Ultra",
    brand: "samsung",
    kind: "phone",
    retail: 1099.99,
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-s24-plus",
    name: "Galaxy S24+",
    brand: "samsung",
    kind: "phone",
    tags: ["android", "galaxy"],
  },
  {
    id: "galaxy-s24",
    name: "Galaxy S24",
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
    retail: 1099.99,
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
    id: "pixel-11",
    name: "Pixel 11",
    brand: "google",
    kind: "phone",
    retail: 899.99, // inferred: $5/mo + $719.99 BIC
    tags: ["android", "pixel"],
  },
  {
    id: "pixel-11-pro",
    name: "Pixel 11 Pro",
    brand: "google",
    kind: "phone",
    retail: 1099.99, // inferred: $10/mo + $739.99 BIC
    tags: ["android", "pixel"],
  },
  {
    id: "pixel-11-pro-xl",
    name: "Pixel 11 Pro XL",
    brand: "google",
    kind: "phone",
    retail: 1299.99, // inferred: $15/mo + $759.99 BIC
    tags: ["android", "pixel"],
  },
  {
    id: "pixel-11-pro-fold",
    name: "Pixel 11 Pro Fold",
    brand: "google",
    kind: "phone",
    retail: 1899.99, // inferred: $30/mo + $819.99 BIC
    tags: ["android", "pixel"],
  },
  {
    id: "pixel-10",
    name: "Pixel 10",
    brand: "google",
    kind: "phone",
    retail: 799.99,
    tags: ["android", "pixel"],
  },
  {
    id: "pixel-10-pro",
    name: "Pixel 10 Pro",
    brand: "google",
    kind: "phone",
    retail: 999.99,
    tags: ["android", "pixel"],
  },
  {
    id: "pixel-10-pro-xl",
    name: "Pixel 10 Pro XL",
    brand: "google",
    kind: "phone",
    retail: 1199.99,
    tags: ["android", "pixel"],
  },
  {
    id: "pixel-10-pro-fold",
    name: "Pixel 10 Pro Fold",
    brand: "google",
    kind: "phone",
    retail: 1799.99,
    tags: ["android", "pixel"],
  },
  {
    id: "pixel-10a",
    name: "Pixel 10a",
    brand: "google",
    kind: "phone",
    tags: ["android", "pixel"],
  },
  {
    id: "pixel-9-pro-xl",
    name: "Pixel 9 Pro XL",
    brand: "google",
    kind: "phone",
    retail: 1099.99,
    tags: ["android", "pixel"],
  },
  {
    id: "pixel-9-pro-fold",
    name: "Pixel 9 Pro Fold",
    brand: "google",
    kind: "phone",
    tags: ["android", "pixel"],
  },
  {
    id: "pixel-9-pro",
    name: "Pixel 9 Pro",
    brand: "google",
    kind: "phone",
    retail: 999.99,
    tags: ["android", "pixel"],
  },
  {
    id: "pixel-9",
    name: "Pixel 9",
    brand: "google",
    kind: "phone",
    retail: 649.99,
    tags: ["android", "pixel"],
  },
  {
    id: "pixel-9a",
    name: "Pixel 9a",
    brand: "google",
    kind: "phone",
    retail: 499.99,
    tags: ["android", "pixel"],
  },

  // Motorola / other
  {
    id: "moto-razr-2026",
    name: "Moto Razr (2026)",
    brand: "motorola",
    kind: "phone",
    retail: 799.99,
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
    retail: 599.99,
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
    id: "moto-edge",
    name: "Moto Edge",
    brand: "motorola",
    kind: "phone",
    retail: 399.99,
    tags: ["android", "moto"],
  },
  {
    id: "moto-g-2026",
    name: "Moto G (2026)",
    brand: "motorola",
    kind: "phone",
    retail: 279.99,
    tags: ["android", "moto"],
  },
  {
    id: "orbic-trophy",
    name: "Orbic Trophy",
    brand: "orbic",
    kind: "phone",
    tags: ["android"],
  },
  {
    id: "customer-phone",
    name: "Customer's phone",
    brand: "other",
    kind: "phone",
    tags: [],
  },
  {
    id: "customer-tablet",
    name: "Tablet (not chosen)",
    brand: "other",
    kind: "tablet",
    tags: [],
  },
  {
    id: "customer-watch",
    name: "Watch (not chosen)",
    brand: "other",
    kind: "watch",
    tags: [],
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

  // Samsung tablets — the BMSM and trade eligible list
  {
    id: "galaxy-tab-s10-fe",
    name: "Galaxy Tab S10 FE",
    brand: "samsung",
    kind: "tablet",
    retail: 649.99,
    tags: ["android-tablet", "galaxy"],
  },
  {
    id: "galaxy-tab-s10-plus",
    name: "Galaxy Tab S10+",
    brand: "samsung",
    kind: "tablet",
    retail: 1249.99,
    tags: ["android-tablet", "galaxy"],
  },
  {
    id: "galaxy-tab-a11-plus",
    name: "Galaxy Tab A11+",
    brand: "samsung",
    kind: "tablet",
    retail: 329.99,
    tags: ["android-tablet", "galaxy"],
  },

  // Apple Watch — the $120 BMSM eligible list
  {
    id: "watch-se2",
    name: "Apple Watch SE2",
    brand: "apple",
    kind: "watch",
    retail: 249.99,
    tags: ["apple-watch"],
  },
  {
    id: "watch-se3",
    name: "Apple Watch SE3",
    brand: "apple",
    kind: "watch",
    retail: 249.99,
    tags: ["apple-watch"],
  },
  {
    id: "watch-s10",
    name: "Apple Watch Series 10",
    brand: "apple",
    kind: "watch",
    retail: 449.99,
    tags: ["apple-watch"],
  },
  {
    id: "watch-s11",
    name: "Apple Watch Series 11",
    brand: "apple",
    kind: "watch",
    retail: 499.99,
    tags: ["apple-watch"],
  },
  {
    id: "watch-ultra-3",
    name: "Apple Watch Ultra 3",
    brand: "apple",
    kind: "watch",
    retail: 699.99,
    tags: ["apple-watch"],
  },

  // Galaxy Watch — the Samsung BMSM and trade eligible list
  {
    id: "galaxy-watch8",
    name: "Galaxy Watch8",
    brand: "samsung",
    kind: "watch",
    retail: 429.99,
    tags: ["android-watch", "galaxy"],
  },
  {
    id: "galaxy-watch8-classic",
    name: "Galaxy Watch8 Classic",
    brand: "samsung",
    kind: "watch",
    retail: 549.99,
    tags: ["android-watch", "galaxy"],
  },
  {
    id: "galaxy-watch8-ultra",
    name: "Galaxy Watch8 Ultra",
    brand: "samsung",
    kind: "watch",
    retail: 699.99,
    tags: ["android-watch", "galaxy"],
  },

  // Pixel Watch — retail inferred from $500 off → $0/mo BMSM
  {
    id: "pixel-watch-5",
    name: "Pixel Watch 5",
    brand: "google",
    kind: "watch",
    retail: 499.99,
    tags: ["android-watch"],
  },
];

const BY_ID = new Map(DEVICES.map((d) => [d.id, d]));

export function getDevice(id: string): Device | undefined {
  return BY_ID.get(id);
}

export function devicesByKind(kind: Device["kind"]): Device[] {
  return DEVICES.filter((d) => d.kind === kind);
}

export const IPAD_IDS = DEVICES.filter((d) => d.tags.includes("ipad")).map(
  (d) => d.id,
);
