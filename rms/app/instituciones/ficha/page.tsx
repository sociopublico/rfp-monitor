"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { InstitutionForm, type InstitutionValues } from "@/components/InstitutionForm";
import { InteractionForm } from "@/components/InteractionForm";
import { DocumentsSection } from "@/components/DocumentsSection";
import { TagsSection } from "@/components/TagsSection";
import { FollowupForm } from "@/components/FollowupForm";
import { useSession } from "@/components/session";
import { Button, Empty, Notice, controlClass } from "@/components/ui";
import { FINDING_STATUS, INSTITUTION_STATUS, WATCH_STATUS, labelOf } from "@/lib/options";
import { formatDate, memberLabel } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";

type Institution = InstitutionValues & { id: string };
type Source = {
  id: string;
  url: string;
  watch_status: string;
  notes: string | null;
  monitor_status: string | null;
  keywords: string[] | null;
  appeared_between: string | null;
  page_date: string | null;
};
type Finding = { id: string; title: string; url: string | null; finding_status: string; source_id: string | null };
type Contact = { id: string; full_name: string; email: string | null; job_title: string | null };
type Proposal = { id: string; title: string; proposal_status: string };
type Interaction = { id: string; title: string; interaction_date: string; interaction_type: string };
type Followup = { id: string; title: string; due_at: string | null; status: string };

function Ficha() {
  const params = useSearchParams();
  const router = useRouter();
  const id = params.get("id");
  const { access, members } = useSession();
  const canWrite = access === "write";
  const [editing, setEditing] = useState(false);
  const [institution, setInstitution] = useState<Institution | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [followups, setFollowups] = useState<Followup[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [watch, setWatch] = useState("si");
  const [findingTitle, setFindingTitle] = useState("");
  const [findingSource, setFindingSource] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    const [inst, sourceRows, findingRows, contactRows, proposalRows, interactionRows, followupRows] = await Promise.all([
      getSupabase().from("rms_institutions").select("*").eq("id", id).maybeSingle(),
      getSupabase().from("rms_rfp_sources").select("id,url,watch_status,notes,monitor_status,keywords,appeared_between,page_date").eq("institution_id", id).order("url"),
      getSupabase().from("rms_rfp_findings").select("id,title,url,finding_status,source_id").eq("institution_id", id).order("created_at", { ascending: false }),
      getSupabase().from("rms_contacts").select("id,full_name,email,job_title").eq("institution_id", id).order("full_name"),
      getSupabase().from("rms_proposals").select("id,title,proposal_status").eq("institution_id", id).order("updated_at", { ascending: false }),
      getSupabase().from("rms_interactions").select("id,title,interaction_date,interaction_type").eq("institution_id", id).order("interaction_date", { ascending: false }),
      getSupabase().from("rms_followups").select("id,title,due_at,status").eq("institution_id", id).order("due_at"),
    ]);
    const failure = [inst, sourceRows, findingRows, contactRows, proposalRows, interactionRows, followupRows].find((item) => item.error);
    if (failure?.error) throw new Error(failure.error.message);
    setInstitution(inst.data as Institution | null);
    setSources((sourceRows.data ?? []) as Source[]);
    setFindings((findingRows.data ?? []) as Finding[]);
    setContacts((contactRows.data ?? []) as Contact[]);
    setProposals((proposalRows.data ?? []) as Proposal[]);
    setInteractions((interactionRows.data ?? []) as Interaction[]);
    setFollowups((followupRows.data ?? []) as Followup[]);
  }, [id]);

  useEffect(() => {
    load().catch((reason: Error) => setError(reason.message));
  }, [load]);

  async function addSource() {
    if (!id || !url.trim()) return;
    const result = await getSupabase().from("rms_rfp_sources").insert({
      institution_id: id,
      url: url.trim(),
      watch_status: watch,
    });
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setUrl("");
    await load();
  }

  async function addFinding() {
    if (!id || !findingTitle.trim()) return;
    const result = await getSupabase().from("rms_rfp_findings").insert({
      institution_id: id,
      source_id: findingSource || null,
      title: findingTitle.trim(),
      finding_status: "new",
    });
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setFindingTitle("");
    await load();
  }

  async function remove() {
    if (!id || !window.confirm("¿Eliminar esta institución? Los sitios de RFP se borran con ella.")) return;
    const result = await getSupabase().from("rms_institutions").delete().eq("id", id);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    router.push("/instituciones/");
  }

  if (!id) return <Notice>Falta el id de la institución.</Notice>;
  if (error) return <Notice>{error}</Notice>;
  if (!institution) return <p className="text-sm text-muted">Cargando…</p>;

  if (editing) {
    return (
      <div>
        <button type="button" className="mb-3 text-sm text-cyan" onClick={() => setEditing(false)}>Volver a la ficha</button>
        <InstitutionForm
          initial={{
            id: institution.id,
            name: institution.name,
            website: institution.website ?? "",
            country: institution.country ?? "",
            city: institution.city ?? "",
            institution_type: institution.institution_type ?? "",
            sector: institution.sector ?? "",
            description: institution.description ?? "",
            notes: institution.notes ?? "",
            status: institution.status,
            owner_user_id: institution.owner_user_id ?? "",
          }}
        />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium text-ink">{institution.name}</h1>
          <p className="text-sm text-muted">
            {labelOf(INSTITUTION_STATUS, institution.status)} · {memberLabel(members, institution.owner_user_id)}
          </p>
        </div>
        {canWrite ? (
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setEditing(true)}>Editar</Button>
            <Button variant="danger" onClick={remove}>Eliminar</Button>
          </div>
        ) : null}
      </div>
      <div className="grid gap-2 text-sm text-navy md:grid-cols-2">
        <p>Web: {institution.website ? <a className="text-cyan" href={institution.website}>{institution.website}</a> : "—"}</p>
        <p>Lugar: {[institution.city, institution.country].filter(Boolean).join(", ") || "—"}</p>
        <p>Tipo: {institution.institution_type || "—"}</p>
        <p>Sector: {institution.sector || "—"}</p>
      </div>
      {institution.description ? <p className="mt-3 text-sm">{institution.description}</p> : null}
      {institution.notes ? <p className="mt-2 text-sm text-muted">{institution.notes}</p> : null}
      <TagsSection institutionId={id} />

      <section className="mt-8">
        <h2 className="mb-2 text-lg font-medium">Sitios de RFPs</h2>
        {sources.length === 0 ? <Empty>No hay URLs para monitorear.</Empty> : null}
        <ul className="space-y-2">
          {sources.map((source) => (
            <li key={source.id} className="rounded-xl border border-line bg-paper px-3 py-2 text-sm">
              <a className="text-cyan" href={source.url}>{source.url}</a>
              <p className="text-xs text-muted">
                {labelOf(WATCH_STATUS, source.watch_status)}
                {source.monitor_status ? ` · ${source.monitor_status}` : ""}
                {source.keywords?.length ? ` · ${source.keywords.join(", ")}` : ""}
                {source.appeared_between ? ` · ${source.appeared_between}` : ""}
                {source.page_date ? ` · ${formatDate(source.page_date)}` : ""}
              </p>
            </li>
          ))}
        </ul>
        {canWrite ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <input className={`${controlClass} max-w-lg`} placeholder="https://..." value={url} onChange={(event) => setUrl(event.target.value)} />
            <select className={controlClass} value={watch} onChange={(event) => setWatch(event.target.value)}>
              {WATCH_STATUS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
            <Button onClick={addSource}>Agregar sitio</Button>
          </div>
        ) : null}
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-lg font-medium">Posibles RFPs</h2>
        {findings.length === 0 ? <Empty>Todavía no hay hallazgos.</Empty> : null}
        <ul className="space-y-2">
          {findings.map((finding) => (
            <li key={finding.id} className="text-sm">
              {finding.title} · {labelOf(FINDING_STATUS, finding.finding_status)}
              {finding.url ? <a className="ml-2 text-cyan" href={finding.url}>abrir</a> : null}
            </li>
          ))}
        </ul>
        {canWrite ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <input className={`${controlClass} max-w-sm`} placeholder="Título" value={findingTitle} onChange={(event) => setFindingTitle(event.target.value)} />
            <select className={controlClass} value={findingSource} onChange={(event) => setFindingSource(event.target.value)}>
              <option value="">Sin sitio</option>
              {sources.map((source) => <option key={source.id} value={source.id}>{source.url}</option>)}
            </select>
            <Button onClick={addFinding}>Agregar hallazgo</Button>
          </div>
        ) : null}
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-lg font-medium">Contactos</h2>
        {contacts.length === 0 ? <Empty>Nadie asociado.</Empty> : null}
        <ul>
          {contacts.map((contact) => (
            <li key={contact.id}>
              <Link className="text-sm text-cyan" href={`/contactos/ficha/?id=${contact.id}`}>
                {contact.full_name}{contact.job_title ? ` · ${contact.job_title}` : ""}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-lg font-medium">Propuestas</h2>
        <ul>
          {proposals.map((proposal) => (
            <li key={proposal.id}>
              <Link className="text-sm text-cyan" href={`/propuestas/ficha/?id=${proposal.id}`}>{proposal.title}</Link>
            </li>
          ))}
        </ul>
        {canWrite ? <Link className="mt-2 inline-block text-sm text-cyan" href={`/propuestas/nueva/?institucion=${id}`}>Nueva propuesta</Link> : null}
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-lg font-medium">Interacciones</h2>
        <ul className="mb-3 space-y-1">
          {interactions.map((item) => (
            <li key={item.id} className="text-sm">{formatDate(item.interaction_date)} · {item.title}</li>
          ))}
        </ul>
        {canWrite ? <InteractionForm institutionId={id} onSaved={load} /> : null}
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-lg font-medium">Seguimientos</h2>
        <ul className="mb-3">
          {followups.map((item) => (
            <li key={item.id} className="text-sm">{item.title} · {item.status} · {formatDate(item.due_at)}</li>
          ))}
        </ul>
        {canWrite ? <FollowupForm institutionId={id} onSaved={load} /> : null}
      </section>

      <DocumentsSection institutionId={id} />
    </div>
  );
}

export default function InstitutionFichaPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Cargando…</p>}>
      <Ficha />
    </Suspense>
  );
}
