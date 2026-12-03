"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "@/components/session";
import { Notice, controlClass } from "@/components/ui";
import { fail } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";

type Tag = { id: string; name: string };
type Link = { id: string; tag_id: string };

export function TagsSection({ institutionId, contactId }: { institutionId?: string; contactId?: string }) {
  const { access } = useSession();
  const canWrite = access === "write";
  const [tags, setTags] = useState<Tag[]>([]);
  const [links, setLinks] = useState<Link[]>([]);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const column = institutionId ? "institution_id" : "contact_id";
  const value = institutionId ?? contactId;

  const load = useCallback(async () => {
    if (!value) return;
    const [tagResult, linkResult] = await Promise.all([
      getSupabase().from("rms_tags").select("id,name").order("name"),
      getSupabase().from("rms_taggings").select("id,tag_id").eq(column, value),
    ]);
    fail(tagResult.error);
    fail(linkResult.error);
    setTags((tagResult.data ?? []) as Tag[]);
    setLinks((linkResult.data ?? []) as Link[]);
  }, [column, value]);

  useEffect(() => {
    load().catch((reason: Error) => setError(reason.message));
  }, [load]);

  async function add(tagId: string) {
    if (!canWrite || !value || !tagId) return;
    setError(null);
    const result = await getSupabase().from("rms_taggings").insert({ tag_id: tagId, [column]: value });
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setAdding(false);
    await load();
  }

  async function remove(linkId: string) {
    if (!canWrite) return;
    setError(null);
    const result = await getSupabase().from("rms_taggings").delete().eq("id", linkId);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    await load();
  }

  const selected = new Set(links.map((link) => link.tag_id));
  const applied = tags.filter((tag) => selected.has(tag.id));
  const available = tags.filter((tag) => !selected.has(tag.id));

  return (
    <section className="mt-8">
      <div className="mb-2 flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-medium text-ink">Etiquetas</h2>
        {canWrite ? (
          <button
            type="button"
            className="rounded-lg border border-line bg-paper px-2.5 py-1 text-xs text-muted hover:text-navy"
            onClick={() => setAdding((open) => !open)}
          >
            Agregar etiqueta
          </button>
        ) : null}
      </div>
      {error ? <Notice>{error}</Notice> : null}
      {applied.length === 0 ? <p className="text-sm text-muted">No hay etiquetas de momento.</p> : null}
      <ul className="text-sm">
        {applied.map((tag) => {
          const link = links.find((item) => item.tag_id === tag.id);
          return (
            <li key={tag.id} className="flex items-center justify-between gap-3 py-1">
              <span>{tag.name}</span>
              {canWrite && link ? (
                <button type="button" className="shrink-0 text-xs text-danger" onClick={() => remove(link.id)}>
                  Quitar
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {canWrite && adding ? (
        <select
          className={`${controlClass} mt-3 max-w-xs`}
          value=""
          onChange={(event) => add(event.target.value)}
        >
          <option value="">{available.length === 0 ? "No hay más etiquetas" : "Elegí una etiqueta"}</option>
          {available.map((tag) => (
            <option key={tag.id} value={tag.id}>
              {tag.name}
            </option>
          ))}
        </select>
      ) : null}
    </section>
  );
}
