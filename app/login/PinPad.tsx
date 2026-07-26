"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import VerizonLogo from "@/components/VerizonLogo";


const PIN_LENGTH = 4;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];

export default function PinPad() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") ?? "/";

  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = useCallback(
    async (candidate: string) => {
      setPending(true);
      setError(null);
      try {
        const response = await fetch("/api/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin: candidate }),
        });
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          setError(body.error ?? "Incorrect PIN");
          setPin("");
          return;
        }
        router.replace(next);
        router.refresh();
      } catch {
        setError("Network problem. Try again.");
        setPin("");
      } finally {
        setPending(false);
      }
    },
    [next, router],
  );

  // Submitting on the fourth digit is a response to the keypress, not state
  // synchronisation, so it belongs here rather than in an effect.
  const press = useCallback(
    (key: string) => {
      if (pending) return;
      if (key === "del") {
        setPin((current) => current.slice(0, -1));
        setError(null);
        return;
      }
      if (!key || pin.length >= PIN_LENGTH) return;

      const next = pin + key;
      setPin(next);
      if (next.length === PIN_LENGTH) void submit(next);
    },
    [pin, pending, submit],
  );

  // Hardware keyboards exist too — reps are on MacBooks half the time.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (/^\d$/.test(event.key)) press(event.key);
      if (event.key === "Backspace") press("del");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press]);

  return (
    <div className="mx-auto w-full max-w-xs">
      <div className="mb-10 text-center">
        <div className="mb-4 flex justify-center">
          <VerizonLogo size="lg" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Verizon Bench</h1>
        <p className="mt-1 text-sm text-muted">Enter your PIN</p>
      </div>

      <div className="mb-2 flex justify-center gap-4" aria-live="polite">
        {Array.from({ length: PIN_LENGTH }).map((_, index) => (
          <span
            key={index}
            className={`h-3.5 w-3.5 rounded-full transition-colors ${
              index < pin.length ? "bg-foreground" : "bg-border"
            }`}
          />
        ))}
      </div>

      <p
        className={`mb-6 text-center text-sm ${error ? "text-accent" : "text-transparent"}`}
        role={error ? "alert" : undefined}
      >
        {error ?? "placeholder"}
      </p>

      <div className="grid grid-cols-3 gap-3">
        {KEYS.map((key, index) =>
          key === "" ? (
            <span key={index} />
          ) : (
            <button
              key={index}
              type="button"
              onClick={() => press(key)}
              disabled={pending}
              aria-label={key === "del" ? "Delete" : key}
              className="h-18 rounded-2xl border border-border bg-surface text-2xl font-medium text-foreground transition-colors active:bg-surface-2 disabled:opacity-40"
              style={{ height: "4.5rem" }}
            >
              {key === "del" ? "⌫" : key}
            </button>
          ),
        )}
      </div>

      <p className="mt-8 text-center text-xs leading-relaxed text-muted">
        This is a reference tool. It never submits an order, and it holds no
        customer information.
      </p>
    </div>
  );
}
