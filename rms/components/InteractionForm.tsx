"use client";

import { useEffect, useState } from "react";
import { Button, Field, Notice, controlClass } from "@/components/ui";
import { ContactChecks } from "@/components/pickers";
import { INTERACTION_TYPES } from "@/lib/options";
import { todayKey } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";

type Contact = { id: string; full_name: string; email: string | null };
type Institution = { id: string; name: string };

export function InteractionForm({
  institutionId,
  contactId,
  onSaved,
}: {
  institutionId?: string | null;
  contactId?: string | null;
  onSaved?: () => void;
}) {
  const [type, setType] = useState("email_sent");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(todayKey());
  const [description, setDescription] = useState("");
  const [institution, setInstitution] = useState(institutionId ?? "");
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selected, setSelected] = useState<string[]>(contactId ? [contactId] : []);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  useEffect(() => {
    getSupabase()
      .from("rms_institutions")
      .select("id,name")
      .order("name")
      .then(({ data }) => setInstitutions((data ?? []) as Institution[]));
    getSupabase()
      .from("rms_contacts")
      .select("id,full_name,email")
      .order("full_name")
      .then(({ data }) => setContacts((data ?? []) as Contact[]));
  }, []);

  async function save() {
    setError(null);
    setOk(false);
    if (!title.trim()) {
      setError("Falta el título.");
      return;
    }
    const created = await getSupabase()
      .from("rms_interactions")
      .insert({
        interaction_type: type,
        title: title.trim(),
        description: description.trim() || null,
        interaction_date: date,
        institution_id: institution || null,
      })
      .select("id")
      .single();
    if (created.error || !created.data) {
      setError(created.error?.message ?? "No se pudo guardar.");
      return;
    }
    if (selected.length > 0) {
      const links = await getSupabase().from("rms_interaction_contacts").insert(
        selected.map((id) => ({ interaction_id: created.data.id, contact_id: id })),
      );
      if (links.error) {
        setError(links.error.message);
        return;
      }
    }
    setTitle("");
    setDescription("");
    setOk(true);
    onSaved?.();
  }

  return (
    <div className="grid gap-3 rounded-xl border border-line bg-paper p-3 md:grid-cols-2">
      {error ? (
        <div className="md:col-span-2">
          <Notice>{error}</Notice>
        </div>
      ) : null}
      {ok ? (
        <div className="md:col-span-2">
          <Notice tone="ok">Interacción registrada.</Notice>
        </div>
      ) : null}
      <Field label="Tipo">
        <select className={controlClass} value={type} onChange={(event) => setType(event.target.value)}>
          {INTERACTION_TYPES.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Fecha">
        <input className={controlClass} type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </Field>
      <Field label="Título">
        <input className={controlClass} value={title} onChange={(event) => setTitle(event.target.value)} />
      </Field>
      <Field label="Institución">
        <select className={controlClass} value={institution} onChange={(event) => setInstitution(event.target.value)}>
          <option value="">Sin institución</option>
          {institutions.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="md:col-span-2">
        <Field label="Descripción">
          <textarea className={controlClass} rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />
        </Field>
      </div>
      <div className="md:col-span-2">
        <p className="mb-1 text-sm text-muted">Contactos</p>
        <ContactChecks contacts={contacts} selected={selected} onChange={setSelected} />
      </div>
      <div>
        <Button onClick={save}>Registrar</Button>
      </div>
    </div>
  );
}
