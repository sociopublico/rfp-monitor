"use client";

import { SessionProvider } from "@/components/session";
import { Shell } from "@/components/Shell";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <Shell>{children}</Shell>
    </SessionProvider>
  );
}
