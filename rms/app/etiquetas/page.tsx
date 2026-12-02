"use client";

import { useEffect, useState } from "react";
import { useSession } from "@/components/session";
import { Button, Empty, Field, Notice, controlClass } from "@/components/ui";
import { getSupabase } from "@/lib/supabase";

type Tag = { id: string; name: string };

export default function TagsPage() {
  const { access } = useSession();
  const canWrite = access === "write";
  const [tags, setTags] = useState<Tag[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const result = await getSupabase().from("rms_tags").select("id,name").order("name");
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setTags((result.data ?? []) as Tag[]);
  }

  useEffect(() => {
    load();
  }, []);

  async function create() {
    setError(null);
    if (!name.trim()) return;
    const result = await getSupabase().from("rms_tags").insert({ name: name.trim() });
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setName("");
    await load();
  }

  async function rename(tag: Tag) {
    const next = window.prompt("Nuevo nombre", tag.name);
    if (!next || next.trim() === tag.name) return;
    const result = await getSupabase().from("rms_tags").update({ name: next.trim() }).eq("id", tag.id);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    await load();
  }

  async function remove(tag: Tag) {
    if (!window.confirm(`¿Eliminar la etiqueta “${tag.name}”? Se quita de contactos e instituciones.`)) return;
    const result = await getSupabase().from("rms_tags").delete().eq("id", tag.id);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    await load();
  }

  return (
    <div>
      <h1 className="mb-4 text-2xl font-medium text-ink">Etiquetas</h1>
      {error ? <Notice>{error}</Notice> : null}
      {canWrite ? (
        <div className="mb-4 flex max-w-md gap-2">
          <Field label="Nueva etiqueta">
            <input className={controlClass} value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <div className="self-end">
            <Button onClick={create}>Crear</Button>
          </div>
        </div>
      ) : null}
      {tags.length === 0 ? <Empty>No hay etiquetas.</Empty> : null}
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper">
        {tags.map((tag) => (
          <li key={tag.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-sm">{tag.name}</span>
            {canWrite ? (
              <span className="flex gap-2">
                <Button variant="ghost" onClick={() => rename(tag)}>Editar</Button>
                <Button variant="danger" onClick={() => remove(tag)}>Eliminar</Button>
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
