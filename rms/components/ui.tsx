"use client";

import Link from "next/link";

export function Button({
  children,
  variant = "primary",
  type = "button",
  disabled,
  onClick,
}: {
  children: React.ReactNode;
  variant?: "primary" | "ghost" | "danger";
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: () => void;
}) {
  const styles = {
    primary: "bg-cyan text-white hover:bg-navy",
    ghost: "border border-line bg-paper text-navy hover:border-cyan",
    danger: "border border-danger bg-paper text-danger",
  }[variant];
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center rounded-lg px-3 py-2 text-sm font-medium disabled:opacity-50 ${styles}`}
    >
      {children}
    </button>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-muted">{label}</span>
      {children}
    </label>
  );
}

export const controlClass =
  "w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink outline-none";

export function Notice({ tone = "error", children }: { tone?: "error" | "ok"; children: React.ReactNode }) {
  const styles = tone === "ok" ? "border-green text-navy" : "border-danger text-danger";
  return <p className={`rounded-lg border bg-paper px-3 py-2 text-sm ${styles}`}>{children}</p>;
}

export function Empty({ children, compact = false }: { children: React.ReactNode; compact?: boolean }) {
  return (
    <div className={`rounded-xl border border-dashed border-line bg-paper px-4 text-center text-sm text-muted ${compact ? "py-4" : "py-8"}`}>
      {children}
    </div>
  );
}

export type ChipTone = "green" | "cyan" | "orange" | "danger" | "muted";

const chipTone: Record<ChipTone, string> = {
  green: "bg-green/15 text-ink",
  cyan: "bg-cyan/10 text-cyan",
  orange: "bg-orange/15 text-ink",
  danger: "bg-danger/10 text-danger",
  muted: "bg-canvas text-muted",
};

export function Chip({ tone = "muted", children }: { tone?: ChipTone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${chipTone[tone]}`}>{children}</span>;
}

export function Tabs({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: string; label: string; count?: number }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="mb-4 flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((tab) => {
        const active = value === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm ${active ? "border-cyan font-medium text-cyan" : "border-transparent text-muted"}`}
          >
            {tab.label}
            {tab.count != null ? ` ${tab.count}` : ""}
          </button>
        );
      })}
    </div>
  );
}

export function PageHeader({
  title,
  action,
}: {
  title: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-medium tracking-tight text-ink">{title}</h1>
      {action ? (
        <Link href={action.href} className="rounded-lg bg-cyan px-3 py-2 text-sm font-medium text-white">
          {action.label}
        </Link>
      ) : null}
    </div>
  );
}

export function Pager({
  page,
  count,
  pageSize,
  onPage,
}: {
  page: number;
  count: number;
  pageSize: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (count <= pageSize) return null;
  return (
    <div className="mt-3 flex items-center justify-between text-sm text-muted">
      <span>
        {page * pageSize + 1}–{Math.min(count, (page + 1) * pageSize)} de {count}
      </span>
      <div className="flex gap-2">
        <Button variant="ghost" disabled={page === 0} onClick={() => onPage(page - 1)}>
          Anterior
        </Button>
        <Button variant="ghost" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}>
          Siguiente
        </Button>
      </div>
    </div>
  );
}
