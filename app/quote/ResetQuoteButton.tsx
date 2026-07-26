"use client";

import { useRouter } from "next/navigation";
import { dispatchDraft } from "@/lib/quote/draftStore";

export default function ResetQuoteButton() {
  const router = useRouter();

  return (
    <button
      type="button"
      aria-label="Reset quote"
      title="Reset quote"
      onClick={() => {
        dispatchDraft({ type: "reset" });
        router.push("/quote?s=who", { scroll: true });
      }}
      className="-ml-0.5 rounded-lg p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-foreground"
    >
      <svg
        className="h-4.5 w-4.5"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden
        style={{ width: "1.125rem", height: "1.125rem" }}
      >
        <path
          d="M4.5 12a7.5 7.5 0 0 1 12.8-5.3L20 9.5"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M20 4.5v5h-5"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M19.5 12a7.5 7.5 0 0 1-12.8 5.3L4 14.5"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M4 19.5v-5h5"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
