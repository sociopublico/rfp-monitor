"use client";

import Link from "next/link";
import { TextLink as UiTextLink } from "@sociopublico/ui-interna";

function isNativeHref(href: string) {
  return /^(https?:|mailto:|tel:)/i.test(href);
}

export function TextLink({
  href,
  children,
  className,
  target,
  rel,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  target?: string;
  rel?: string;
}) {
  if (isNativeHref(href)) {
    return (
      <UiTextLink href={href} className={className} target={target} rel={rel}>
        {children}
      </UiTextLink>
    );
  }
  return (
    <UiTextLink
      link={
        <Link href={href} className={className}>
          {children}
        </Link>
      }
    />
  );
}
