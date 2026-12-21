"use client";

import { useEffect, useState } from "react";
import { CalendarLink } from "@/components/CalendarLink";
import { Button, Empty, Field, Notice, controlClass } from "@/components/ui";
import { UserSelect } from "@/components/pickers";
import { useSession } from "@/components/session";
import { DocumentsSection } from "@/components/DocumentsSection";
import { contactForLinkedFollowup, createLinkedFollowup } from "@/lib/followups";
import { DueChip, FollowupChip } from "@/components/status";
import { dueTone, formatDate, relativeDue } from "@/lib/format";
import { INTERACTION_TYPES, PRIORITIES, labelOf } from "@/lib/options";
import { one } from "@/lib/records";
import { getSupabase } from "@/lib/supabase";

export type TimelineItem = {
  id: string;
  title: string;
  description: string | null;
  interaction_date: string;
  interaction_type: string;
};

type LinkedFollowup = {
  id: string;
  interaction_id: string;
  title: string;
  description: string | null;
  due_at: string | null;
  status: string;
};

type InteractionContact = { id: string; full_name: string };

function AddLinkedFollowup({
  interactionId,
  pinnedContactId,
  onCancel,
  onSaved,
}: {
  interactionId: string;
  pinnedContactId?: string | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { user } = useSession();
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [priority, setPriority] = useState("medium");
  const [description, setDescription] = useState("");
  const [owner, setOwner] = useState(user?.id ?? "");
  const [contactId, setContactId] = useState("");
  const [people, setPeople] = useState<InteractionContact[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<{ title: string; due: string; description: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    getSupabase()
      .from("rms_interaction_contacts")
      .select("contact_id,rms_contacts(full_name)")
      .eq("interaction_id", interactionId)
      .then((links) => {
      if (cancelled) return;
      if (links.error) {
        setError(links.error.message);
        return;
      }
      const rows = (links.data ?? []).flatMap((row) => {
        const person = one(row.rms_contacts as { full_name: string } | { full_name: string }[] | null);
        const id = row.contact_id as string;
        return id ? [{ id, full_name: person?.full_name || "Contact" }] : [];
      });
      setPeople(rows);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [interactionId]);

  async function save() {
    setError(null);
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    const ids = people.map((person) => person.id);
    if (!pinnedContactId && ids.length === 0) {
      setError("This interaction has no contact to follow up.");
      return;
    }
    if (!pinnedContactId && ids.length > 1 && !ids.includes(contactId)) {
      setError("Choose who to follow up with.");
      return;
    }
    setSaving(true);
    const chosen = contactForLinkedFollowup(ids, contactId, pinnedContactId);
    const result = await createLinkedFollowup({
      interactionId,
      title,
      description,
      priority,
      due,
      assignedTo: owner,
      contactId: chosen,
    });
    setSaving(false);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    const logged = { title: title.trim(), due, description: description.trim() };
    setTitle("");
    setDescription("");
    setSaved(logged.due ? logged : null);
    onSaved();
    if (!logged.due) onCancel();
  }

  if (!ready && !error) return <p className="tipo-ui mt-[var(--espacio-2)] text-texto-secundario">Loading…</p>;

  return (
    <div className="mt-[var(--espacio-2)] grid gap-[var(--espacio-3)] md:grid-cols-2">
      {error ? (
        <div className="md:col-span-2">
          <Notice>{error}</Notice>
        </div>
      ) : null}
      {saved ? (
        <div className="md:col-span-2">
          <Notice tone="ok">
            Follow-up saved. <CalendarLink title={saved.title} date={saved.due} details={saved.description} />
          </Notice>
        </div>
      ) : null}
      <Field label="Title">
        <input className={controlClass} value={title} onChange={(event) => setTitle(event.target.value)} />
      </Field>
      <Field label="Due date">
        <input className={controlClass} type="date" value={due} onChange={(event) => setDue(event.target.value)} />
      </Field>
      <Field label="Priority">
        <select className={controlClass} value={priority} onChange={(event) => setPriority(event.target.value)}>
          {PRIORITIES.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <UserSelect label="Owner" value={owner} onChange={setOwner} />
      <div className="md:col-span-2">
        <Field label="Description">
          <textarea className={controlClass} rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />
        </Field>
      </div>
      {!pinnedContactId && people.length > 1 ? (
        <Field label="Follow up with">
          <select className={controlClass} value={people.some((person) => person.id === contactId) ? contactId : ""} onChange={(event) => setContactId(event.target.value)}>
            <option value="">Select a person</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.full_name}
              </option>
            ))}
          </select>
        </Field>
      ) : null}
      <div className="flex items-center gap-[var(--espacio-2)] md:col-span-2">
        <Button onClick={save} disabled={saving} loading={saving}>{saving ? "Saving…" : "Create follow-up"}</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}

function EditInteraction({
  item,
  onCancel,
  onSaved,
  documents,
}: {
  item: TimelineItem;
  onCancel: () => void;
  onSaved: () => void;
  documents?: React.ReactNode;
}) {
  const [type, setType] = useState(item.interaction_type);
  const [date, setDate] = useState(item.interaction_date.slice(0, 10));
  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(item.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setError(null);
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    setSaving(true);
    const result = await getSupabase()
      .from("rms_interactions")
      .update({
        interaction_type: type,
        interaction_date: date,
        title: title.trim(),
        description: description.trim() || null,
      })
      .eq("id", item.id);
    setSaving(false);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    onSaved();
  }

  return (
    <div className="mt-[var(--espacio-2)] grid gap-[var(--espacio-3)] md:grid-cols-2">
      {error ? (
        <div className="md:col-span-2">
          <Notice>{error}</Notice>
        </div>
      ) : null}
      <Field label="Type">
        <select className={controlClass} value={type} onChange={(event) => setType(event.target.value)}>
          {INTERACTION_TYPES.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Date">
        <input className={controlClass} type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </Field>
      <div className="md:col-span-2">
        <Field label="Title">
          <input className={controlClass} value={title} onChange={(event) => setTitle(event.target.value)} />
        </Field>
      </div>
      <div className="md:col-span-2">
        <Field label="Description">
          <textarea className={controlClass} rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />
        </Field>
      </div>
      {documents ? <div className="md:col-span-2">{documents}</div> : null}
      <div className="flex items-center gap-[var(--espacio-2)] md:col-span-2">
        <Button onClick={save} disabled={saving} loading={saving}>{saving ? "Saving…" : "Save"}</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}

export function ActivityTimeline({
  items,
  canWrite,
  onAdd,
  adding,
  form,
  onEdited,
  contactId,
  withDocuments = false,
}: {
  items: TimelineItem[];
  canWrite: boolean;
  onAdd?: () => void;
  adding?: boolean;
  form?: React.ReactNode;
  onEdited?: () => void;
  contactId?: string | null;
  withDocuments?: boolean;
}) {
  const [type, setType] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [addingFor, setAddingFor] = useState<string | null>(null);
  const [linked, setLinked] = useState<LinkedFollowup[]>([]);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkTick, setLinkTick] = useState(0);
  const itemKey = items.map((item) => item.id).join(",");
  const visible = type ? items.filter((item) => item.interaction_type === type) : items;

  useEffect(() => {
    const ids = itemKey ? itemKey.split(",") : [];
    if (ids.length === 0) {
      setLinked([]);
      setLinkError(null);
      return;
    }
    let cancelled = false;
    getSupabase()
      .from("rms_followups")
      .select("id,interaction_id,title,description,due_at,status")
      .in("interaction_id", ids)
      .order("due_at")
      .then((result) => {
        if (cancelled) return;
        if (result.error) {
          setLinkError(result.error.message);
          return;
        }
        setLinkError(null);
        setLinked((result.data ?? []) as LinkedFollowup[]);
      });
    return () => {
      cancelled = true;
    };
  }, [itemKey, linkTick]);
  const used = INTERACTION_TYPES.filter(([key]) => items.some((item) => item.interaction_type === key));

  return (
    <div>
      <div className="mb-[var(--espacio-3)] flex flex-wrap items-center gap-[var(--espacio-2)]">
        {canWrite && onAdd && items.length > 0 ? (
          <Button variant="secondary" onClick={onAdd}>Log interaction</Button>
        ) : null}
        {items.length > 0 ? (
          <button
            type="button"
            onClick={() => setType("")}
            className={`inline-flex min-h-[var(--control-alto)] items-center border border-borde px-[var(--espacio-3)] ${type === "" ? "tipo-ui-fuerte bg-fondo-alt text-texto" : "tipo-ui bg-superficie text-texto hover:bg-fondo-alt"}`}
          >
            All
          </button>
        ) : null}
        {used.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setType(key)}
            className={`inline-flex min-h-[var(--control-alto)] items-center border border-borde px-[var(--espacio-3)] ${type === key ? "tipo-ui-fuerte bg-fondo-alt text-texto" : "tipo-ui bg-superficie text-texto hover:bg-fondo-alt"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {linkError ? <Notice>{linkError}</Notice> : null}
      {adding ? <div className="mb-[var(--espacio-4)]">{form}</div> : null}
      {items.length === 0 ? (
        <div>
          <Empty title="No interactions." />
          {canWrite && onAdd ? (
            <div className="mt-[var(--espacio-2)]">
              <Button variant="secondary" onClick={onAdd}>Log interaction</Button>
            </div>
          ) : null}
        </div>
      ) : null}
      {items.length > 0 && visible.length === 0 ? <Empty title="Nothing of this type." /> : null}
      {visible.length > 0 ? (
        <ol className="flex flex-col gap-[var(--espacio-4)] border-l border-borde pl-[var(--espacio-4)]">
          {visible.map((item) => (
            <li key={item.id} className="relative">
              <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-fondo bg-texto" />
              <p className="tipo-ui text-texto-secundario">
                {formatDate(item.interaction_date)} · {labelOf(INTERACTION_TYPES, item.interaction_type)}
              </p>
              <p className="tipo-ui-fuerte text-texto">{item.title}</p>
              {item.description ? <p className="tipo-parrafo mt-[var(--espacio-1)] whitespace-pre-wrap text-texto-secundario">{item.description}</p> : null}
              {linked.some((follow) => follow.interaction_id === item.id) ? (
                <ul className="mt-[var(--espacio-2)] flex flex-col gap-[var(--espacio-2)] pl-[var(--espacio-5)]">
                  {linked.filter((follow) => follow.interaction_id === item.id).map((follow) => (
                    <li key={follow.id} className="flex flex-col gap-[var(--espacio-1)]">
                      <span className="flex items-start justify-between gap-[var(--espacio-2)]">
                        <span className="tipo-ui-fuerte min-w-0 text-texto">{follow.title}</span>
                        <FollowupChip status={follow.status} />
                      </span>
                      {follow.description ? <span className="tipo-ui whitespace-pre-wrap text-texto-secundario">{follow.description}</span> : null}
                      <span className="self-start">
                        <DueChip tone={follow.status === "completed" || follow.status === "cancelled" ? "none" : dueTone(follow.due_at)}>
                          {relativeDue(follow.due_at)}
                        </DueChip>
                      </span>
                      {follow.due_at ? (
                        <span>
                          <CalendarLink title={follow.title} date={follow.due_at} details={follow.description} />
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
              {canWrite ? (
                <div className="mt-[var(--espacio-2)] flex gap-[var(--espacio-3)]">
                  <button
                    type="button"
                    className="tipo-ui text-texto underline underline-offset-[var(--foco-separacion)] hover:bg-fondo-alt"
                    onClick={() => {
                      setAddingFor(null);
                      setEditingId(editingId === item.id ? null : item.id);
                    }}
                  >
                    {editingId === item.id ? "Close" : "Edit"}
                  </button>
                  <button
                    type="button"
                    className="tipo-ui text-texto underline underline-offset-[var(--foco-separacion)] hover:bg-fondo-alt"
                    onClick={() => {
                      setEditingId(null);
                      setAddingFor(addingFor === item.id ? null : item.id);
                    }}
                  >
                    {addingFor === item.id ? "Close" : "Add follow-up"}
                  </button>
                </div>
              ) : null}
              {addingFor === item.id ? (
                <AddLinkedFollowup
                  interactionId={item.id}
                  pinnedContactId={contactId}
                  onCancel={() => setAddingFor(null)}
                  onSaved={() => {
                    setLinkTick((value) => value + 1);
                    onEdited?.();
                  }}
                />
              ) : null}
              {editingId === item.id ? (
                <EditInteraction
                  item={item}
                  documents={
                    withDocuments ? (
                      <DocumentsSection interactionId={item.id} embedded hideWhenEmpty addButton />
                    ) : null
                  }
                  onCancel={() => setEditingId(null)}
                  onSaved={() => {
                    setEditingId(null);
                    onEdited?.();
                  }}
                />
              ) : withDocuments ? (
                <DocumentsSection interactionId={item.id} embedded hideWhenEmpty showForm={false} />
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
