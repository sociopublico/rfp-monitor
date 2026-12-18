"use client";

import { Tabs as UiTabs } from "@sociopublico/ui-interna";

export function Tabs({
  tabs,
  value,
  onChange,
  label = "Sections",
}: {
  tabs: { id: string; label: string; count?: number; disabled?: boolean }[];
  value: string;
  onChange: (id: string) => void;
  label?: string;
}) {
  return (
    <div className="mb-[var(--espacio-4)]">
      <UiTabs tabs={tabs} value={value} onChange={onChange} label={label} />
    </div>
  );
}
