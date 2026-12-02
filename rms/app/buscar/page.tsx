"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Empty, Notice, controlClass } from "@/components/ui";
import { likeTerm } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";

type Hit = { href: string; title: string; meta: string };

export default function SearchPage() {
  const [term, setTerm] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  async function search() {
    const q = likeTerm(term);
    setError(null);
    setSearched(true);
    if (q.length < 2) {
      setHits([]);
      setError("Escribí al menos dos caracteres.");
      return;
    }
    const pattern = `%${q}%`;
    const [institutions, contacts, proposals, followups, byInstitution] = await Promise.all([
      getSupabase().from("rms_institutions").select("id,name").ilike("name", pattern).limit(8),
      getSupabase().from("rms_contacts").select("id,full_name,email").or(`full_name.ilike.${pattern},email.ilike.${pattern}`).limit(8),
      getSupabase().from("rms_proposals").select("id,title").ilike("title", pattern).limit(8),
      getSupabase().from("rms_followups").select("id,title").ilike("title", pattern).limit(8),
      getSupabase().from("rms_institutions").select("id").ilike("name", pattern).limit(8),
    ]);
    const failure = [institutions, contacts, proposals, followups, byInstitution].find((item) => item.error);
    if (failure?.error) {
      setError(failure.error.message);
      return;
    }
    const institutionIds = (byInstitution.data ?? []).map((row) => row.id as string);
    let contactsAtInstitution: { id: string; full_name: string; email: string | null }[] = [];
    if (institutionIds.length) {
      const extra = await getSupabase().from("rms_contacts").select("id,full_name,email").in("institution_id", institutionIds).limit(8);
      if (extra.error) {
        setError(extra.error.message);
        return;
      }
      contactsAtInstitution = extra.data ?? [];
    }
    const next: Hit[] = [];
    for (const row of institutions.data ?? []) next.push({ href: `/instituciones/ficha/?id=${row.id}`, title: row.name, meta: "Institución" });
    const seen = new Set<string>();
    for (const row of [...(contacts.data ?? []), ...contactsAtInstitution]) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      next.push({ href: `/contactos/ficha/?id=${row.id}`, title: row.full_name, meta: row.email ? `Contacto · ${row.email}` : "Contacto" });
    }
    for (const row of proposals.data ?? []) next.push({ href: `/propuestas/ficha/?id=${row.id}`, title: row.title, meta: "Propuesta" });
    for (const row of followups.data ?? []) next.push({ href: "/seguimiento/", title: row.title, meta: "Seguimiento" });
    setHits(next);
  }

  return (
    <div>
      <h1 className="mb-4 text-2xl font-medium text-ink">Buscar</h1>
      <form
        className="mb-4 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void search();
        }}
      >
        <input className={controlClass} value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Nombre, email o título" />
        <Button type="submit">Buscar</Button>
      </form>
      {error ? <Notice>{error}</Notice> : null}
      {searched && hits.length === 0 && !error ? <Empty>Nada con ese texto.</Empty> : null}
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper">
        {hits.map((hit) => (
          <li key={`${hit.meta}-${hit.href}-${hit.title}`}>
            <Link href={hit.href} className="block px-4 py-3 hover:bg-canvas">
              <span className="block text-sm font-medium text-ink">{hit.title}</span>
              <span className="text-xs text-muted">{hit.meta}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
