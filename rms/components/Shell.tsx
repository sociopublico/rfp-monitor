"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSession } from "@/components/session";
import { todayKey } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";

const NAV = [
  ["/", "Home"],
  ["/instituciones/", "Institutions"],
  ["/contactos/", "Contacts"],
  ["/interacciones/", "Interactions"],
  ["/propuestas/", "Proposals"],
  ["/servicios/", "Services"],
  ["/seguimiento/", "Follow-ups"],
  ["/buscar/", "Search"],
  ["/importar/", "Import"],
  ["/etiquetas/", "Tags"],
] as const;

function bare(path: string) {
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path;
}

function isPublic(path: string) {
  const value = bare(path);
  return value === "/login" || value === "/auth/callback";
}

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const session = useSession();
  const path = bare(pathname);
  const open = isPublic(path);
  const [attention, setAttention] = useState(0);

  useEffect(() => {
    if (!session.ready || !session.user || !session.access) return;
    const today = todayKey();
    getSupabase()
      .from("rms_followups")
      .select("id", { count: "exact", head: true })
      .in("status", ["pending", "in_progress"])
      .lte("due_at", `${today}T23:59:59-03:00`)
      .then(({ count }) => setAttention(count ?? 0));
  }, [session.ready, session.user, session.access]);

  useEffect(() => {
    if (!session.ready || open) return;
    if (!session.user) {
      router.replace("/login/");
      return;
    }
    if (!session.access) {
      if (path !== "/sin-acceso") router.replace("/sin-acceso/");
      return;
    }
    if (path === "/sin-acceso") router.replace("/");
  }, [session.ready, session.user, session.access, open, path, router]);

  if (!session.ready) {
    return <p className="p-8 text-sm text-muted">Loading…</p>;
  }
  if (session.configError) {
    return <p className="p-8 text-sm text-danger">{session.configError}</p>;
  }
  if (open || path === "/sin-acceso") return <>{children}</>;
  if (!session.user || !session.access) {
    return <p className="p-8 text-sm text-muted">Loading…</p>;
  }

  const current = bare(pathname);

  return (
    <div className="min-h-full md:flex">
      <aside className="border-b border-line bg-paper md:sticky md:top-0 md:flex md:h-dvh md:max-h-dvh md:w-56 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
        <div className="shrink-0 px-4 py-4">
          <p className="text-sm font-medium text-ink">RFP Socio Monitor</p>
          <a href="/rfp-monitor/" className="text-xs text-cyan">
            Back to the monitor
          </a>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-3 md:block md:min-h-0 md:flex-1 md:space-y-1 md:overflow-y-auto md:px-2">
          {NAV.map(([href, label]) => {
            const active = href === "/" ? current === "/" : current.startsWith(bare(href));
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm ${
                  active ? "bg-canvas font-medium text-cyan" : "text-navy hover:bg-canvas"
                }`}
              >
                {label}
                {href === "/seguimiento/" && attention > 0 ? (
                  <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-danger px-1.5 text-xs font-medium text-white">
                    {attention}
                  </span>
                ) : null}
              </Link>
            );
          })}
          {session.isAdmin ? (
            <Link
              href="/accesos/"
              className={`block whitespace-nowrap rounded-lg px-3 py-2 text-sm ${
                current.startsWith("/accesos") ? "bg-canvas font-medium text-cyan" : "text-navy hover:bg-canvas"
              }`}
            >
              Access
            </Link>
          ) : null}
        </nav>
        <div className="shrink-0 border-t border-line px-4 py-3 md:mt-auto">
          <p className="truncate text-xs text-muted">
            {session.members.find((member) => member.id === session.user?.id)?.display_name || session.email}
            {session.access === "read" ? " · read-only" : ""}
          </p>
          <button type="button" className="mt-1 text-xs text-cyan" onClick={() => session.signOut()}>
            Sign out
          </button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <main className="mx-auto w-full max-w-6xl px-4 py-6">{children}</main>
      </div>
    </div>
  );
}
