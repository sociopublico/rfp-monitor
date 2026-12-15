"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/components/session";
import { RelationshipChip } from "@/components/status";
import { Chip, Empty, Notice } from "@/components/ui";
import { engagementOf, type Engagement } from "@/lib/engagement";
import { addDaysKey, dateKey, dueTextClass, dueTone, formatDate, memberLabel, relativeDue, todayKey } from "@/lib/format";
import { openFollowupContactIds } from "@/lib/followups";
import { COUNTED_PROPOSAL_STATUSES, OPEN_PROPOSAL_STATUSES } from "@/lib/options";
import { followupTarget, type FollowupLink } from "@/lib/records";
import { lastInteractionDates } from "@/lib/last-interaction";
import { getSupabase } from "@/lib/supabase";

type Followup = FollowupLink & {
  id: string;
  title: string;
  description: string | null;
  due_at: string | null;
  status: string;
  assigned_to: string | null;
};
type Contact = { id: string; full_name: string; last_interaction_at: string; engagement: Extract<Engagement, "cold" | "inactive"> };
type Proposal = {
  id: string;
  title: string;
  presentamos: string | null;
  owner_user_id: string | null;
};
const LINK_SELECT =
  "id,title,description,due_at,status,assigned_to,contact_id,institution_id,proposal_id,rms_contacts(full_name),rms_institutions(name),rms_proposals(title)";

function currentYearRange() {
  const year = todayKey().slice(0, 4);
  return { year, from: `${year}-01-01`, to: `${year}-12-31` };
}

function Stat({
  label,
  value,
  href,
  tone = "neutral",
}: {
  label: string;
  value: number;
  href: string;
  tone?: "cyan" | "green" | "danger" | "neutral";
}) {
  const card = {
    cyan: "border-cyan/30 bg-cyan/10 hover:border-cyan",
    green: "border-green/60 bg-green/20 hover:border-green",
    danger: "border-danger/30 bg-danger/10 hover:border-danger",
    neutral: "border-line bg-paper hover:border-navy",
  }[tone];
  const caption = {
    cyan: "text-cyan",
    green: "text-navy",
    danger: "text-danger",
    neutral: "text-muted",
  }[tone];
  return (
    <Link href={href} className={`block rounded-xl border px-4 py-4 ${card}`}>
      <span className="block text-3xl font-medium leading-none tracking-tight text-ink">{value}</span>
      <span className={`mt-2 block text-sm font-medium ${caption}`}>{label}</span>
    </Link>
  );
}

function Queue({
  title,
  rows,
  empty,
  href,
  alert,
}: {
  title: string;
  rows: Followup[];
  empty: string;
  href: string;
  alert?: boolean;
}) {
  const { members } = useSession();
  return (
    <section className={`rounded-xl border bg-paper p-4 ${alert && rows.length > 0 ? "border-danger" : "border-line"}`}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className={`text-sm font-medium ${alert && rows.length > 0 ? "text-danger" : "text-ink"}`}>
          {title}
          <span className="ml-2">{rows.length}</span>
        </h2>
        <Link href={href} className="text-xs text-cyan">
          View follow-ups
        </Link>
      </div>
      {rows.length === 0 ? <Empty compact>{empty}</Empty> : null}
      <ul>
        {rows.map((row) => {
          const target = followupTarget(row);
          const tone = dueTone(row.due_at);
          return (
            <li key={row.id}>
              <Link href={target?.href ?? href} className="block rounded-lg px-2 py-1.5 hover:bg-canvas">
                <span className="block text-sm text-ink">{row.title}</span>
                {row.description ? <span className="mt-0.5 block whitespace-pre-wrap text-xs text-muted">{row.description}</span> : null}
                <span className="mt-0.5 flex flex-wrap gap-x-2 text-xs">
                  <span className={dueTextClass(tone)}>{relativeDue(row.due_at)}</span>
                  {target ? <span className="text-cyan">{target.label}</span> : null}
                  {row.assigned_to ? <span className="text-muted">{memberLabel(members, row.assigned_to)}</span> : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default function DashboardPage() {
  const { members } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [overdue, setOverdue] = useState<Followup[]>([]);
  const [todayRows, setTodayRows] = useState<Followup[]>([]);
  const [upcoming, setUpcoming] = useState<Followup[]>([]);
  const [stale, setStale] = useState<Contact[]>([]);
  const [actions, setActions] = useState<Proposal[]>([]);
  const [openCount, setOpenCount] = useState(0);
  const [won, setWon] = useState(0);
  const [lost, setLost] = useState(0);
  const [total, setTotal] = useState(0);
  const [cancelled, setCancelled] = useState(0);
  const [withoutInteractions, setWithoutInteractions] = useState(0);

  useEffect(() => {
    const supabase = getSupabase();
    const today = todayKey();
    const weekKey = addDaysKey(today, 7);
    const year = currentYearRange();

    Promise.all([
      supabase
        .from("rms_followups")
        .select(LINK_SELECT)
        .in("status", ["pending", "in_progress"])
        .order("due_at")
        .limit(400),
      supabase.from("rms_contacts").select("id,full_name").order("full_name").range(0, 999),
      supabase
        .from("rms_proposals")
        .select("id,title,presentamos,owner_user_id")
        .gte("proposal_date", year.from)
        .lte("proposal_date", year.to)
        .or('presentamos.is.null,presentamos.eq."tal vez"')
        .order("proposal_date", { ascending: true }),
      supabase.from("rms_proposals").select("id", { count: "exact", head: true }).in("proposal_status", [...OPEN_PROPOSAL_STATUSES]).gte("proposal_date", year.from).lte("proposal_date", year.to),
      supabase.from("rms_proposals").select("id", { count: "exact", head: true }).eq("proposal_status", "won").gte("proposal_date", year.from).lte("proposal_date", year.to),
      supabase.from("rms_proposals").select("id", { count: "exact", head: true }).eq("proposal_status", "lost").gte("proposal_date", year.from).lte("proposal_date", year.to),
      supabase.from("rms_proposals").select("id", { count: "exact", head: true }).in("proposal_status", [...COUNTED_PROPOSAL_STATUSES]).gte("proposal_date", year.from).lte("proposal_date", year.to),
      supabase.from("rms_proposals").select("id", { count: "exact", head: true }).eq("proposal_status", "cancelled").gte("proposal_date", year.from).lte("proposal_date", year.to),
    ]).then(async ([followups, contacts, proposals, openProposals, wonCount, lostCount, totalCount, cancelledCount]) => {
      const failure = [followups, contacts, proposals, openProposals, wonCount, lostCount, totalCount, cancelledCount].find((item) => item.error);
      if (failure?.error) {
        setError(failure.error.message);
        return;
      }
      let people = (contacts.data ?? []) as { id: string; full_name: string }[];
      if (people.length === 1000) {
        for (let from = 1000; ; from += 1000) {
          const more = await supabase.from("rms_contacts").select("id,full_name").order("full_name").range(from, from + 999);
          if (more.error) {
            setError(more.error.message);
            return;
          }
          const chunk = (more.data ?? []) as { id: string; full_name: string }[];
          people = people.concat(chunk);
          if (chunk.length < 1000) break;
        }
      }
      let interactionDates: Record<string, string | null>;
      let scheduled: Set<string>;
      try {
        [interactionDates, scheduled] = await Promise.all([
          lastInteractionDates(people.map((person) => person.id)),
          openFollowupContactIds(),
        ]);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "Could not load interactions.");
        return;
      }
      const stalePeople = people
        .flatMap((person) => {
          const last = interactionDates[person.id] ?? null;
          const engagement = engagementOf(last);
          if ((engagement !== "cold" && engagement !== "inactive") || scheduled.has(person.id) || !last) return [];
          return [{ id: person.id, full_name: person.full_name, last_interaction_at: last, engagement }];
        })
        .sort((left, right) => {
          if (left.last_interaction_at === right.last_interaction_at) return left.full_name.localeCompare(right.full_name);
          return left.last_interaction_at < right.last_interaction_at ? -1 : 1;
        });
      const open = (followups.data ?? []) as Followup[];
      const dated = (row: Followup) => (row.due_at ? dateKey(row.due_at) : "");
      setOverdue(open.filter((row) => dated(row) && dated(row) < today));
      setTodayRows(open.filter((row) => dated(row) === today));
      setUpcoming(open.filter((row) => dated(row) > today && dated(row) <= weekKey));
      setStale(stalePeople);
      setWithoutInteractions(people.filter((person) => interactionDates[person.id] == null).length);
      setActions((proposals.data ?? []) as Proposal[]);
      setOpenCount(openProposals.count ?? 0);
      setWon(wonCount.count ?? 0);
      setLost(lostCount.count ?? 0);
      setTotal(totalCount.count ?? 0);
      setCancelled(cancelledCount.count ?? 0);
    });
  }, []);

  const year = currentYearRange();
  const yearQuery = `from=${year.from}&to=${year.to}`;

  return (
    <div>
      <header className="mb-8">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h1 className="text-2xl font-medium tracking-tight text-ink">{year.year} proposals</h1>
          <Link href={`/propuestas/?${yearQuery}`} className="text-xs text-cyan">
            View all
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="In process" value={openCount} href={`/propuestas/?status=open&${yearQuery}`} tone="cyan" />
          <Stat label="Won" value={won} href={`/propuestas/?status=won&${yearQuery}`} tone="green" />
          <Stat label="Lost" value={lost} href={`/propuestas/?status=lost&${yearQuery}`} tone="danger" />
          <Stat label="Total" value={total} href={`/propuestas/?status=counted&${yearQuery}`} />
        </div>
        <p className="mt-3 text-xs text-muted">
          <Link href={`/propuestas/?status=cancelled&${yearQuery}`} className="hover:text-ink">
            {cancelled} canceled
          </Link>
        </p>
      </header>
      {error ? <Notice>{error}</Notice> : null}
      <h2 className="text-lg font-medium text-ink">Today</h2>
      <p className="mb-4 mt-1 text-sm text-muted">Follow-ups due now, proposals still to submit, and cold relationships without a follow-up.</p>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Queue title="Overdue" rows={overdue} empty="Nothing overdue." href="/seguimiento/?vista=vencidas" alert />
          <Queue title="Due today" rows={todayRows} empty="Nothing due today." href="/seguimiento/?vista=hoy" />
          <Queue title="Next 7 days" rows={upcoming} empty="Nothing this week." href="/seguimiento/?vista=proximos" />
        </div>
        <div className="space-y-4">
          <Stat label="Contacts without interactions" value={withoutInteractions} href="/contactos/?interactions=none" />
          <section className="rounded-xl border border-line bg-paper p-4">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 className="text-sm font-medium text-ink">Proposals that need action {actions.length}</h2>
              <Link href={`/propuestas/?${yearQuery}`} className="text-xs text-cyan">
                View all
              </Link>
            </div>
            {actions.length === 0 ? <Empty compact>Nothing left to decide.</Empty> : null}
            <ul>
              {actions.slice(0, 8).map((row) => (
                <li key={row.id}>
                  <Link href={`/propuestas/ficha/?id=${row.id}`} className="block rounded-lg px-2 py-1.5 hover:bg-canvas">
                    <span className="block text-sm text-ink">{row.title}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-xs text-muted">Should we apply?</span>
                      <Chip tone="orange">{row.presentamos === "tal vez" ? "Maybe" : "Not set"}</Chip>
                      {row.owner_user_id ? <span className="text-xs text-muted">{memberLabel(members, row.owner_user_id)}</span> : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-xl border border-line bg-paper p-4">
            <h2 className="mb-3 text-sm font-medium text-ink">
              Cold relationships without follow-up
              <span className="ml-2">{stale.length}</span>
            </h2>
            {stale.length === 0 ? <Empty compact>No cold relationships without a follow-up.</Empty> : null}
            <ul>
              {stale.map((row) => (
                <li key={row.id}>
                  <Link href={`/contactos/ficha/?id=${row.id}`} className="block rounded-lg px-2 py-1.5 hover:bg-canvas">
                    <span className="block text-sm text-ink">{row.full_name}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-2">
                      <RelationshipChip status={row.engagement} />
                      <span className="text-xs text-muted">Last {formatDate(row.last_interaction_at)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
