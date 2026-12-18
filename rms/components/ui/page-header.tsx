import { Button } from "@/components/ui/button";

export function PageHeader({
  title,
  action,
}: {
  title: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="mb-[var(--espacio-4)] flex flex-wrap items-center justify-between gap-[var(--espacio-3)]">
      <h1 className="tipo-titulo text-texto">{title}</h1>
      {action ? (
        <Button href={action.href} variant="primary">
          {action.label}
        </Button>
      ) : null}
    </div>
  );
}
