import { Suspense } from "react";
import AppShell from "@/components/AppShell";
import QuoteWizard from "./QuoteWizard";

export default function QuotePage() {
  return (
    <AppShell title="New quote" back={{ href: "/", label: "Home" }}>
      <Suspense fallback={null}>
        <QuoteWizard />
      </Suspense>
    </AppShell>
  );
}
