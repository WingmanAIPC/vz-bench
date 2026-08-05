import AppShell from "@/components/AppShell";
import SmartPitchDetail from "../SmartPitchDetail";

export default async function SmartPitchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const asOf = new Date().toISOString().slice(0, 10);
  return (
    <AppShell
      title="Pitch detail"
      back={{ href: "/smart-promo", label: "Smart Promo" }}
    >
      <SmartPitchDetail promoId={id} asOf={asOf} />
    </AppShell>
  );
}
