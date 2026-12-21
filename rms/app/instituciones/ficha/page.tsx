"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarLink } from "@/components/CalendarLink";
import { ActivityTimeline } from "@/components/ActivityTimeline";
import { InstitutionForm, type InstitutionValues } from "@/components/InstitutionForm";
import { InteractionForm } from "@/components/InteractionForm";
import { DocumentsSection } from "@/components/DocumentsSection";
import { TagsSection } from "@/components/TagsSection";
import { FollowupForm } from "@/components/FollowupForm";
import { useSession } from "@/components/session";
import { DueChip, InstitutionChip, ProposalChip } from "@/components/status";
import { DefinitionList, RecordHeader } from "@/components/page";
import { Button, Empty, Field, Notice, Tabs, controlClass } from "@/components/ui";
import { httpUrlError, messageForSaveError } from "@/lib/http-url";
import { FINDING_STATUS, FOLLOWUP_STATUS, RELATIONSHIP, WATCH_STATUS, labelOf } from "@/lib/options";
import { dueTone, formatDate, memberLabel, relativeDue } from "@/lib/format";
import { lastInteractionDates } from "@/lib/last-interaction";
import { one } from "@/lib/records";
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
type Contact = {
  id: string;
  full_name: string;
  email: string | null;
  job_title: string | null;
  relationship: string | null;
  rms_areas: { name: string } | { name: string }[] | null;
};
type NextFollow = { title: string; due_at: string | null };
type Proposal = { id: string; title: string; proposal_status: string };
type Interaction = { id: string; title: string; description: string | null; interaction_date: string; interaction_type: string };
type Followup = { id: string; title: string; description: string | null; due_at: string | null; status: string };
type Area = { id: string; name: string };

function Ficha() {
  const params = useSearchParams();
  const router = useRouter();
  const id = params.get("id");
  const { access, members } = useSession();
  const canWrite = access === "write";
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [addingSource, setAddingSource] = useState(false);
  const [addingFinding, setAddingFinding] = useState(false);
  const [addingInteraction, setAddingInteraction] = useState(false);
  const [addingFollowup, setAddingFollowup] = useState(false);
  const [addingArea, setAddingArea] = useState(false);
  const [tab, setTab] = useState("actividad");
  const [nextByPerson, setNextByPerson] = useState<Record<string, NextFollow>>({});
  const [lastByPerson, setLastByPerson] = useState<Record<string, string | null>>({});
  const [institution, setInstitution] = useState<Institution | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [followups, setFollowups] = useState<Followup[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const [areaError, setAreaError] = useState<string | null>(null);
  const [areaName, setAreaName] = useState("");
  const [editingAreaId, setEditingAreaId] = useState<string | null>(null);
  const [areaDraft, setAreaDraft] = useState("");
  const [url, setUrl] = useState("");
  const [watch, setWatch] = useState("si");
  const [findingTitle, setFindingTitle] = useState("");
  const [findingSource, setFindingSource] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    const [inst, sourceRows, findingRows, contactRows, proposalRows, areaRows] = await Promise.all([
      getSupabase().from("rms_institutions").select("*").eq("id", id).maybeSingle(),
      getSupabase().from("rms_rfp_sources").select("id,url,watch_status,notes,monitor_status,keywords,appeared_between,page_date").eq("institution_id", id).order("url"),
      getSupabase().from("rms_rfp_findings").select("id,title,url,finding_status,source_id").eq("institution_id", id).order("created_at", { ascending: false }),
      getSupabase().from("rms_contacts").select("id,full_name,email,job_title,relationship,rms_areas(name)").eq("institution_id", id).order("full_name"),
      getSupabase().from("rms_proposals").select("id,title,proposal_status").eq("institution_id", id).order("updated_at", { ascending: false }),
      getSupabase().from("rms_areas").select("id,name").eq("institution_id", id).order("name"),
    ]);
    const failure = [inst, sourceRows, findingRows, contactRows, proposalRows, areaRows].find((item) => item.error);
    if (failure?.error) throw new Error(failure.error.message);
    setInstitution(inst.data as Institution | null);
    setSources((sourceRows.data ?? []) as Source[]);
    setFindings((findingRows.data ?? []) as Finding[]);
    const people = (contactRows.data ?? []) as Contact[];
    setContacts(people);
    const personIds = people.map((person) => person.id);
    if (personIds.length === 0) {
      setNextByPerson({});
      setLastByPerson({});
    } else {
      setLastByPerson(await lastInteractionDates(personIds));
      const nextRows = await getSupabase()
        .from("rms_followups")
        .select("contact_id,title,due_at")
        .in("contact_id", personIds)
        .in("status", ["pending", "in_progress"])
        .order("due_at", { ascending: true });
      const map: Record<string, NextFollow> = {};
      for (const row of nextRows.data ?? []) {
        const contactId = row.contact_id as string;
        if (!map[contactId]) map[contactId] = { title: row.title as string, due_at: (row.due_at as string | null) ?? null };
      }
      setNextByPerson(map);
    }
    setProposals((proposalRows.data ?? []) as Proposal[]);
    let interactionData: Interaction[] = [];
    if (personIds.length > 0) {
      const links = await getSupabase().from("rms_interaction_contacts").select("interaction_id").in("contact_id", personIds);
      if (links.error) throw new Error(links.error.message);
      const interactionIds = [...new Set((links.data ?? []).map((row) => row.interaction_id as string))];
      if (interactionIds.length > 0) {
        const interactionRows = await getSupabase()
          .from("rms_interactions")
          .select("id,title,description,interaction_date,interaction_type")
          .in("id", interactionIds)
          .order("interaction_date", { ascending: false });
        if (interactionRows.error) throw new Error(interactionRows.error.message);
        interactionData = (interactionRows.data ?? []) as Interaction[];
      }
    }
    setInteractions(interactionData);
    let followupData: Followup[] = [];
    if (personIds.length > 0) {
      const followupRows = await getSupabase()
        .from("rms_followups")
        .select("id,title,description,due_at,status")
        .in("contact_id", personIds)
        .order("due_at");
      if (followupRows.error) throw new Error(followupRows.error.message);
      followupData = (followupRows.data ?? []) as Followup[];
    }
    setFollowups(followupData);
    setAreas((areaRows.data ?? []) as Area[]);
  }, [id]);

  useEffect(() => {
    load().catch((reason: Error) => setError(reason.message));
  }, [load]);

  async function addArea() {
    if (!id || !areaName.trim()) return;
    setAreaError(null);
    const result = await getSupabase().from("rms_areas").insert({
      institution_id: id,
      name: areaName.trim(),
    });
    if (result.error) {
      setAreaError(result.error.code === "23505" ? "That area already exists." : result.error.message);
      return;
    }
    setAreaName("");
    setAddingArea(false);
    await load();
  }

  function startEditArea(area: Area) {
    setAreaError(null);
    setAddingArea(false);
    setEditingAreaId(area.id);
    setAreaDraft(area.name);
  }

  async function saveArea(area: Area) {
    const next = areaDraft.trim();
    setAreaError(null);
    if (!next || next === area.name) {
      setEditingAreaId(null);
      return;
    }
    const result = await getSupabase().from("rms_areas").update({ name: next }).eq("id", area.id);
    if (result.error) {
      setAreaError(result.error.code === "23505" ? "That area already exists." : result.error.message);
      return;
    }
    setEditingAreaId(null);
    await load();
  }

  async function removeArea(areaId: string) {
    setAreaError(null);
    const result = await getSupabase().from("rms_areas").delete().eq("id", areaId);
    if (result.error) {
      setAreaError(result.error.code === "23503" ? "This area still has people. Clear it on those contacts first." : result.error.message);
      return;
    }
    await load();
  }

  async function addSource() {
    if (!id || !url.trim()) return;
    const urlError = httpUrlError(url);
    if (urlError) {
      setSourceError(urlError);
      return;
    }
    const result = await getSupabase().from("rms_rfp_sources").insert({
      institution_id: id,
      url: url.trim(),
      watch_status: watch,
    });
    if (result.error) {
      setSourceError(messageForSaveError(result.error));
      return;
    }
    setSourceError(null);
    setUrl("");
    setAddingSource(false);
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
    setAddingFinding(false);
    await load();
  }

  function closeEditor() {
    setConfirmingDelete(false);
    setEditing(false);
  }

  async function remove() {
    if (!id) return;
    const result = await getSupabase().from("rms_institutions").delete().eq("id", id);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    router.push("/instituciones/");
  }

  if (!id) return <Notice>Missing institution id.</Notice>;
  if (error) return <Notice>{error}</Notice>;
  if (!institution) return <p className="text-sm text-muted">Loading…</p>;

  if (editing) {
    return (
      <div>
        <button type="button" className="text-link mb-[var(--espacio-3)]" onClick={closeEditor}>Back to details</button>
        <InstitutionForm
          initial={{
            id: institution.id,
            name: institution.name,
            alias: institution.alias ?? "",
            website: institution.website ?? "",
            institution_type: institution.institution_type ?? "",
            sector: institution.sector ?? "",
            description: institution.description ?? "",
            notes: institution.notes ?? "",
            status: institution.status,
            owner_user_id: institution.owner_user_id ?? "",
          }}
        />
        <section className="mt-10 border-t border-line pt-6">
          {confirmingDelete ? (
            <div>
              <p className="text-sm text-muted">This deletes this institution and its RFP sites. This cannot be undone.</p>
              <div className="mt-3 flex gap-2">
                <Button variant="danger" onClick={remove}>Yes, delete</Button>
                <Button variant="ghost" onClick={() => setConfirmingDelete(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <Button variant="danger" onClick={() => setConfirmingDelete(true)}>Delete institution</Button>
          )}
        </section>
      </div>
    );
  }

  return (
    <div>
      {params.get("saved") === "1" ? (
        <div className="mb-4">
          <Notice tone="ok">Saved.</Notice>
        </div>
      ) : null}
      <RecordHeader
        title={institution.name}
        meta={(
          <span className="flex flex-wrap items-center gap-[var(--espacio-2)]">
            {institution.alias ? <span>{institution.alias}</span> : null}
            <InstitutionChip status={institution.status} />
            <span>{memberLabel(members, institution.owner_user_id)}</span>
          </span>
        )}
        actions={canWrite ? (
          <button
            type="button"
            aria-label="Edit"
            title="Edit"
            onClick={() => setEditing(true)}
            className="inline-flex h-[var(--control-alto)] w-[var(--control-alto)] shrink-0 items-center justify-center border border-borde text-texto hover:bg-fondo-alt"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 3.487a2.1 2.1 0 0 1 2.97 2.97L8.25 18.04 3.75 19.5l1.46-4.5 11.652-11.513Z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M14.25 6.1 17.9 9.75" />
            </svg>
          </button>
        ) : null}
      />
      <DefinitionList
        items={[
          {
            term: "Website",
            description: institution.website ? <a className="text-link" href={institution.website}>{institution.website}</a> : "—",
          },
          { term: "Type", description: institution.institution_type || "—" },
          { term: "Sector", description: institution.sector || "—" },
        ]}
      />
      {institution.description ? <p className="mt-3 text-sm">{institution.description}</p> : null}
      {institution.notes ? <p className="mt-2 text-sm text-muted">{institution.notes}</p> : null}
      <TagsSection institutionId={id} />

      <section className="mt-8">
        <div className="mb-2 flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-medium text-ink">Areas</h2>
          {canWrite ? (
            <button
              type="button"
              className="rounded-lg border border-line bg-paper px-2.5 py-1 text-xs text-muted hover:text-navy"
              onClick={() => {
                setEditingAreaId(null);
                setAddingArea((open) => !open);
              }}
            >
              Add area
            </button>
          ) : null}
        </div>
        {areaError ? <Notice>{areaError}</Notice> : null}
        {areas.length === 0 ? <p className="text-sm text-muted">No areas yet.</p> : null}
        <ul className="text-sm">
          {areas.map((area) => (
            <li key={area.id} className="flex items-center justify-between gap-3 py-1">
              {editingAreaId === area.id ? (
                <form
                  className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void saveArea(area);
                  }}
                >
                  <input
                    className={`${controlClass} max-w-sm`}
                    value={areaDraft}
                    autoFocus
                    aria-label="Area name"
                    onChange={(event) => setAreaDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setEditingAreaId(null);
                    }}
                  />
                  <Button type="submit">Save</Button>
                  <Button variant="ghost" onClick={() => setEditingAreaId(null)}>Cancel</Button>
                </form>
              ) : (
                <>
                  <span>{area.name}</span>
                  {canWrite ? (
                    <span className="flex shrink-0 gap-3">
                      <button type="button" className="text-xs text-cyan" onClick={() => startEditArea(area)}>
                        Edit
                      </button>
                      <button type="button" className="shrink-0 text-xs text-danger" onClick={() => removeArea(area.id)}>
                        Remove
                      </button>
                    </span>
                  ) : null}
                </>
              )}
            </li>
          ))}
        </ul>
        {canWrite && addingArea ? (
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <input
              className={`${controlClass} max-w-sm`}
              placeholder="Area name"
              value={areaName}
              onChange={(event) => setAreaName(event.target.value)}
            />
            <Button onClick={addArea}>Save area</Button>
          </div>
        ) : null}
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-medium text-ink">People</h2>
        {contacts.length === 0 ? (
          <Empty>
            <p>No people at this institution.</p>
            {canWrite ? (
              <Link href={`/contactos/nueva/?institucion=${id}`} className="mt-2 inline-block text-sm font-medium text-cyan">
                New contact
              </Link>
            ) : null}
          </Empty>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper">
            {contacts.map((contact) => {
              const next = nextByPerson[contact.id];
              const tone = next ? dueTone(next.due_at) : "none";
              const areaName = one(contact.rms_areas)?.name;
              return (
                <li key={contact.id}>
                  <Link href={`/contactos/ficha/?id=${contact.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-canvas">
                    <span>
                      <span className="block text-sm font-medium text-ink">{contact.full_name}</span>
                      <span className="text-xs text-muted">
                        {contact.job_title || "No job title"}
                        {areaName ? ` · ${areaName}` : ""}
                        {lastByPerson[contact.id] ? ` · Last ${formatDate(lastByPerson[contact.id])}` : " · No contact"}
                      </span>
                    </span>
                    <span className="flex flex-wrap items-center gap-2">
                      {contact.relationship ? <span className="text-xs text-muted">{labelOf(RELATIONSHIP, contact.relationship)}</span> : null}
                      {next ? <DueChip tone={tone}>{relativeDue(next.due_at)}</DueChip> : <span className="tipo-ui text-texto-secundario">No follow-up</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="mt-8">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "actividad", label: "Activity", count: interactions.length },
            { id: "propuestas", label: "Proposals", count: proposals.length },
            { id: "monitoreo", label: "Monitoring", count: sources.length + findings.length },
            { id: "documentos", label: "Documents" },
          ]}
        />
        {tab === "actividad" ? (
          <div className="space-y-8">
            <ActivityTimeline
              items={interactions}
              canWrite={canWrite}
              onAdd={() => setAddingInteraction((open) => !open)}
              adding={addingInteraction}
              form={
                <InteractionForm
                  onSaved={(keepOpen) => {
                    if (!keepOpen) setAddingInteraction(false);
                    load();
                  }}
                />
              }
              onEdited={() => load()}
            />
            <section>
              <div className="mb-2 flex flex-wrap items-center gap-3">
                <h2 className="text-lg font-medium">Follow-ups</h2>
                {canWrite && followups.length > 0 ? (
                  <button type="button" className="rounded-lg border border-line bg-paper px-2.5 py-1 text-xs text-navy" onClick={() => setAddingFollowup((open) => !open)}>
                    New follow-up
                  </button>
                ) : null}
              </div>
              {followups.length === 0 ? (
                <Empty>
                  <p>No follow-ups.</p>
                  {canWrite ? (
                    <button type="button" className="mt-2 text-sm font-medium text-cyan" onClick={() => setAddingFollowup(true)}>
                      New follow-up
                    </button>
                  ) : null}
                </Empty>
              ) : (
                <ul className="space-y-1 text-sm">
                  {followups.map((item) => (
                    <li key={item.id}>
                      <div className="flex flex-wrap gap-x-2">
                        <span className="text-ink">{item.title}</span>
                        <DueChip tone={item.status === "completed" || item.status === "cancelled" ? "none" : dueTone(item.due_at)}>{relativeDue(item.due_at)}</DueChip>
                        <CalendarLink title={item.title} date={item.due_at} details={item.description} />
                        <span className="text-muted">{labelOf(FOLLOWUP_STATUS, item.status)}</span>
                      </div>
                      {item.description ? <p className="mt-0.5 whitespace-pre-wrap text-muted">{item.description}</p> : null}
                    </li>
                  ))}
                </ul>
              )}
              {canWrite && addingFollowup ? (
                <div className="mt-3">
                  <FollowupForm
                    institutionId={id}
                    onSaved={() => load()}
                    onCancel={() => setAddingFollowup(false)}
                  />
                </div>
              ) : null}
            </section>
          </div>
        ) : null}
        {tab === "propuestas" ? (
          <section>
            {proposals.length === 0 ? (
              <Empty>
                <p>No proposals.</p>
                {canWrite ? (
                  <Link href={`/propuestas/nueva/?institucion=${id}`} className="mt-2 inline-block text-sm font-medium text-cyan">
                    Add proposal
                  </Link>
                ) : null}
              </Empty>
            ) : (
              <div className="mb-3">
                {canWrite ? (
                  <Link href={`/propuestas/nueva/?institucion=${id}`} className="rounded-lg border border-line bg-paper px-2.5 py-1 text-xs text-navy">
                    Add proposal
                  </Link>
                ) : null}
              </div>
            )}
            <ul className="space-y-2">
              {proposals.map((proposal) => (
                <li key={proposal.id} className="flex flex-wrap items-center gap-2">
                  <Link className="text-sm text-cyan" href={`/propuestas/ficha/?id=${proposal.id}`}>{proposal.title}</Link>
                  <ProposalChip status={proposal.proposal_status} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {tab === "monitoreo" ? (
          <div className="space-y-8">
      <section>
        <div className="mb-2 flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-medium">RFP sites</h2>
          {canWrite && sources.length > 0 ? (
            <button type="button" className="rounded-lg border border-line bg-paper px-2.5 py-1 text-xs text-muted hover:text-navy" onClick={() => setAddingSource((open) => !open)}>
              Add site
            </button>
          ) : null}
        </div>
        {sources.length === 0 ? (
          <Empty>
            <p>No sites.</p>
            {canWrite ? (
              <button type="button" className="mt-2 text-sm font-medium text-cyan" onClick={() => setAddingSource(true)}>
                Add site
              </button>
            ) : null}
          </Empty>
        ) : null}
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
        {canWrite && addingSource ? (
          <div className="mt-3 space-y-2">
            {sourceError ? <Notice>{sourceError}</Notice> : null}
            <div className="flex flex-wrap items-end gap-2">
            <input className={`${controlClass} max-w-lg`} placeholder="https://..." value={url} onChange={(event) => { setUrl(event.target.value); setSourceError(null); }} />
            <Field label="Has an RFP site">
              <select className={controlClass} value={watch} onChange={(event) => setWatch(event.target.value)}>
                {WATCH_STATUS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </Field>
            <Button onClick={addSource}>Save site</Button>
            </div>
          </div>
        ) : null}
      </section>

      <section className="mt-8">
        <div className="mb-2 flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-medium">Possible RFPs</h2>
          {canWrite && findings.length > 0 ? (
            <button type="button" className="rounded-lg border border-line bg-paper px-2.5 py-1 text-xs text-muted hover:text-navy" onClick={() => setAddingFinding((open) => !open)}>
              Add finding
            </button>
          ) : null}
        </div>
        {findings.length === 0 ? (
          <Empty>
            <p>No findings.</p>
            {canWrite ? (
              <button type="button" className="mt-2 text-sm font-medium text-cyan" onClick={() => setAddingFinding(true)}>
                Add finding
              </button>
            ) : null}
          </Empty>
        ) : null}
        <ul className="space-y-2">
          {findings.map((finding) => (
            <li key={finding.id} className="text-sm">
              {finding.title} · {labelOf(FINDING_STATUS, finding.finding_status)}
              {finding.url ? <a className="ml-2 text-cyan" href={finding.url}>open</a> : null}
            </li>
          ))}
        </ul>
        {canWrite && addingFinding ? (
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <input className={`${controlClass} max-w-sm`} placeholder="Title" value={findingTitle} onChange={(event) => setFindingTitle(event.target.value)} />
            <Field label="Site">
              <select className={controlClass} value={findingSource} onChange={(event) => setFindingSource(event.target.value)}>
                <option value="">No site</option>
                {sources.map((source) => <option key={source.id} value={source.id}>{source.url}</option>)}
              </select>
            </Field>
            <Button onClick={addFinding}>Save finding</Button>
          </div>
        ) : null}
      </section>
          </div>
        ) : null}
        {tab === "documentos" ? <DocumentsSection institutionId={id} deferForm embedded /> : null}
      </div>
    </div>
  );
}

export default function InstitutionFichaPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Ficha />
    </Suspense>
  );
}
