"use client";

import { useEffect, useState } from "react";
import { useSession } from "@/components/session";
import { Button, Empty, Field, Notice, controlClass } from "@/components/ui";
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
    <div>
      <h1 className="mb-4 text-2xl font-medium text-ink">Services</h1>
      {error ? <Notice>{error}</Notice> : null}
      {canWrite ? (
        <div className="mb-4 flex max-w-md gap-2">
          <Field label="New service">
            <input className={controlClass} value={name} onChange={(event) => setName(event.target.value)} />
          </Field>
          <div className="self-end">
            <Button onClick={create}>Create</Button>
          </div>
        </div>
      ) : null}
      {services.length === 0 ? <Empty>No services.</Empty> : null}
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper">
        {services.map((service) => (
          <li key={service.id} className="flex items-center justify-between gap-3 px-4 py-3">
            {deletingId === service.id ? (
              <>
                <span className="min-w-0 text-sm">
                  <span className="text-ink">{service.name}</span>
                  <span className="mt-0.5 block text-xs text-muted">This removes it from proposals.</span>
                </span>
                <span className="flex shrink-0 gap-2">
                  <Button variant="danger" onClick={() => remove(service)}>Delete</Button>
                  <Button variant="ghost" onClick={() => setDeletingId(null)}>Cancel</Button>
                </span>
              </>
            ) : editingId === service.id ? (
              <form
                className="flex min-w-0 flex-1 items-center gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void save(service);
                }}
              >
                <input
                  className={controlClass}
                  value={draft}
                  autoFocus
                  aria-label="Service name"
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
                <span className="text-sm">{service.name}</span>
                {canWrite ? (
                  <span className="flex shrink-0 gap-2">
                    <Button variant="ghost" onClick={() => startRename(service)}>Edit</Button>
                    <Button variant="danger" onClick={() => startRemove(service)}>Delete</Button>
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
