import { DEVICES, getDevice } from "@/data/devices";
import { TRADE_DEVICES, getTradeDevice } from "@/data/tradeTiers";
import type { Brand } from "@/lib/engine/types";

/** Phones a customer might already own — trade catalogue plus buy phones. */
export interface CurrentPhoneOption {
  id: string;
  name: string;
  brand: Brand;
  inTradeCatalog: boolean;
  inBuyCatalog: boolean;
}

const BUY_PHONES = DEVICES.filter(
  (d) => d.kind === "phone" && d.id !== "customer-phone",
);

const BY_ID = new Map<string, CurrentPhoneOption>();

for (const device of TRADE_DEVICES) {
  BY_ID.set(device.id, {
    id: device.id,
    name: device.name,
    brand: device.brand,
    inTradeCatalog: true,
    inBuyCatalog: Boolean(getDevice(device.id)),
  });
}

for (const device of BUY_PHONES) {
  const existing = BY_ID.get(device.id);
  if (existing) {
    existing.inBuyCatalog = true;
    continue;
  }
  BY_ID.set(device.id, {
    id: device.id,
    name: device.name,
    brand: device.brand,
    inTradeCatalog: false,
    inBuyCatalog: true,
  });
}

export const CURRENT_PHONE_OPTIONS: CurrentPhoneOption[] = [...BY_ID.values()].sort(
  (a, b) => a.name.localeCompare(b.name),
);

export function getCurrentPhoneOption(id: string): CurrentPhoneOption | undefined {
  return BY_ID.get(id);
}

export function searchCurrentPhones(query: string): CurrentPhoneOption[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return CURRENT_PHONE_OPTIONS;
  return CURRENT_PHONE_OPTIONS.filter((d) => d.name.toLowerCase().includes(needle));
}

export function currentPhoneLabel(entry: {
  currentDeviceId?: string;
  currentPhoneLabel?: string;
}): string | undefined {
  if (entry.currentPhoneLabel) return entry.currentPhoneLabel;
  if (entry.currentDeviceId) {
    return (
      getTradeDevice(entry.currentDeviceId)?.name ??
      getDevice(entry.currentDeviceId)?.name
    );
  }
  return undefined;
}

export const BUY_PHONE_DEVICES = BUY_PHONES;
