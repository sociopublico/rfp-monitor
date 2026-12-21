import type { ReactNode } from "react";

export function DefinitionList({ items }: { items: { term: string; description: ReactNode }[] }) {
  return (
    <dl className="grid gap-[var(--espacio-3)] min-[720px]:grid-cols-2">
      {items.map((item) => (
        <div key={item.term}>
          <dt className="tipo-etiqueta text-texto">{item.term}</dt>
          <dd className="tipo-ui text-texto">{item.description}</dd>
        </div>
      ))}
    </dl>
  );
}
