"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSession } from "@/components/session";

const NAV = [
  ["/", "Inicio"],
  ["/instituciones/", "Instituciones"],
  ["/contactos/", "Contactos"],
  ["/interacciones/", "Interacciones"],
  ["/propuestas/", "Propuestas"],
  ["/seguimiento/", "Seguimiento"],
  ["/buscar/", "Buscar"],
  ["/importar/", "Importar"],
  ["/etiquetas/", "Etiquetas"],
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

  useEffect(() => {
    if (!session.ready || open) return;
    if (!session.user) {
      router.replace("/login/");
      return;
    }
    if (!session.access && path !== "/sin-acceso") router.replace("/sin-acceso/");
  }, [session.ready, session.user, session.access, open, path, router]);

  if (!session.ready) {
    return <p className="p-8 text-sm text-muted">Cargando…</p>;
  }
  if (session.configError) {
    return <p className="p-8 text-sm text-danger">{session.configError}</p>;
  }
  if (open || path === "/sin-acceso") return <>{children}</>;
  if (!session.user || !session.access) {
    return <p className="p-8 text-sm text-muted">Cargando…</p>;
  }

  const current = bare(pathname);

  return (
    <div className="min-h-full md:flex">
      <aside className="border-b border-line bg-paper md:sticky md:top-0 md:flex md:h-dvh md:max-h-dvh md:w-56 md:shrink-0 md:flex-col md:border-b-0 md:border-r">
        <div className="shrink-0 px-4 py-4">
          <p className="text-sm font-medium text-ink">RFP Socio Monitor</p>
          <a href="/rfp-monitor/" className="text-xs text-cyan">
            Volver al monitor
          </a>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-3 md:block md:min-h-0 md:flex-1 md:space-y-1 md:overflow-y-auto md:px-2">
          {NAV.map(([href, label]) => {
            const active = href === "/" ? current === "/" : current.startsWith(bare(href));
            return (
              <Link
                key={href}
                href={href}
                className={`block whitespace-nowrap rounded-lg px-3 py-2 text-sm ${
                  active ? "bg-canvas font-medium text-cyan" : "text-navy hover:bg-canvas"
                }`}
              >
                {label}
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
              Accesos
            </Link>
          ) : null}
        </nav>
        <div className="shrink-0 border-t border-line px-4 py-3 md:mt-auto">
          <p className="truncate text-xs text-muted">
            {session.email}
            {session.access === "read" ? " · solo lectura" : ""}
          </p>
          <button type="button" className="mt-1 text-xs text-cyan" onClick={() => session.signOut()}>
            Salir
          </button>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <main className="mx-auto w-full max-w-6xl px-4 py-6">{children}</main>
      </div>
    </div>
  );
}
