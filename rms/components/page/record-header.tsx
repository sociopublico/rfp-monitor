import type { ReactNode } from "react";

export function RecordHeader({
  title,
  meta,
  actions,
}: {
  title: string;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-[var(--espacio-4)] flex items-start gap-[var(--espacio-3)]">
      <div className="min-w-0 flex-1">
        <h1 className="tipo-titulo break-words text-texto">{title}</h1>
        {meta ? <div className="tipo-ui mt-[var(--espacio-1)] text-texto-secundario">{meta}</div> : null}
      </div>
      {actions}
    </div>
  );
}
