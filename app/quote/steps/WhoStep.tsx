"use client";

import {
  Choice,
  SelectField,
  StepHeading,
  Stepper,
  TextField,
  Toggle,
} from "@/components/ui";
import { CARRIERS } from "@/config/pricing";
import type { Channel, TxnType } from "@/lib/engine/types";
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
  {
    id: "byod",
    title: "Bring your own device",
    detail: "Activating a phone they already own.",
  },
];

export default function WhoStep({ state, dispatch }: StepProps) {
  return (
    <div className="grid gap-3">
      <StepHeading
        title="Who is this for?"
        hint="This is the single biggest filter — most of the guide disappears once we know."
      />

      {TXN_OPTIONS.map((option) => (
        <Choice
          key={option.id}
          selected={state.txnType === option.id}
          onClick={() => dispatch({ type: "set", patch: { txnType: option.id } })}
          title={option.title}
          detail={option.detail}
        />
      ))}

      <div className="mt-4 grid gap-3">
        <Stepper
          label="Lines on the account"
          value={state.lines}
          min={1}
          max={10}
          onChange={(lines) => dispatch({ type: "set", patch: { lines } })}
        />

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

      <div className="mt-4">
        <p className="mb-2 text-xs uppercase tracking-wider text-muted">
          Ordering in
        </p>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface p-1">
          {(["coreblue", "omni"] as Channel[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => dispatch({ type: "set", patch: { channel: option } })}
              className={`rounded-lg py-2.5 text-sm font-medium transition-colors ${
                state.channel === option
                  ? "bg-surface-2 text-foreground"
                  : "text-muted hover:text-foreground"
              }`}
            >
              {option === "coreblue" ? "CoreBlue" : "Omni"}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          The two channels do not carry the same offers. Pay Off Your Phone and
          the BYOD upgrade only appear in Omni.
        </p>
      </div>
    </div>
  );
}
