"use client";

import { useEffect, useState } from "react";
import { NameCatalog } from "@/components/page";
import { useSession } from "@/components/session";
import { getSupabase } from "@/lib/supabase";

type Service = { id: string; name: string };

export default function ServicesPage() {
  const { access } = useSession();
  const canWrite = access === "write";
  const [services, setServices] = useState<Service[]>([]);
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const result = await getSupabase().from("rms_services").select("id,name").order("name");
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setServices((result.data ?? []) as Service[]);
  }

  useEffect(() => {
    load();
  }, []);

  async function create() {
    setError(null);
    if (!name.trim()) return;
    const result = await getSupabase().from("rms_services").insert({ name: name.trim() });
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setName("");
    await load();
  }

  function startRename(service: Service) {
    setError(null);
    setDeletingId(null);
    setEditingId(service.id);
    setDraft(service.name);
  }

  async function save(service: Service) {
    const next = draft.trim();
    setError(null);
    if (!next || next === service.name) {
      setEditingId(null);
      return;
    }
    const result = await getSupabase().from("rms_services").update({ name: next }).eq("id", service.id);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setEditingId(null);
    await load();
  }

  function startRemove(service: Service) {
    setError(null);
    setEditingId(null);
    setDeletingId(service.id);
  }

  async function remove(service: Service) {
    setError(null);
    const result = await getSupabase().from("rms_services").delete().eq("id", service.id);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setDeletingId(null);
    await load();
  }

  return (
    <NameCatalog
      title="Services"
      createLabel="New service"
      nameLabel="Service name"
      removeHint="This removes it from proposals."
      empty="No services."
      items={services}
      name={name}
      onName={setName}
      draft={draft}
      onDraft={setDraft}
      canWrite={canWrite}
      editingId={editingId}
      deletingId={deletingId}
      onCreate={() => void create()}
      onStartRename={startRename}
      onRename={(service) => void save(service)}
      onStartRemove={startRemove}
      onRemove={(service) => void remove(service)}
      onCancelEdit={() => setEditingId(null)}
      onCancelRemove={() => setDeletingId(null)}
      error={error}
    />
  );
}
