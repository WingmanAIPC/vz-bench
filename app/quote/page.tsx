import { Suspense } from "react";
import AppShell from "@/components/AppShell";
import { PageSkeleton } from "@/components/Skeleton";
import QuoteWizard from "./QuoteWizard";
import ResetQuoteButton from "./ResetQuoteButton";

export default function QuotePage() {
  return (
    <AppShell
      title="New quote"
      back={{ href: "/", label: "Home" }}
      action={<ResetQuoteButton />}
    >
      <Suspense fallback={<PageSkeleton rows={4} />}>
        <QuoteWizard />
      </Suspense>
    </AppShell>
  );
}
