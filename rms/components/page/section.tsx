import type { ReactNode } from "react";

export function Section({
  title,
  action,
  children,
  boxed = true,
  cluster = false,
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  boxed?: boolean;
  cluster?: boolean;
}) {
  return (
    <section className={boxed ? "border border-borde bg-superficie p-[var(--espacio-5)]" : undefined}>
      <div className={cluster
        ? "mb-[var(--espacio-3)] flex flex-wrap items-center gap-[var(--espacio-3)]"
        : "mb-[var(--espacio-3)] flex flex-wrap items-baseline justify-between gap-[var(--espacio-3)]"}>
        <h2 className="tipo-subtitulo text-texto">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
