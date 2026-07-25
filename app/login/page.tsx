import { Suspense } from "react";
import PinPad from "./PinPad";

export default function LoginPage() {
  return (
    <main className="safe-top safe-bottom flex min-h-dvh flex-col items-center justify-center px-6 py-10">
      <Suspense fallback={null}>
        <PinPad />
      </Suspense>
    </main>
  );
}
