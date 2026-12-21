"use client";

import { useEffect, useState } from "react";
import { CalendarLink } from "@/components/CalendarLink";
import { Button, Field, Notice, controlClass } from "@/components/ui";
import { ContactChecks, UserSelect } from "@/components/pickers";
import { useSession } from "@/components/session";
import { contactForLinkedFollowup, createLinkedFollowup } from "@/lib/followups";
import { INTERACTION_TYPES, PRIORITIES } from "@/lib/options";
import { todayKey } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";

type Contact = { id: string; full_name: string; email: string | null };

export function InteractionForm({
  contactId,
  onSaved,
  onLogged,
  onCancel,
}: {
  contactId?: string | null;
  onSaved?: (keepOpen?: boolean) => void;
  onLogged?: () => void;
  onCancel?: () => void;
}) {
  const { user } = useSession();
  const [type, setType] = useState("email_sent");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(todayKey());
  const [description, setDescription] = useState("");
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selected, setSelected] = useState<string[]>(contactId ? [contactId] : []);
  const [nextTitle, setNextTitle] = useState("");
  const [nextDue, setNextDue] = useState("");
  const [nextPriority, setNextPriority] = useState("medium");
  const [nextDescription, setNextDescription] = useState("");
  const [nextOwner, setNextOwner] = useState(user?.id ?? "");
  const [nextContact, setNextContact] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [calendar, setCalendar] = useState<{ title: string; due: string; description: string } | null>(null);

  useEffect(() => {
    getSupabase()
      .from("rms_contacts")
      .select("id,full_name,email")
      .order("full_name")
      .then(({ data }) => setContacts((data ?? []) as Contact[]));
  }, []);

  async function save() {
    setError(null);
    setOk(false);
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    const stepTitle = nextTitle.trim();
    if (stepTitle && !contactId) {
      if (selected.length === 0) {
        setError("Select a contact before adding a follow-up.");
        return;
      }
      if (selected.length > 1 && !selected.includes(nextContact)) {
        setError("Choose who to follow up with.");
        return;
      }
    }
    const created = await getSupabase()
      .from("rms_interactions")
      .insert({
        interaction_type: type,
        title: title.trim(),
        description: description.trim() || null,
        interaction_date: date,
      })
      .select("id")
      .single();
    if (created.error || !created.data) {
      setError(created.error?.message ?? "Could not save.");
      return;
    }
    if (selected.length > 0) {
      const links = await getSupabase().from("rms_interaction_contacts").insert(
        selected.map((id) => ({ interaction_id: created.data.id, contact_id: id })),
      );
      if (links.error) {
        setError(links.error.message);
        return;
      }
    }
    if (stepTitle) {
      const followContactId = contactForLinkedFollowup(selected, nextContact, contactId);
      const follow = await createLinkedFollowup({
        interactionId: created.data.id,
        title: stepTitle,
        description: nextDescription,
        priority: nextPriority,
        due: nextDue,
        assignedTo: nextOwner,
        contactId: followContactId,
      });
      if (follow.error) {
        setTitle("");
        setDescription("");
        setOk(false);
        setError(`The interaction was logged. The follow-up was not saved. ${follow.error.message}`);
        onSaved?.();
        return;
      }
    }
    const loggedCalendar = stepTitle && nextDue ? { title: stepTitle, due: nextDue, description: nextDescription.trim() } : null;
    setTitle("");
    setDescription("");
    setNextTitle("");
    setNextDue("");
    setNextPriority("medium");
    setNextDescription("");
    setNextContact("");
    setCalendar(loggedCalendar);
    setOk(true);
    onSaved?.(Boolean(loggedCalendar));
    if (!loggedCalendar) onLogged?.();
  }

  return (
    <div className="grid gap-[var(--espacio-3)] border border-borde bg-superficie p-[var(--espacio-5)] md:grid-cols-2">
      {error ? (
        <div className="md:col-span-2">
          <Notice>{error}</Notice>
        </div>
      ) : null}
      {ok ? (
        <div className="md:col-span-2">
          <Notice tone="ok">
            Interaction logged.
            {calendar ? (
              <>
                {" "}
                <CalendarLink title={calendar.title} date={calendar.due} details={calendar.description} />
              </>
            ) : null}
          </Notice>
          {calendar && onLogged ? (
            <div className="mt-[var(--espacio-2)]">
              <Button variant="ghost" onClick={onLogged}>Continue</Button>
            </div>
          ) : null}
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
      <Field label="Title">
        <input className={controlClass} value={title} onChange={(event) => setTitle(event.target.value)} />
      </Field>
      <div className="md:col-span-2">
        <Field label="Description">
          <textarea className={controlClass} rows={2} value={description} onChange={(event) => setDescription(event.target.value)} />
        </Field>
      </div>
      <div className="md:col-span-2">
        <p className="tipo-ui mb-[var(--espacio-1)] text-texto">Contacts</p>
        <ContactChecks compact contacts={contacts} selected={selected} onChange={setSelected} />
      </div>
      <div className="grid gap-[var(--espacio-3)] border-t border-borde pt-[var(--espacio-3)] md:col-span-2 md:grid-cols-2">
        <div className="md:col-span-2">
          <p className="tipo-ui-fuerte text-texto">Next follow-up</p>
          <p className="tipo-ui text-texto-secundario">Optional. Leave the title empty to log the interaction only.</p>
        </div>
        <Field label="Title">
          <input className={controlClass} value={nextTitle} onChange={(event) => setNextTitle(event.target.value)} />
        </Field>
        <Field label="Due date">
          <input className={controlClass} type="date" value={nextDue} onChange={(event) => setNextDue(event.target.value)} />
        </Field>
        <Field label="Priority">
          <select className={controlClass} value={nextPriority} onChange={(event) => setNextPriority(event.target.value)}>
            {PRIORITIES.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <UserSelect label="Owner" value={nextOwner} onChange={setNextOwner} />
        <div className="md:col-span-2">
          <Field label="Description">
            <textarea className={controlClass} rows={2} value={nextDescription} onChange={(event) => setNextDescription(event.target.value)} />
          </Field>
        </div>
        {!contactId && selected.length > 1 ? (
          <Field label="Follow up with">
            <select className={controlClass} value={selected.includes(nextContact) ? nextContact : ""} onChange={(event) => setNextContact(event.target.value)}>
              <option value="">Select a person</option>
              {selected.map((id) => {
                const person = contacts.find((contact) => contact.id === id);
                return (
                  <option key={id} value={id}>
                    {person?.full_name ?? "Contact"}
                  </option>
                );
              })}
            </select>
          </Field>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-[var(--espacio-2)]">
        <Button onClick={save}>Log</Button>
        {onCancel ? <Button variant="secondary" onClick={onCancel}>Cancel</Button> : null}
      </div>
    </div>
  );
}
