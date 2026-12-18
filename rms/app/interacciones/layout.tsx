import type { Metadata } from "next";

export const metadata: Metadata = { title: { absolute: "Interactions | CRM Socio" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
