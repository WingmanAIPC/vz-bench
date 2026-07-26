import { Suspense } from "react";
import AppShell from "@/components/AppShell";
import { PageSkeleton } from "@/components/Skeleton";
import QuoteWizard from "./QuoteWizard";

export default function QuotePage() {
  return (
    <AppShell title="New quote" back={{ href: "/", label: "Home" }}>
      <Suspense fallback={<PageSkeleton rows={4} />}>
        <QuoteWizard />
      </Suspense>
    </AppShell>
  );
}
