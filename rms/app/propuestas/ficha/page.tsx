"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DocumentsSection } from "@/components/DocumentsSection";
import { FollowupForm } from "@/components/FollowupForm";
import { ProposalForm, type ProposalValues } from "@/components/ProposalForm";
import { useSession } from "@/components/session";
import { Button, Notice } from "@/components/ui";
import { PROPOSAL_STATUS, labelOf } from "@/lib/options";
import { formatDate, memberLabel, money } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";

type Proposal = {
  id: string;
  title: string;
  institution_id: string | null;
  description: string | null;
  proposal_date: string | null;
  amount: number | null;
  currency: string | null;
  proposal_status: string;
  services: string | null;
  notes: string | null;
  owner_user_id: string | null;
  next_follow_up_at: string | null;
  rms_institutions: { id: string; name: string } | { id: string; name: string }[] | null;
};
type Contact = { id: string; full_name: string };
type Followup = { id: string; title: string; due_at: string | null; status: string };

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
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [contactIds, setContactIds] = useState<string[]>([]);
  const [followups, setFollowups] = useState<Followup[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const [row, links, followupRows] = await Promise.all([
      getSupabase().from("rms_proposals").select("*,rms_institutions(id,name)").eq("id", id).maybeSingle(),
      getSupabase().from("rms_proposal_contacts").select("contact_id,rms_contacts(id,full_name)").eq("proposal_id", id),
      getSupabase().from("rms_followups").select("id,title,due_at,status").eq("proposal_id", id).order("due_at"),
    ]);
    if (row.error) throw new Error(row.error.message);
    setProposal(row.data as Proposal | null);
    const linked = (links.data ?? []) as { contact_id: string; rms_contacts: Contact | Contact[] | null }[];
    const people = linked.map((item) => (Array.isArray(item.rms_contacts) ? item.rms_contacts[0] : item.rms_contacts)).filter((item): item is Contact => Boolean(item));
    setContacts(people);
    setContactIds(linked.map((item) => item.contact_id));
    setFollowups((followupRows.data ?? []) as Followup[]);
  }, [id]);

  useEffect(() => {
    load().catch((reason: Error) => setError(reason.message));
  }, [load]);

  async function remove() {
    if (!id || !window.confirm("¿Eliminar esta propuesta?")) return;
    const result = await getSupabase().from("rms_proposals").delete().eq("id", id);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    router.push("/propuestas/");
  }

  if (!id) return <Notice>Falta el id de la propuesta.</Notice>;
  if (error) return <Notice>{error}</Notice>;
  if (!proposal) return <p className="text-sm text-muted">Cargando…</p>;
  const institution = institutionOf(proposal);

  if (editing) {
    const initial: ProposalValues = {
      id: proposal.id,
      title: proposal.title,
      institution_id: proposal.institution_id ?? "",
      description: proposal.description ?? "",
      proposal_date: proposal.proposal_date ?? "",
      amount: proposal.amount === null ? "" : String(proposal.amount),
      currency: proposal.currency ?? "USD",
      proposal_status: proposal.proposal_status,
      services: proposal.services ?? "",
      notes: proposal.notes ?? "",
      owner_user_id: proposal.owner_user_id ?? "",
      next_follow_up_at: proposal.next_follow_up_at ?? "",
      contact_ids: contactIds,
    };
    return (
      <div>
        <button type="button" className="mb-3 text-sm text-cyan" onClick={() => setEditing(false)}>Volver a la ficha</button>
        <ProposalForm initial={initial} />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium text-ink">{proposal.title}</h1>
          <p className="text-sm text-muted">
            {labelOf(PROPOSAL_STATUS, proposal.proposal_status)} · {memberLabel(members, proposal.owner_user_id)}
          </p>
        </div>
        {canWrite ? (
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setEditing(true)}>Editar</Button>
            <Button variant="danger" onClick={remove}>Eliminar</Button>
          </div>
        ) : null}
      </div>
      <div className="grid gap-2 text-sm md:grid-cols-2">
        <p>Institución: {institution ? <Link className="text-cyan" href={`/instituciones/ficha/?id=${institution.id}`}>{institution.name}</Link> : "—"}</p>
        <p>Fecha: {formatDate(proposal.proposal_date)}</p>
        <p>Monto: {money(proposal.amount, proposal.currency)}</p>
        <p>Próximo seguimiento: {formatDate(proposal.next_follow_up_at)}</p>
        <p>Servicios: {proposal.services || "—"}</p>
      </div>
      {proposal.description ? <p className="mt-3 text-sm">{proposal.description}</p> : null}
      {proposal.notes ? <p className="mt-2 text-sm text-muted">{proposal.notes}</p> : null}
      <section className="mt-6">
        <h2 className="mb-2 text-lg font-medium">Contactos</h2>
        <ul>
          {contacts.map((contact) => (
            <li key={contact.id}>
              <Link className="text-sm text-cyan" href={`/contactos/ficha/?id=${contact.id}`}>{contact.full_name}</Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="mt-8">
        <h2 className="mb-2 text-lg font-medium">Seguimientos</h2>
        <ul className="mb-3 text-sm">
          {followups.map((item) => <li key={item.id}>{item.title} · {item.status} · {formatDate(item.due_at)}</li>)}
        </ul>
        {canWrite ? <FollowupForm proposalId={id} institutionId={proposal.institution_id} onSaved={load} /> : null}
      </section>
      <DocumentsSection proposalId={id} institutionId={proposal.institution_id ?? undefined} />
    </div>
  );
}

export default function ProposalFichaPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Cargando…</p>}>
      <Ficha />
    </Suspense>
  );
}
