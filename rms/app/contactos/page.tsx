"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/components/session";
import { RelationshipChip } from "@/components/status";
import { Empty, Notice, PageHeader, Pager, controlClass } from "@/components/ui";
import { RELATIONSHIP, RELATIONSHIP_STATUS, labelOf } from "@/lib/options";
import { dueTextClass, dueTone, formatDate, likeTerm, memberLabel, relativeDue } from "@/lib/format";
import { lastInteractionDates } from "@/lib/last-interaction";
import { getSupabase } from "@/lib/supabase";

type Row = {
  id: string;
  full_name: string;
  email: string | null;
  country: string | null;
  relationship: string | null;
  relationship_status: string | null;
  contact_owner_user_id: string | null;
  institution_id: string | null;
  rms_institutions: { name: string } | { name: string }[] | null;
};

const PAGE = 25;

function institutionName(row: Row) {
  const value = row.rms_institutions;
  if (!value) return "No institution";
  return Array.isArray(value) ? value[0]?.name ?? "No institution" : value.name;
}

export default function ContactsPage() {
  const { access, members } = useSession();
  const [search, setSearch] = useState("");
  const [country, setCountry] = useState("");
  const [owner, setOwner] = useState("");
  const [relationship, setRelationship] = useState("");
  const [relation, setRelation] = useState("");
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
    async function run() {
      const term = likeTerm(search);
      let allowed: string[] | null = null;
      if (tag) {
        const links = await getSupabase().from("rms_taggings").select("contact_id").eq("tag_id", tag).not("contact_id", "is", null);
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
        institutionIds = (found.data ?? []).map((row) => row.id as string);
      }
      let query = getSupabase()
        .from("rms_contacts")
        .select("id,full_name,email,country,relationship,relationship_status,contact_owner_user_id,institution_id,rms_institutions(name)", { count: "exact" })
        .order("full_name");
      if (allowed) query = query.in("id", allowed);
      if (country) query = query.eq("country", country);
      if (owner) query = query.eq("contact_owner_user_id", owner);
      if (relationship) query = query.eq("relationship", relationship);
      if (relation) query = query.eq("relationship_status", relation);
      if (term) {
        const parts = [`full_name.ilike.%${term}%`, `email.ilike.%${term}%`];
        if (institutionIds.length) parts.push(`institution_id.in.(${institutionIds.join(",")})`);
        query = query.or(parts.join(","));
      }
      const result = await query.range(page * PAGE, page * PAGE + PAGE - 1);
      if (cancelled) return;
      if (result.error) {
        setError(result.error.message);
        return;
      }
      const loaded = (result.data ?? []) as Row[];
      setRows(loaded);
      setCount(result.count ?? 0);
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
        const follow = await getSupabase()
          .from("rms_followups")
          .select("contact_id,due_at")
          .in("contact_id", ids)
          .in("status", ["pending", "in_progress"])
          .order("due_at", { ascending: true });
        const map: Record<string, string | null> = {};
        for (const item of follow.data ?? []) {
          const contactId = item.contact_id as string;
          if (map[contactId] === undefined) map[contactId] = (item.due_at as string | null) ?? null;
        }
        if (!cancelled) setNextDue(map);
      }
    }
    run();
    return () => {
      cancelled = true;
    };
  }, [search, country, owner, relationship, relation, tag, page]);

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
        <select className={controlClass} value={relation} onChange={(event) => { setPage(0); setRelation(event.target.value); }}>
          <option value="">Status</option>
          {RELATIONSHIP_STATUS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <select className={controlClass} value={owner} onChange={(event) => { setPage(0); setOwner(event.target.value); }}>
          <option value="">Owner</option>
          {members.map((member) => <option key={member.id} value={member.id}>{member.email}</option>)}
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
                {row.relationship_status ? <RelationshipChip status={row.relationship_status} /> : null}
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
