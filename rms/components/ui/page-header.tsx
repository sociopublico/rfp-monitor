"use client";

import type { ReactNode } from "react";
import { PageHeader as UiPageHeader } from "@sociopublico/ui-interna";
import { Button } from "@/components/ui/button";

function isHrefAction(action: { href: string; label: string } | ReactNode): action is { href: string; label: string } {
  return Boolean(action && typeof action === "object" && "href" in action && "label" in action);
}

export function PageHeader({
  title,
  action,
  actions,
}: {
  title: string;
  action?: { href: string; label: string } | ReactNode;
  actions?: ReactNode;
}) {
  const node = action == null ? undefined : isHrefAction(action) ? <Button href={action.href}>{action.label}</Button> : action;
  const headerAction =
    actions || node ? (
      <div className="flex flex-wrap items-center justify-end gap-[var(--espacio-2)]">
        {actions}
        {node}
      </div>
    ) : undefined;
  return (
    <div className="mb-[var(--espacio-4)]">
      <UiPageHeader title={title} action={headerAction} />
    </div>
  );
}
