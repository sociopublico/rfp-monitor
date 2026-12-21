"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Notice, controlClass } from "@/components/ui";
import { CountrySelect, UserSelect } from "@/components/pickers";
import { resolveCountry } from "@/lib/countries";
import { httpUrlError, messageForSaveError } from "@/lib/http-url";
import { LANGUAGE, RELATIONSHIP } from "@/lib/options";
import { getSupabase } from "@/lib/supabase";

type Institution = { id: string; name: string };
type Area = { id: string; name: string };

export type ContactValues = {
  id?: string;
  first_name: string;
  last_name: string;
  email: string;
  secondary_email: string;
  phone: string;
  job_title: string;
  linkedin_url: string;
  no_linkedin: boolean;
  country: string;
  city: string;
  idioma: string;
  institution_id: string;
  area_id: string;
  relationship: string;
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
  no_linkedin: false,
  country: "",
  city: "",
  idioma: "",
  institution_id: "",
  area_id: "",
  relationship: "",
  relationship_origin: "",
  contact_owner_user_id: "",
  notes: "",
};

export function ContactForm({ initial, onSaved }: { initial?: ContactValues; onSaved?: () => void }) {
  const router = useRouter();
  const [values, setValues] = useState<ContactValues>(() => {
    const base = initial ?? emptyContact;
    return { ...base, country: resolveCountry(base.country) ?? base.country };
  });
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [newArea, setNewArea] = useState("");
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

  useEffect(() => {
    getSupabase()
      .from("rms_institutions")
      .select("id,name")
      .order("name")
      .then(({ data }) => setInstitutions((data ?? []) as Institution[]));
  }, []);

  useEffect(() => {
    if (!values.institution_id) {
      setAreas([]);
      return;
    }
    let cancelled = false;
    getSupabase()
      .from("rms_areas")
      .select("id,name")
      .eq("institution_id", values.institution_id)
      .order("name")
      .then(({ data, error: loadError }) => {
        if (cancelled) return;
        if (loadError) {
          setError(loadError.message);
          return;
        }
        setAreas((data ?? []) as Area[]);
      });
    return () => {
      cancelled = true;
    };
  }, [values.institution_id]);

  function set<K extends keyof ContactValues>(key: K, value: ContactValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function setInstitution(institutionId: string) {
    setNewArea("");
    setValues((current) => ({ ...current, institution_id: institutionId, area_id: "" }));
  }

  function sameAreaName(left: string, right: string) {
    return left.trim().toLowerCase() === right.trim().toLowerCase();
  }

  async function resolveAreaId() {
    if (!values.institution_id) return null;
    const typed = newArea.trim();
    if (!typed) return values.area_id || null;
    const known = areas.find((area) => sameAreaName(area.name, typed));
    if (known) return known.id;
    const inserted = await getSupabase()
      .from("rms_areas")
      .insert({ institution_id: values.institution_id, name: typed })
      .select("id")
      .single();
    if (!inserted.error && inserted.data) return inserted.data.id as string;
    if (inserted.error?.code !== "23505") {
      throw new Error(inserted.error?.message ?? "Could not add the area.");
    }
    const again = await getSupabase().from("rms_areas").select("id,name").eq("institution_id", values.institution_id);
    if (again.error) throw new Error(again.error.message);
    const match = ((again.data ?? []) as Area[]).find((area) => sameAreaName(area.name, typed));
    if (!match) throw new Error("That area already exists, but it could not be selected.");
    return match.id;
  }

  async function save() {
    setError(null);
    setSaved(false);
    if (!values.first_name.trim()) {
      setError("Name is required.");
      return;
    }
    if (values.country.trim() && !resolveCountry(values.country)) {
      setError("Choose a country from the list.");
      return;
    }
    if (!values.no_linkedin) {
      const linkedinError = httpUrlError(values.linkedin_url);
      if (linkedinError) {
        setError(linkedinError);
        return;
      }
    }
    setSaving(true);
    let areaId: string | null;
    try {
      areaId = await resolveAreaId();
    } catch (reason) {
      setSaving(false);
      setError(reason instanceof Error ? reason.message : "Could not add the area.");
      return;
    }
    const firstName = values.first_name.trim();
    const lastName = values.last_name.trim();
    const payload = {
      first_name: firstName,
      last_name: lastName || null,
      email: values.email.trim() || null,
      secondary_email: values.secondary_email.trim() || null,
      phone: values.phone.trim() || null,
      job_title: values.job_title.trim() || null,
      linkedin_url: values.no_linkedin ? null : values.linkedin_url.trim() || null,
      no_linkedin: values.no_linkedin,
      country: resolveCountry(values.country),
      city: values.city.trim() || null,
      idioma: values.idioma.trim() || null,
      institution_id: values.institution_id || null,
      area_id: areaId,
      relationship: values.relationship || null,
      relationship_origin: values.relationship_origin.trim() || null,
      contact_owner_user_id: values.contact_owner_user_id || null,
      notes: values.notes.trim() || null,
    };
    const result = values.id
      ? await getSupabase().from("rms_contacts").update(payload).eq("id", values.id).select("id").single()
      : await getSupabase().from("rms_contacts").insert(payload).select("id").single();
    setSaving(false);
    if (result.error || !result.data) {
      setError(result.error ? messageForSaveError(result.error) : "Could not save.");
      return;
    }
    setSaved(true);
    if (onSaved) onSaved();
    router.push(`/contactos/ficha/?id=${result.data.id}&saved=1`);
  }

  return (
    <div className="grid gap-[var(--espacio-3)] md:grid-cols-2">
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
      <p className="tipo-etiqueta md:col-span-2 text-texto">Personal</p>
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
      <Field label="City">
        <input className={controlClass} value={values.city} onChange={(event) => set("city", event.target.value)} />
      </Field>
      <Field label="Country">
        <CountrySelect value={values.country} onChange={(code) => set("country", code)} placeholder="Search country" />
      </Field>
      <Field label="Language">
        <select className={controlClass} value={values.idioma} onChange={(event) => set("idioma", event.target.value)}>
          <option value="">—</option>
          {LANGUAGE.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <p className="tipo-etiqueta md:col-span-2 mt-[var(--espacio-2)] border-t border-borde pt-[var(--espacio-3)] text-texto">Work</p>
      <Field label="Job title">
        <input className={controlClass} value={values.job_title} onChange={(event) => set("job_title", event.target.value)} />
      </Field>
      <Field label="LinkedIn">
        <input
          className={`${controlClass} disabled:cursor-not-allowed disabled:bg-fondo-alt disabled:text-texto-deshabilitado`}
          value={values.linkedin_url}
          disabled={values.no_linkedin}
          onChange={(event) => set("linkedin_url", event.target.value)}
        />
        <label className="tipo-ui mt-[var(--espacio-2)] flex items-center gap-[var(--espacio-2)] text-texto">
          <input
            className="ui-check"
            type="checkbox"
            checked={values.no_linkedin}
            onChange={(event) => {
              const checked = event.target.checked;
              setValues((current) => ({ ...current, no_linkedin: checked, linkedin_url: checked ? "" : current.linkedin_url }));
            }}
          />
          No LinkedIn account
        </label>
      </Field>
      <Field label="Institution">
        <select className={controlClass} value={values.institution_id} onChange={(event) => setInstitution(event.target.value)}>
          <option value="">No institution</option>
          {institutions.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </Field>
      {values.institution_id ? (
        <Field label="Area">
          <select className={controlClass} value={values.area_id} onChange={(event) => set("area_id", event.target.value)}>
            <option value="">No area</option>
            {areas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}
              </option>
            ))}
          </select>
          <input
            className={`${controlClass} mt-[var(--espacio-2)]`}
            placeholder="Add an area"
            value={newArea}
            onChange={(event) => setNewArea(event.target.value)}
          />
        </Field>
      ) : null}
      <p className="tipo-etiqueta md:col-span-2 mt-[var(--espacio-2)] border-t border-borde pt-[var(--espacio-3)] text-texto">Sociopúblico relationship</p>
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
        <Button onClick={save} disabled={saving} loading={saving}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
    </div>
  );
}
