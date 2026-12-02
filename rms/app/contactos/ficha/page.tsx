"use client";

import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ContactForm, type ContactValues } from "@/components/ContactForm";
import { DocumentsSection } from "@/components/DocumentsSection";
import { FollowupForm } from "@/components/FollowupForm";
import { InteractionForm } from "@/components/InteractionForm";
import { TagsSection } from "@/components/TagsSection";
import { useSession } from "@/components/session";
import { Button, Notice } from "@/components/ui";
import { INTERACTION_TYPES, PROPOSAL_STATUS, RELATIONSHIP_STATUS, labelOf } from "@/lib/options";
import { formatDate, memberLabel } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";

type Contact = ContactValues & {
  id: string;
  full_name: string;
  last_contact_at: string | null;
  rms_institutions: { id: string; name: string } | { id: string; name: string }[] | null;
};
type Interaction = { id: string; title: string; interaction_date: string; interaction_type: string };
type Proposal = { id: string; title: string; proposal_status: string };
type Followup = { id: string; title: string; due_at: string | null; status: string };

function institutionOf(contact: Contact) {
  const value = contact.rms_institutions;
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
  const [contact, setContact] = useState<Contact | null>(null);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [followups, setFollowups] = useState<Followup[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const contactResult = await getSupabase().from("rms_contacts").select("*,rms_institutions(id,name)").eq("id", id).maybeSingle();
    if (contactResult.error) throw new Error(contactResult.error.message);
    const links = await getSupabase().from("rms_interaction_contacts").select("interaction_id").eq("contact_id", id);
    const proposalLinks = await getSupabase().from("rms_proposal_contacts").select("proposal_id").eq("contact_id", id);
    const interactionIds = (links.data ?? []).map((row) => row.interaction_id as string);
    const proposalIds = (proposalLinks.data ?? []).map((row) => row.proposal_id as string);
    const [interactionRows, proposalRows, followupRows] = await Promise.all([
      interactionIds.length
        ? getSupabase().from("rms_interactions").select("id,title,interaction_date,interaction_type").in("id", interactionIds).order("interaction_date", { ascending: false })
        : Promise.resolve({ data: [], error: null }),
      proposalIds.length
        ? getSupabase().from("rms_proposals").select("id,title,proposal_status").in("id", proposalIds)
        : Promise.resolve({ data: [], error: null }),
      getSupabase().from("rms_followups").select("id,title,due_at,status").eq("contact_id", id).order("due_at"),
    ]);
    setContact(contactResult.data as Contact | null);
    setInteractions((interactionRows.data ?? []) as Interaction[]);
    setProposals((proposalRows.data ?? []) as Proposal[]);
    setFollowups((followupRows.data ?? []) as Followup[]);
  }, [id]);

  useEffect(() => {
    load().catch((reason: Error) => setError(reason.message));
  }, [load]);

  async function remove() {
    if (!id || !window.confirm("¿Eliminar este contacto?")) return;
    const result = await getSupabase().from("rms_contacts").delete().eq("id", id);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    router.push("/contactos/");
  }

  if (!id) return <Notice>Falta el id del contacto.</Notice>;
  if (error) return <Notice>{error}</Notice>;
  if (!contact) return <p className="text-sm text-muted">Cargando…</p>;
  const institution = institutionOf(contact);

  if (editing) {
    return (
      <div>
        <button type="button" className="mb-3 text-sm text-cyan" onClick={() => setEditing(false)}>Volver a la ficha</button>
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
            country: contact.country ?? "",
            city: contact.city ?? "",
            institution_id: contact.institution_id ?? "",
            relationship_status: contact.relationship_status ?? "prospect",
            relationship_origin: contact.relationship_origin ?? "",
            contact_owner_user_id: contact.contact_owner_user_id ?? "",
            notes: contact.notes ?? "",
          }}
        />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium text-ink">{contact.full_name}</h1>
          <p className="text-sm text-muted">
            {institution ? <Link className="text-cyan" href={`/instituciones/ficha/?id=${institution.id}`}>{institution.name}</Link> : "Sin institución"}
            {" · "}
            {labelOf(RELATIONSHIP_STATUS, contact.relationship_status)}
            {" · "}
            {memberLabel(members, contact.contact_owner_user_id)}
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
        <p>Cargo: {contact.job_title || "—"}</p>
        <p>Email: {contact.email || "—"}</p>
        <p>Teléfono: {contact.phone || "—"}</p>
        <p>LinkedIn: {contact.linkedin_url ? <a className="text-cyan" href={contact.linkedin_url}>{contact.linkedin_url}</a> : "—"}</p>
        <p>Última interacción: {formatDate(contact.last_contact_at)}</p>
        <p>Lugar: {[contact.city, contact.country].filter(Boolean).join(", ") || "—"}</p>
      </div>
      {contact.notes ? <p className="mt-3 text-sm text-muted">{contact.notes}</p> : null}
      <TagsSection contactId={id} />

      <section className="mt-8">
        <h2 className="mb-2 text-lg font-medium">Interacciones</h2>
        <ul className="mb-3 space-y-1 text-sm">
          {interactions.map((item) => (
            <li key={item.id}>{formatDate(item.interaction_date)} · {labelOf(INTERACTION_TYPES, item.interaction_type)} · {item.title}</li>
          ))}
        </ul>
        {canWrite ? <InteractionForm institutionId={contact.institution_id} contactId={id} onSaved={load} /> : null}
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-lg font-medium">Propuestas</h2>
        <ul>
          {proposals.map((item) => (
            <li key={item.id}>
              <Link className="text-sm text-cyan" href={`/propuestas/ficha/?id=${item.id}`}>
                {item.title} · {labelOf(PROPOSAL_STATUS, item.proposal_status)}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="mb-2 text-lg font-medium">Seguimientos</h2>
        <ul className="mb-3 text-sm">
          {followups.map((item) => <li key={item.id}>{item.title} · {formatDate(item.due_at)}</li>)}
        </ul>
        {canWrite ? <FollowupForm contactId={id} institutionId={contact.institution_id} onSaved={load} /> : null}
      </section>
      <DocumentsSection contactId={id} institutionId={contact.institution_id || undefined} />
    </div>
  );
}

export default function ContactFichaPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Cargando…</p>}>
      <Ficha />
    </Suspense>
  );
}
