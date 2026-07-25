/**
 * Commission rates. Not yet used — /month ships in a later phase — but kept
 * here so there is exactly one place to correct when the rates are confirmed.
 *
 * Two conflicting sets were given. These are "Set B". Set A had tablet at $20
 * and watch at $20, which changes attach strategy materially: at $5 a watch is
 * a rounding error, at $20 it is worth chasing. Confirm before the /month
 * screen shows anyone a payout.
 *
 * Also unconfirmed: whether volume tiers, accelerators, or monthly spiffs sit
 * on top. Flat per-unit rewards every unit; tiered rewards crossing a
 * threshold. Those imply completely different behaviour in the last week of a
 * month, so the answer changes what this app should nudge you to do.
 */
export const COMP_PRE_TAX = {
  "smartphone-new": 30,
  tablet: 10,
  watch: 5,
  vhi: 20,
  upgrade: 10,
} as const;

export type UnitType = keyof typeof COMP_PRE_TAX;

export const UNIT_LABELS: Record<UnitType, string> = {
  "smartphone-new": "New smartphone line",
  tablet: "Tablet",
  watch: "Watch",
  vhi: "Verizon Home Internet",
  upgrade: "Upgrade",
};

export const COMP_RATES_CONFIRMED = false;

/**
 * Ohio, roughly: 22% federal supplemental + 7.65% FICA + ~3% state + ~2% local.
 * Adjustable per rep in Settings — after two pay periods the real number is
 * knowable by dividing what landed by what was earned.
 *
 * This is withholding, not tax owed. The 22% federal supplemental rate is a
 * flat withholding rule rather than a bracket, so depending on total annual
 * income some of it may come back at filing or more may be due. Label the
 * output "estimated take-home", never "after taxes".
 */
export const DEFAULT_WITHHOLDING_RATE = 0.34;

export function takeHome(preTax: number, rate = DEFAULT_WITHHOLDING_RATE): number {
  return Math.round(preTax * (1 - rate) * 100) / 100;
}
