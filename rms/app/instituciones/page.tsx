"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/components/session";
import { InstitutionChip } from "@/components/status";
import { FilterBar, RecordList } from "@/components/page";
import { Field, Notice, PageHeader, Pager, controlClass } from "@/components/ui";
import { INSTITUTION_STATUS } from "@/lib/options";
import { likeTerm, memberLabel, memberName } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";

type Row = {
  id: string;
  name: string;
  alias: string | null;
  sector: string | null;
  status: string;
  owner_user_id: string | null;
};

const PAGE = 25;

export default function InstitutionsPage() {
  const { access, members } = useSession();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [owner, setOwner] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const term = likeTerm(search);
    let query = getSupabase()
      .from("rms_institutions")
      .select("id,name,alias,sector,status,owner_user_id", { count: "exact" })
      .order("name");
    if (term) query = query.or(`name.ilike.%${term}%,alias.ilike.%${term}%`);
    if (status) query = query.eq("status", status);
    if (owner) query = query.eq("owner_user_id", owner);
    query.range(page * PAGE, page * PAGE + PAGE - 1).then((result) => {
      setReady(true);
      if (result.error) {
        setError(result.error.message);
        return;
      }
      setError(null);
      setRows((result.data ?? []) as Row[]);
      setCount(result.count ?? 0);
    });
  }, [search, status, owner, page]);

  return (
    <div>
      <PageHeader title="Institutions" action={access === "write" ? { href: "/instituciones/nueva/", label: "New" } : undefined} />
      <FilterBar>
        <Field label="Search">
          <input className={controlClass} value={search} onChange={(event) => { setPage(0); setSearch(event.target.value); }} />
        </Field>
        <Field label="Status">
          <select className={controlClass} value={status} onChange={(event) => { setPage(0); setStatus(event.target.value); }}>
            <option value="">Any</option>
            {INSTITUTION_STATUS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </Field>
        <Field label="Owner">
          <select className={controlClass} value={owner} onChange={(event) => { setPage(0); setOwner(event.target.value); }}>
            <option value="">Any</option>
            {members.map((member) => <option key={member.id} value={member.id}>{memberName(member)}</option>)}
          </select>
        </Field>
      </FilterBar>
      {error ? <Notice>{error}</Notice> : null}
      <RecordList loaded={ready} error={null} empty={!error && rows.length === 0 ? "No institutions match that filter." : undefined}>
        {rows.map((row) => (
          <li key={row.id}>
            <Link href={`/instituciones/ficha/?id=${row.id}`} className="tipo-ui flex flex-wrap items-center justify-between gap-2 px-[var(--espacio-4)] py-[var(--espacio-3)] text-texto hover:bg-fondo-alt">
              <span>
                <span className="block text-sm font-medium text-ink">
                  {row.name}
                  {row.alias ? <span className="font-normal text-muted"> · {row.alias}</span> : null}
                </span>
                {row.sector ? <span className="text-xs text-muted">{row.sector}</span> : null}
              </span>
              <span className="flex flex-wrap items-center gap-2">
                <InstitutionChip status={row.status} />
                <span className="text-xs text-muted">{memberLabel(members, row.owner_user_id)}</span>
              </span>
            </Link>
          </li>
        ))}
      </RecordList>
      <Pager page={page} count={count} pageSize={PAGE} onPage={setPage} />
    </div>
  );
}
