"use client";

import { useEffect, useState } from "react";

export default function StickyHeader({
  children,
}: {
  children: React.ReactNode;
}) {
  const [elevated, setElevated] = useState(false);

  useEffect(() => {
    const onScroll = () => setElevated(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`safe-top sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur transition-shadow ${
        elevated ? "shadow-[0_8px_24px_-16px_rgba(0,0,0,0.8)]" : ""
      }`}
    >
      {children}
    </header>
  );
}
