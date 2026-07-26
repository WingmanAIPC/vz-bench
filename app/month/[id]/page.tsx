import { notFound } from "next/navigation";
import AppShell from "@/components/AppShell";
import { currentRep } from "@/lib/auth/server";
import { getQuote } from "@/lib/quotes/store";
import { supabaseStatus } from "@/lib/supabase/config";
import QuoteDetail from "./QuoteDetail";

type PageProps = { params: Promise<{ id: string }> };

export default async function QuoteDetailPage({ params }: PageProps) {
  const rep = await currentRep();
  const { id } = await params;

  if (!rep || supabaseStatus().kind !== "ready") {
    notFound();
  }

  const result = await getQuote(rep.id, id);
  if (!result.ok || !result.data) {
    notFound();
  }

  return (
    <AppShell
      title={result.data.customerLabel ?? "Quote"}
      back={{ href: "/month", label: "My month" }}
    >
      <QuoteDetail quote={result.data} />
    </AppShell>
  );
}
