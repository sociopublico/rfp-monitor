"use client";

import { useEffect, useState } from "react";
import { DocumentsSection } from "@/components/DocumentsSection";
import { useSession } from "@/components/session";
import { FilterBar, RecordList } from "@/components/page";
import { Button, Field, Notice, PageHeader, Pager, controlClass } from "@/components/ui";
import { INTERACTION_TYPES, labelOf } from "@/lib/options";
import { formatDate, likeTerm } from "@/lib/format";
import { one } from "@/lib/records";
import { getSupabase } from "@/lib/supabase";

type ContactEmbed = {
  full_name: string;
  rms_institutions: { name: string } | { name: string }[] | null;
};

type LinkEmbed = {
  contact_id: string;
  rms_contacts: ContactEmbed | ContactEmbed[] | null;
};

type Row = {
  id: string;
  title: string;
  interaction_type: string;
  interaction_date: string;
  description: string | null;
  rms_interaction_contacts: LinkEmbed | LinkEmbed[] | null;
};

const PAGE = 25;

function linksOf(row: Row) {
  const value = row.rms_interaction_contacts;
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function detailLine(row: Row) {
  const people = linksOf(row).flatMap((link) => {
    const person = one(link.rms_contacts);
    if (!person?.full_name) return [];
    const institution = one(person.rms_institutions)?.name;
    return [institution ? `${person.full_name} (${institution})` : person.full_name];
  });
  const base = `${formatDate(row.interaction_date)} · ${labelOf(INTERACTION_TYPES, row.interaction_type)}`;
  return people.length > 0 ? `${base} · ${people.join(", ")}` : base;
}

function EditRow({ row, onDone, documents }: { row: Row; onDone: () => void; documents?: React.ReactNode }) {
  const [title, setTitle] = useState(row.title);
  const [date, setDate] = useState(row.interaction_date);
  const [description, setDescription] = useState(row.description ?? "");
  const [type, setType] = useState(row.interaction_type);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const result = await getSupabase().from("rms_interactions").update({
      title: title.trim(),
      interaction_date: date,
      description: description.trim() || null,
      interaction_type: type,
    }).eq("id", row.id);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    onDone();
  }

  return (
    <div className="mt-2 grid gap-2 md:grid-cols-2">
      {error ? <Notice>{error}</Notice> : null}
      <select className={controlClass} value={type} onChange={(event) => setType(event.target.value)}>
        {INTERACTION_TYPES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      <input className={controlClass} type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      <input className={controlClass} value={title} onChange={(event) => setTitle(event.target.value)} />
      <input className={controlClass} value={description} onChange={(event) => setDescription(event.target.value)} />
      {documents ? <div className="md:col-span-2">{documents}</div> : null}
      <Button onClick={save}>Save</Button>
    </div>
  );
}

export default function InteractionsPage() {
  const { access } = useSession();
  const canWrite = access === "write";
  const [rows, setRows] = useState<Row[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [institution, setInstitution] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [institutions, setInstitutions] = useState<{ id: string; name: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [tick, setTick] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);

  useEffect(() => {
    getSupabase().from("rms_institutions").select("id,name").order("name").then(({ data }) => {
      setInstitutions((data ?? []) as { id: string; name: string }[]);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const term = likeTerm(search);
    const links = institution
      ? "rms_interaction_contacts!inner(contact_id,rms_contacts!inner(full_name,institution_id,rms_institutions(name)))"
      : "rms_interaction_contacts(contact_id,rms_contacts(full_name,rms_institutions(name)))";
    let query = getSupabase()
      .from("rms_interactions")
      .select(`id,title,interaction_type,interaction_date,description,${links}`, { count: "exact" })
      .order("interaction_date", { ascending: false });
    if (type) query = query.eq("interaction_type", type);
    if (from) query = query.gte("interaction_date", from);
    if (to) query = query.lte("interaction_date", to);
    if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%`);
    if (institution) query = query.eq("rms_interaction_contacts.rms_contacts.institution_id", institution);
    query.range(page * PAGE, page * PAGE + PAGE - 1).then((result) => {
      if (cancelled) return;
      setReady(true);
      if (result.error) {
        setError(result.error.message);
        return;
      }
      setError(null);
      setRows((result.data ?? []) as unknown as Row[]);
      setCount(result.count ?? 0);
    });
    return () => {
      cancelled = true;
    };
  }, [search, type, institution, from, to, page, tick]);

  return (
    <div>
      <PageHeader title="Interactions" action={canWrite ? { href: "/interacciones/nueva/", label: "New" } : undefined} />
      <FilterBar>
        <Field label="Search">
          <input className={controlClass} value={search} onChange={(event) => { setPage(0); setSearch(event.target.value); }} />
        </Field>
        <Field label="Type">
          <select className={controlClass} value={type} onChange={(event) => { setPage(0); setType(event.target.value); }}>
            <option value="">Any</option>
            {INTERACTION_TYPES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </Field>
        <Field label="Institution">
          <select className={controlClass} value={institution} onChange={(event) => { setPage(0); setInstitution(event.target.value); }}>
            <option value="">Any</option>
            {institutions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </Field>
        <Field label="Date from">
          <input className={controlClass} type="date" value={from} onChange={(event) => { setPage(0); setFrom(event.target.value); }} />
        </Field>
        <Field label="Date to">
          <input className={controlClass} type="date" value={to} onChange={(event) => { setPage(0); setTo(event.target.value); }} />
        </Field>
      </FilterBar>
      {error ? <Notice>{error}</Notice> : null}
      <RecordList loaded={ready} error={null} empty={!error && rows.length === 0 ? "No interactions match that filter." : undefined}>
        {rows.map((row) => (
          <li key={row.id} className="px-4 py-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <span>
                <span className="block text-sm font-medium text-ink">{row.title}</span>
                <span className="text-xs text-muted">{detailLine(row)}</span>
              </span>
              {canWrite ? (
                <span className="flex shrink-0 gap-2">
                  <Button variant="ghost" onClick={() => setEditing(editing === row.id ? null : row.id)}>Edit</Button>
                  <Button
                    variant="danger"
                    onClick={async () => {
                      if (!window.confirm("Delete this interaction?")) return;
                      const result = await getSupabase().from("rms_interactions").delete().eq("id", row.id);
                      if (result.error) setError(result.error.message);
                      else setTick((value) => value + 1);
                    }}
                  >
                    Delete
                  </Button>
                </span>
              ) : null}
            </div>
            {row.description ? <p className="mt-1 whitespace-pre-wrap text-sm text-navy">{row.description}</p> : null}
            {editing === row.id ? (
              <EditRow
                row={row}
                documents={<DocumentsSection interactionId={row.id} embedded hideWhenEmpty addButton />}
                onDone={() => { setEditing(null); setTick((value) => value + 1); }}
              />
            ) : (
              <DocumentsSection interactionId={row.id} embedded hideWhenEmpty showForm={false} />
            )}
          </li>
        ))}
      </RecordList>
      <Pager page={page} count={count} pageSize={PAGE} onPage={setPage} />
    </div>
  );
}
