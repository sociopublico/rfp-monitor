"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarLink } from "@/components/CalendarLink";
import { ActivityTimeline } from "@/components/ActivityTimeline";
import { ContactForm, type ContactValues } from "@/components/ContactForm";
import { DocumentsSection } from "@/components/DocumentsSection";
import { FollowupForm } from "@/components/FollowupForm";
import { InteractionForm } from "@/components/InteractionForm";
import { TagsSection } from "@/components/TagsSection";
import { useSession } from "@/components/session";
import { DueChip, ProposalChip, RelationshipChip } from "@/components/status";
import { DefinitionList, RecordHeader } from "@/components/page";
import { Button, Empty, Notice, Tabs, TextLink, controlClass } from "@/components/ui";
import { countryLabel } from "@/lib/countries";
import { engagementOf } from "@/lib/engagement";
import { FOLLOWUP_STATUS, LANGUAGE, RELATIONSHIP, labelOf } from "@/lib/options";
import { dueTone, formatDate, memberLabel, relativeDue } from "@/lib/format";
import { completeFollowup, postponeFollowup } from "@/lib/followups";
import { one } from "@/lib/records";
import { getSupabase } from "@/lib/supabase";

type Contact = ContactValues & {
  id: string;
  full_name: string;
  rms_institutions: { id: string; name: string } | { id: string; name: string }[] | null;
  rms_areas: { id: string; name: string } | { id: string; name: string }[] | null;
};
type Interaction = { id: string; title: string; description: string | null; interaction_date: string; interaction_type: string };
type Proposal = { id: string; title: string; proposal_status: string; institution_id?: string | null };
type Followup = { id: string; title: string; description: string | null; due_at: string | null; status: string };

function Disclosure({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className="rounded-xl border border-line bg-paper">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium text-ink"
      >
        <span>{title}</span>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className={`h-4 w-4 shrink-0 text-muted transition ${open ? "rotate-180" : ""}`} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open ? <div className="border-t border-line px-4 py-3">{children}</div> : null}
    </section>
  );
}

function institutionOf(contact: Contact) {
  const value = contact.rms_institutions;
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

function LinkedInIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
      <path d="M4.7 3.4a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2ZM3.2 9.1h3v11.4h-3V9.1Zm5.2 0h2.9v1.6h.1c.4-.8 1.4-1.6 2.9-1.6 3.1 0 3.7 2 3.7 4.7v6.7h-3v-5.9c0-1.4 0-3.2-2-3.2s-2.3 1.5-2.3 3.1v6h-3V9.1Z" />
    </svg>
  );
}

function ContactIconLink({
  href,
  label,
  external,
  children,
}: {
  href: string;
  label: string;
  external?: boolean;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      aria-label={label}
      title={label}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer" : undefined}
      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-paper text-navy hover:border-cyan hover:text-cyan"
    >
      {children}
    </a>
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
  const [addingInteraction, setAddingInteraction] = useState(false);
  const [addingProposal, setAddingProposal] = useState(false);
  const [addingFollowup, setAddingFollowup] = useState(false);
  const [tab, setTab] = useState("actividad");
  const [proposalChoices, setProposalChoices] = useState<Proposal[]>([]);
  const proposalFormRef = useRef<HTMLDivElement>(null);
  const [proposalQuery, setProposalQuery] = useState("");
  const [pickedProposal, setPickedProposal] = useState("");
  const [contact, setContact] = useState<Contact | null>(null);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [followups, setFollowups] = useState<Followup[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const contactResult = await getSupabase()
      .from("rms_contacts")
      .select("*,rms_institutions(id,name),rms_areas(id,name)")
      .eq("id", id)
      .maybeSingle();
    if (contactResult.error) throw new Error(contactResult.error.message);
    const links = await getSupabase().from("rms_interaction_contacts").select("interaction_id").eq("contact_id", id);
    const proposalLinks = await getSupabase().from("rms_proposal_contacts").select("proposal_id").eq("contact_id", id);
    const interactionIds = (links.data ?? []).map((row) => row.interaction_id as string);
    const proposalIds = (proposalLinks.data ?? []).map((row) => row.proposal_id as string);
    const [interactionRows, proposalRows, followupRows] = await Promise.all([
      interactionIds.length
        ? getSupabase().from("rms_interactions").select("id,title,description,interaction_date,interaction_type").in("id", interactionIds).order("interaction_date", { ascending: false })
        : Promise.resolve({ data: [], error: null }),
      proposalIds.length
        ? getSupabase().from("rms_proposals").select("id,title,proposal_status").in("id", proposalIds)
        : Promise.resolve({ data: [], error: null }),
      getSupabase().from("rms_followups").select("id,title,description,due_at,status").eq("contact_id", id).order("due_at"),
    ]);
    setContact(contactResult.data as Contact | null);
    setInteractions((interactionRows.data ?? []) as Interaction[]);
    setProposals((proposalRows.data ?? []) as Proposal[]);
    setFollowups((followupRows.data ?? []) as Followup[]);
  }, [id]);

  useEffect(() => {
    load().catch((reason: Error) => setError(reason.message));
  }, [load]);

  useEffect(() => {
    if (!addingProposal) return;
    const node = proposalFormRef.current;
    if (!node) return;
    const frame = requestAnimationFrame(() => {
      node.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    return () => cancelAnimationFrame(frame);
  }, [addingProposal, proposalChoices]);

  useEffect(() => {
    if (!addingProposal) return;
    getSupabase()
      .from("rms_proposals")
      .select("id,title,proposal_status,institution_id")
      .order("title")
      .then(({ data, error: loadError }) => {
        if (loadError) {
          setError(loadError.message);
          return;
        }
        setProposalChoices((data ?? []) as Proposal[]);
      });
  }, [addingProposal]);

  async function act(action: Promise<{ error: { message: string } | null }>) {
    const result = await action;
    if (result.error) {
      setError(result.error.message);
      return;
    }
    await load();
  }

  async function linkProposal() {
    if (!id || !pickedProposal) return;
    const result = await getSupabase().from("rms_proposal_contacts").insert({ proposal_id: pickedProposal, contact_id: id });
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setPickedProposal("");
    setProposalQuery("");
    setAddingProposal(false);
    await load();
  }

  function closeEditor() {
    setConfirmingDelete(false);
    setEditing(false);
  }

  async function remove() {
    if (!id) return;
    const result = await getSupabase().from("rms_contacts").delete().eq("id", id);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    router.push("/contactos/");
  }

  if (!id) return <Notice>Missing contact id.</Notice>;
  if (error) return <Notice>{error}</Notice>;
  if (!contact) return <p className="text-sm text-muted">Loading…</p>;
  const institution = institutionOf(contact);
  const area = one(contact.rms_areas);
  const openFollowups = followups
    .filter((item) => item.status === "pending" || item.status === "in_progress")
    .sort((a, b) => (a.due_at ?? "9999").localeCompare(b.due_at ?? "9999"));
  const nextFollowup = openFollowups[0] ?? null;
  const nextTone = nextFollowup ? dueTone(nextFollowup.due_at) : "none";

  if (editing) {
    return (
      <div>
        <button type="button" className="text-link mb-[var(--espacio-3)]" onClick={closeEditor}>Back to details</button>
        <ContactForm
          initial={{
            id: contact.id,
            first_name: contact.first_name,
            last_name: contact.last_name ?? "",
            email: contact.email ?? "",
            secondary_email: contact.secondary_email ?? "",
            phone: contact.phone ?? "",
            job_title: contact.job_title ?? "",
            linkedin_url: contact.linkedin_url ?? "",
            no_linkedin: contact.no_linkedin,
            country: contact.country ?? "",
            city: contact.city ?? "",
            idioma: contact.idioma ?? "",
            institution_id: contact.institution_id ?? "",
            area_id: contact.area_id ?? "",
            relationship: contact.relationship ?? "",
            relationship_origin: contact.relationship_origin ?? "",
            contact_owner_user_id: contact.contact_owner_user_id ?? "",
            notes: contact.notes ?? "",
          }}
          onSaved={() => {
            setEditing(false);
            load();
          }}
        />
        <section className="mt-10 border-t border-line pt-6">
          {confirmingDelete ? (
            <div>
              <p className="text-sm text-muted">This deletes this contact. This cannot be undone.</p>
              <div className="mt-3 flex gap-2">
                <Button variant="danger" onClick={remove}>Yes, delete</Button>
                <Button variant="ghost" onClick={() => setConfirmingDelete(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <Button variant="danger" onClick={() => setConfirmingDelete(true)}>Delete contact</Button>
          )}
        </section>
      </div>
    );
  }

  const lastInteractionAt = interactions.reduce<string | null>(
    (latest, item) => (!latest || item.interaction_date > latest ? item.interaction_date : latest),
    null,
  );
  const engagement = engagementOf(lastInteractionAt);
  const availableProposals = proposalChoices
    .filter((item) => !proposals.some((linked) => linked.id === item.id))
    .filter((item) => !contact.institution_id || !item.institution_id || item.institution_id === contact.institution_id);
  const proposalTerm = proposalQuery.trim().toLocaleLowerCase("es");
  const proposalMatches = proposalTerm
    ? availableProposals.filter((item) => item.title.toLocaleLowerCase("es").includes(proposalTerm))
    : availableProposals;
  const shownProposals = proposalMatches.slice(0, 40);

  return (
    <div>
      <div className="sticky top-0 z-10 -mx-4 -mt-6 mb-4 border-b border-borde bg-fondo px-4 pb-3 pt-6">
        <RecordHeader
          title={contact.full_name}
          meta={(
            <span className="flex flex-wrap items-center gap-[var(--espacio-2)]">
              {institution ? <TextLink href={`/instituciones/ficha/?id=${institution.id}`}>{institution.name}</TextLink> : "No institution"}
              {area ? <span>{area.name}</span> : null}
              {contact.relationship ? <span>{labelOf(RELATIONSHIP, contact.relationship)}</span> : null}
              {engagement ? <RelationshipChip status={engagement} /> : null}
              {contact.contact_owner_user_id ? <span>{memberLabel(members, contact.contact_owner_user_id)}</span> : null}
            </span>
          )}
          actions={(
        <div className="flex shrink-0 items-center gap-1">
          {contact.email ? (
            <ContactIconLink href={`mailto:${contact.email}`} label={`Email ${contact.email}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6.5h16v11H4z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="m4 7 8 6 8-6" />
              </svg>
            </ContactIconLink>
          ) : null}
          {contact.linkedin_url ? (
            <ContactIconLink href={contact.linkedin_url} label="LinkedIn" external>
              <LinkedInIcon />
            </ContactIconLink>
          ) : contact.no_linkedin ? (
            <span
              title="No LinkedIn"
              aria-label="No LinkedIn"
              className="inline-flex h-[var(--control-alto)] w-[var(--control-alto)] cursor-default items-center justify-center border border-borde bg-fondo-alt text-texto-deshabilitado"
            >
              <LinkedInIcon />
            </span>
          ) : null}
          {canWrite ? (
            <button
              type="button"
              aria-label="Edit"
              title="Edit"
              onClick={() => setEditing(true)}
              className="inline-flex h-[var(--control-alto)] w-[var(--control-alto)] items-center justify-center border border-borde text-texto hover:bg-fondo-alt"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 3.487a2.1 2.1 0 0 1 2.97 2.97L8.25 18.04 3.75 19.5l1.46-4.5 11.652-11.513Z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M14.25 6.1 17.9 9.75" />
              </svg>
            </button>
          ) : null}
        </div>
          )}
        />
      </div>
      {params.get("saved") === "1" ? (
        <div className="mb-4">
          <Notice tone="ok">Saved.</Notice>
        </div>
      ) : null}
      <div className="space-y-3">
        <Disclosure title="Contact details">
          <DefinitionList
            items={[
              { term: "Secondary email", description: contact.secondary_email ? <TextLink href={`mailto:${contact.secondary_email}`} className="break-all">{contact.secondary_email}</TextLink> : "—" },
              { term: "Phone", description: contact.phone ? <TextLink href={`tel:${contact.phone}`}>{contact.phone}</TextLink> : "—" },
              { term: "City", description: contact.city || "—" },
              { term: "Country", description: countryLabel(contact.country) || "—" },
              { term: "Language", description: labelOf(LANGUAGE, contact.idioma) },
            ]}
          />
          {contact.notes ? <p className="mt-3 border-t border-line pt-3 text-sm text-muted">{contact.notes}</p> : null}
        </Disclosure>
        <Disclosure title="Work">
          <DefinitionList
            items={[
              { term: "Job title", description: contact.job_title || "—" },
              { term: "Institution", description: institution ? <TextLink href={`/instituciones/ficha/?id=${institution.id}`}>{institution.name}</TextLink> : "—" },
              ...(institution ? [{ term: "Area", description: area?.name || "—" }] : []),
            ]}
          />
        </Disclosure>
        <Disclosure title="Sociopúblico relationship">
          <dl className="grid gap-3 text-sm md:grid-cols-2">
            <div>
              <dt className="text-xs text-muted">Relationship</dt>
              <dd className="text-ink">{labelOf(RELATIONSHIP, contact.relationship)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Origin</dt>
              <dd className="text-ink">{contact.relationship_origin || "—"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Owner</dt>
              <dd className="text-ink">{memberLabel(members, contact.contact_owner_user_id)}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Last interaction</dt>
              <dd className="text-ink">{formatDate(lastInteractionAt)}</dd>
            </div>
          </dl>
        </Disclosure>
        <TagsSection contactId={id} />
      </div>

      <section className="mt-8 border-t border-line pt-6">
        <h2 className="mb-4 text-lg font-medium text-ink">Follow-up and activity</h2>
        <section className={`mb-6 max-w-md rounded-xl border bg-paper p-4 ${nextTone === "overdue" ? "border-danger" : "border-line"}`}>
          <h3 className="text-sm font-medium text-ink">Next follow-up</h3>
          {nextFollowup ? (
            <div className="mt-2">
              <p className="text-sm text-ink">{nextFollowup.title}</p>
              {nextFollowup.description ? <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{nextFollowup.description}</p> : null}
              <p className="mt-1"><DueChip tone={nextTone}>{relativeDue(nextFollowup.due_at)}</DueChip></p>
              {canWrite ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button onClick={() => act(completeFollowup(nextFollowup.id))}>Complete</Button>
                  <Button variant="ghost" onClick={() => act(postponeFollowup(nextFollowup.id, nextFollowup.due_at))}>Postpone</Button>
                </div>
              ) : null}
            </div>
          ) : (
            <div>
              <Empty title="No upcoming follow-up." />
              {canWrite ? (
                <div className="mt-[var(--espacio-2)]">
                  <Button variant="secondary" onClick={() => { setTab("actividad"); setAddingFollowup(true); }}>
                    New follow-up
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </section>
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "actividad", label: "Activity", count: interactions.length },
            { id: "propuestas", label: "Proposals", count: proposals.length },
            { id: "documentos", label: "Documents" },
          ]}
        />
        {tab === "actividad" ? (
          <div className="space-y-8">
            <ActivityTimeline
              items={interactions}
              contactId={id}
              canWrite={canWrite}
              onAdd={() => setAddingInteraction((open) => !open)}
              adding={addingInteraction}
              form={
                <InteractionForm
                  contactId={id}
                  onSaved={(keepOpen) => {
                    if (!keepOpen) setAddingInteraction(false);
                    load();
                  }}
                />
              }
              onEdited={() => load()}
              withDocuments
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
                <div>
                  <Empty title="No follow-ups." />
                  {canWrite ? (
                    <div className="mt-[var(--espacio-2)]">
                      <Button variant="secondary" onClick={() => setAddingFollowup(true)}>New follow-up</Button>
                    </div>
                  ) : null}
                </div>
              ) : (
                <ul className="space-y-1 text-sm">
                  {followups.map((item) => (
                    <li key={item.id}>
                      <div className="flex flex-wrap gap-x-2">
                        <span className="text-ink">{item.title}</span>
                        <DueChip tone={item.status === "completed" ? "none" : dueTone(item.due_at)}>{relativeDue(item.due_at)}</DueChip>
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
                    contactId={id}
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
              <div>
                <Empty title="No proposals." />
                {canWrite ? (
                  <div className="mt-[var(--espacio-2)]">
                    <Button variant="secondary" onClick={() => setAddingProposal(true)}>Add proposal</Button>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="mb-3">
                {canWrite ? (
                  <button type="button" className="rounded-lg border border-line bg-paper px-2.5 py-1 text-xs text-navy" onClick={() => setAddingProposal((open) => !open)}>
                    Add proposal
                  </button>
                ) : null}
              </div>
            )}
            <ul className="space-y-2">
              {proposals.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center gap-2">
                  <TextLink href={`/propuestas/ficha/?id=${item.id}`}>{item.title}</TextLink>
                  <ProposalChip status={item.proposal_status} />
                </li>
              ))}
            </ul>
            {canWrite && addingProposal ? (
              <div ref={proposalFormRef} className="mt-3 max-w-xl scroll-mt-28 scroll-mb-6">
                <input
                  className={controlClass}
                  placeholder="Search proposals"
                  value={proposalQuery}
                  onChange={(event) => {
                    const next = event.target.value;
                    setProposalQuery(next);
                    const picked = availableProposals.find((item) => item.id === pickedProposal);
                    if (!picked || picked.title !== next) setPickedProposal("");
                  }}
                />
                <ul className="mt-2 max-h-48 space-y-1 overflow-auto rounded-lg border border-line bg-paper p-2">
                  {shownProposals.length === 0 ? <li className="px-2 py-1 text-sm text-muted">No proposals match.</li> : null}
                  {shownProposals.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setPickedProposal(item.id);
                          setProposalQuery(item.title);
                        }}
                        className={`w-full rounded-lg px-2 py-1.5 text-left text-sm break-words ${pickedProposal === item.id ? "bg-canvas text-ink" : "text-navy hover:bg-canvas"}`}
                      >
                        {item.title}
                      </button>
                    </li>
                  ))}
                  {proposalMatches.length > shownProposals.length ? (
                    <li className="px-2 py-1 text-xs text-muted">Keep typing to see {proposalMatches.length - shownProposals.length} more.</li>
                  ) : null}
                </ul>
                <div className="mt-2 flex gap-2">
                  <Button onClick={linkProposal} disabled={!pickedProposal}>Link</Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setAddingProposal(false);
                      setPickedProposal("");
                      setProposalQuery("");
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}
        {tab === "documentos" ? (
          <DocumentsSection contactId={id} institutionId={contact.institution_id || undefined} deferForm embedded />
        ) : null}
      </section>
    </div>
  );
}

export default function ContactFichaPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Ficha />
    </Suspense>
  );
}
