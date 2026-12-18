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
import { DueChip, FollowupChip, InstitutionChip, ProposalChip } from "@/components/status";
import { DefinitionList, RecordHeader, Section } from "@/components/page";
import { Button, Field, IconButton, Notice, PencilIcon, RemoveIcon, Tabs, TextLink, controlClass } from "@/components/ui";
import { httpUrlError, messageForSaveError } from "@/lib/http-url";
import { FINDING_STATUS, RELATIONSHIP, WATCH_STATUS, labelOf } from "@/lib/options";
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

function counted(title: string, count: number) {
  return (
    <>
      {title} <span className="tipo-ui text-texto-secundario">({count})</span>
    </>
  );
}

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
  if (!institution) {
    return (
      <div className="min-h-24 bg-fondo-alt px-[var(--espacio-4)] py-[var(--espacio-4)]" aria-busy="true">
        <p className="tipo-ui text-texto-secundario">Loading…</p>
      </div>
    );
  }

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
        <section className="mt-[var(--espacio-6)] border-t border-borde pt-[var(--espacio-5)]">
          {confirmingDelete ? (
            <div>
              <p className="tipo-ui text-texto-secundario">This deletes this institution and its RFP sites. This cannot be undone.</p>
              <div className="mt-[var(--espacio-3)] flex flex-wrap gap-[var(--espacio-2)]">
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
    <div className="flex flex-col gap-[var(--espacio-5)]">
      {params.get("saved") === "1" ? <Notice tone="ok">Saved.</Notice> : null}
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
            description: institution.website ? <a className="text-link break-all" href={institution.website}>{institution.website}</a> : "—",
          },
          { term: "Type", description: institution.institution_type || "—" },
          { term: "Sector", description: institution.sector || "—" },
        ]}
      />
      {institution.description || institution.notes ? (
        <div>
          {institution.description ? <p className="tipo-parrafo whitespace-pre-wrap">{institution.description}</p> : null}
          {institution.notes ? <p className="tipo-ui mt-[var(--espacio-2)] whitespace-pre-wrap text-texto-secundario">{institution.notes}</p> : null}
        </div>
      ) : null}
      <TagsSection institutionId={id} />

      <Section boxed={false}
        title={counted("Areas", areas.length)}
        action={canWrite ? (
          <Button
            variant="secondary"
            onClick={() => {
              setEditingAreaId(null);
              setAddingArea((open) => !open);
            }}
          >
            Add area
          </Button>
        ) : undefined}
      >
        {areaError ? <Notice>{areaError}</Notice> : null}
        {areas.length === 0 ? <p className="tipo-ui text-texto-secundario">No areas yet.</p> : (
          <ul className="record-list">
            {areas.map((area) => (
              <li key={area.id} className="flex flex-wrap items-center justify-between gap-[var(--espacio-3)] py-[var(--espacio-3)]">
                {editingAreaId === area.id ? (
                  <form
                    className="flex min-w-0 flex-1 flex-wrap items-center gap-[var(--espacio-2)]"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void saveArea(area);
                    }}
                  >
                    <input
                      className={`${controlClass} min-w-0 max-w-sm flex-1`}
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
                    <span className="tipo-ui min-w-0 flex-1 text-texto">{area.name}</span>
                    {canWrite ? (
                      <span className="flex shrink-0">
                        <IconButton label="Edit" onClick={() => startEditArea(area)}><PencilIcon /></IconButton>
                        <IconButton label="Remove" onClick={() => removeArea(area.id)}><RemoveIcon /></IconButton>
                      </span>
                    ) : null}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        {canWrite && addingArea ? (
          <div className="mt-[var(--espacio-3)] flex flex-wrap items-end gap-[var(--espacio-2)]">
            <div className="w-full min-w-0 max-w-sm">
              <Field label="Area name">
                <input className={controlClass} value={areaName} onChange={(event) => setAreaName(event.target.value)} />
              </Field>
            </div>
            <Button onClick={addArea}>Save area</Button>
          </div>
        ) : null}
      </Section>

      <Section boxed={false} title={counted("People", contacts.length)}>
        {contacts.length === 0 ? (
          <div>
            <p className="tipo-ui text-texto-secundario">No people at this institution.</p>
            {canWrite ? <div className="mt-[var(--espacio-2)]"><Button variant="secondary" href={`/contactos/nueva/?institucion=${id}`}>New contact</Button></div> : null}
          </div>
        ) : (
          <ul className="record-list">
            {contacts.map((contact) => {
              const next = nextByPerson[contact.id];
              const tone = next ? dueTone(next.due_at) : "none";
              const areaName = one(contact.rms_areas)?.name;
              return (
                <li key={contact.id}>
                  <Link href={`/contactos/ficha/?id=${contact.id}`} className="flex flex-wrap items-center justify-between gap-[var(--espacio-2)] py-[var(--espacio-3)] hover:bg-fondo-alt">
                    <span className="min-w-0">
                      <span className="tipo-ui-fuerte block text-texto">{contact.full_name}</span>
                      <span className="tipo-ui text-texto-secundario">
                        {contact.job_title || "No job title"}
                        {areaName ? ` · ${areaName}` : ""}
                        {lastByPerson[contact.id] ? ` · Last ${formatDate(lastByPerson[contact.id])}` : " · No contact"}
                      </span>
                    </span>
                    <span className="flex flex-wrap items-center gap-[var(--espacio-2)]">
                      {contact.relationship ? <span className="tipo-ui text-texto-secundario">{labelOf(RELATIONSHIP, contact.relationship)}</span> : null}
                      {next ? <DueChip tone={tone}>{relativeDue(next.due_at)}</DueChip> : <span className="tipo-ui text-texto-secundario">No follow-up</span>}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Section>

      <div>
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
          <div className="flex flex-col gap-[var(--espacio-5)]">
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
            <Section boxed={false}
              title={counted("Follow-ups", followups.length)}
              action={canWrite && followups.length > 0 ? (
                <Button variant="secondary" onClick={() => setAddingFollowup((open) => !open)}>New follow-up</Button>
              ) : undefined}
            >
              {followups.length === 0 ? (
                <div>
                  <p className="tipo-ui text-texto-secundario">No follow-ups.</p>
                  {canWrite ? <div className="mt-[var(--espacio-2)]"><Button variant="secondary" onClick={() => setAddingFollowup(true)}>New follow-up</Button></div> : null}
                </div>
              ) : (
                <ul className="record-list">
                  {followups.map((item) => (
                    <li key={item.id} className="py-[var(--espacio-3)]">
                      <div className="flex flex-wrap items-center gap-x-[var(--espacio-2)] gap-y-[var(--espacio-1)]">
                        <span className="tipo-ui text-texto">{item.title}</span>
                        <DueChip tone={item.status === "completed" || item.status === "cancelled" ? "none" : dueTone(item.due_at)}>{relativeDue(item.due_at)}</DueChip>
                        <CalendarLink title={item.title} date={item.due_at} details={item.description} />
                        <FollowupChip status={item.status} />
                      </div>
                      {item.description ? <p className="tipo-ui mt-[var(--espacio-1)] whitespace-pre-wrap text-texto-secundario">{item.description}</p> : null}
                    </li>
                  ))}
                </ul>
              )}
              {canWrite && addingFollowup ? (
                <div className="mt-[var(--espacio-3)]">
                  <FollowupForm
                    institutionId={id}
                    onSaved={() => load()}
                    onCancel={() => setAddingFollowup(false)}
                  />
                </div>
              ) : null}
            </Section>
          </div>
        ) : null}
        {tab === "propuestas" ? (
          <Section boxed={false}
            title={counted("Proposals", proposals.length)}
            action={canWrite && proposals.length > 0 ? (
              <Button variant="secondary" href={`/propuestas/nueva/?institucion=${id}`}>Add proposal</Button>
            ) : undefined}
          >
            {proposals.length === 0 ? (
              <div>
                <p className="tipo-ui text-texto-secundario">No proposals.</p>
                {canWrite ? <div className="mt-[var(--espacio-2)]"><Button variant="secondary" href={`/propuestas/nueva/?institucion=${id}`}>Add proposal</Button></div> : null}
              </div>
            ) : (
              <ul className="record-list">
                {proposals.map((proposal) => (
                  <li key={proposal.id} className="flex flex-wrap items-center gap-[var(--espacio-2)] py-[var(--espacio-3)]">
                    <TextLink href={`/propuestas/ficha/?id=${proposal.id}`}>{proposal.title}</TextLink>
                    <ProposalChip status={proposal.proposal_status} />
                  </li>
                ))}
              </ul>
            )}
          </Section>
        ) : null}
        {tab === "monitoreo" ? (
          <div className="flex flex-col gap-[var(--espacio-5)]">
            <Section boxed={false}
              title={counted("RFP sites", sources.length)}
              action={canWrite && sources.length > 0 ? (
                <Button variant="secondary" onClick={() => setAddingSource((open) => !open)}>Add site</Button>
              ) : undefined}
            >
              {sources.length === 0 ? (
                <div>
                  <p className="tipo-ui text-texto-secundario">No sites.</p>
                  {canWrite ? <div className="mt-[var(--espacio-2)]"><Button variant="secondary" onClick={() => setAddingSource(true)}>Add site</Button></div> : null}
                </div>
              ) : (
                <ul className="record-list">
                  {sources.map((source) => (
                    <li key={source.id} className="py-[var(--espacio-3)]">
                      <a className="text-link break-all" href={source.url}>{source.url}</a>
                      <p className="tipo-ui text-texto-secundario">
                        {labelOf(WATCH_STATUS, source.watch_status)}
                        {source.monitor_status ? ` · ${source.monitor_status}` : ""}
                        {source.keywords?.length ? ` · ${source.keywords.join(", ")}` : ""}
                        {source.appeared_between ? ` · ${source.appeared_between}` : ""}
                        {source.page_date ? ` · ${formatDate(source.page_date)}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              {canWrite && addingSource ? (
                <div className="mt-[var(--espacio-3)] flex flex-col gap-[var(--espacio-2)]">
                  {sourceError ? <Notice>{sourceError}</Notice> : null}
                  <div className="flex flex-wrap items-end gap-[var(--espacio-2)]">
                    <div className="w-full min-w-0 max-w-lg">
                      <Field label="URL">
                        <input className={controlClass} value={url} onChange={(event) => { setUrl(event.target.value); setSourceError(null); }} placeholder="https://" />
                      </Field>
                    </div>
                    <Field label="Has an RFP site">
                      <select className={controlClass} value={watch} onChange={(event) => setWatch(event.target.value)}>
                        {WATCH_STATUS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                      </select>
                    </Field>
                    <Button onClick={addSource}>Save site</Button>
                  </div>
                </div>
              ) : null}
            </Section>
            <Section boxed={false}
              title={counted("Possible RFPs", findings.length)}
              action={canWrite && findings.length > 0 ? (
                <Button variant="secondary" onClick={() => setAddingFinding((open) => !open)}>Add finding</Button>
              ) : undefined}
            >
              {findings.length === 0 ? (
                <div>
                  <p className="tipo-ui text-texto-secundario">No findings.</p>
                  {canWrite ? <div className="mt-[var(--espacio-2)]"><Button variant="secondary" onClick={() => setAddingFinding(true)}>Add finding</Button></div> : null}
                </div>
              ) : (
                <ul className="record-list">
                  {findings.map((finding) => (
                    <li key={finding.id} className="flex flex-wrap items-baseline gap-x-[var(--espacio-2)] gap-y-[var(--espacio-1)] py-[var(--espacio-3)]">
                      <span className="tipo-ui text-texto">{finding.title}</span>
                      <span className="tipo-ui text-texto-secundario">{labelOf(FINDING_STATUS, finding.finding_status)}</span>
                      {finding.url ? <a className="text-link" href={finding.url}>open</a> : null}
                    </li>
                  ))}
                </ul>
              )}
              {canWrite && addingFinding ? (
                <div className="mt-[var(--espacio-3)] flex flex-wrap items-end gap-[var(--espacio-2)]">
                  <div className="w-full min-w-0 max-w-sm">
                    <Field label="Title">
                      <input className={controlClass} value={findingTitle} onChange={(event) => setFindingTitle(event.target.value)} />
                    </Field>
                  </div>
                  <Field label="Site">
                    <select className={controlClass} value={findingSource} onChange={(event) => setFindingSource(event.target.value)}>
                      <option value="">No site</option>
                      {sources.map((source) => <option key={source.id} value={source.id}>{source.url}</option>)}
                    </select>
                  </Field>
                  <Button onClick={addFinding}>Save finding</Button>
                </div>
              ) : null}
            </Section>
          </div>
        ) : null}
        {tab === "documentos" ? <DocumentsSection institutionId={id} deferForm embedded /> : null}
      </div>
    </div>
  );
}

export default function InstitutionFichaPage() {
  return (
    <Suspense fallback={<div className="min-h-24 bg-fondo-alt px-[var(--espacio-4)] py-[var(--espacio-4)]" aria-busy="true"><p className="tipo-ui text-texto-secundario">Loading…</p></div>}>
      <Ficha />
    </Suspense>
  );
}
