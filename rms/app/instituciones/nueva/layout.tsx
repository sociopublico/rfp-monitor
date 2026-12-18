import type { Metadata } from "next";

export const metadata: Metadata = { title: { absolute: "New institution | CRM Socio" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
