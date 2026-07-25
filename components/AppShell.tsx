import Link from "next/link";
import { currentRep } from "@/lib/auth/server";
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
      <header className="safe-top sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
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
          <h1 className="flex-1 truncate text-base font-semibold tracking-tight">
            {title}
          </h1>
          {action}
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
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-5">{children}</main>
    </div>
  );
}
