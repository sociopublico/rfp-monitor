"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Notice, controlClass } from "@/components/ui";
import { UserSelect } from "@/components/pickers";
import { RELATIONSHIP, RELATIONSHIP_STATUS } from "@/lib/options";
import { getSupabase } from "@/lib/supabase";

type Institution = { id: string; name: string };

export type ContactValues = {
  id?: string;
  first_name: string;
  last_name: string;
  email: string;
  secondary_email: string;
  phone: string;
  job_title: string;
  linkedin_url: string;
  country: string;
  city: string;
  idioma: string;
  institution_id: string;
  relationship: string;
  relationship_status: string;
  relationship_origin: string;
  contact_owner_user_id: string;
  notes: string;
};

export const emptyContact: ContactValues = {
  first_name: "",
  last_name: "",
  email: "",
  secondary_email: "",
  phone: "",
  job_title: "",
  linkedin_url: "",
  country: "",
  city: "",
  idioma: "",
  institution_id: "",
  relationship: "",
  relationship_status: "prospect",
  relationship_origin: "",
  contact_owner_user_id: "",
  notes: "",
};

export function ContactForm({ initial }: { initial?: ContactValues }) {
  const router = useRouter();
  const [values, setValues] = useState<ContactValues>(initial ?? emptyContact);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getSupabase()
      .from("rms_institutions")
      .select("id,name")
      .order("name")
      .then(({ data }) => setInstitutions((data ?? []) as Institution[]));
  }, []);

  function set<K extends keyof ContactValues>(key: K, value: ContactValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function save() {
    setError(null);
    if (!values.first_name.trim()) {
      setError("Name is required.");
      return;
    }
    setSaving(true);
    const firstName = values.first_name.trim();
    const lastName = values.last_name.trim();
    const payload = {
      first_name: firstName,
      last_name: lastName || null,
      email: values.email.trim() || null,
      secondary_email: values.secondary_email.trim() || null,
      phone: values.phone.trim() || null,
      job_title: values.job_title.trim() || null,
      linkedin_url: values.linkedin_url.trim() || null,
      country: values.country.trim() || null,
      city: values.city.trim() || null,
      idioma: values.idioma.trim() || null,
      institution_id: values.institution_id || null,
      relationship: values.relationship || null,
      relationship_status: values.relationship_status || null,
      relationship_origin: values.relationship_origin.trim() || null,
      contact_owner_user_id: values.contact_owner_user_id || null,
      notes: values.notes.trim() || null,
    };
    const result = values.id
      ? await getSupabase().from("rms_contacts").update(payload).eq("id", values.id).select("id").single()
      : await getSupabase().from("rms_contacts").insert(payload).select("id").single();
    setSaving(false);
    if (result.error || !result.data) {
      setError(result.error?.message ?? "Could not save.");
      return;
    }
    router.push(`/contactos/ficha/?id=${result.data.id}`);
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {error ? (
        <div className="md:col-span-2">
          <Notice>{error}</Notice>
        </div>
      ) : null}
      <Field label="First name">
        <input className={controlClass} value={values.first_name} onChange={(event) => set("first_name", event.target.value)} />
      </Field>
      <Field label="Last name">
        <input className={controlClass} value={values.last_name} onChange={(event) => set("last_name", event.target.value)} />
      </Field>
      <Field label="Email">
        <input className={controlClass} value={values.email} onChange={(event) => set("email", event.target.value)} />
      </Field>
      <Field label="Secondary email">
        <input className={controlClass} value={values.secondary_email} onChange={(event) => set("secondary_email", event.target.value)} />
      </Field>
      <Field label="Phone">
        <input className={controlClass} value={values.phone} onChange={(event) => set("phone", event.target.value)} />
      </Field>
      <Field label="Job title">
        <input className={controlClass} value={values.job_title} onChange={(event) => set("job_title", event.target.value)} />
      </Field>
      <Field label="LinkedIn">
        <input className={controlClass} value={values.linkedin_url} onChange={(event) => set("linkedin_url", event.target.value)} />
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
      <Field label="Country">
        <input className={controlClass} value={values.country} onChange={(event) => set("country", event.target.value)} />
      </Field>
      <Field label="City">
        <input className={controlClass} value={values.city} onChange={(event) => set("city", event.target.value)} />
      </Field>
      <Field label="Language">
        <input className={controlClass} value={values.idioma} onChange={(event) => set("idioma", event.target.value)} />
      </Field>
      <Field label="Relationship">
        <select className={controlClass} value={values.relationship} onChange={(event) => set("relationship", event.target.value)}>
          <option value="">—</option>
          {RELATIONSHIP.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Status">
        <select className={controlClass} value={values.relationship_status} onChange={(event) => set("relationship_status", event.target.value)}>
          {RELATIONSHIP_STATUS.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Origin">
        <input className={controlClass} value={values.relationship_origin} onChange={(event) => set("relationship_origin", event.target.value)} />
      </Field>
      <UserSelect label="Owner" value={values.contact_owner_user_id} onChange={(value) => set("contact_owner_user_id", value)} />
      <div className="md:col-span-2">
        <Field label="Notes">
          <textarea className={controlClass} rows={3} value={values.notes} onChange={(event) => set("notes", event.target.value)} />
        </Field>
      </div>
      <div>
        <Button onClick={save} disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
    </div>
  );
}
