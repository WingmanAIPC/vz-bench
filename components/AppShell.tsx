import Link from "next/link";
import { currentRep } from "@/lib/auth/server";
import StickyHeader from "@/components/StickyHeader";
import VerizonLogo from "@/components/VerizonLogo";

export default async function AppShell({
  title,
  back,
  children,
  action,
}: {
  title: string;
  back?: { href: string; label: string };
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const rep = await currentRep();

  return (
    <div className="flex min-h-dvh flex-col">
      <StickyHeader>
        <div className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 py-3">
          {back ? (
            <Link
              href={back.href}
              className="-ml-2 rounded-lg px-2 py-2 text-sm text-muted transition-colors hover:text-foreground"
            >
              ← {back.label}
            </Link>
          ) : (
            <Link href="/" aria-label="Home" className="shrink-0">
              <VerizonLogo />
            </Link>
          )}
          <div className="flex min-w-0 flex-1 items-center gap-0.5">
            <h1 className="truncate text-base font-semibold tracking-tight">
              {title}
            </h1>
            {action}
          </div>
          {rep && (
            <form action="/api/logout" method="post">
              <button
                type="submit"
                aria-label={`Log out (${rep.name})`}
                className="rounded-lg px-2 py-2 text-sm text-muted transition-colors hover:text-foreground"
              >
                Log out
              </button>
            </form>
          )}
        </div>
      </StickyHeader>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-5">{children}</main>
    </div>
  );
}
