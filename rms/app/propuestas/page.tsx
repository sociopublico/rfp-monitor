"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSession } from "@/components/session";
import { ProposalChip } from "@/components/status";
import { FilterBar, RecordList } from "@/components/page";
import { Button, Field, Notice, PageHeader, Pager, controlClass } from "@/components/ui";
import { downloadCsv, toCsv } from "@/lib/csv";
import { COUNTED_PROPOSAL_STATUSES, PROPOSAL_STATUS, SUBMITTED, labelOf } from "@/lib/options";
import { formatDate, likeTerm, memberLabel, memberName, money, todayKey } from "@/lib/format";
import { loadProposalExportRows, proposalExportCsv } from "@/lib/proposal-export";
import { getSupabase } from "@/lib/supabase";

type Row = {
  id: string;
  title: string;
  proposal_status: string;
  proposal_date: string | null;
  amount: number | null;
  currency: string | null;
  owner_user_id: string | null;
  presentamos: string | null;
  institution_id: string | null;
  rms_institutions: { name: string } | { name: string }[] | null;
};

const PAGE = 25;

function institutionName(row: Row) {
  const value = row.rms_institutions;
  if (!value) return "No institution";
  return Array.isArray(value) ? value[0]?.name ?? "No institution" : value.name;
}

function statusFromQuery(value: string | null) {
  if (value === "counted" || value === "open") return value === "open" ? "in_process" : value;
  if (PROPOSAL_STATUS.some(([key]) => key === value)) return value as string;
  return "";
}

function dateFromQuery(value: string | null) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}

function ProposalsPage() {
  const params = useSearchParams();
  const { access, members } = useSession();
  const [status, setStatus] = useState(() => statusFromQuery(params.get("status")));
  const [search, setSearch] = useState("");
  const [institution, setInstitution] = useState("");
  const [owner, setOwner] = useState("");
  const [from, setFrom] = useState(() => dateFromQuery(params.get("from")));
  const [to, setTo] = useState(() => dateFromQuery(params.get("to")));
  const [institutions, setInstitutions] = useState<{ id: string; name: string }[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [count, setCount] = useState(0);
  const [countedFor, setCountedFor] = useState("");
  const [page, setPage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    getSupabase().from("rms_institutions").select("id,name").order("name").then(({ data }) => {
      setInstitutions((data ?? []) as { id: string; name: string }[]);
    });
  }, []);

  useEffect(() => {
    let active = true;
    let query = getSupabase()
      .from("rms_proposals")
      .select("id,title,proposal_status,proposal_date,amount,currency,owner_user_id,presentamos,institution_id,rms_institutions(name)", { count: "exact" })
      .order("updated_at", { ascending: false });
    const term = likeTerm(search);
    if (status === "counted") query = query.in("proposal_status", [...COUNTED_PROPOSAL_STATUSES]);
    else if (status) query = query.eq("proposal_status", status);
    if (term) query = query.ilike("title", `%${term}%`);
    if (institution) query = query.eq("institution_id", institution);
    if (owner) query = query.eq("owner_user_id", owner);
    if (from) query = query.gte("proposal_date", from);
    if (to) query = query.lte("proposal_date", to);
    query.range(page * PAGE, page * PAGE + PAGE - 1).then((result) => {
      if (!active) return;
      setReady(true);
      if (result.error) {
        setError(result.error.message);
        return;
      }
      setError(null);
      setRows((result.data ?? []) as unknown as Row[]);
      setCount(result.count ?? 0);
      setCountedFor([status, term, institution, owner, from, to].join("|"));
    });
    return () => {
      active = false;
    };
  }, [status, search, institution, owner, from, to, page]);

  const term = likeTerm(search);
  const filtered = Boolean(status || term || institution || owner || from || to);
  const countReady = countedFor === [status, term, institution, owner, from, to].join("|");

  async function download() {
    if (exporting) return;
    setExporting(true);
    setError(null);
    try {
      const exported = await loadProposalExportRows({ status, term, institution, owner, from, to }, members);
      const table = proposalExportCsv(exported);
      downloadCsv(`proposals-${todayKey()}.csv`, toCsv(table.headers, table.rows));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not download the CSV.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Proposals"
        action={access === "write" ? { href: "/propuestas/nueva/", label: "New" } : undefined}
        actions={(
          <Button variant="secondary" onClick={download} disabled={!ready || exporting} loading={exporting}>
            {exporting ? "Downloading…" : "Download CSV"}
          </Button>
        )}
      />
      <FilterBar>
        <Field label="Search">
          <input className={controlClass} value={search} onChange={(event) => { setPage(0); setSearch(event.target.value); }} />
        </Field>
        <Field label="Status">
          <select className={controlClass} value={status} onChange={(event) => { setPage(0); setStatus(event.target.value); }}>
            <option value="">Any</option>
            {status === "counted" ? <option value="counted">Draft, in process, won, lost, or canceled</option> : null}
            {PROPOSAL_STATUS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </Field>
        <Field label="Institution">
          <select className={controlClass} value={institution} onChange={(event) => { setPage(0); setInstitution(event.target.value); }}>
            <option value="">Any</option>
            {institutions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </Field>
        <Field label="Owner">
          <select className={controlClass} value={owner} onChange={(event) => { setPage(0); setOwner(event.target.value); }}>
            <option value="">Any</option>
            {members.map((member) => <option key={member.id} value={member.id}>{memberName(member)}</option>)}
          </select>
        </Field>
        <Field label="Proposal date from">
          <input className={controlClass} type="date" value={from} onChange={(event) => { setPage(0); setFrom(event.target.value); }} />
        </Field>
        <Field label="Proposal date to">
          <input className={controlClass} type="date" value={to} onChange={(event) => { setPage(0); setTo(event.target.value); }} />
        </Field>
      </FilterBar>
      {filtered && countReady ? <p className="tipo-dato mb-[var(--espacio-3)] text-texto-secundario">{count === 1 ? "1 proposal" : `${count} proposals`}</p> : null}
      {error ? <Notice>{error}</Notice> : null}
      <RecordList loaded={ready} error={null} empty={!error && rows.length === 0 ? "No proposals match that filter." : undefined}>
        {rows.map((row) => (
          <li key={row.id}>
            <Link href={`/propuestas/ficha/?id=${row.id}`} className="tipo-ui flex flex-wrap items-center justify-between gap-2 px-[var(--espacio-4)] py-[var(--espacio-3)] text-texto hover:bg-fondo-alt">
              <span>
                <span className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                  {row.title}
                  <ProposalChip status={row.proposal_status} />
                </span>
                <span className="text-xs text-muted">{institutionName(row)} · {formatDate(row.proposal_date)} · Should we apply? {labelOf(SUBMITTED, row.presentamos)}</span>
              </span>
              <span className="text-xs text-muted">{money(row.amount, row.currency)} · {memberLabel(members, row.owner_user_id)}</span>
            </Link>
          </li>
        ))}
      </RecordList>
      <Pager page={page} count={count} pageSize={PAGE} onPage={setPage} />
    </div>
  );
}

export default function ProposalsRoute() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <ProposalsPage />
    </Suspense>
  );
}
