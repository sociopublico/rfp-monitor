"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/components/session";
import { InstitutionChip } from "@/components/status";
import { Empty, Notice, PageHeader, Pager, controlClass } from "@/components/ui";
import { INSTITUTION_STATUS } from "@/lib/options";
import { likeTerm, memberLabel } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";

type Row = {
  id: string;
  name: string;
  alias: string | null;
  country: string | null;
  sector: string | null;
  status: string;
  owner_user_id: string | null;
};

const PAGE = 25;

export default function InstitutionsPage() {
  const { access, members } = useSession();
  const [search, setSearch] = useState("");
  const [country, setCountry] = useState("");
  const [status, setStatus] = useState("");
  const [owner, setOwner] = useState("");
  const [countries, setCountries] = useState<string[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getSupabase()
      .from("rms_institutions")
      .select("country")
      .not("country", "is", null)
      .then(({ data }) => {
        const values = Array.from(new Set((data ?? []).map((row) => row.country as string))).sort();
        setCountries(values);
      });
  }, []);

  useEffect(() => {
    const term = likeTerm(search);
    let query = getSupabase()
      .from("rms_institutions")
      .select("id,name,alias,country,sector,status,owner_user_id", { count: "exact" })
      .order("name");
    if (term) query = query.or(`name.ilike.%${term}%,alias.ilike.%${term}%`);
    if (country) query = query.eq("country", country);
    if (status) query = query.eq("status", status);
    if (owner) query = query.eq("owner_user_id", owner);
    query.range(page * PAGE, page * PAGE + PAGE - 1).then((result) => {
      if (result.error) {
        setError(result.error.message);
        return;
      }
      setRows((result.data ?? []) as Row[]);
      setCount(result.count ?? 0);
    });
  }, [search, country, status, owner, page]);

  return (
    <div>
      <PageHeader title="Institutions" action={access === "write" ? { href: "/instituciones/nueva/", label: "New" } : undefined} />
      {error ? <Notice>{error}</Notice> : null}
      <div className="mb-4 grid gap-2 md:grid-cols-4">
        <input className={controlClass} placeholder="Search by name or alias" value={search} onChange={(event) => { setPage(0); setSearch(event.target.value); }} />
        <select className={controlClass} value={country} onChange={(event) => { setPage(0); setCountry(event.target.value); }}>
          <option value="">Country</option>
          {countries.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select className={controlClass} value={status} onChange={(event) => { setPage(0); setStatus(event.target.value); }}>
          <option value="">Status</option>
          {INSTITUTION_STATUS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <select className={controlClass} value={owner} onChange={(event) => { setPage(0); setOwner(event.target.value); }}>
          <option value="">Owner</option>
          {members.map((member) => <option key={member.id} value={member.id}>{member.email}</option>)}
        </select>
      </div>
      {rows.length === 0 ? <Empty>No institutions match that filter.</Empty> : null}
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper">
        {rows.map((row) => (
          <li key={row.id}>
            <Link href={`/instituciones/ficha/?id=${row.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-canvas">
              <span>
                <span className="block text-sm font-medium text-ink">
                  {row.name}
                  {row.alias ? <span className="font-normal text-muted"> · {row.alias}</span> : null}
                </span>
                <span className="text-xs text-muted">{[row.country, row.sector].filter(Boolean).join(" · ") || "No country"}</span>
              </span>
              <span className="flex flex-wrap items-center gap-2">
                <InstitutionChip status={row.status} />
                <span className="text-xs text-muted">{memberLabel(members, row.owner_user_id)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Pager page={page} count={count} pageSize={PAGE} onPage={setPage} />
    </div>
  );
}
