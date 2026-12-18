"use client";

import { PageHeader as UiPageHeader } from "@sociopublico/ui-interna";
import { Button } from "@/components/ui/button";

export function PageHeader({
  title,
  action,
}: {
  title: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="mb-[var(--espacio-4)]">
      <UiPageHeader title={title} action={action ? <Button href={action.href}>{action.label}</Button> : undefined} />
    </div>
  );
}
