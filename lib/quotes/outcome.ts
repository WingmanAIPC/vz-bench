/**
 * How the customer interaction went after the quote was completed.
 *
 * `pending` is the default at save time — the rep has not logged an outcome yet.
 * Commission estimates on /month only count `fulfilled` quotes.
 */
export const QUOTE_OUTCOMES = [
  "pending",
  "thinking",
  "appointment_set",
  "fulfilled",
  "never_came_back",
  "lost",
] as const;

export type QuoteOutcome = (typeof QUOTE_OUTCOMES)[number];

export const OUTCOME_LABELS: Record<QuoteOutcome, string> = {
  pending: "No update yet",
  thinking: "Still thinking",
  appointment_set: "Appointment set",
  fulfilled: "Fulfilled",
  never_came_back: "Never came back",
  lost: "Went elsewhere",
};

/** Short labels for list badges. */
export const OUTCOME_SHORT: Record<QuoteOutcome, string> = {
  pending: "Pending",
  thinking: "Thinking",
  appointment_set: "Appt set",
  fulfilled: "Fulfilled",
  never_came_back: "No show",
  lost: "Lost",
};

export function outcomeTone(
  outcome: QuoteOutcome,
): "muted" | "good" | "warn" | "accent" {
  switch (outcome) {
    case "fulfilled":
      return "good";
    case "appointment_set":
    case "thinking":
      return "accent";
    case "never_came_back":
    case "lost":
      return "warn";
    default:
      return "muted";
  }
}

export function isClosedOutcome(outcome: QuoteOutcome): boolean {
  return outcome === "fulfilled" || outcome === "lost" || outcome === "never_came_back";
}
