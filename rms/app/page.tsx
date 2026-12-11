"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Chip, Empty, Notice } from "@/components/ui";
import { addDaysKey, dateKey, dueTextClass, dueTone, formatDate, relativeDue, todayKey } from "@/lib/format";
import { COUNTED_PROPOSAL_STATUSES, OPEN_PROPOSAL_STATUSES } from "@/lib/options";
import { followupTarget, type FollowupLink } from "@/lib/records";
import { getSupabase } from "@/lib/supabase";

type Followup = FollowupLink & { id: string; title: string; due_at: string | null; status: string };
type Contact = { id: string; full_name: string; last_contact_at: string | null };
type Proposal = {
  id: string;
  title: string;
  proposal_status: string;
  proposal_date: string | null;
  next_follow_up_at: string | null;
};

const LINK_SELECT =
  "id,title,due_at,status,contact_id,institution_id,proposal_id,rms_contacts(full_name),rms_institutions(name),rms_proposals(title)";

function currentYearRange() {
  const year = todayKey().slice(0, 4);
  return { year, from: `${year}-01-01`, to: `${year}-12-31` };
}

function reasonsFor(row: Proposal, oldKey: string) {
  const reasons: string[] = [];
  const old = row.proposal_status === "sent" && Boolean(row.proposal_date) && (row.proposal_date as string) <= oldKey;
  if (old) reasons.push("Over 15 days");
  else if (row.proposal_status === "sent") reasons.push("No reply");
  if (!row.next_follow_up_at && row.proposal_status !== "draft") reasons.push("No date");
  return reasons;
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
    <Link href={href} className={`rounded-xl border px-4 py-4 ${card}`}>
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
                <span className="mt-0.5 flex flex-wrap gap-x-2 text-xs">
                  <span className={dueTextClass(tone)}>{relativeDue(row.due_at)}</span>
                  {target ? <span className="text-cyan">{target.label}</span> : null}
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
  const [error, setError] = useState<string | null>(null);
  const [overdue, setOverdue] = useState<Followup[]>([]);
  const [todayRows, setTodayRows] = useState<Followup[]>([]);
  const [upcoming, setUpcoming] = useState<Followup[]>([]);
  const [stale, setStale] = useState<Contact[]>([]);
  const [actions, setActions] = useState<{ id: string; title: string; reasons: string[] }[]>([]);
  const [openCount, setOpenCount] = useState(0);
  const [won, setWon] = useState(0);
  const [lost, setLost] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    const supabase = getSupabase();
    const today = todayKey();
    const weekKey = addDaysKey(today, 7);
    const staleLimit = addDaysKey(today, -30);
    const oldKey = addDaysKey(today, -15);
    const year = currentYearRange();

    Promise.all([
      supabase
        .from("rms_followups")
        .select(LINK_SELECT)
        .in("status", ["pending", "in_progress"])
        .order("due_at")
        .limit(400),
      supabase
        .from("rms_contacts")
        .select("id,full_name,last_contact_at")
        .or(`last_contact_at.is.null,last_contact_at.lt.${staleLimit}`)
        .order("last_contact_at", { nullsFirst: true })
        .limit(8),
      supabase
        .from("rms_proposals")
        .select("id,title,proposal_status,proposal_date,next_follow_up_at")
        .in("proposal_status", [...OPEN_PROPOSAL_STATUSES])
        .order("proposal_date", { ascending: true })
        .limit(80),
      supabase.from("rms_proposals").select("id", { count: "exact", head: true }).in("proposal_status", [...OPEN_PROPOSAL_STATUSES]).gte("proposal_date", year.from).lte("proposal_date", year.to),
      supabase.from("rms_proposals").select("id", { count: "exact", head: true }).eq("proposal_status", "won").gte("proposal_date", year.from).lte("proposal_date", year.to),
      supabase.from("rms_proposals").select("id", { count: "exact", head: true }).eq("proposal_status", "lost").gte("proposal_date", year.from).lte("proposal_date", year.to),
      supabase.from("rms_proposals").select("id", { count: "exact", head: true }).in("proposal_status", [...COUNTED_PROPOSAL_STATUSES]).gte("proposal_date", year.from).lte("proposal_date", year.to),
    ]).then(([followups, staleContacts, proposals, openProposals, wonCount, lostCount, totalCount]) => {
      const failure = [followups, staleContacts, proposals, openProposals, wonCount, lostCount, totalCount].find((item) => item.error);
      if (failure?.error) {
        setError(failure.error.message);
        return;
      }
      const open = (followups.data ?? []) as Followup[];
      const dated = (row: Followup) => (row.due_at ? dateKey(row.due_at) : "");
      setOverdue(open.filter((row) => dated(row) && dated(row) < today));
      setTodayRows(open.filter((row) => dated(row) === today));
      setUpcoming(open.filter((row) => dated(row) > today && dated(row) <= weekKey));
      setStale((staleContacts.data ?? []) as Contact[]);
      const rank = (reasons: string[]) => (reasons.includes("Over 15 days") ? 0 : reasons.includes("No reply") ? 1 : 2);
      const needing = ((proposals.data ?? []) as Proposal[])
        .map((row) => ({ id: row.id, title: row.title, reasons: reasonsFor(row, oldKey) }))
        .filter((row) => row.reasons.length > 0)
        .sort((a, b) => rank(a.reasons) - rank(b.reasons));
      setActions(needing);
      setOpenCount(openProposals.count ?? 0);
      setWon(wonCount.count ?? 0);
      setLost(lostCount.count ?? 0);
      setTotal(totalCount.count ?? 0);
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
      </header>
      {error ? <Notice>{error}</Notice> : null}
      <h2 className="text-lg font-medium text-ink">Today</h2>
      <p className="mb-4 mt-1 text-sm text-muted">Follow-ups due now, stalled proposals, and cold relationships.</p>
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Queue title="Overdue" rows={overdue} empty="Nothing overdue." href="/seguimiento/?vista=vencidas" alert />
          <Queue title="Due today" rows={todayRows} empty="Nothing due today." href="/seguimiento/?vista=hoy" />
          <Queue title="Next 7 days" rows={upcoming} empty="Nothing this week." href="/seguimiento/?vista=proximos" />
        </div>
        <div className="space-y-4">
          <section className="rounded-xl border border-line bg-paper p-4">
            <div className="mb-3 flex items-baseline justify-between gap-3">
              <h2 className="text-sm font-medium text-ink">Proposals that need action {actions.length}</h2>
              <Link href="/propuestas/" className="text-xs text-cyan">
                View all
              </Link>
            </div>
            {actions.length === 0 ? <Empty compact>No stalled proposals.</Empty> : null}
            <ul>
              {actions.slice(0, 8).map((row) => (
                <li key={row.id}>
                  <Link href={`/propuestas/ficha/?id=${row.id}`} className="block rounded-lg px-2 py-1.5 hover:bg-canvas">
                    <span className="block text-sm text-ink">{row.title}</span>
                    <span className="mt-1 flex flex-wrap gap-1">
                      {row.reasons.map((reason) => (
                        <Chip key={reason} tone={reason === "Over 15 days" ? "danger" : "orange"}>
                          {reason}
                        </Chip>
                      ))}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-xl border border-line bg-paper p-4">
            <h2 className="mb-3 text-sm font-medium text-ink">Cold relationships</h2>
            {stale.length === 0 ? <Empty compact>No one without a recent contact.</Empty> : null}
            <ul>
              {stale.map((row) => (
                <li key={row.id}>
                  <Link href={`/contactos/ficha/?id=${row.id}`} className="block rounded-lg px-2 py-1.5 hover:bg-canvas">
                    <span className="block text-sm text-ink">{row.full_name}</span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {row.last_contact_at ? `Last ${formatDate(row.last_contact_at)}` : "No contact"}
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
