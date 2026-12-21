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
}: {
  title: string;
  action?: { href: string; label: string } | ReactNode;
}) {
  const node = action == null ? undefined : isHrefAction(action) ? <Button href={action.href}>{action.label}</Button> : action;
  return (
    <div className="mb-[var(--espacio-4)]">
      <UiPageHeader title={title} action={node} />
    </div>
  );
}
