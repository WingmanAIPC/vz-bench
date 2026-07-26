"use client";

import { useEffect } from "react";

export default function Toast({
  message,
  onDismiss,
  durationMs = 2000,
}: {
  message: string;
  onDismiss: () => void;
  durationMs?: number;
}) {
  useEffect(() => {
    const id = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(id);
  }, [durationMs, onDismiss]);

  return (
    <div
      role="status"
      className="toast-enter safe-bottom fixed inset-x-0 bottom-24 z-40 flex justify-center px-4 pointer-events-none"
    >
      <div className="rounded-full border border-border bg-surface-2 px-4 py-2.5 text-sm font-medium shadow-lg shadow-black/40">
        {message}
      </div>
    </div>
  );
}
