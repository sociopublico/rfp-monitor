import type { ReactNode } from "react";
import { Empty, Notice } from "@/components/ui";

export function RecordList({
  loaded,
  error,
  empty,
  children,
}: {
  loaded: boolean;
  error?: string | null;
  empty?: string;
  children?: ReactNode;
}) {
  if (!loaded) return <div className="min-h-24 bg-fondo-alt" aria-busy="true" />;
  if (error) return <Notice>{error}</Notice>;
  if (empty) return <Empty title={empty} />;
  return <ul className="record-list border border-borde">{children}</ul>;
}
