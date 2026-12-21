"use client";

import type { ReactNode } from "react";
import { PageHeader } from "@sociopublico/ui-interna";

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
    <div className="record-header mb-[var(--espacio-4)]">
      <PageHeader title={title} description={meta} action={actions} />
    </div>
  );
}
