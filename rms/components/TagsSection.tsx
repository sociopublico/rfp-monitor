"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "@/components/session";
import { Notice } from "@/components/ui";
import { fail } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";

type Tag = { id: string; name: string };
type Link = { id: string; tag_id: string };

export function TagsSection({ institutionId, contactId }: { institutionId?: string; contactId?: string }) {
  const { access } = useSession();
  const canWrite = access === "write";
  const [tags, setTags] = useState<Tag[]>([]);
  const [links, setLinks] = useState<Link[]>([]);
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

  async function toggle(tagId: string) {
    if (!canWrite || !value) return;
    setError(null);
    const current = links.find((link) => link.tag_id === tagId);
    const result = current
      ? await getSupabase().from("rms_taggings").delete().eq("id", current.id)
      : await getSupabase().from("rms_taggings").insert({ tag_id: tagId, [column]: value });
    if (result.error) {
      setError(result.error.message);
      return;
    }
    await load();
  }

  const selected = new Set(links.map((link) => link.tag_id));

  return (
    <section className="mt-6">
      <h2 className="mb-2 text-lg font-medium text-ink">Etiquetas</h2>
      {error ? <Notice>{error}</Notice> : null}
      <div className="flex flex-wrap gap-2">
        {tags.map((tag) => {
          const on = selected.has(tag.id);
          return (
            <button
              key={tag.id}
              type="button"
              disabled={!canWrite}
              onClick={() => toggle(tag.id)}
              className={`rounded-full border px-3 py-1 text-xs ${on ? "border-cyan bg-cyan text-white" : "border-line bg-paper text-navy"}`}
            >
              {tag.name}
            </button>
          );
        })}
      </div>
    </section>
  );
}
