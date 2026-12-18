"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSession } from "@/components/session";
import { FilterBar, RecordList } from "@/components/page";
import { Field, Notice, PageHeader, Pager, controlClass } from "@/components/ui";
import { CountrySelect } from "@/components/pickers";
import { countryStoredValues } from "@/lib/countries";
import { LANGUAGE, RELATIONSHIP, labelOf } from "@/lib/options";
import { DueChip } from "@/components/status";
import { dueTone, formatDate, likeTerm, memberLabel, memberName, relativeDue } from "@/lib/format";
import { lastInteractionDates } from "@/lib/last-interaction";
import { followupContactIds } from "@/lib/followups";
import { getSupabase } from "@/lib/supabase";

type Row = {
  id: string;
  full_name: string;
  email: string | null;
  relationship: string | null;
  contact_owner_user_id: string | null;
  institution_id: string | null;
  rms_institutions: { name: string } | { name: string }[] | null;
};

const PAGE = 25;
const ID_PAGE = 1000;

function TagFilter({
  tags,
  selected,
  onChange,
}: {
  tags: { id: string; name: string }[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const label = selected.length === 0
    ? "Tag"
    : selected.length === 1
      ? tags.find((tag) => tag.id === selected[0])?.name ?? "1 tag"
      : `${selected.length} tags`;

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

  function toggle(id: string) {
    onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  }

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        aria-expanded={open}
        aria-label="Tags"
        className={`${controlClass} truncate text-left`}
        onClick={() => setOpen((current) => !current)}
      >
        {label}
      </button>
      {open ? (
        <div className="absolute z-20 mt-1 max-h-52 w-full overflow-auto rounded-lg border border-line bg-paper py-1 shadow-sm">
          <button
            type="button"
            className="block w-full px-3 py-1.5 text-left text-sm text-cyan hover:bg-canvas disabled:text-muted"
            disabled={selected.length === 0}
            onClick={() => onChange([])}
          >
            Clear all
          </button>
          {tags.length === 0 ? <p className="px-3 py-2 text-sm text-muted">No tags.</p> : null}
          {tags.map((tag) => (
            <label key={tag.id} className="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm text-ink hover:bg-canvas">
              <input type="checkbox" checked={selected.includes(tag.id)} onChange={() => toggle(tag.id)} />
              <span className="min-w-0 truncate">{tag.name}</span>
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function institutionName(row: Row) {
  const value = row.rms_institutions;
  if (!value) return "No institution";
  return Array.isArray(value) ? value[0]?.name ?? "No institution" : value.name;
}

function ContactsPage() {
  const params = useSearchParams();
  const { access, members } = useSession();
  const [search, setSearch] = useState("");
  const [interactions, setInteractions] = useState(() => {
    const value = params.get("interactions");
    return value === "none" || value === "quiet" ? value : "";
  });
  const [country, setCountry] = useState("");
  const [owner, setOwner] = useState("");
  const [relationship, setRelationship] = useState("");
  const [language, setLanguage] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tags, setTags] = useState<{ id: string; name: string }[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [nextDue, setNextDue] = useState<Record<string, string | null>>({});
  const [lastInteraction, setLastInteraction] = useState<Record<string, string | null>>({});
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    getSupabase().from("rms_tags").select("id,name").order("name").then(({ data }) => {
      setTags((data ?? []) as { id: string; name: string }[]);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function followupsFor(ids: string[]) {
      if (ids.length === 0) {
        if (!cancelled) setNextDue({});
        return;
      }
      const follow = await getSupabase()
        .from("rms_followups")
        .select("contact_id,due_at")
        .in("contact_id", ids)
        .in("status", ["pending", "in_progress"])
        .order("due_at", { ascending: true });
      if (cancelled) return;
      const map: Record<string, string | null> = {};
      for (const item of follow.data ?? []) {
        const contactId = item.contact_id as string;
        if (map[contactId] === undefined) map[contactId] = (item.due_at as string | null) ?? null;
      }
      setNextDue(map);
    }

    async function run() {
      const term = likeTerm(search);
      let allowed: string[] | null = null;
      if (selectedTags.length > 0) {
        const links = await getSupabase().from("rms_taggings").select("contact_id").in("tag_id", selectedTags).not("contact_id", "is", null);
        if (cancelled) return;
        if (links.error) {
          setError(links.error.message);
          return;
        }
        allowed = (links.data ?? []).map((row) => row.contact_id as string);
        if (allowed.length === 0) {
          setRows([]);
          setNextDue({});
          setLastInteraction({});
          setCount(0);
          return;
        }
      }
      let institutionIds: string[] = [];
      if (term) {
        const found = await getSupabase().from("rms_institutions").select("id").or(`name.ilike.%${term}%,alias.ilike.%${term}%`);
        if (cancelled) return;
        institutionIds = (found.data ?? []).map((row) => row.id as string);
      }
      const columns = "id,full_name,email,relationship,contact_owner_user_id,institution_id,rms_institutions(name)";
      const searchParts = term
        ? [`full_name.ilike.%${term}%`, `email.ilike.%${term}%`, ...(institutionIds.length ? [`institution_id.in.(${institutionIds.join(",")})`] : [])]
        : [];

      if (interactions === "none" || interactions === "quiet") {
        const ids: string[] = [];
        for (let from = 0; ; from += ID_PAGE) {
          let idQuery = getSupabase().from("rms_contacts").select("id").order("full_name");
          if (allowed) idQuery = idQuery.in("id", allowed);
          if (country) idQuery = idQuery.in("country", countryStoredValues(country));
          if (language) idQuery = idQuery.eq("idioma", language);
          if (owner) idQuery = idQuery.eq("contact_owner_user_id", owner);
          if (relationship) idQuery = idQuery.eq("relationship", relationship);
          if (searchParts.length) idQuery = idQuery.or(searchParts.join(","));
          const listed = await idQuery.range(from, from + ID_PAGE - 1);
          if (cancelled) return;
          if (listed.error) {
            setError(listed.error.message);
            return;
          }
          const chunk = (listed.data ?? []).map((row) => row.id as string);
          ids.push(...chunk);
          if (chunk.length < ID_PAGE) break;
        }
        let dates: Record<string, string | null>;
        let withFollowup = new Set<string>();
        try {
          [dates, withFollowup] = await Promise.all([
            lastInteractionDates(ids),
            interactions === "quiet" ? followupContactIds() : Promise.resolve(new Set<string>()),
          ]);
        } catch (reason) {
          if (!cancelled) setError(reason instanceof Error ? reason.message : "Could not load interactions.");
          return;
        }
        if (cancelled) return;
        const without = ids.filter((id) => dates[id] == null && !withFollowup.has(id));
        const pageIds = without.slice(page * PAGE, page * PAGE + PAGE);
        setCount(without.length);
        if (pageIds.length === 0) {
          setRows([]);
          setNextDue({});
          setLastInteraction({});
          setError(null);
          return;
        }
        const result = await getSupabase().from("rms_contacts").select(columns).in("id", pageIds);
        if (cancelled) return;
        if (result.error) {
          setError(result.error.message);
          return;
        }
        const order = new Map(pageIds.map((id, index) => [id, index]));
        setRows(((result.data ?? []) as Row[]).sort((left, right) => (order.get(left.id) ?? 0) - (order.get(right.id) ?? 0)));
        setLastInteraction(Object.fromEntries(pageIds.map((id) => [id, null])));
        setError(null);
        await followupsFor(pageIds);
        return;
      }

      let query = getSupabase().from("rms_contacts").select(columns, { count: "exact" }).order("full_name");
      if (allowed) query = query.in("id", allowed);
      if (country) query = query.in("country", countryStoredValues(country));
      if (language) query = query.eq("idioma", language);
      if (owner) query = query.eq("contact_owner_user_id", owner);
      if (relationship) query = query.eq("relationship", relationship);
      if (searchParts.length) query = query.or(searchParts.join(","));
      const result = await query.range(page * PAGE, page * PAGE + PAGE - 1);
      if (cancelled) return;
      if (result.error) {
        setError(result.error.message);
        return;
      }
      const loaded = (result.data ?? []) as Row[];
      setRows(loaded);
      setCount(result.count ?? 0);
      setError(null);
      const ids = loaded.map((row) => row.id);
      if (ids.length === 0) {
        setNextDue({});
        setLastInteraction({});
      } else {
        try {
          const interactionDates = await lastInteractionDates(ids);
          if (!cancelled) setLastInteraction(interactionDates);
        } catch (reason) {
          if (!cancelled) setError(reason instanceof Error ? reason.message : "Could not load interactions.");
        }
        await followupsFor(ids);
      }
    }
    void run().finally(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [search, country, owner, relationship, language, selectedTags, interactions, page]);

  return (
    <div>
      <PageHeader title="Contacts" action={access === "write" ? { href: "/contactos/nueva/", label: "New" } : undefined} />
      <FilterBar>
        <Field label="Search">
          <input className={controlClass} value={search} onChange={(event) => { setPage(0); setSearch(event.target.value); }} />
        </Field>
        <Field label="Country">
          <CountrySelect value={country} onChange={(code) => { setPage(0); setCountry(code); }} />
        </Field>
        <Field label="Language">
          <select className={controlClass} value={language} onChange={(event) => { setPage(0); setLanguage(event.target.value); }}>
            <option value="">Any</option>
            {LANGUAGE.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </Field>
        <Field label="Tags">
          <TagFilter tags={tags} selected={selectedTags} onChange={(ids) => { setPage(0); setSelectedTags(ids); }} />
        </Field>
        <Field label="Relationship">
          <select className={controlClass} value={relationship} onChange={(event) => { setPage(0); setRelationship(event.target.value); }}>
            <option value="">Any</option>
            {RELATIONSHIP.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </Field>
        <Field label="Owner">
          <select className={controlClass} value={owner} onChange={(event) => { setPage(0); setOwner(event.target.value); }}>
            <option value="">Any</option>
            {members.map((member) => <option key={member.id} value={member.id}>{memberName(member)}</option>)}
          </select>
        </Field>
        <Field label="Interactions">
          <select className={controlClass} value={interactions} onChange={(event) => { setPage(0); setInteractions(event.target.value); }}>
            <option value="">Any</option>
            <option value="none">No interactions</option>
            <option value="quiet">No interactions or follow-ups</option>
          </select>
        </Field>
      </FilterBar>
      {error ? <Notice>{error}</Notice> : null}
      <RecordList loaded={ready} error={null} empty={!error && rows.length === 0 ? "No contacts match that filter." : undefined}>
        {rows.map((row) => (
          <li key={row.id}>
            <Link href={`/contactos/ficha/?id=${row.id}`} className="tipo-ui flex flex-wrap items-center justify-between gap-2 px-[var(--espacio-4)] py-[var(--espacio-3)] text-texto hover:bg-fondo-alt">
              <span>
                <span className="block text-sm font-medium text-ink">{row.full_name}</span>
                <span className="text-xs text-muted">
                  {institutionName(row)}
                  {lastInteraction[row.id] ? ` · Last ${formatDate(lastInteraction[row.id])}` : " · No contact"}
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-2">
                {row.relationship ? <span className="text-xs text-muted">{labelOf(RELATIONSHIP, row.relationship)}</span> : null}
                {nextDue[row.id] !== undefined ? (
                  <DueChip tone={dueTone(nextDue[row.id])}>{relativeDue(nextDue[row.id])}</DueChip>
                ) : null}
                {row.contact_owner_user_id ? (
                  <span className="text-xs text-muted">{memberLabel(members, row.contact_owner_user_id)}</span>
                ) : null}
              </span>
            </Link>
          </li>
        ))}
      </RecordList>
      <Pager page={page} count={count} pageSize={PAGE} onPage={setPage} />
    </div>
  );
}

export default function ContactsRoute() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <ContactsPage />
    </Suspense>
  );
}
