import type { Metadata } from "next";
import { Geist, Geist_Mono, STIX_Two_Text, Work_Sans } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";

const workSans = Work_Sans({
  variable: "--font-work-sans",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

const geist = Geist({
  variable: "--font-geist-next",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono-next",
  subsets: ["latin"],
});

const stix = STIX_Two_Text({
  variable: "--font-stix-next",
  subsets: ["latin"],
  weight: ["400"],
});

export const metadata: Metadata = {
  title: {
    default: "Today | CRM Socio",
    template: "%s | CRM Socio",
  },
  description: "Institutions, contacts, and proposals for sociopúblico",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${workSans.variable} ${geist.variable} ${geistMono.variable} ${stix.variable} h-full antialiased`}>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
