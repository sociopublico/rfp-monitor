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
    <div className="min-h-full min-[720px]:flex">
      <aside className="border-b border-borde bg-fondo-alt min-[720px]:sticky min-[720px]:top-0 min-[720px]:flex min-[720px]:h-dvh min-[720px]:max-h-dvh min-[720px]:w-56 min-[720px]:shrink-0 min-[720px]:flex-col min-[720px]:border-b-0 min-[720px]:border-r">
        <div className="shrink-0 px-[var(--espacio-4)] py-[var(--espacio-4)]">
          <a href="/rfp-monitor/">
            <img src="/rfp-monitor/app/marca-negro.svg" alt="Sociopúblico" className="h-7 w-auto" />
          </a>
          <a href="/rfp-monitor/" className="text-link">
            Back to the monitor
          </a>
        </div>
        <nav className="flex flex-wrap gap-[var(--espacio-1)] px-[var(--espacio-2)] pb-[var(--espacio-3)] min-[720px]:block min-[720px]:min-h-0 min-[720px]:flex-1 min-[720px]:space-y-[var(--espacio-1)] min-[720px]:overflow-y-auto min-[720px]:px-[var(--espacio-2)]">
          {NAV.map(([href, label]) => {
            const active = href === "/" ? current === "/" : current.startsWith(bare(href));
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-[var(--espacio-2)] whitespace-nowrap border-l-[length:var(--foco-ancho)] px-[var(--espacio-3)] py-[var(--espacio-2)] ${
                  active ? "tipo-ui-fuerte border-casi-negro text-texto" : "tipo-ui border-transparent text-texto hover:bg-fondo-alt"
                }`}
              >
                {label}
                {href === "/seguimiento/" && attention > 0 ? (
                  <span className="tipo-etiqueta inline-flex min-w-5 items-center justify-center bg-feedback-error px-1 text-texto-sobre-color">
                    {attention}
                  </span>
                ) : null}
              </Link>
            );
          })}
          {session.isAdmin ? (
            <Link
              href="/accesos/"
              className={`block whitespace-nowrap border-l-[length:var(--foco-ancho)] px-[var(--espacio-3)] py-[var(--espacio-2)] ${
                current.startsWith("/accesos") ? "tipo-ui-fuerte border-casi-negro text-texto" : "tipo-ui border-transparent text-texto hover:bg-fondo-alt"
              }`}
            >
              Access
            </Link>
          ) : null}
        </nav>
        <div className="shrink-0 border-t border-borde px-[var(--espacio-4)] py-[var(--espacio-3)] min-[720px]:mt-auto">
          <p className="tipo-ui truncate text-texto-secundario">
            {session.members.find((member) => member.id === session.user?.id)?.display_name || session.email}
            {session.access === "read" ? " · read-only" : ""}
          </p>
          <button type="button" className="text-link mt-[var(--espacio-1)]" onClick={() => session.signOut()}>
            Sign out
          </button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <main className="mx-auto w-full max-w-6xl px-[var(--espacio-4)] py-[var(--espacio-5)] min-[720px]:py-[var(--espacio-6)]">{children}</main>
      </div>
    </div>
  );
}
