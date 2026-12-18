"use client";

import Link from "next/link";
import { Button as UiButton, buttonClassName, type ButtonVariant as UiButtonVariant } from "@sociopublico/ui-interna";

export type ButtonVariant = UiButtonVariant | "ghost";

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
  const look: UiButtonVariant = variant === "ghost" ? "secondary" : variant;
  if (href && !disabled && !loading) {
    return (
      <UiButton
        link={
          <Link href={href} className={buttonClassName(look)} aria-label={label} onClick={onClick}>
            {children}
          </Link>
        }
      />
    );
  }
  return (
    <UiButton variant={look} type={type} disabled={disabled} loading={loading} label={label} onClick={onClick}>
      {children}
    </UiButton>
  );
}
