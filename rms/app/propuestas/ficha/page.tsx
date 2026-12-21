"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarLink } from "@/components/CalendarLink";
import { DocumentsSection } from "@/components/DocumentsSection";
import { FollowupForm } from "@/components/FollowupForm";
import { ContactChecks } from "@/components/pickers";
import { ProposalForm, type ProposalValues } from "@/components/ProposalForm";
import { useSession } from "@/components/session";
import { DueChip, FollowupChip, ProposalChip } from "@/components/status";
import { DefinitionList, RecordHeader, Section } from "@/components/page";
import { Button, Notice, TextLink } from "@/components/ui";
import { PROPOSAL_ORIGIN, SUBMITTED, labelOf, yesNoKey, yesNoLabel } from "@/lib/options";
import { dueTone, formatDate, googleCalendarUrl, memberLabel, money, relativeDue } from "@/lib/format";
import { one } from "@/lib/records";
import { getSupabase } from "@/lib/supabase";

type Proposal = {
  id: string;
  title: string;
  institution_id: string | null;
  description: string | null;
  proposal_date: string | null;
  submission_deadline: string | null;
  questions_deadline: string | null;
  amount: number | null;
  contract_amount: number | null;
  currency: string | null;
  proposal_status: string | null;
  competitiva: boolean | null;
  origen: string | null;
  presentamos: string | null;
  notes: string | null;
  owner_user_id: string | null;
  rms_institutions: { id: string; name: string } | { id: string; name: string }[] | null;
};
type Contact = { id: string; full_name: string };
type Service = { id: string; name: string };
type ContactOption = { id: string; full_name: string; email: string | null; institution_id: string | null };
type Followup = { id: string; title: string; description: string | null; due_at: string | null; status: string };

function counted(title: string, count: number) {
  return (
    <>
      {title} <span className="tipo-ui text-texto-secundario">({count})</span>
    </>
  );
}

function DatedValue({ label, value, eventTitle, details }: { label: string; value: string | null; eventTitle: string; details: string }) {
  return (
    <>
      {formatDate(value)}
      {value ? (
        <>
          {" "}
          <TextLink href={googleCalendarUrl(`${eventTitle} — ${label}`, value, details)} target="_blank" rel="noreferrer">
            Add to calendar
          </TextLink>
        </>
      ) : null}
    </>
  );
}

function institutionOf(row: Proposal) {
  const value = row.rms_institutions;
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

function Ficha() {
  const params = useSearchParams();
  const router = useRouter();
  const id = params.get("id");
  const { access, members } = useSession();
  const canWrite = access === "write";
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [addingFollowup, setAddingFollowup] = useState(false);
  const [addingContacts, setAddingContacts] = useState(false);
  const [contactChoices, setContactChoices] = useState<ContactOption[]>([]);
  const [pickedContacts, setPickedContacts] = useState<string[]>([]);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [contactIds, setContactIds] = useState<string[]>([]);
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [serviceNames, setServiceNames] = useState<string[]>([]);
  const [followups, setFollowups] = useState<Followup[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const [row, links, followupRows, serviceLinks] = await Promise.all([
      getSupabase().from("rms_proposals").select("*,rms_institutions(id,name)").eq("id", id).maybeSingle(),
      getSupabase().from("rms_proposal_contacts").select("contact_id,rms_contacts(id,full_name)").eq("proposal_id", id),
      getSupabase().from("rms_followups").select("id,title,description,due_at,status").eq("proposal_id", id).order("due_at"),
      getSupabase().from("rms_proposal_services").select("service_id,rms_services(id,name)").eq("proposal_id", id),
    ]);
    if (row.error) throw new Error(row.error.message);
    if (serviceLinks.error) throw new Error(serviceLinks.error.message);
    setProposal(row.data as Proposal | null);
    const linked = (links.data ?? []) as { contact_id: string; rms_contacts: Contact | Contact[] | null }[];
    const people = linked.map((item) => (Array.isArray(item.rms_contacts) ? item.rms_contacts[0] : item.rms_contacts)).filter((item): item is Contact => Boolean(item));
    setContacts(people);
    setContactIds(linked.map((item) => item.contact_id));
    const linkedServices = (serviceLinks.data ?? []) as { service_id: string; rms_services: Service | Service[] | null }[];
    const chosen = linkedServices
      .map((item) => one(item.rms_services))
      .filter((item): item is Service => Boolean(item))
      .sort((left, right) => left.name.localeCompare(right.name));
    setServiceIds(chosen.map((item) => item.id));
    setServiceNames(chosen.map((item) => item.name));
    setFollowups((followupRows.data ?? []) as Followup[]);
  }, [id]);

  useEffect(() => {
    load().catch((reason: Error) => setError(reason.message));
  }, [load]);

  useEffect(() => {
    if (!addingContacts) return;
    getSupabase()
      .from("rms_contacts")
      .select("id,full_name,email,institution_id")
      .order("full_name")
      .then(({ data, error: loadError }) => {
        if (loadError) {
          setError(loadError.message);
          return;
        }
        setContactChoices((data ?? []) as ContactOption[]);
      });
  }, [addingContacts]);

  async function linkContacts() {
    if (!id || pickedContacts.length === 0) return;
    const result = await getSupabase()
      .from("rms_proposal_contacts")
      .insert(pickedContacts.map((contact_id) => ({ proposal_id: id, contact_id })));
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setPickedContacts([]);
    setAddingContacts(false);
    await load();
  }

  function closeEditor() {
    setConfirmingDelete(false);
    setEditing(false);
  }

  async function removeFollowup(followupId: string) {
    if (!window.confirm("Delete this follow-up?")) return;
    const result = await getSupabase().from("rms_followups").delete().eq("id", followupId);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    await load();
  }

  async function remove() {
    if (!id) return;
    const result = await getSupabase().from("rms_proposals").delete().eq("id", id);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    router.push("/propuestas/");
  }

  if (!id) return <Notice>Missing proposal id.</Notice>;
  if (error) return <Notice>{error}</Notice>;
  if (!proposal) {
    return (
      <div className="min-h-24 bg-fondo-alt px-[var(--espacio-4)] py-[var(--espacio-4)]" aria-busy="true">
        <p className="tipo-ui text-texto-secundario">Loading…</p>
      </div>
    );
  }
  const institution = institutionOf(proposal);

  if (editing) {
    const initial: ProposalValues = {
      id: proposal.id,
      title: proposal.title,
      institution_id: proposal.institution_id ?? "",
      description: proposal.description ?? "",
      proposal_date: proposal.proposal_date ?? "",
      submission_deadline: proposal.submission_deadline ?? "",
      questions_deadline: proposal.questions_deadline ?? "",
      amount: proposal.amount === null ? "" : String(proposal.amount),
      contract_amount: proposal.contract_amount === null ? "" : String(proposal.contract_amount),
      currency: proposal.currency ?? "USD",
      proposal_status: proposal.proposal_status ?? "",
      competitiva: yesNoKey(proposal.competitiva),
      origen: proposal.origen ?? "",
      presentamos: proposal.presentamos ?? "",
      notes: proposal.notes ?? "",
      owner_user_id: proposal.owner_user_id ?? "",
      contact_ids: contactIds,
      service_ids: serviceIds,
    };
    return (
      <div>
        <div className="mb-[var(--espacio-3)]">
          <Button variant="ghost" onClick={closeEditor}>Back to details</Button>
        </div>
        <ProposalForm initial={initial} />
        <section className="mt-[var(--espacio-6)] border-t border-borde pt-[var(--espacio-5)]">
          {confirmingDelete ? (
            <div>
              <p className="tipo-ui text-texto-secundario">This deletes this proposal. This cannot be undone.</p>
              <div className="mt-[var(--espacio-3)] flex flex-wrap gap-[var(--espacio-2)]">
                <Button variant="danger" onClick={remove}>Yes, delete</Button>
                <Button variant="ghost" onClick={() => setConfirmingDelete(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <Button variant="danger" onClick={() => setConfirmingDelete(true)}>Delete proposal</Button>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-[var(--espacio-5)]">
      {params.get("saved") === "1" ? <Notice tone="ok">Saved.</Notice> : null}
      <RecordHeader
        title={proposal.title}
        meta={(
          <span className="flex flex-wrap items-center gap-[var(--espacio-2)]">
            {proposal.proposal_status ? <ProposalChip status={proposal.proposal_status} /> : <span>—</span>}
            <span>{memberLabel(members, proposal.owner_user_id)}</span>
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
      <div className="flex flex-col gap-[var(--espacio-5)]">
        <Section boxed={false} title="Proposal">
          <DefinitionList
            items={[
              { term: "Institution", description: institution ? <TextLink href={`/instituciones/ficha/?id=${institution.id}`}>{institution.name}</TextLink> : "—" },
              { term: "Origin", description: labelOf(PROPOSAL_ORIGIN, proposal.origen) },
              { term: "Competitive", description: yesNoLabel(proposal.competitiva) },
              { term: "Should we apply?", description: labelOf(SUBMITTED, proposal.presentamos) },
              { term: "Services", description: serviceNames.length ? serviceNames.join(", ") : "—" },
            ]}
          />
        </Section>
        <Section boxed={false} title="Dates">
          <DefinitionList
            items={[
              { term: "Questions deadline", description: <DatedValue label="Questions deadline" value={proposal.questions_deadline} eventTitle={proposal.title} details={institution?.name ?? ""} /> },
              { term: "Submission deadline", description: <DatedValue label="Submission deadline" value={proposal.submission_deadline} eventTitle={proposal.title} details={institution?.name ?? ""} /> },
              { term: "Date", description: formatDate(proposal.proposal_date) },
            ]}
          />
        </Section>
        <Section boxed={false} title="Money">
          <DefinitionList
            items={[
              { term: "Budget", description: money(proposal.amount, proposal.currency) },
              { term: "Currency", description: proposal.currency ?? "—" },
              ...(proposal.proposal_status === "won" ? [{ term: "Budget by contract", description: money(proposal.contract_amount, proposal.currency) }] : []),
            ]}
          />
        </Section>
      </div>
      {proposal.description || proposal.notes ? (
        <div>
          {proposal.description ? <p className="tipo-parrafo whitespace-pre-wrap">{proposal.description}</p> : null}
          {proposal.notes ? (
            <p className={`tipo-ui whitespace-pre-wrap text-texto-secundario${proposal.description ? " mt-[var(--espacio-2)]" : ""}`}>{proposal.notes}</p>
          ) : null}
        </div>
      ) : null}
      <Section boxed={false}
        title={counted("Contacts", contacts.length)}
        action={canWrite && contacts.length > 0 ? (
          <Button variant="secondary" onClick={() => setAddingContacts((open) => !open)}>Add contacts</Button>
        ) : undefined}
      >
        {contacts.length === 0 ? (
          <div>
            <p className="tipo-ui text-texto-secundario">No contacts.</p>
            {canWrite ? (
              <div className="mt-[var(--espacio-2)]">
                <Button variant="secondary" onClick={() => setAddingContacts(true)}>Add contacts</Button>
              </div>
            ) : null}
          </div>
        ) : (
          <ul className="flex flex-col gap-[var(--espacio-2)]">
            {contacts.map((contact) => (
              <li key={contact.id} className="py-[var(--espacio-2)]">
                <TextLink href={`/contactos/ficha/?id=${contact.id}`}>{contact.full_name}</TextLink>
              </li>
            ))}
          </ul>
        )}
        {canWrite && addingContacts ? (
          <div className="mt-[var(--espacio-3)]">
            <ContactChecks
              contacts={contactChoices.filter((contact) => !contactIds.includes(contact.id) && (!proposal.institution_id || !contact.institution_id || contact.institution_id === proposal.institution_id))}
              selected={pickedContacts}
              onChange={setPickedContacts}
            />
            <div className="mt-[var(--espacio-3)]">
              <Button onClick={linkContacts} disabled={pickedContacts.length === 0}>Link</Button>
            </div>
          </div>
        ) : null}
      </Section>
      <Section boxed={false}
        title={counted("Follow-ups", followups.length)}
        action={canWrite && followups.length > 0 ? (
          <Button variant="secondary" onClick={() => setAddingFollowup((open) => !open)}>Add follow-up</Button>
        ) : undefined}
      >
        {followups.length === 0 ? (
          <div>
            <p className="tipo-ui text-texto-secundario">No follow-ups.</p>
            {canWrite ? (
              <div className="mt-[var(--espacio-2)]">
                <Button variant="secondary" onClick={() => setAddingFollowup(true)}>Add follow-up</Button>
              </div>
            ) : null}
          </div>
        ) : (
          <ul className="flex flex-col gap-[var(--espacio-2)]">
            {followups.map((item) => (
              <li key={item.id} className="flex flex-col gap-[var(--espacio-1)] py-[var(--espacio-2)]">
                <span className="flex items-start justify-between gap-[var(--espacio-2)]">
                  <span className="tipo-ui-fuerte min-w-0 text-texto">{item.title}</span>
                  <span className="flex shrink-0 items-center gap-[var(--espacio-2)]">
                    <FollowupChip status={item.status} />
                    {canWrite ? (
                      <Button variant="danger" onClick={() => removeFollowup(item.id)}>Delete</Button>
                    ) : null}
                  </span>
                </span>
                {item.description ? <span className="tipo-ui whitespace-pre-wrap text-texto-secundario">{item.description}</span> : null}
                <span className="self-start">
                  <DueChip tone={item.status === "completed" || item.status === "cancelled" ? "none" : dueTone(item.due_at)}>{relativeDue(item.due_at)}</DueChip>
                </span>
                {item.due_at ? (
                  <span>
                    <CalendarLink title={item.title} date={item.due_at} details={item.description} />
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {canWrite && addingFollowup ? (
          <div className="mt-[var(--espacio-3)]">
            <FollowupForm
              proposalId={id}
              institutionId={proposal.institution_id}
              onSaved={() => load()}
              onCancel={() => setAddingFollowup(false)}
            />
          </div>
        ) : null}
      </Section>
      <DocumentsSection proposalId={id} institutionId={proposal.institution_id ?? undefined} deferForm />
    </div>
  );
}

export default function ProposalFichaPage() {
  return (
    <Suspense fallback={<div className="min-h-24 bg-fondo-alt px-[var(--espacio-4)] py-[var(--espacio-4)]" aria-busy="true"><p className="tipo-ui text-texto-secundario">Loading…</p></div>}>
      <Ficha />
    </Suspense>
  );
}
