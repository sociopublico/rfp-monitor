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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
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

  function startRename(tag: Tag) {
    setError(null);
    setDeletingId(null);
    setEditingId(tag.id);
    setDraft(tag.name);
  }

  async function save(tag: Tag) {
    const next = draft.trim();
    setError(null);
    if (!next || next === tag.name) {
      setEditingId(null);
      return;
    }
    const result = await getSupabase().from("rms_tags").update({ name: next }).eq("id", tag.id);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setEditingId(null);
    await load();
  }

  function startRemove(tag: Tag) {
    setError(null);
    setEditingId(null);
    setDeletingId(tag.id);
  }

  async function remove(tag: Tag) {
    setError(null);
    const result = await getSupabase().from("rms_tags").delete().eq("id", tag.id);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setDeletingId(null);
    await load();
  }

  return (
    <div>
      <h1 className="mb-4 text-2xl font-medium text-ink">Tags</h1>
      {error ? <Notice>{error}</Notice> : null}
      {canWrite ? (
        <div className="mb-4 flex max-w-md gap-2">
          <Field label="New tag">
            <input className={controlClass} value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <div className="self-end">
            <Button onClick={create}>Create</Button>
          </div>
        </div>
      ) : null}
      {tags.length === 0 ? <Empty>No tags.</Empty> : null}
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper">
        {tags.map((tag) => (
          <li key={tag.id} className="flex items-center justify-between gap-3 px-4 py-3">
            {deletingId === tag.id ? (
              <>
                <span className="min-w-0 text-sm">
                  <span className="text-ink">{tag.name}</span>
                  <span className="mt-0.5 block text-xs text-muted">This removes it from contacts and institutions.</span>
                </span>
                <span className="flex shrink-0 gap-2">
                  <Button variant="danger" onClick={() => remove(tag)}>Delete</Button>
                  <Button variant="ghost" onClick={() => setDeletingId(null)}>Cancel</Button>
                </span>
              </>
            ) : editingId === tag.id ? (
              <form
                className="flex min-w-0 flex-1 items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void save(tag);
                }}
              >
                <input
                  className={controlClass}
                  value={draft}
                  autoFocus
                  aria-label="Tag name"
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setEditingId(null);
                  }}
                />
                <Button type="submit">Save</Button>
                <Button variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
              </form>
            ) : (
              <>
                <span className="text-sm">{tag.name}</span>
                {canWrite ? (
                  <span className="flex shrink-0 gap-2">
                    <Button variant="ghost" onClick={() => startRename(tag)}>Edit</Button>
                    <Button variant="danger" onClick={() => startRemove(tag)}>Delete</Button>
                  </span>
                ) : null}
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
