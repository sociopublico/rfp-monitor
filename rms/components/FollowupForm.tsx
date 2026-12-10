"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Field, Notice, controlClass } from "@/components/ui";
import { UserSelect } from "@/components/pickers";
import { FOLLOWUP_TYPES, PRIORITIES } from "@/lib/options";
import { getSupabase } from "@/lib/supabase";
import { useSession } from "@/components/session";

export function FollowupForm({
  institutionId,
  contactId,
  proposalId,
  onSaved,
  onCancel,
}: {
  institutionId?: string | null;
  contactId?: string | null;
  proposalId?: string | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { user } = useSession();
  const rootRef = useRef<HTMLDivElement>(null);
  const [title, setTitle] = useState("");
  const [taskType, setTaskType] = useState("follow_up");
  const [due, setDue] = useState("");
  const [priority, setPriority] = useState("medium");
  const [assignedTo, setAssignedTo] = useState(user?.id ?? "");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const frame = requestAnimationFrame(() => {
      node.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  async function save() {
    setError(null);
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    const result = await getSupabase().from("rms_followups").insert({
      title: title.trim(),
      description: description.trim() || null,
      task_type: taskType,
      priority,
      due_at: due ? new Date(`${due}T12:00:00-03:00`).toISOString() : null,
      assigned_to: assignedTo || null,
      institution_id: institutionId || null,
      contact_id: contactId || null,
      proposal_id: proposalId || null,
      status: "pending",
    });
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setTitle("");
    setDescription("");
    onSaved();
  }

  return (
    <div ref={rootRef} className="grid scroll-mt-6 gap-3 rounded-xl border border-line bg-paper p-3 md:grid-cols-2">
      {error ? (
        <div className="md:col-span-2">
          <Notice>{error}</Notice>
        </div>
      ) : null}
      <Field label="Title">
        <input className={controlClass} value={title} onChange={(event) => setTitle(event.target.value)} />
      </Field>
      <Field label="Type">
        <select className={controlClass} value={taskType} onChange={(event) => setTaskType(event.target.value)}>
          {FOLLOWUP_TYPES.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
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
      <UserSelect label="Owner" value={assignedTo} onChange={setAssignedTo} />
      <Field label="Description">
        <input className={controlClass} value={description} onChange={(event) => setDescription(event.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-2 md:col-span-2">
        <Button onClick={save}>Create follow-up</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}
