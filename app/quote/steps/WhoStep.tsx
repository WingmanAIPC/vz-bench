"use client";

import {
  Choice,
  SelectField,
  StepHeading,
  Stepper,
  TextField,
  Toggle,
} from "@/components/ui";
import { CARRIERS, type AccountPlanKind } from "@/config/pricing";
import type { TxnType } from "@/lib/engine/types";
import type { StepProps } from "@/lib/quote/stepProps";

const TXN_OPTIONS: { id: TxnType; title: string; detail: string }[] = [
  {
    id: "new-account",
    title: "New account",
    detail: "They're not a Verizon customer today.",
  },
  {
    id: "aal",
    title: "Add a line",
    detail: "Existing account, another line on it.",
  },
  {
    id: "upgrade",
    title: "Upgrade",
    detail: "Existing line, new device.",
  },
  {
    id: "pre-to-post",
    title: "Prepaid to postpaid",
    detail: "Moving off Verizon prepaid.",
  },
];

const ACCOUNT_PLAN_OPTIONS: {
  id: AccountPlanKind;
  title: string;
  detail: string;
}[] = [
  {
    id: "myplan",
    title: "Already on myPlan",
    detail: "Unlimited Welcome / Plus / Ultimate — $10 AutoPay is in the rate.",
  },
  {
    id: "grandfathered",
    title: "Grandfathered plan",
    detail:
      "5G Start, Do More, Play More, Get More, Line Access, etc. Moving to myPlan is $5 AutoPay, not $10.",
  },
  {
    id: "unknown",
    title: "Unknown / not sure",
    detail:
      "Treat like grandfathered for AutoPay. Many trade offers need myPlan — confirm before promising.",
  },
];

export default function WhoStep({ state, dispatch }: StepProps) {
  const existingAccount =
    state.txnType === "aal" || state.txnType === "upgrade";

  return (
    <div className="grid gap-3">
      <StepHeading title="Who is this for?" />

      {TXN_OPTIONS.map((option) => (
        <Choice
          key={option.id}
          selected={state.txnType === option.id}
          onClick={() => dispatch({ type: "set", patch: { txnType: option.id } })}
          title={option.title}
          detail={option.detail}
        />
      ))}

      {existingAccount && (
        <div className="mt-2 grid gap-3">
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            What plan are they on today?
          </p>
          {ACCOUNT_PLAN_OPTIONS.map((option) => (
            <Choice
              key={option.id}
              selected={state.accountPlan === option.id}
              onClick={() =>
                dispatch({ type: "set", patch: { accountPlan: option.id } })
              }
              title={option.title}
              detail={option.detail}
            />
          ))}
        </div>
      )}

      <div className="mt-4 grid gap-3">
        <Stepper
          label="Smartphone lines"
          value={state.lines}
          min={1}
          max={10}
          onChange={(lines) => dispatch({ type: "set", patch: { lines } })}
        />
        <Stepper
          label="Tablet lines"
          value={state.tabletLines}
          min={0}
          max={10}
          onChange={(tabletLines) =>
            dispatch({ type: "set", patch: { tabletLines } })
          }
        />
        <Stepper
          label="Watch lines"
          value={state.watchLines}
          min={0}
          max={10}
          onChange={(watchLines) =>
            dispatch({ type: "set", patch: { watchLines } })
          }
        />
        <p className="text-sm leading-relaxed text-muted">
          Tablet and watch counts set the plan options next, then device slots
          on Devices. They are not smartphone lines.
        </p>

        {state.txnType !== "upgrade" && (
          <Toggle
            label="Porting a number in"
            detail="Several offers pay materially more for a port, and two require it."
            checked={state.portIn}
            onChange={(portIn) => dispatch({ type: "set", patch: { portIn } })}
          />
        )}

        {state.portIn && state.txnType !== "upgrade" && (
          <>
            <SelectField
              label="Current carrier"
              value={state.currentCarrier}
              onChange={(currentCarrier) =>
                dispatch({ type: "set", patch: { currentCarrier } })
              }
              options={CARRIERS}
              placeholder="Who are they leaving?"
            />
            <TextField
              label="What they pay now, per month"
              type="number"
              prefix="$"
              value={state.currentBill?.toString() ?? ""}
              onChange={(raw) =>
                dispatch({
                  type: "set",
                  patch: { currentBill: raw ? Number(raw) : undefined },
                })
              }
              placeholder="0"
            />
          </>
        )}
      </div>
    </div>
  );
}
