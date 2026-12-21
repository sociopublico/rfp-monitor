"use client";

import { useEffect, useState } from "react";
import { NameCatalog } from "@/components/page";
import { useSession } from "@/components/session";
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
    <NameCatalog
      title="Tags"
      createLabel="New tag"
      nameLabel="Tag name"
      removeHint="This removes it from contacts and institutions."
      empty="No tags."
      items={tags}
      name={name}
      onName={setName}
      draft={draft}
      onDraft={setDraft}
      canWrite={canWrite}
      editingId={editingId}
      deletingId={deletingId}
      onCreate={() => void create()}
      onStartRename={startRename}
      onRename={(tag) => void save(tag)}
      onStartRemove={startRemove}
      onRemove={(tag) => void remove(tag)}
      onCancelEdit={() => setEditingId(null)}
      onCancelRemove={() => setDeletingId(null)}
      error={error}
    />
  );
}
