import { Suspense } from "react";
import { PageSkeleton } from "@/components/Skeleton";
import VerizonLogo from "@/components/VerizonLogo";
import PinPad from "./PinPad";

export default function LoginPage() {
  return (
    <main className="safe-top safe-bottom relative flex min-h-dvh flex-col items-center justify-center px-6 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(238,0,0,0.18),_transparent_50%)]"
      />
      <div className="relative flex w-full justify-center">
        <Suspense
          fallback={
            <div className="mx-auto grid w-full max-w-xs gap-6">
              <div className="flex flex-col items-center gap-3">
                <VerizonLogo size="lg" />
                <PageSkeleton rows={2} />
              </div>
            </div>
          }
        >
          <PinPad />
        </Suspense>
      </div>
    </main>
  );
}
