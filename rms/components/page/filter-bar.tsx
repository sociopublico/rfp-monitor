import type { ReactNode } from "react";

export function FilterBar({ children }: { children: ReactNode }) {
  return (
    <div className="mb-[var(--espacio-4)] grid items-end gap-[var(--espacio-2)] min-[720px]:grid-cols-2 min-[1100px]:grid-cols-3">
      {children}
    </div>
  );
}
