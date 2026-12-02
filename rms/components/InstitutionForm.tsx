"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Notice, controlClass } from "@/components/ui";
import { UserSelect } from "@/components/pickers";
import { INSTITUTION_STATUS } from "@/lib/options";
import { getSupabase } from "@/lib/supabase";

export type InstitutionValues = {
  id?: string;
  name: string;
  website: string;
  country: string;
  city: string;
  institution_type: string;
  sector: string;
  description: string;
  notes: string;
  status: string;
  owner_user_id: string;
};

export const emptyInstitution: InstitutionValues = {
  name: "",
  website: "",
  country: "",
  city: "",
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
  const [saving, setSaving] = useState(false);

  function set<K extends keyof InstitutionValues>(key: K, value: InstitutionValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function save() {
    setError(null);
    if (!values.name.trim()) {
      setError("Falta el nombre.");
      return;
    }
    setSaving(true);
    const payload = {
      name: values.name.trim(),
      website: values.website.trim() || null,
      country: values.country.trim() || null,
      city: values.city.trim() || null,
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
      setError(result.error?.message ?? "No se pudo guardar.");
      return;
    }
    router.push(`/instituciones/ficha/?id=${result.data.id}`);
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {error ? (
        <div className="md:col-span-2">
          <Notice>{error}</Notice>
        </div>
      ) : null}
      <Field label="Nombre">
        <input className={controlClass} value={values.name} onChange={(event) => set("name", event.target.value)} />
      </Field>
      <Field label="Sitio web">
        <input className={controlClass} value={values.website} onChange={(event) => set("website", event.target.value)} />
      </Field>
      <Field label="País">
        <input className={controlClass} value={values.country} onChange={(event) => set("country", event.target.value)} />
      </Field>
      <Field label="Ciudad">
        <input className={controlClass} value={values.city} onChange={(event) => set("city", event.target.value)} />
      </Field>
      <Field label="Tipo">
        <input className={controlClass} value={values.institution_type} onChange={(event) => set("institution_type", event.target.value)} placeholder="Fundación, empresa, organismo…" />
      </Field>
      <Field label="Sector">
        <input className={controlClass} value={values.sector} onChange={(event) => set("sector", event.target.value)} />
      </Field>
      <Field label="Estado">
        <select className={controlClass} value={values.status} onChange={(event) => set("status", event.target.value)}>
          {INSTITUTION_STATUS.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <UserSelect label="Responsable" value={values.owner_user_id} onChange={(value) => set("owner_user_id", value)} />
      <div className="md:col-span-2">
        <Field label="Descripción">
          <textarea className={controlClass} rows={3} value={values.description} onChange={(event) => set("description", event.target.value)} />
        </Field>
      </div>
      <div className="md:col-span-2">
        <Field label="Notas">
          <textarea className={controlClass} rows={3} value={values.notes} onChange={(event) => set("notes", event.target.value)} />
        </Field>
      </div>
      <div>
        <Button onClick={save} disabled={saving}>
          {saving ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </div>
  );
}
