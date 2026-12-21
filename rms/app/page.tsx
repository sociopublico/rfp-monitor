"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useSession } from "@/components/session";
import { Section } from "@/components/page";
import { RelationshipChip } from "@/components/status";
import { DueChip } from "@/components/status";
import { Chip, Empty, Notice, TextLink } from "@/components/ui";
import { engagementOf, type Engagement } from "@/lib/engagement";
import { addDaysKey, dateKey, deadlinePhrase, deadlineWindow, dueTone, formatDate, memberLabel, relativeDue, todayKey } from "@/lib/format";
import { followupContactIds, openFollowupContactIds } from "@/lib/followups";
import { OPEN_PROPOSAL_STATUSES } from "@/lib/options";
import { followupTarget, one, type FollowupLink } from "@/lib/records";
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
type DeadlineProposal = {
  id: string;
  title: string;
  submission_deadline: string | null;
  questions_deadline: string | null;
  owner_user_id: string | null;
  rms_institutions: { name: string } | { name: string }[] | null;
};
type DeadlineAlert = {
  key: string;
  proposalId: string;
  title: string;
  institution: string | null;
  owner_user_id: string | null;
  kind: "submission" | "questions";
  date: string;
};

function deadlineAlerts(rows: DeadlineProposal[], today: string) {
  const { from, to } = deadlineWindow(today);
  const alerts: DeadlineAlert[] = [];
  for (const row of rows) {
    const institution = one(row.rms_institutions)?.name ?? null;
    const dates = [
      ["submission", row.submission_deadline],
      ["questions", row.questions_deadline],
    ] as const;
    for (const [kind, value] of dates) {
      if (!value) continue;
      const date = dateKey(value);
      if (date < from || date > to) continue;
      alerts.push({
        key: `${row.id}-${kind}`,
        proposalId: row.id,
        title: row.title,
        institution,
        owner_user_id: row.owner_user_id,
        kind,
        date,
      });
    }
  }
  alerts.sort((left, right) => {
    if (left.date !== right.date) return left.date < right.date ? -1 : 1;
    if (left.kind !== right.kind) return left.kind === "submission" ? -1 : 1;
    return left.title.localeCompare(right.title);
  });
  return alerts;
}
const LINK_SELECT =
  "id,title,description,due_at,status,assigned_to,contact_id,proposal_id,rms_contacts(full_name),rms_proposals(title)";

function currentYearRange() {
  const year = todayKey().slice(0, 4);
  return { year, from: `${year}-01-01`, to: `${year}-12-31` };
}

function ImportantDates({ rows }: { rows: DeadlineAlert[] }) {
  const { members } = useSession();
  if (rows.length === 0) return null;
  const today = todayKey();
  return (
    <Section title={<CountedTitle title="Important dates" count={rows.length} />}>
      <p className="tipo-ui mb-[var(--espacio-3)] text-texto-secundario">Submission and questions deadlines, from 10 days before close through 5 days after.</p>
      <ul>
        {rows.map((row, index) => {
          const tone = dueTone(row.date, today);
          return (
            <li key={row.key} className={index > 0 ? "border-t border-gris-claro" : ""}>
              <Link href={`/propuestas/ficha/?id=${row.proposalId}`} className="block px-[var(--espacio-2)] py-[var(--espacio-2)] hover:bg-fondo-alt">
                <span className="tipo-ui block text-texto">{row.title}</span>
                <span className="mt-[var(--espacio-1)] flex flex-wrap items-center gap-x-[var(--espacio-2)] gap-y-[var(--espacio-1)]">
                  <span className="tipo-ui text-texto-secundario">{row.kind === "submission" ? "Submission deadline" : "Questions deadline"}</span>
                  <DueChip tone={tone}>
                    {deadlinePhrase(row.date, today)} · {formatDate(row.date)}
                  </DueChip>
                  {row.institution ? <span className="tipo-ui text-texto-secundario">{row.institution}</span> : null}
                  {row.owner_user_id ? <Chip tone="neutral">{memberLabel(members, row.owner_user_id)}</Chip> : null}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function CountedTitle({ title, count }: { title: string; count: number }) {
  return (
    <>
      {title} <span className="tipo-ui text-texto-secundario">({count})</span>
    </>
  );
}

function YearMetric({
  href,
  value,
  label,
  tone,
}: {
  href: string;
  value: number;
  label: string;
  tone?: "info" | "ok" | "error";
}) {
  const fill = tone === "info" ? "bg-feedback-info" : tone === "ok" ? "bg-feedback-ok" : tone === "error" ? "bg-feedback-error" : "";
  return (
    <Link href={href} className="block border-b border-r border-borde px-[var(--espacio-4)] py-[var(--espacio-3)] hover:bg-fondo-alt">
      <span className="tipo-subtitulo block text-texto underline decoration-1 underline-offset-2">{value}</span>
      <span className={`tipo-ui mt-[var(--espacio-1)] inline-block px-[var(--espacio-2)] text-texto ${fill}`}>{label}</span>
    </Link>
  );
}

function Followups({
  groups,
}: {
  groups: { title: string; rows: Followup[]; href: string }[];
}) {
  const { members } = useSession();
  const count = groups.reduce((sum, group) => sum + group.rows.length, 0);
  const visible = groups.filter((group) => group.rows.length > 0);
  return (
    <Section title={<CountedTitle title="Follow-ups" count={count} />}>
      {visible.length === 0 ? <Empty title="No follow-ups due." /> : (
        <div className="flex flex-col gap-[var(--espacio-4)]">
          {visible.map((group) => (
            <div key={group.title}>
              <div className="-mx-[var(--espacio-5)] mb-[var(--espacio-2)] flex flex-wrap items-center justify-between gap-[var(--espacio-3)] bg-fondo-alt px-[var(--espacio-5)] py-[var(--espacio-2)]">
                <h3 className="tipo-etiqueta text-texto">
                  {group.title} <span className="text-texto-secundario">({group.rows.length})</span>
                </h3>
                <TextLink href={group.href}>View follow-ups</TextLink>
              </div>
              <ul>
                {group.rows.map((row, index) => {
                  const target = followupTarget(row);
                  return (
                    <li key={row.id} className={index > 0 ? "border-t border-gris-claro" : ""}>
                      <Link href={target?.href ?? group.href} className="block px-[var(--espacio-2)] py-[var(--espacio-3)] hover:bg-fondo-alt">
                        <span className="tipo-ui-fuerte block text-texto">{row.title}</span>
                        <span className="mt-[var(--espacio-1)] flex flex-wrap items-center gap-x-[var(--espacio-2)] gap-y-[var(--espacio-1)]">
                          <DueChip tone={dueTone(row.due_at)}>{relativeDue(row.due_at)}</DueChip>
                          {row.assigned_to ? <Chip tone="violet">{memberLabel(members, row.assigned_to)}</Chip> : null}
                          {target ? <span className="tipo-ui text-texto-secundario">{target.label}</span> : null}
                        </span>
                        {row.description ? <span className="tipo-ui mt-[var(--espacio-1)] block whitespace-pre-wrap text-texto-secundario">{row.description}</span> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Section>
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
  const [alerts, setAlerts] = useState<DeadlineAlert[]>([]);
  const [openCount, setOpenCount] = useState(0);
  const [draft, setDraft] = useState(0);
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
    const deadlines = deadlineWindow(today);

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
      supabase.from("rms_proposals").select("id", { count: "exact", head: true }).eq("proposal_status", "draft").gte("proposal_date", year.from).lte("proposal_date", year.to),
      supabase.from("rms_proposals").select("id", { count: "exact", head: true }).eq("proposal_status", "in_process").gte("proposal_date", year.from).lte("proposal_date", year.to),
      supabase.from("rms_proposals").select("id", { count: "exact", head: true }).eq("proposal_status", "won").gte("proposal_date", year.from).lte("proposal_date", year.to),
      supabase.from("rms_proposals").select("id", { count: "exact", head: true }).eq("proposal_status", "lost").gte("proposal_date", year.from).lte("proposal_date", year.to),
      supabase.from("rms_proposals").select("id", { count: "exact", head: true }).eq("proposal_status", "cancelled").gte("proposal_date", year.from).lte("proposal_date", year.to),
      supabase
        .from("rms_proposals")
        .select("id,title,submission_deadline,questions_deadline,owner_user_id,rms_institutions(name)")
        .in("proposal_status", [...OPEN_PROPOSAL_STATUSES])
        .or(
          `and(submission_deadline.gte.${deadlines.from},submission_deadline.lte.${deadlines.to}),and(questions_deadline.gte.${deadlines.from},questions_deadline.lte.${deadlines.to})`,
        ),
    ]).then(async ([followups, contacts, proposals, draftCount, openProposals, wonCount, lostCount, cancelledCount, deadlineRows]) => {
      const failure = [followups, contacts, proposals, draftCount, openProposals, wonCount, lostCount, cancelledCount, deadlineRows].find((item) => item.error);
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
      let withFollowup: Set<string>;
      try {
        [interactionDates, scheduled, withFollowup] = await Promise.all([
          lastInteractionDates(people.map((person) => person.id)),
          openFollowupContactIds(),
          followupContactIds(),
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
      setWithoutInteractions(people.filter((person) => interactionDates[person.id] == null && !withFollowup.has(person.id)).length);
      setActions((proposals.data ?? []) as Proposal[]);
      setAlerts(deadlineAlerts((deadlineRows.data ?? []) as DeadlineProposal[], today));
      const draftTotal = draftCount.count ?? 0;
      const inProcessTotal = openProposals.count ?? 0;
      const wonTotal = wonCount.count ?? 0;
      const lostTotal = lostCount.count ?? 0;
      const cancelledTotal = cancelledCount.count ?? 0;
      setDraft(draftTotal);
      setOpenCount(inProcessTotal);
      setWon(wonTotal);
      setLost(lostTotal);
      setCancelled(cancelledTotal);
      setTotal(draftTotal + inProcessTotal + wonTotal + lostTotal + cancelledTotal);
    });
  }, []);

  const year = currentYearRange();
  const yearQuery = `from=${year.from}&to=${year.to}`;

  return (
    <div>
      <header className="mb-[var(--espacio-5)]">
        <h1 className="tipo-titulo text-texto">Today</h1>
      </header>
      {error ? <Notice>{error}</Notice> : null}
      <section className="mb-[var(--espacio-5)]">
        <h2 className="tipo-subtitulo mb-[var(--espacio-3)] text-texto">{year.year} proposals</h2>
        <div className="overflow-x-auto">
        <div className="grid min-w-[42rem] grid-cols-6 border-l border-t border-borde">
          <YearMetric href={`/propuestas/?status=counted&${yearQuery}`} value={total} label="Total" />
          <YearMetric href={`/propuestas/?status=draft&${yearQuery}`} value={draft} label="Draft" />
          <YearMetric href={`/propuestas/?status=in_process&${yearQuery}`} value={openCount} label="In process" tone="info" />
          <YearMetric href={`/propuestas/?status=won&${yearQuery}`} value={won} label="Won" tone="ok" />
          <YearMetric href={`/propuestas/?status=lost&${yearQuery}`} value={lost} label="Lost" tone="error" />
          <YearMetric href={`/propuestas/?status=cancelled&${yearQuery}`} value={cancelled} label="Canceled" />
        </div>
        </div>
      </section>
      <div className="grid items-start gap-[var(--espacio-5)] min-[1100px]:grid-cols-2">
        <Followups
          groups={[
            { title: "Overdue", rows: overdue, href: "/seguimiento/?vista=vencidas" },
            { title: "Due today", rows: todayRows, href: "/seguimiento/?vista=hoy" },
            { title: "Next 7 days", rows: upcoming, href: "/seguimiento/?vista=proximos" },
          ]}
        />
        <div className="flex flex-col gap-[var(--espacio-5)]">
          <ImportantDates rows={alerts} />
          <Section title={<CountedTitle title="Proposals that need action" count={actions.length} />} action={<TextLink href={`/propuestas/?${yearQuery}`}>View all</TextLink>}>
            {actions.length === 0 ? <Empty title="Nothing left to decide." /> : null}
            <ul>
              {actions.slice(0, 8).map((row, index) => (
                <li key={row.id} className={index > 0 ? "border-t border-gris-claro" : ""}>
                  <Link href={`/propuestas/ficha/?id=${row.id}`} className="block px-[var(--espacio-2)] py-[var(--espacio-2)] hover:bg-fondo-alt">
                    <span className="tipo-ui block text-texto">{row.title}</span>
                    <span className="mt-[var(--espacio-1)] flex flex-wrap items-center gap-x-[var(--espacio-2)] gap-y-[var(--espacio-1)]">
                      <span className="tipo-ui text-texto-secundario">Should we apply?</span>
                      <Chip tone={row.presentamos === "tal vez" ? "aviso" : "neutral"}>{row.presentamos === "tal vez" ? "Maybe" : "Not set"}</Chip>
                      {row.owner_user_id ? <Chip tone="neutral">{memberLabel(members, row.owner_user_id)}</Chip> : null}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      </div>
      <section className="mt-[var(--espacio-6)]">
        <h2 className="tipo-subtitulo text-texto">Relationships</h2>
        <p className="tipo-ui mt-[var(--espacio-2)]">
          <TextLink href="/contactos/?interactions=quiet">{withoutInteractions} contacts without interactions or follow-ups</TextLink>
        </p>
        <h3 className="tipo-ui-fuerte mt-[var(--espacio-4)] text-texto">
          Cold relationships without follow-up <span className="tipo-ui text-texto-secundario">({stale.length})</span>
        </h3>
        {stale.length === 0 ? <p className="tipo-ui mt-[var(--espacio-2)] text-texto-secundario">No cold relationships without a follow-up.</p> : (
          <ul className="mt-[var(--espacio-2)]">
            {stale.map((row) => (
              <li key={row.id}>
                <Link href={`/contactos/ficha/?id=${row.id}`} className="block px-[var(--espacio-2)] py-[var(--espacio-2)] hover:bg-fondo-alt">
                  <span className="tipo-ui block text-texto">{row.full_name}</span>
                  <span className="mt-[var(--espacio-1)] flex flex-wrap items-center gap-[var(--espacio-2)]">
                    <RelationshipChip status={row.engagement} />
                    <span className="tipo-ui text-texto-secundario">Last interaction {formatDate(row.last_interaction_at)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
