"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarLink } from "@/components/CalendarLink";
import { FollowupForm } from "@/components/FollowupForm";
import { useSession } from "@/components/session";
import { DueChip, PriorityChip } from "@/components/status";
import { Button, Empty, Notice, controlClass } from "@/components/ui";
import { FOLLOWUP_STATUS, FOLLOWUP_TYPES, INTERACTION_TYPES, labelOf } from "@/lib/options";
import { addDaysKey, dateKey, dueTone, formatDate, memberLabel, relativeDue, todayKey } from "@/lib/format";
import { completeFollowup, postponeFollowup, setFollowupStatus } from "@/lib/followups";
import { FOLLOWUP_LINK_SELECT, followupOriginHref, followupTarget, one, type FollowupLink } from "@/lib/records";
import { getSupabase } from "@/lib/supabase";

type Row = FollowupLink & {
  id: string;
  title: string;
  description: string | null;
  task_type: string;
  due_at: string | null;
  priority: string;
  status: string;
  assigned_to: string | null;
};

const VIEWS = [
  ["hoy", "Today"],
  ["proximos", "Upcoming"],
  ["vencidas", "Overdue"],
  ["completadas", "Completed"],
  ["todas", "All"],
] as const;

type View = (typeof VIEWS)[number][0];

function isView(value: string | null): value is View {
  return VIEWS.some(([key]) => key === value);
}

function openRow(row: Row) {
  return row.status !== "completed" && row.status !== "cancelled";
}

function Followups() {
  const params = useSearchParams();
  const { access, members } = useSession();
  const initial = params.get("vista");
  const [view, setView] = useState<View>(isView(initial) ? initial : "hoy");
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: "", due: "", description: "" });

  useEffect(() => {
    getSupabase()
      .from("rms_followups")
      .select(FOLLOWUP_LINK_SELECT)
      .order("due_at", { ascending: true })
      .limit(400)
      .then((result) => {
        if (result.error) {
          setError(result.error.message);
          return;
        }
        setRows((result.data ?? []) as Row[]);
      });
  }, [tick]);

  const today = todayKey();
  const soonKey = addDaysKey(today, 7);
  const dueOf = (row: Row) => (row.due_at ? dateKey(row.due_at) : "");
  const counts = {
    hoy: rows.filter((row) => openRow(row) && dueOf(row) === today).length,
    proximos: rows.filter((row) => openRow(row) && dueOf(row) > today && dueOf(row) <= soonKey).length,
    vencidas: rows.filter((row) => openRow(row) && Boolean(dueOf(row)) && dueOf(row) < today).length,
  };
  const visible = rows.filter((row) => {
    const due = dueOf(row);
    if (view === "completadas") return row.status === "completed";
    if (view === "todas") return true;
    if (!openRow(row)) return false;
    if (view === "hoy") return due === today;
    if (view === "vencidas") return Boolean(due) && due < today;
    if (view === "proximos") return Boolean(due) && due > today && due <= soonKey;
    return true;
  });

  async function run(action: Promise<{ error: { message: string } | null }>) {
    const result = await action;
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setMenu(null);
    setTick((value) => value + 1);
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-medium text-ink">Follow-ups</h1>
        {access === "write" ? (
          <Button variant={creating ? "ghost" : "primary"} onClick={() => setCreating((open) => !open)}>
            {creating ? "Close" : "New follow-up"}
          </Button>
        ) : null}
      </div>
      {error ? <Notice>{error}</Notice> : null}
      <div className="mb-4 flex flex-wrap gap-2">
        {VIEWS.map(([key, label]) => {
          const count = key === "hoy" || key === "proximos" || key === "vencidas" ? counts[key] : null;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              className={`rounded-full px-3 py-1 text-sm ${view === key ? "bg-cyan text-white" : "bg-paper text-navy"}`}
            >
              {label}
              {count != null ? ` (${count})` : ""}
            </button>
          );
        })}
      </div>
      {access === "write" && creating ? (
        <div className="mb-6">
          <FollowupForm
            onSaved={() => setTick((value) => value + 1)}
            onCancel={() => setCreating(false)}
          />
        </div>
      ) : null}
      {visible.length === 0 ? <Empty>No follow-ups in this view.</Empty> : null}
      <ul className="space-y-2">
        {visible.map((row) => {
          const target = followupTarget(row);
          const origin = one(row.rms_interactions);
          const originHref = followupOriginHref(row);
          const tone = dueTone(row.due_at);
          const actionable = row.status !== "completed" && row.status !== "cancelled";
          return (
            <li key={row.id} className="rounded-xl border border-line bg-paper px-3 py-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">{row.title}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    {row.priority === "high" ? <PriorityChip priority={row.priority} /> : null}
                    <DueChip tone={tone}>{relativeDue(row.due_at)}</DueChip>
                    <CalendarLink title={row.title} date={row.due_at} details={row.description} />
                    <span className="text-muted">
                      {labelOf(FOLLOWUP_TYPES, row.task_type)} · {memberLabel(members, row.assigned_to)}
                    </span>
                    {target ? (
                      <Link href={target.href} className="text-cyan">
                        {target.label}
                      </Link>
                    ) : null}
                  </p>
                  {row.description ? <p className="mt-1 whitespace-pre-wrap text-sm text-navy">{row.description}</p> : null}
                  {origin ? (
                    <p className="mt-1 text-xs text-muted">
                      From{" "}
                      {originHref ? (
                        <Link href={originHref} className="text-cyan">
                          {labelOf(INTERACTION_TYPES, origin.interaction_type)} · {origin.title} · {formatDate(origin.interaction_date)}
                        </Link>
                      ) : (
                        <span>
                          {labelOf(INTERACTION_TYPES, origin.interaction_type)} · {origin.title} · {formatDate(origin.interaction_date)}
                        </span>
                      )}
                    </p>
                  ) : null}
                </div>
                {access === "write" ? (
                  <div className="flex flex-wrap items-start gap-2">
                    {actionable ? <Button onClick={() => run(completeFollowup(row.id))}>Complete</Button> : null}
                    <Button variant="ghost" onClick={() => setMenu(menu === row.id ? null : row.id)}>
                      More
                    </Button>
                  </div>
                ) : (
                  <span className="text-xs text-muted">{labelOf(FOLLOWUP_STATUS, row.status)}</span>
                )}
              </div>
              {access === "write" && menu === row.id ? (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                  <select
                    className={`${controlClass} max-w-40`}
                    value={row.status}
                    aria-label="Status"
                    onChange={(event) => run(setFollowupStatus(row.id, event.target.value))}
                  >
                    {FOLLOWUP_STATUS.map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <Button variant="ghost" onClick={() => run(postponeFollowup(row.id, row.due_at))}>
                    Postpone 7 days
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setEditing(row.id);
                      setDraft({
                        title: row.title,
                        due: row.due_at ? dateKey(row.due_at) : "",
                        description: row.description ?? "",
                      });
                      setMenu(null);
                    }}
                  >
                    Edit
                  </Button>
                </div>
              ) : null}
              {editing === row.id ? (
                <div className="mt-3 grid gap-2 md:grid-cols-2">
                  <input className={controlClass} value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} />
                  <input className={controlClass} type="date" value={draft.due} onChange={(event) => setDraft((current) => ({ ...current, due: event.target.value }))} />
                  <input className={controlClass} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} />
                  <Button
                    onClick={async () => {
                      const result = await getSupabase()
                        .from("rms_followups")
                        .update({
                          title: draft.title.trim(),
                          description: draft.description.trim() || null,
                          due_at: draft.due ? new Date(`${draft.due}T12:00:00-03:00`).toISOString() : null,
                        })
                        .eq("id", row.id);
                      if (result.error) {
                        setError(result.error.message);
                        return;
                      }
                      setEditing(null);
                      setTick((value) => value + 1);
                    }}
                  >
                    Save
                  </Button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function FollowupsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Followups />
    </Suspense>
  );
}
