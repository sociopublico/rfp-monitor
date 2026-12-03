"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Notice, controlClass } from "@/components/ui";
import { ContactChecks, UserSelect } from "@/components/pickers";
import { CURRENCIES, PROPOSAL_ORIGIN, PROPOSAL_STATUS, YES_NO, yesNoValue } from "@/lib/options";
import { getSupabase } from "@/lib/supabase";

type Institution = { id: string; name: string };
type Contact = { id: string; full_name: string; email: string | null; institution_id: string | null };

export type ProposalValues = {
  id?: string;
  title: string;
  institution_id: string;
  description: string;
  proposal_date: string;
  amount: string;
  currency: string;
  proposal_status: string;
  competitiva: string;
  origen: string;
  presentamos: string;
  services: string;
  notes: string;
  owner_user_id: string;
  next_follow_up_at: string;
  contact_ids: string[];
};

export const emptyProposal = (institutionId = ""): ProposalValues => ({
  title: "",
  institution_id: institutionId,
  description: "",
  proposal_date: "",
  amount: "",
  currency: "USD",
  proposal_status: "draft",
  competitiva: "",
  origen: "",
  presentamos: "",
  services: "",
  notes: "",
  owner_user_id: "",
  next_follow_up_at: "",
  contact_ids: [],
});

export function ProposalForm({ initial }: { initial?: ProposalValues }) {
  const router = useRouter();
  const [values, setValues] = useState<ProposalValues>(initial ?? emptyProposal());
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getSupabase().from("rms_institutions").select("id,name").order("name").then(({ data }) => setInstitutions((data ?? []) as Institution[]));
    getSupabase().from("rms_contacts").select("id,full_name,email,institution_id").order("full_name").then(({ data }) => setContacts((data ?? []) as Contact[]));
  }, []);

  function set<K extends keyof ProposalValues>(key: K, value: ProposalValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function syncContacts(proposalId: string) {
    const current = await getSupabase().from("rms_proposal_contacts").select("contact_id").eq("proposal_id", proposalId);
    if (current.error) return current.error.message;
    const existing = (current.data ?? []).map((row) => row.contact_id as string);
    const toAdd = values.contact_ids.filter((id) => !existing.includes(id));
    const toRemove = existing.filter((id) => !values.contact_ids.includes(id));
    if (toAdd.length) {
      const inserted = await getSupabase()
        .from("rms_proposal_contacts")
        .insert(toAdd.map((contact_id) => ({ proposal_id: proposalId, contact_id })));
      if (inserted.error) return inserted.error.message;
    }
    if (toRemove.length) {
      const removed = await getSupabase().from("rms_proposal_contacts").delete().eq("proposal_id", proposalId).in("contact_id", toRemove);
      if (removed.error) return removed.error.message;
    }
    return null;
  }

  async function save() {
    setError(null);
    if (!values.title.trim()) {
      setError("Falta el título.");
      return;
    }
    setSaving(true);
    const payload = {
      title: values.title.trim(),
      institution_id: values.institution_id || null,
      description: values.description.trim() || null,
      proposal_date: values.proposal_date || null,
      amount: values.amount.trim() ? Number(values.amount) : null,
      currency: values.currency || null,
      proposal_status: values.proposal_status,
      competitiva: yesNoValue(values.competitiva),
      origen: values.origen || null,
      presentamos: yesNoValue(values.presentamos),
      services: values.services.trim() || null,
      notes: values.notes.trim() || null,
      owner_user_id: values.owner_user_id || null,
      next_follow_up_at: values.next_follow_up_at || null,
    };
    if (payload.amount !== null && Number.isNaN(payload.amount)) {
      setSaving(false);
      setError("El monto no es un número.");
      return;
    }
    const result = values.id
      ? await getSupabase().from("rms_proposals").update(payload).eq("id", values.id).select("id").single()
      : await getSupabase().from("rms_proposals").insert(payload).select("id").single();
    if (result.error || !result.data) {
      setSaving(false);
      setError(result.error?.message ?? "No se pudo guardar.");
      return;
    }
    const linkError = await syncContacts(result.data.id);
    setSaving(false);
    if (linkError) {
      setError(linkError);
      return;
    }
    router.push(`/propuestas/ficha/?id=${result.data.id}`);
  }

  const visibleContacts = values.institution_id
    ? contacts.filter((contact) => !contact.institution_id || contact.institution_id === values.institution_id)
    : contacts;

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {error ? (
        <div className="md:col-span-2">
          <Notice>{error}</Notice>
        </div>
      ) : null}
      <Field label="Título">
        <input className={controlClass} value={values.title} onChange={(event) => set("title", event.target.value)} />
      </Field>
      <Field label="Institución">
        <select className={controlClass} value={values.institution_id} onChange={(event) => set("institution_id", event.target.value)}>
          <option value="">Sin institución</option>
          {institutions.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Fecha">
        <input className={controlClass} type="date" value={values.proposal_date} onChange={(event) => set("proposal_date", event.target.value)} />
      </Field>
      <Field label="Estado">
        <select className={controlClass} value={values.proposal_status} onChange={(event) => set("proposal_status", event.target.value)}>
          {PROPOSAL_STATUS.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Origen">
        <select className={controlClass} value={values.origen} onChange={(event) => set("origen", event.target.value)}>
          <option value="">Sin origen</option>
          {PROPOSAL_ORIGIN.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Competitiva">
        <select className={controlClass} value={values.competitiva} onChange={(event) => set("competitiva", event.target.value)}>
          <option value="">Sin dato</option>
          {YES_NO.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Presentamos">
        <select className={controlClass} value={values.presentamos} onChange={(event) => set("presentamos", event.target.value)}>
          <option value="">Sin dato</option>
          {YES_NO.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Monto">
        <input className={controlClass} inputMode="decimal" value={values.amount} onChange={(event) => set("amount", event.target.value)} />
      </Field>
      <Field label="Moneda">
        <select className={controlClass} value={values.currency} onChange={(event) => set("currency", event.target.value)}>
          {CURRENCIES.map((currency) => (
            <option key={currency} value={currency}>
              {currency}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Servicios">
        <input className={controlClass} value={values.services} onChange={(event) => set("services", event.target.value)} />
      </Field>
      <Field label="Próximo seguimiento">
        <input className={controlClass} type="date" value={values.next_follow_up_at} onChange={(event) => set("next_follow_up_at", event.target.value)} />
      </Field>
      <UserSelect label="Responsable" value={values.owner_user_id} onChange={(value) => set("owner_user_id", value)} />
      <div className="md:col-span-2">
        <Field label="Descripción">
          <textarea className={controlClass} rows={3} value={values.description} onChange={(event) => set("description", event.target.value)} />
        </Field>
      </div>
      <div className="md:col-span-2">
        <Field label="Notas">
          <textarea className={controlClass} rows={2} value={values.notes} onChange={(event) => set("notes", event.target.value)} />
        </Field>
      </div>
      <div className="md:col-span-2">
        <p className="mb-1 text-sm text-muted">Contactos</p>
        <ContactChecks contacts={visibleContacts} selected={values.contact_ids} onChange={(ids) => set("contact_ids", ids)} />
      </div>
      <div>
        <Button onClick={save} disabled={saving}>
          {saving ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </div>
  );
}
