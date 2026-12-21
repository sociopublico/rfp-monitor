"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "@/components/session";
import { Button, IconButton, Notice, RemoveIcon, controlClass } from "@/components/ui";
import { fail } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";

type Tag = { id: string; name: string };
type Link = { id: string; tag_id: string };

function sameTagName(left: string, right: string) {
  return left.trim().toLocaleLowerCase("es") === right.trim().toLocaleLowerCase("es");
}

export function TagsSection({ institutionId, contactId }: { institutionId?: string; contactId?: string }) {
  const { access } = useSession();
  const canWrite = access === "write";
  const [tags, setTags] = useState<Tag[]>([]);
  const [links, setLinks] = useState<Link[]>([]);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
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

  const selected = new Set(links.map((link) => link.tag_id));
  const applied = tags.filter((tag) => selected.has(tag.id));
  const available = tags.filter((tag) => !selected.has(tag.id));
  const trimmed = query.trim();
  const term = trimmed.toLocaleLowerCase("es");
  const matches = term ? available.filter((tag) => tag.name.toLocaleLowerCase("es").includes(term)) : available;
  const exact = trimmed ? tags.find((tag) => sameTagName(tag.name, trimmed)) : undefined;
  const showCreate = Boolean(trimmed) && !exact;

  async function remove(linkId: string) {
    if (!canWrite || busy) return;
    setError(null);
    setBusy(true);
    try {
      const result = await getSupabase().from("rms_taggings").delete().eq("id", linkId);
      if (result.error) {
        setError(result.error.message);
        return;
      }
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not remove the tag.");
    } finally {
      setBusy(false);
    }
  }

  async function linkTag(tagId: string) {
    const result = await getSupabase().from("rms_taggings").insert({ tag_id: tagId, [column]: value });
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setQuery("");
    setAdding(false);
    await load();
  }

  async function add(tagId: string) {
    if (!canWrite || !value || !tagId || busy) return;
    setError(null);
    setBusy(true);
    try {
      await linkTag(tagId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not add the tag.");
    } finally {
      setBusy(false);
    }
  }

  async function create(name: string) {
    const next = name.trim();
    if (!canWrite || !value || !next || busy) return;
    setError(null);
    const known = tags.find((tag) => sameTagName(tag.name, next));
    if (known) {
      if (!selected.has(known.id)) await add(known.id);
      return;
    }
    setBusy(true);
    try {
      const inserted = await getSupabase().from("rms_tags").insert({ name: next }).select("id").single();
      let tagId = (inserted.data as { id: string } | null)?.id;
      if (!tagId && inserted.error?.code === "23505") {
        const again = await getSupabase().from("rms_tags").select("id,name");
        if (again.error) {
          setError(again.error.message);
          return;
        }
        tagId = ((again.data ?? []) as Tag[]).find((tag) => sameTagName(tag.name, next))?.id;
      }
      if (!tagId) {
        setError(inserted.error?.message ?? "Could not add the tag.");
        return;
      }
      const linked = await getSupabase().from("rms_taggings").insert({ tag_id: tagId, [column]: value });
      if (linked.error) {
        setError(linked.error.message);
        await load();
        return;
      }
      setQuery("");
      setAdding(false);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not add the tag.");
    } finally {
      setBusy(false);
    }
  }

  function onSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setQuery("");
      setAdding(false);
      return;
    }
    if (event.key !== "Enter" || busy) return;
    event.preventDefault();
    if (exact && !selected.has(exact.id)) {
      void add(exact.id);
      return;
    }
    if (showCreate && matches.length === 0) void create(trimmed);
  }

  return (
    <section>
      <div className="mb-[var(--espacio-3)] flex flex-wrap items-center gap-[var(--espacio-3)]">
        <h2 className="tipo-subtitulo text-texto">
          Tags <span className="tipo-ui text-texto-secundario">({applied.length})</span>
        </h2>
        {canWrite ? (
          <Button
            variant="secondary"
            onClick={() => {
              setQuery("");
              setAdding((open) => !open);
            }}
          >
            Add tag
          </Button>
        ) : null}
      </div>
      {error ? <Notice>{error}</Notice> : null}
      {applied.length === 0 ? <p className="tipo-ui text-texto-secundario">No tags yet.</p> : (
        <ul className="flex flex-wrap gap-[var(--espacio-2)]">
          {applied.map((tag) => {
            const link = links.find((item) => item.tag_id === tag.id);
            return (
              <li key={tag.id} className="max-w-full">
                <span className="inline-flex max-w-full items-center gap-[var(--espacio-1)] bg-fondo-alt py-[var(--espacio-1)] pl-[var(--espacio-2)] pr-[var(--espacio-1)]">
                  <span className="tipo-ui min-w-0 break-words text-texto">{tag.name}</span>
                  {canWrite && link ? (
                    <IconButton label={`Remove ${tag.name}`} disabled={busy} onClick={() => remove(link.id)}>
                      <RemoveIcon />
                    </IconButton>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {canWrite && adding ? (
        <div className="mt-[var(--espacio-3)] max-w-sm">
          <input
            className={controlClass}
            value={query}
            autoFocus
            placeholder="Search tags"
            aria-label="Search tags"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onSearchKeyDown}
          />
          <div className="mt-[var(--espacio-1)] overflow-hidden border border-borde bg-superficie">
            <div className="max-h-48 overflow-auto">
              {matches.map((tag) => (
                <button
                  key={tag.id}
                  type="button"
                  disabled={busy}
                  className="tipo-ui block w-full px-[var(--espacio-3)] py-[var(--espacio-2)] text-left text-texto hover:bg-fondo-alt disabled:text-texto-deshabilitado"
                  onClick={() => add(tag.id)}
                >
                  {tag.name}
                </button>
              ))}
              {matches.length === 0 ? (
                <p className="tipo-ui px-[var(--espacio-3)] py-[var(--espacio-2)] text-texto-secundario">
                  {exact && selected.has(exact.id) ? "Already added." : trimmed ? "No matching tags." : "No more tags."}
                </p>
              ) : null}
            </div>
            {showCreate ? (
              <button
                type="button"
                disabled={busy}
                className="tipo-ui block w-full border-t border-borde px-[var(--espacio-3)] py-[var(--espacio-2)] text-left text-texto hover:bg-fondo-alt disabled:text-texto-deshabilitado"
                onClick={() => create(trimmed)}
              >
                {busy ? "Adding…" : `Add "${trimmed}"`}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
