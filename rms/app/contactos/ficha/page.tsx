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
import { Button, Notice, controlClass } from "@/components/ui";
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
type Proposal = { id: string; title: string; proposal_status: string; institution_id?: string | null };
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
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [addingInteraction, setAddingInteraction] = useState(false);
  const [addingProposal, setAddingProposal] = useState(false);
  const [addingFollowup, setAddingFollowup] = useState(false);
  const [proposalChoices, setProposalChoices] = useState<Proposal[]>([]);
  const [pickedProposal, setPickedProposal] = useState("");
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

  async function linkProposal() {
    if (!id || !pickedProposal) return;
    const result = await getSupabase().from("rms_proposal_contacts").insert({ proposal_id: pickedProposal, contact_id: id });
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setPickedProposal("");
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

  if (!id) return <Notice>Falta el id del contacto.</Notice>;
  if (error) return <Notice>{error}</Notice>;
  if (!contact) return <p className="text-sm text-muted">Cargando…</p>;
  const institution = institutionOf(contact);

  if (editing) {
    return (
      <div>
        <button type="button" className="mb-3 text-sm text-cyan" onClick={closeEditor}>Volver a la ficha</button>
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
        <section className="mt-10 border-t border-line pt-6">
          {confirmingDelete ? (
            <div>
              <p className="text-sm text-muted">Se elimina este contacto y no se puede deshacer.</p>
              <div className="mt-3 flex gap-2">
                <Button variant="danger" onClick={remove}>Sí, eliminar</Button>
                <Button variant="ghost" onClick={() => setConfirmingDelete(false)}>Cancelar</Button>
              </div>
            </div>
          ) : (
            <Button variant="danger" onClick={() => setConfirmingDelete(true)}>Eliminar contacto</Button>
          )}
        </section>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="break-words text-2xl font-medium text-ink">{contact.full_name}</h1>
          <p className="text-sm text-muted">
            {institution ? <Link className="text-cyan" href={`/instituciones/ficha/?id=${institution.id}`}>{institution.name}</Link> : "Sin institución"}
            {" · "}
            {labelOf(RELATIONSHIP_STATUS, contact.relationship_status)}
            {" · "}
            {memberLabel(members, contact.contact_owner_user_id)}
          </p>
        </div>
        {canWrite ? (
          <button
            type="button"
            aria-label="Editar"
            title="Editar"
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
        <div className="mb-2 flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-medium">Interacciones</h2>
          {canWrite ? (
            <button type="button" className="rounded-lg border border-line bg-paper px-2.5 py-1 text-xs text-muted hover:text-navy" onClick={() => setAddingInteraction((open) => !open)}>
              Agregar interacción
            </button>
          ) : null}
        </div>
        {interactions.length === 0 ? <p className="text-sm text-muted">No hay interacciones de momento.</p> : null}
        <ul className="space-y-1 text-sm">
          {interactions.map((item) => (
            <li key={item.id}>{formatDate(item.interaction_date)} · {labelOf(INTERACTION_TYPES, item.interaction_type)} · {item.title}</li>
          ))}
        </ul>
        {canWrite && addingInteraction ? (
          <div className="mt-3">
            <InteractionForm
              institutionId={contact.institution_id}
              contactId={id}
              onSaved={() => {
                setAddingInteraction(false);
                load();
              }}
            />
          </div>
        ) : null}
      </section>

      <section className="mt-8">
        <div className="mb-2 flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-medium">Propuestas</h2>
          {canWrite ? (
            <button type="button" className="rounded-lg border border-line bg-paper px-2.5 py-1 text-xs text-muted hover:text-navy" onClick={() => setAddingProposal((open) => !open)}>
              Agregar propuesta
            </button>
          ) : null}
        </div>
        {proposals.length === 0 ? <p className="text-sm text-muted">No hay propuestas de momento.</p> : null}
        <ul>
          {proposals.map((item) => (
            <li key={item.id}>
              <Link className="text-sm text-cyan" href={`/propuestas/ficha/?id=${item.id}`}>
                {item.title} · {labelOf(PROPOSAL_STATUS, item.proposal_status)}
              </Link>
            </li>
          ))}
        </ul>
        {canWrite && addingProposal ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select className={`${controlClass} max-w-md`} value={pickedProposal} onChange={(event) => setPickedProposal(event.target.value)}>
              <option value="">Elegí una propuesta</option>
              {proposalChoices
                .filter((item) => !proposals.some((linked) => linked.id === item.id))
                .filter((item) => !contact.institution_id || !item.institution_id || item.institution_id === contact.institution_id)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
            </select>
            <Button onClick={linkProposal} disabled={!pickedProposal}>Vincular</Button>
          </div>
        ) : null}
      </section>

      <section className="mt-8">
        <div className="mb-2 flex flex-wrap items-center gap-3">
          <h2 className="text-lg font-medium">Seguimientos</h2>
          {canWrite ? (
            <button type="button" className="rounded-lg border border-line bg-paper px-2.5 py-1 text-xs text-muted hover:text-navy" onClick={() => setAddingFollowup((open) => !open)}>
              Agregar seguimiento
            </button>
          ) : null}
        </div>
        {followups.length === 0 ? <p className="text-sm text-muted">No hay seguimientos de momento.</p> : null}
        <ul className="text-sm">
          {followups.map((item) => <li key={item.id}>{item.title} · {formatDate(item.due_at)}</li>)}
        </ul>
        {canWrite && addingFollowup ? (
          <div className="mt-3">
            <FollowupForm
              contactId={id}
              institutionId={contact.institution_id}
              onSaved={() => {
                setAddingFollowup(false);
                load();
              }}
            />
          </div>
        ) : null}
      </section>
      <DocumentsSection contactId={id} institutionId={contact.institution_id || undefined} deferForm />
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
