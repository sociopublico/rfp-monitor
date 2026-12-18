"use client";

import Link from "next/link";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

const buttonClass: Record<Exclude<ButtonVariant, "ghost">, string> = {
  primary:
    "border border-accion bg-accion text-accion-texto tipo-ui-fuerte hover:opacity-[var(--opacidad-hover)] active:opacity-[var(--opacidad-activo)]",
  secondary:
    "border border-borde bg-transparent text-texto tipo-ui hover:bg-fondo-alt",
  danger:
    "border border-borde bg-feedback-error text-texto-sobre-color tipo-ui hover:opacity-[var(--opacidad-hover)]",
};

export function Button({
  children,
  variant = "primary",
  type = "button",
  disabled,
  loading,
  onClick,
  href,
  label,
}: {
  children: React.ReactNode;
  variant?: ButtonVariant;
  type?: "button" | "submit";
  disabled?: boolean;
  loading?: boolean;
  onClick?: () => void;
  href?: string;
  label?: string;
}) {
  const look = buttonClass[variant === "ghost" ? "secondary" : variant];
  const className = `inline-flex min-h-[var(--control-alto)] items-center justify-center px-[var(--espacio-3)] py-[var(--espacio-2)] disabled:bg-fondo-alt disabled:text-texto-deshabilitado disabled:opacity-100 disabled:hover:bg-fondo-alt disabled:hover:opacity-100 ${look}`;
  const off = Boolean(disabled || loading);
  if (href && !off) {
    return (
      <Link href={href} className={className} aria-label={label} onClick={onClick}>
        {children}
      </Link>
    );
  }
  return (
    <button
      type={type}
      disabled={off}
      aria-busy={loading || undefined}
      aria-label={label}
      onClick={onClick}
      className={className}
    >
      {children}
    </button>
  );
}
