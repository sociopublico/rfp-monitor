"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSession } from "@/components/session";
import { Empty, Notice, PageHeader, Pager, controlClass } from "@/components/ui";
import { RELATIONSHIP, labelOf } from "@/lib/options";
import { dueTextClass, dueTone, formatDate, likeTerm, memberLabel, relativeDue } from "@/lib/format";
import { lastInteractionDates } from "@/lib/last-interaction";
import { getSupabase } from "@/lib/supabase";

type Row = {
  id: string;
  full_name: string;
  email: string | null;
  country: string | null;
  relationship: string | null;
  contact_owner_user_id: string | null;
  institution_id: string | null;
  rms_institutions: { name: string } | { name: string }[] | null;
};

const PAGE = 25;
const ID_PAGE = 1000;

function institutionName(row: Row) {
  const value = row.rms_institutions;
  if (!value) return "No institution";
  return Array.isArray(value) ? value[0]?.name ?? "No institution" : value.name;
}

function ContactsPage() {
  const params = useSearchParams();
  const { access, members } = useSession();
  const [search, setSearch] = useState("");
  const [interactions, setInteractions] = useState(() => (params.get("interactions") === "none" ? "none" : ""));
  const [country, setCountry] = useState("");
  const [owner, setOwner] = useState("");
  const [relationship, setRelationship] = useState("");
  const [tag, setTag] = useState("");
  const [countries, setCountries] = useState<string[]>([]);
  const [tags, setTags] = useState<{ id: string; name: string }[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [nextDue, setNextDue] = useState<Record<string, string | null>>({});
  const [lastInteraction, setLastInteraction] = useState<Record<string, string | null>>({});
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getSupabase().from("rms_contacts").select("country").not("country", "is", null).then(({ data }) => {
      setCountries(Array.from(new Set((data ?? []).map((row) => row.country as string))).sort());
    });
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
      if (tag) {
        const links = await getSupabase().from("rms_taggings").select("contact_id").eq("tag_id", tag).not("contact_id", "is", null);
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
      const columns = "id,full_name,email,country,relationship,contact_owner_user_id,institution_id,rms_institutions(name)";
      const searchParts = term
        ? [`full_name.ilike.%${term}%`, `email.ilike.%${term}%`, ...(institutionIds.length ? [`institution_id.in.(${institutionIds.join(",")})`] : [])]
        : [];

      if (interactions === "none") {
        const ids: string[] = [];
        for (let from = 0; ; from += ID_PAGE) {
          let idQuery = getSupabase().from("rms_contacts").select("id").order("full_name");
          if (allowed) idQuery = idQuery.in("id", allowed);
          if (country) idQuery = idQuery.eq("country", country);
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
        try {
          dates = await lastInteractionDates(ids);
        } catch (reason) {
          if (!cancelled) setError(reason instanceof Error ? reason.message : "Could not load interactions.");
          return;
        }
        if (cancelled) return;
        const without = ids.filter((id) => dates[id] == null);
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
      if (country) query = query.eq("country", country);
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
    run();
    return () => {
      cancelled = true;
    };
  }, [search, country, owner, relationship, tag, interactions, page]);

  return (
    <div>
      <PageHeader title="Contacts" action={access === "write" ? { href: "/contactos/nueva/", label: "New" } : undefined} />
      {error ? <Notice>{error}</Notice> : null}
      <div className="mb-4 grid gap-2 md:grid-cols-3 xl:grid-cols-6">
        <input className={controlClass} placeholder="Name, email, or institution" value={search} onChange={(event) => { setPage(0); setSearch(event.target.value); }} />
        <select className={controlClass} value={country} onChange={(event) => { setPage(0); setCountry(event.target.value); }}>
          <option value="">Country</option>
          {countries.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select className={controlClass} value={tag} onChange={(event) => { setPage(0); setTag(event.target.value); }}>
          <option value="">Tag</option>
          {tags.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <select className={controlClass} value={relationship} onChange={(event) => { setPage(0); setRelationship(event.target.value); }}>
          <option value="">Relationship</option>
          {RELATIONSHIP.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <select className={controlClass} value={owner} onChange={(event) => { setPage(0); setOwner(event.target.value); }}>
          <option value="">Owner</option>
          {members.map((member) => <option key={member.id} value={member.id}>{member.email}</option>)}
        </select>
        <select className={controlClass} value={interactions} onChange={(event) => { setPage(0); setInteractions(event.target.value); }}>
          <option value="">Interactions</option>
          <option value="none">No interactions</option>
        </select>
      </div>
      {rows.length === 0 ? <Empty>No contacts match that filter.</Empty> : null}
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper">
        {rows.map((row) => (
          <li key={row.id}>
            <Link href={`/contactos/ficha/?id=${row.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-canvas">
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
                  <span className={`text-xs ${dueTextClass(dueTone(nextDue[row.id]))}`}>{relativeDue(nextDue[row.id])}</span>
                ) : null}
                {row.contact_owner_user_id ? (
                  <span className="text-xs text-muted">{memberLabel(members, row.contact_owner_user_id)}</span>
                ) : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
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
