"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Notice, controlClass } from "@/components/ui";
import { UserSelect } from "@/components/pickers";
import { httpUrlError, messageForSaveError } from "@/lib/http-url";
import { INSTITUTION_STATUS } from "@/lib/options";
import { getSupabase } from "@/lib/supabase";

export type InstitutionValues = {
  id?: string;
  name: string;
  alias: string;
  website: string;
  institution_type: string;
  sector: string;
  description: string;
  notes: string;
  status: string;
  owner_user_id: string;
};

export const emptyInstitution: InstitutionValues = {
  name: "",
  alias: "",
  website: "",
  institution_type: "",
  sector: "",
  description: "",
  notes: "",
  status: "active",
  owner_user_id: "",
};

export function InstitutionForm({ initial }: { initial?: InstitutionValues }) {
  const router = useRouter();
  const [values, setValues] = useState<InstitutionValues>(initial ?? emptyInstitution);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const savedRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (saved) savedRef.current?.scrollIntoView({ block: "nearest" });
  }, [saved]);

  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: "nearest" });
  }, [error]);

  function set<K extends keyof InstitutionValues>(key: K, value: InstitutionValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function save() {
    setError(null);
    setSaved(false);
    if (!values.name.trim()) {
      setError("Name is required.");
      return;
    }
    const websiteError = httpUrlError(values.website);
    if (websiteError) {
      setError(websiteError);
      return;
    }
    setSaving(true);
    const payload = {
      name: values.name.trim(),
      alias: values.alias.trim() || null,
      website: values.website.trim() || null,
      institution_type: values.institution_type.trim() || null,
      sector: values.sector.trim() || null,
      description: values.description.trim() || null,
      notes: values.notes.trim() || null,
      status: values.status,
      owner_user_id: values.owner_user_id || null,
    };
    const result = values.id
      ? await getSupabase().from("rms_institutions").update(payload).eq("id", values.id).select("id").single()
      : await getSupabase().from("rms_institutions").insert(payload).select("id").single();
    setSaving(false);
    if (result.error || !result.data) {
      setError(result.error ? messageForSaveError(result.error) : "Could not save.");
      return;
    }
    setSaved(true);
    router.push(`/instituciones/ficha/?id=${result.data.id}&saved=1`);
  }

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
      <Field label="Name">
        <input className={controlClass} value={values.name} onChange={(event) => set("name", event.target.value)} />
      </Field>
      <Field label="Alias">
        <input className={controlClass} value={values.alias} onChange={(event) => set("alias", event.target.value)} placeholder="Acronym or short name" />
      </Field>
      <Field label="Website">
        <input className={controlClass} value={values.website} onChange={(event) => set("website", event.target.value)} />
      </Field>
      <Field label="Type">
        <input className={controlClass} value={values.institution_type} onChange={(event) => set("institution_type", event.target.value)} placeholder="Foundation, company, agency…" />
      </Field>
      <Field label="Sector">
        <input className={controlClass} value={values.sector} onChange={(event) => set("sector", event.target.value)} />
      </Field>
      <Field label="Status">
        <select className={controlClass} value={values.status} onChange={(event) => set("status", event.target.value)}>
          {INSTITUTION_STATUS.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <UserSelect label="Owner" value={values.owner_user_id} onChange={(value) => set("owner_user_id", value)} />
      <div className="md:col-span-2">
        <Field label="Description">
          <textarea className={controlClass} rows={3} value={values.description} onChange={(event) => set("description", event.target.value)} />
        </Field>
      </div>
      <div className="md:col-span-2">
        <Field label="Notes">
          <textarea className={controlClass} rows={3} value={values.notes} onChange={(event) => set("notes", event.target.value)} />
        </Field>
      </div>
      <div>
        <Button onClick={save} disabled={saving} loading={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
    </div>
  );
}
