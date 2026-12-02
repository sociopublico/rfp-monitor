"use client";

import { useMemo, useState } from "react";
import { useSession } from "@/components/session";
import { controlClass } from "@/components/ui";

export function UserSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { members } = useSession();
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-muted">{label}</span>
      <select className={controlClass} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Sin asignar</option>
        {members.map((member) => (
          <option key={member.id} value={member.id}>
            {member.email ?? member.id}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ContactChecks({
  contacts,
  selected,
  onChange,
}: {
  contacts: { id: string; full_name: string; email: string | null }[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const visible = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("es");
    if (!term) return contacts.slice(0, 40);
    return contacts
      .filter((contact) => `${contact.full_name} ${contact.email ?? ""}`.toLocaleLowerCase("es").includes(term))
      .slice(0, 40);
  }, [contacts, query]);

  function toggle(id: string) {
    onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  }

  return (
    <div>
      <input
        className={controlClass}
        placeholder="Buscar contacto"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="mt-2 max-h-40 space-y-1 overflow-auto rounded-lg border border-line bg-paper p-2">
        {visible.length === 0 ? <p className="text-sm text-muted">No hay contactos.</p> : null}
        {visible.map((contact) => (
          <label key={contact.id} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={selected.includes(contact.id)} onChange={() => toggle(contact.id)} />
            <span>
              {contact.full_name}
              {contact.email ? <span className="text-muted"> · {contact.email}</span> : null}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}
