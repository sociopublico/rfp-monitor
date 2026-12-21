"use client";

import type { ReactNode } from "react";
import { PageHeader as UiPageHeader } from "@sociopublico/ui-interna";
import { Button } from "@/components/ui/button";

export function PageHeader({
  title,
  action,
  actions,
}: {
  title: string;
  action?: { href: string; label: string };
  actions?: ReactNode;
}) {
  const headerAction =
    actions || action ? (
      <div className="flex flex-wrap items-center justify-end gap-[var(--espacio-2)]">
        {actions}
        {action ? <Button href={action.href}>{action.label}</Button> : null}
      </div>
    ) : undefined;
  return (
    <div className="mb-[var(--espacio-4)]">
      <UiPageHeader title={title} action={headerAction} />
    </div>
  );
}
