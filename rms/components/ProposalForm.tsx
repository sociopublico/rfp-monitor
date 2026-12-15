"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Notice, controlClass } from "@/components/ui";
import { ContactChecks, ServiceChecks, UserSelect } from "@/components/pickers";
import { CURRENCIES, PROPOSAL_ORIGIN, PROPOSAL_STATUS, SUBMITTED, YES_NO, yesNoValue } from "@/lib/options";
import { getSupabase } from "@/lib/supabase";

type Institution = { id: string; name: string };
type Contact = { id: string; full_name: string; email: string | null; institution_id: string | null };
type Service = { id: string; name: string };

export type ProposalValues = {
  id?: string;
  title: string;
  institution_id: string;
  description: string;
  proposal_date: string;
  submission_deadline: string;
  questions_deadline: string;
  amount: string;
  contract_amount: string;
  currency: string;
  proposal_status: string;
  competitiva: string;
  origen: string;
  presentamos: string;
  notes: string;
  owner_user_id: string;
  next_follow_up_at: string;
  contact_ids: string[];
  service_ids: string[];
};

export const emptyProposal = (institutionId = ""): ProposalValues => ({
  title: "",
  institution_id: institutionId,
  description: "",
  proposal_date: "",
  submission_deadline: "",
  questions_deadline: "",
  amount: "",
  contract_amount: "",
  currency: "USD",
  proposal_status: "draft",
  competitiva: "",
  origen: "",
  presentamos: "",
  notes: "",
  owner_user_id: "",
  next_follow_up_at: "",
  contact_ids: [],
  service_ids: [],
});

export function ProposalForm({ initial }: { initial?: ProposalValues }) {
  const router = useRouter();
  const [values, setValues] = useState<ProposalValues>(initial ?? emptyProposal());
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const savedRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (saved) savedRef.current?.scrollIntoView({ block: "nearest" });
  }, [saved]);

  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: "nearest" });
  }, [error]);

  useEffect(() => {
    getSupabase().from("rms_institutions").select("id,name").order("name").then(({ data }) => setInstitutions((data ?? []) as Institution[]));
    getSupabase().from("rms_contacts").select("id,full_name,email,institution_id").order("full_name").then(({ data }) => setContacts((data ?? []) as Contact[]));
    getSupabase().from("rms_services").select("id,name").order("name").then(({ data }) => setServices((data ?? []) as Service[]));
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

  async function syncServices(proposalId: string) {
    const current = await getSupabase().from("rms_proposal_services").select("service_id").eq("proposal_id", proposalId);
    if (current.error) return current.error.message;
    const existing = (current.data ?? []).map((row) => row.service_id as string);
    const toAdd = values.service_ids.filter((id) => !existing.includes(id));
    const toRemove = existing.filter((id) => !values.service_ids.includes(id));
    if (toAdd.length) {
      const inserted = await getSupabase()
        .from("rms_proposal_services")
        .insert(toAdd.map((service_id) => ({ proposal_id: proposalId, service_id })));
      if (inserted.error) return inserted.error.message;
    }
    if (toRemove.length) {
      const removed = await getSupabase().from("rms_proposal_services").delete().eq("proposal_id", proposalId).in("service_id", toRemove);
      if (removed.error) return removed.error.message;
    }
    return null;
  }

  async function save() {
    if (savingRef.current) return;
    savingRef.current = true;
    setError(null);
    setSaved(false);
    if (!values.title.trim()) {
      savingRef.current = false;
      setError("Title is required.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: values.title.trim(),
        institution_id: values.institution_id || null,
        description: values.description.trim() || null,
        proposal_date: values.proposal_date || null,
        submission_deadline: values.submission_deadline || null,
        questions_deadline: values.questions_deadline || null,
        amount: values.amount.trim() ? Number(values.amount) : null,
        contract_amount: values.contract_amount.trim() ? Number(values.contract_amount) : null,
        currency: values.currency || null,
        proposal_status: values.proposal_status,
        competitiva: yesNoValue(values.competitiva),
        origen: values.origen || null,
        presentamos: values.presentamos || null,
        notes: values.notes.trim() || null,
        owner_user_id: values.owner_user_id || null,
        next_follow_up_at: values.next_follow_up_at || null,
      };
      if (payload.amount !== null && Number.isNaN(payload.amount)) {
        setError("Budget is not a number.");
        return;
      }
      if (payload.contract_amount !== null && Number.isNaN(payload.contract_amount)) {
        setError("Budget by contract is not a number.");
        return;
      }
      const result = values.id
        ? await getSupabase().from("rms_proposals").update(payload).eq("id", values.id).select("id").single()
        : await getSupabase().from("rms_proposals").insert(payload).select("id").single();
      if (result.error || !result.data) {
        setError(result.error?.message ?? "Could not save.");
        return;
      }
      const linkError = await syncContacts(result.data.id);
      if (linkError) {
        setError(linkError);
        return;
      }
      const serviceError = await syncServices(result.data.id);
      if (serviceError) {
        setError(serviceError);
        return;
      }
      setSaved(true);
      router.push(`/propuestas/ficha/?id=${result.data.id}&saved=1`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const visibleContacts = values.institution_id
    ? contacts.filter((contact) => !contact.institution_id || contact.institution_id === values.institution_id)
    : contacts;

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {error ? (
        <div className="md:col-span-2" ref={errorRef}>
          <Notice>{error}</Notice>
        </div>
      ) : null}
      {saved ? (
        <div className="md:col-span-2" ref={savedRef}>
          <Notice tone="ok">Saved.</Notice>
        </div>
      ) : null}
      <div className="md:col-span-2">
        <Button onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
      <h2 className="md:col-span-2 mt-2 text-sm font-medium text-ink">Proposal</h2>
      <Field label="Title">
        <input className={controlClass} value={values.title} onChange={(event) => set("title", event.target.value)} />
      </Field>
      <Field label="Status">
        <select className={controlClass} value={values.proposal_status} onChange={(event) => set("proposal_status", event.target.value)}>
          {PROPOSAL_STATUS.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Institution">
        <select className={controlClass} value={values.institution_id} onChange={(event) => set("institution_id", event.target.value)}>
          <option value="">No institution</option>
          {institutions.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Origin">
        <select className={controlClass} value={values.origen} onChange={(event) => set("origen", event.target.value)}>
          <option value="">No origin</option>
          {PROPOSAL_ORIGIN.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Competitive">
        <select className={controlClass} value={values.competitiva} onChange={(event) => set("competitiva", event.target.value)}>
          <option value="">Not set</option>
          {YES_NO.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <UserSelect label="Owner" value={values.owner_user_id} onChange={(value) => set("owner_user_id", value)} />
      <Field label="Should we apply?">
        <select className={controlClass} value={values.presentamos} onChange={(event) => set("presentamos", event.target.value)}>
          <option value="">Not set</option>
          {SUBMITTED.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Next follow-up">
        <input className={controlClass} type="date" value={values.next_follow_up_at} onChange={(event) => set("next_follow_up_at", event.target.value)} />
      </Field>
      <div className="md:col-span-2">
        <p className="mb-1 text-sm text-muted">Services</p>
        <ServiceChecks services={services} selected={values.service_ids} onChange={(ids) => set("service_ids", ids)} />
      </div>
      <h2 className="md:col-span-2 mt-4 border-t border-line pt-4 text-sm font-medium text-ink">Dates</h2>
      <Field label="Questions deadline">
        <input className={controlClass} type="date" value={values.questions_deadline} onChange={(event) => set("questions_deadline", event.target.value)} />
      </Field>
      <Field label="Submission deadline">
        <input className={controlClass} type="date" value={values.submission_deadline} onChange={(event) => set("submission_deadline", event.target.value)} />
      </Field>
      <Field label="Date">
        <input className={controlClass} type="date" value={values.proposal_date} onChange={(event) => set("proposal_date", event.target.value)} />
      </Field>
      <h2 className="md:col-span-2 mt-4 border-t border-line pt-4 text-sm font-medium text-ink">Money</h2>
      <Field label="Budget">
        <input className={controlClass} inputMode="decimal" value={values.amount} onChange={(event) => set("amount", event.target.value)} />
      </Field>
      <Field label="Currency">
        <select className={controlClass} value={values.currency} onChange={(event) => set("currency", event.target.value)}>
          {CURRENCIES.map((currency) => (
            <option key={currency} value={currency}>
              {currency}
            </option>
          ))}
        </select>
      </Field>
      {values.proposal_status === "won" ? (
        <Field label="Budget by contract">
          <input className={controlClass} inputMode="decimal" value={values.contract_amount} onChange={(event) => set("contract_amount", event.target.value)} />
        </Field>
      ) : null}
      <div className="md:col-span-2">
        <Field label="Description">
          <textarea className={controlClass} rows={3} value={values.description} onChange={(event) => set("description", event.target.value)} />
        </Field>
      </div>
      <div className="md:col-span-2">
        <Field label="Notes">
          <textarea className={controlClass} rows={2} value={values.notes} onChange={(event) => set("notes", event.target.value)} />
        </Field>
      </div>
      <div className="md:col-span-2">
        <p className="mb-1 text-sm text-muted">Contacts</p>
        <ContactChecks contacts={visibleContacts} selected={values.contact_ids} onChange={(ids) => set("contact_ids", ids)} />
      </div>
      <div>
        <Button onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
    </div>
  );
}
