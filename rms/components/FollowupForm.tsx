"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarLink } from "@/components/CalendarLink";
import { Button, Field, Notice, controlClass } from "@/components/ui";
import { UserSelect } from "@/components/pickers";
import { FOLLOWUP_TYPES, PRIORITIES } from "@/lib/options";
import { getSupabase } from "@/lib/supabase";
import { useSession } from "@/components/session";

type Person = { id: string; full_name: string };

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
  const [people, setPeople] = useState<Person[]>([]);
  const [picked, setPicked] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ title: string; due: string; description: string } | null>(null);

  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const frame = requestAnimationFrame(() => {
      node.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (contactId) return;
    let query = getSupabase().from("rms_contacts").select("id,full_name").order("full_name");
    if (institutionId) query = query.eq("institution_id", institutionId);
    query.then(({ data, error: loadError }) => {
      if (loadError) {
        setError(loadError.message);
        return;
      }
      setPeople((data ?? []) as Person[]);
    });
  }, [contactId, institutionId]);

  async function save() {
    setError(null);
    const person = contactId || picked;
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    if (!person) {
      setError("Contact is required.");
      return;
    }
    const result = await getSupabase().from("rms_followups").insert({
      title: title.trim(),
      description: description.trim() || null,
      task_type: taskType,
      priority,
      due_at: due ? new Date(`${due}T12:00:00-03:00`).toISOString() : null,
      assigned_to: assignedTo || null,
      contact_id: person,
      proposal_id: proposalId || null,
      status: "pending",
    });
    if (result.error) {
      setError(result.error.message);
      return;
    }
    const logged = { title: title.trim(), due, description: description.trim() };
    setTitle("");
    setDescription("");
    setSaved(logged);
    onSaved();
  }

  return (
    <div ref={rootRef} className="grid scroll-mt-6 gap-[var(--espacio-3)] border border-borde bg-superficie p-[var(--espacio-5)] md:grid-cols-2">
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
      {contactId ? null : (
        <Field label="Contact">
          <select className={controlClass} value={picked} onChange={(event) => setPicked(event.target.value)}>
            <option value="">Select a contact</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.full_name}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Description">
        <input className={controlClass} value={description} onChange={(event) => setDescription(event.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-[var(--espacio-2)] md:col-span-2">
        <Button onClick={save}>Create follow-up</Button>
        <Button variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}
