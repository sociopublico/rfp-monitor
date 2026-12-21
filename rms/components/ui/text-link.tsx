"use client";

import Link from "next/link";
import { TextLink as UiTextLink } from "@sociopublico/ui-interna";

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <UiTextLink link={<Link href={href}>{children}</Link>} />;
}
