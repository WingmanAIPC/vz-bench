export interface LaunchStretchTier {
  units: number;
  extra: number;
}

export interface LaunchSpiffRules {
  startISO: string;
  endISO: string;
  qualifyingThreshold: number;
  dollarsPerUnit: number;
  stretch: LaunchStretchTier[];
  topPerformerNote: string;
}

export interface LaunchEvent {
  id: string;
  title: string;
  startISO: string;
  endISO: string;
  deviceIds: string[];
  urgencyISO?: string;
  urgencyLabel?: string;
  spiff: LaunchSpiffRules;
}

export const PIXEL_11_LAUNCH: LaunchEvent = {
  id: "pixel-11-2026",
  title: "Pixel 11 — preorder / SPIFF live",
  startISO: "2026-08-12",
  endISO: "2026-09-08",
  deviceIds: [
    "pixel-11",
    "pixel-11-pro",
    "pixel-11-pro-xl",
    "pixel-11-pro-fold",
  ],
  urgencyISO: "2026-09-02",
  urgencyLabel: "$1,100 new-line trade ends",
  spiff: {
    startISO: "2026-08-12",
    endISO: "2026-09-08",
    qualifyingThreshold: 2,
    dollarsPerUnit: 30,
    stretch: [
      { units: 5, extra: 100 },
      { units: 10, extra: 500 },
    ],
    topPerformerNote:
      "Top 5 Verizon Specialists earn $500 each — store rank is not in this app.",
  },
};

export const LAUNCH_EVENTS: LaunchEvent[] = [PIXEL_11_LAUNCH];

export function activeLaunchEvent(asOf: string): LaunchEvent | undefined {
  return LAUNCH_EVENTS.find(
    (event) => event.startISO <= asOf && asOf <= event.endISO,
  );
}
