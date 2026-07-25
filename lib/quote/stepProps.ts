import type { Dispatch } from "react";
import type { EngineResult } from "@/lib/engine/types";
import type { QuoteMath } from "./math";
import type { QuoteAction, QuoteState } from "./state";

export interface StepProps {
  state: QuoteState;
  dispatch: Dispatch<QuoteAction>;
  engine: EngineResult;
  math: QuoteMath;
  asOf: string;
}
