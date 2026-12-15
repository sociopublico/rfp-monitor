"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DocumentsSection } from "@/components/DocumentsSection";
import { FollowupForm } from "@/components/FollowupForm";
import { ContactChecks } from "@/components/pickers";
import { ProposalForm, type ProposalValues } from "@/components/ProposalForm";
import { useSession } from "@/components/session";
import { Button, Notice } from "@/components/ui";
import { FOLLOWUP_STATUS, PROPOSAL_ORIGIN, PROPOSAL_STATUS, SUBMITTED, labelOf, yesNoKey, yesNoLabel } from "@/lib/options";
import { formatDate, googleCalendarUrl, memberLabel, money } from "@/lib/format";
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
  proposal_status: string;
  competitiva: boolean | null;
  origen: string | null;
  presentamos: string | null;
  notes: string | null;
  owner_user_id: string | null;
  next_follow_up_at: string | null;
  rms_institutions: { id: string; name: string } | { id: string; name: string }[] | null;
};
type Contact = { id: string; full_name: string };
type Service = { id: string; name: string };
type ContactOption = { id: string; full_name: string; email: string | null; institution_id: string | null };
type Followup = { id: string; title: string; description: string | null; due_at: string | null; status: string };

function DatedValue({ label, value, eventTitle, details }: { label: string; value: string | null; eventTitle: string; details: string }) {
  return (
    <p>
      {label}: {formatDate(value)}
      {value ? (
        <>
          {" "}
          <a className="text-xs text-cyan" href={googleCalendarUrl(`${eventTitle} — ${label}`, value, details)} target="_blank" rel="noreferrer">
            Add to calendar
          </a>
        </>
      ) : null}
    </p>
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
  if (!proposal) return <p className="text-sm text-muted">Loading…</p>;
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
      proposal_status: proposal.proposal_status,
      competitiva: yesNoKey(proposal.competitiva),
      origen: proposal.origen ?? "",
      presentamos: proposal.presentamos ?? "",
      notes: proposal.notes ?? "",
      owner_user_id: proposal.owner_user_id ?? "",
      next_follow_up_at: proposal.next_follow_up_at ?? "",
      contact_ids: contactIds,
      service_ids: serviceIds,
    };
    return (
      <div>
        <button type="button" className="mb-3 text-sm text-cyan" onClick={closeEditor}>Back to details</button>
        <ProposalForm initial={initial} />
        <section className="mt-10 border-t border-line pt-6">
          {confirmingDelete ? (
            <div>
              <p className="text-sm text-muted">This deletes this proposal. This cannot be undone.</p>
              <div className="mt-3 flex gap-2">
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
    <div>
      {params.get("saved") === "1" ? (
        <div className="mb-4">
          <Notice tone="ok">Saved.</Notice>
        </div>
      ) : null}
      <div className="mb-4 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-2xl font-medium text-ink">{proposal.title}</h1>
          <p className="text-sm text-muted">
            {labelOf(PROPOSAL_STATUS, proposal.proposal_status)} · {memberLabel(members, proposal.owner_user_id)}
          </p>
        </div>
        {canWrite ? (
          <button
            type="button"
            aria-label="Edit"
            title="Edit"
            onClick={() => setEditing(true)}
            className="shrink-0 rounded-lg p-2 text-muted hover:bg-canvas hover:text-navy"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" className="h-4 w-4" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 3.487a2.1 2.1 0 0 1 2.97 2.97L8.25 18.04 3.75 19.5l1.46-4.5 11.652-11.513Z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M14.25 6.1 17.9 9.75" />
            </svg>
          </button>
        ) : null}
      </div>
      <div className="space-y-6">
        <section>
          <h2 className="mb-2 text-sm font-medium text-ink">Proposal</h2>
          <div className="grid gap-2 text-sm md:grid-cols-2">
            <p>Institution: {institution ? <Link className="text-cyan" href={`/instituciones/ficha/?id=${institution.id}`}>{institution.name}</Link> : "—"}</p>
            <p>Origin: {labelOf(PROPOSAL_ORIGIN, proposal.origen)}</p>
            <p>Competitive: {yesNoLabel(proposal.competitiva)}</p>
            <div className="grid gap-2 md:col-span-2 md:grid-cols-2">
              <p>Should we apply? {labelOf(SUBMITTED, proposal.presentamos)}</p>
              <p>Next follow-up: {formatDate(proposal.next_follow_up_at)}</p>
            </div>
            <p className="md:col-span-2">Services: {serviceNames.length ? serviceNames.join(", ") : "—"}</p>
          </div>
        </section>
        <section>
          <h2 className="mb-2 text-sm font-medium text-ink">Dates</h2>
          <div className="grid gap-2 text-sm md:grid-cols-2">
            <DatedValue label="Questions deadline" value={proposal.questions_deadline} eventTitle={proposal.title} details={institution?.name ?? ""} />
            <DatedValue label="Submission deadline" value={proposal.submission_deadline} eventTitle={proposal.title} details={institution?.name ?? ""} />
            <p>Date: {formatDate(proposal.proposal_date)}</p>
          </div>
        </section>
        <section>
          <h2 className="mb-2 text-sm font-medium text-ink">Money</h2>
          <div className="grid gap-2 text-sm md:grid-cols-2">
            <p>Budget: {money(proposal.amount, proposal.currency)}</p>
            <p>Currency: {proposal.currency ?? "—"}</p>
            {proposal.proposal_status === "won" ? <p>Budget by contract: {money(proposal.contract_amount, proposal.currency)}</p> : null}
          </div>
        </section>
      </div>
      {proposal.description ? <p className="mt-3 text-sm">{proposal.description}</p> : null}
      {proposal.notes ? <p className="mt-2 text-sm text-muted">{proposal.notes}</p> : null}
      <section className="mt-6">
        <div className="mb-2 flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-medium">Contacts</h2>
          {canWrite ? (
            <button type="button" className="rounded-lg border border-line bg-paper px-2.5 py-1 text-xs text-muted hover:text-navy" onClick={() => setAddingContacts((open) => !open)}>
              Add contacts
            </button>
          ) : null}
        </div>
        {contacts.length === 0 ? <p className="text-sm text-muted">No contacts yet.</p> : null}
        <ul>
          {contacts.map((contact) => (
            <li key={contact.id}>
              <Link className="text-sm text-cyan" href={`/contactos/ficha/?id=${contact.id}`}>{contact.full_name}</Link>
            </li>
          ))}
        </ul>
        {canWrite && addingContacts ? (
          <div className="mt-3">
            <ContactChecks
              contacts={contactChoices.filter((contact) => !contactIds.includes(contact.id) && (!proposal.institution_id || !contact.institution_id || contact.institution_id === proposal.institution_id))}
              selected={pickedContacts}
              onChange={setPickedContacts}
            />
            <div className="mt-3">
              <Button onClick={linkContacts} disabled={pickedContacts.length === 0}>Link</Button>
            </div>
          </div>
        ) : null}
      </section>
      <section className="mt-8">
        <div className="mb-2 flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-medium">Follow-ups</h2>
          {canWrite ? (
            <button type="button" className="rounded-lg border border-line bg-paper px-2.5 py-1 text-xs text-muted hover:text-navy" onClick={() => setAddingFollowup((open) => !open)}>
              Add follow-up
            </button>
          ) : null}
        </div>
        {followups.length === 0 ? <p className="text-sm text-muted">No follow-ups yet.</p> : null}
        <ul className="text-sm">
          {followups.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 py-1">
              <span className="min-w-0">
                <span>{item.title} · {labelOf(FOLLOWUP_STATUS, item.status)} · {formatDate(item.due_at)}</span>
                {item.description ? <span className="mt-0.5 block whitespace-pre-wrap text-muted">{item.description}</span> : null}
              </span>
              {canWrite ? (
                <button type="button" className="shrink-0 text-xs text-danger" onClick={() => removeFollowup(item.id)}>
                  Delete
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        {canWrite && addingFollowup ? (
          <div className="mt-3">
            <FollowupForm
              proposalId={id}
              institutionId={proposal.institution_id}
              onSaved={() => {
                setAddingFollowup(false);
                load();
              }}
              onCancel={() => setAddingFollowup(false)}
            />
          </div>
        ) : null}
      </section>
      <DocumentsSection proposalId={id} institutionId={proposal.institution_id ?? undefined} deferForm />
    </div>
  );
}

export default function ProposalFichaPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Ficha />
    </Suspense>
  );
}
