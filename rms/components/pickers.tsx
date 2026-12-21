"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "@/components/session";
import { memberName } from "@/lib/format";
import { countryLabel, resolveCountry, searchCountries } from "@/lib/countries";
import { Field, controlClass } from "@/components/ui";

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
    <Field label={label}>
      <select className={controlClass} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Unassigned</option>
        {members.map((member) => (
          <option key={member.id} value={member.id}>
            {memberName(member)}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function ContactChecks({
  contacts,
  selected,
  onChange,
  compact = false,
}: {
  contacts: { id: string; full_name: string; email: string | null }[];
  selected: string[];
  onChange: (ids: string[]) => void;
  compact?: boolean;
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
        aria-label="Search contacts"
        placeholder="Search contacts"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className={`mt-[var(--espacio-2)] flex flex-col gap-[var(--espacio-1)] overflow-auto border border-borde bg-superficie p-[var(--espacio-2)] ${compact ? "max-h-20" : "max-h-40"}`}>
        {visible.length === 0 ? <p className="tipo-ui text-texto-secundario">No contacts.</p> : null}
        {visible.map((contact) => (
          <label key={contact.id} className="tipo-ui flex items-center gap-[var(--espacio-2)] text-texto">
            <input className="ui-check" type="checkbox" checked={selected.includes(contact.id)} onChange={() => toggle(contact.id)} />
            <span>
              {contact.full_name}
              {contact.email ? <span className="text-texto-secundario"> · {contact.email}</span> : null}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

export function ServiceChecks({
  services,
  selected,
  onChange,
}: {
  services: { id: string; name: string }[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const visible = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("es");
    const matched = term ? services.filter((service) => service.name.toLocaleLowerCase("es").includes(term)) : services;
    const shown = matched.slice(0, 40);
    const chosen = services.filter((service) => selected.includes(service.id) && !shown.some((item) => item.id === service.id));
    return [...shown, ...chosen];
  }, [query, selected, services]);

  function toggle(id: string) {
    onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  }

  return (
    <div>
      <input className={controlClass} placeholder="Search services" value={query} onChange={(event) => setQuery(event.target.value)} />
      <div className="mt-[var(--espacio-2)] flex max-h-40 flex-col gap-[var(--espacio-1)] overflow-auto border border-borde bg-superficie p-[var(--espacio-2)]">
        {visible.length === 0 ? <p className="tipo-ui text-texto-secundario">No services.</p> : null}
        {visible.map((service) => (
          <label key={service.id} className="tipo-ui flex items-center gap-[var(--espacio-2)] text-texto">
            <input className="ui-check" type="checkbox" checked={selected.includes(service.id)} onChange={() => toggle(service.id)} />
            <span>{service.name}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

export function CountrySelect({
  value,
  onChange,
  placeholder = "Country",
}: {
  value: string;
  onChange: (code: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const matches = useMemo(() => searchCountries(open ? query : ""), [open, query]);

  useEffect(() => {
    if (!open) return;
    rootRef.current?.querySelector("[data-active='true']")?.scrollIntoView({ block: "nearest" });
  }, [open, active, query]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function choose(code: string) {
    onChange(code);
    setQuery(countryLabel(code));
    setOpen(false);
  }

  function openList(label: string) {
    setQuery(label);
    setOpen(true);
    const index = searchCountries(label).findIndex((country) => country.code === resolveCountry(value));
    setActive(index >= 0 ? index : 0);
  }

  return (
    <div className="relative" ref={rootRef}>
      <input
        className={controlClass}
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        aria-label={placeholder}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        value={open ? query : countryLabel(value)}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
          if (!event.target.value.trim()) onChange("");
        }}
        onFocus={(event) => {
          const input = event.currentTarget;
          openList(countryLabel(value));
          requestAnimationFrame(() => input.select());
        }}
        onBlur={() => {
          const resolved = resolveCountry(query);
          if (!query.trim()) onChange("");
          else if (resolved) onChange(resolved);
          setOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setOpen(true);
            setActive((index) => Math.min(index + 1, Math.max(matches.length - 1, 0)));
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            setActive((index) => Math.max(index - 1, 0));
          } else if (event.key === "Enter" && open) {
            event.preventDefault();
            const pick = matches[active];
            if (pick) choose(pick.code);
          } else if (event.key === "Escape") {
            setQuery(countryLabel(value));
            setOpen(false);
          }
        }}
      />
      {open ? (
        <div role="listbox" className="absolute z-20 mt-[var(--espacio-1)] max-h-52 w-full min-w-56 overflow-auto border border-borde bg-superficie py-[var(--espacio-1)]">
          {matches.length === 0 ? <p className="tipo-ui px-[var(--espacio-3)] py-[var(--espacio-2)] text-texto-secundario">No countries.</p> : null}
          {matches.map((country, index) => (
            <button
              key={country.code}
              type="button"
              role="option"
              aria-selected={country.code === resolveCountry(value)}
              data-active={index === active ? "true" : undefined}
              className={`tipo-ui block w-full px-[var(--espacio-3)] py-[var(--espacio-2)] text-left text-texto hover:bg-fondo-alt ${index === active ? "bg-fondo-alt" : ""}`}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(country.code)}
            >
              {country.en}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
