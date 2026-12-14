"use client";

import { useState } from "react";
import { Button, Empty, Field, Notice, controlClass } from "@/components/ui";
import { INTERACTION_TYPES, labelOf } from "@/lib/options";
import { formatDate } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";
import { DocumentsSection } from "@/components/DocumentsSection";

export type TimelineItem = {
  id: string;
  title: string;
  description: string | null;
  interaction_date: string;
  interaction_type: string;
};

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
    <div className="mt-2 grid gap-3 md:grid-cols-2">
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
      <div className="flex gap-2">
        <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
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
  withDocuments = false,
}: {
  items: TimelineItem[];
  canWrite: boolean;
  onAdd?: () => void;
  adding?: boolean;
  form?: React.ReactNode;
  onEdited?: () => void;
  withDocuments?: boolean;
}) {
  const [type, setType] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const visible = type ? items.filter((item) => item.interaction_type === type) : items;
  const used = INTERACTION_TYPES.filter(([key]) => items.some((item) => item.interaction_type === key));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {canWrite && onAdd && items.length > 0 ? (
          <button type="button" className="rounded-lg border border-line bg-paper px-2.5 py-1 text-xs text-navy hover:text-ink" onClick={onAdd}>
            Log interaction
          </button>
        ) : null}
        {items.length > 0 ? (
          <button
            type="button"
            onClick={() => setType("")}
            className={`rounded-full px-3 py-1 text-xs ${type === "" ? "bg-cyan text-white" : "bg-paper text-navy"}`}
          >
            All
          </button>
        ) : null}
        {used.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setType(key)}
            className={`rounded-full px-3 py-1 text-xs ${type === key ? "bg-cyan text-white" : "bg-paper text-navy"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {adding ? <div className="mb-4">{form}</div> : null}
      {items.length === 0 ? (
        <Empty>
          <p>No interactions.</p>
          {canWrite && onAdd ? (
            <button type="button" className="mt-2 text-sm font-medium text-cyan" onClick={onAdd}>
              Log interaction
            </button>
          ) : null}
        </Empty>
      ) : null}
      {items.length > 0 && visible.length === 0 ? <Empty compact>Nothing of this type.</Empty> : null}
      {visible.length > 0 ? (
        <ol className="space-y-4 border-l border-line pl-4">
          {visible.map((item) => (
            <li key={item.id} className="relative">
              <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-paper bg-cyan" />
              <p className="text-xs text-muted">
                {formatDate(item.interaction_date)} · {labelOf(INTERACTION_TYPES, item.interaction_type)}
              </p>
              <p className="text-sm font-medium text-ink">{item.title}</p>
              {item.description ? <p className="mt-0.5 whitespace-pre-wrap text-sm text-muted">{item.description}</p> : null}
              {canWrite ? (
                <button type="button" className="mt-1 text-xs text-cyan" onClick={() => setEditingId(editingId === item.id ? null : item.id)}>
                  {editingId === item.id ? "Close" : "Edit"}
                </button>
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
