"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarLink } from "@/components/CalendarLink";
import { FollowupForm } from "@/components/FollowupForm";
import { useSession } from "@/components/session";
import { DueChip, FollowupChip, PriorityChip } from "@/components/status";
import { Button, Empty, Field, Notice, PageHeader, Tabs, TextLink, controlClass } from "@/components/ui";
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
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    void Promise.resolve(
      getSupabase()
        .from("rms_followups")
        .select(FOLLOWUP_LINK_SELECT)
        .order("due_at", { ascending: true })
        .limit(400),
    )
      .then((result) => {
        if (result.error) {
          setError(result.error.message);
          return;
        }
        setRows((result.data ?? []) as Row[]);
      })
      .finally(() => setLoaded(true));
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
      <PageHeader
        title="Follow-ups"
        action={access === "write" ? (
          <Button variant={creating ? "secondary" : "primary"} onClick={() => setCreating((open) => !open)}>
            {creating ? "Close" : "New follow-up"}
          </Button>
        ) : undefined}
      />
      {error ? <Notice>{error}</Notice> : null}
      <Tabs
        label="Views"
        value={view}
        onChange={(id) => setView(id as View)}
        tabs={VIEWS.map(([key, label]) => ({
          id: key,
          label,
          count: key === "hoy" || key === "proximos" || key === "vencidas" ? counts[key] : undefined,
        }))}
      />
      {access === "write" && creating ? (
        <div className="mb-[var(--espacio-5)]">
          <FollowupForm
            onSaved={() => setTick((value) => value + 1)}
            onCancel={() => setCreating(false)}
          />
        </div>
      ) : null}
      {!loaded ? (
        <div className="min-h-24 bg-fondo-alt px-[var(--espacio-4)] py-[var(--espacio-4)]" aria-busy="true">
          <p className="tipo-ui text-texto-secundario">Loading…</p>
        </div>
      ) : visible.length === 0 ? (
        <Empty>No follow-ups in this view.</Empty>
      ) : (
        <ul className="flex flex-col gap-[var(--espacio-2)]">
          {visible.map((row) => {
            const target = followupTarget(row);
            const origin = one(row.rms_interactions);
            const originHref = followupOriginHref(row);
            const tone = row.status === "completed" || row.status === "cancelled" ? "none" : dueTone(row.due_at);
            const actionable = row.status !== "completed" && row.status !== "cancelled";
            return (
              <li key={row.id} className="border border-borde bg-superficie p-[var(--espacio-4)]">
                <div className="flex flex-wrap items-start justify-between gap-[var(--espacio-3)]">
                  <div className="flex min-w-0 flex-1 flex-col gap-[var(--espacio-2)]">
                    <p className="tipo-ui-fuerte text-texto">{row.title}</p>
                    <p className="flex flex-wrap items-center gap-x-[var(--espacio-2)] gap-y-[var(--espacio-1)]">
                      {row.priority === "high" ? <PriorityChip priority={row.priority} /> : null}
                      <DueChip tone={tone}>{relativeDue(row.due_at)}</DueChip>
                      <FollowupChip status={row.status} />
                    </p>
                    {row.description ? <p className="tipo-ui whitespace-pre-wrap text-texto-secundario">{row.description}</p> : null}
                    <p className="tipo-ui flex flex-wrap items-center gap-x-[var(--espacio-2)] gap-y-[var(--espacio-1)] text-texto-secundario">
                      <span>{labelOf(FOLLOWUP_TYPES, row.task_type)} · {memberLabel(members, row.assigned_to)}</span>
                      {target ? <TextLink href={target.href}>{target.label}</TextLink> : null}
                    </p>
                    {origin ? (
                      <p className="tipo-ui text-texto-secundario">
                        From{" "}
                        {originHref ? (
                          <TextLink href={originHref}>
                            {labelOf(INTERACTION_TYPES, origin.interaction_type)} · {origin.title} · {formatDate(origin.interaction_date)}
                          </TextLink>
                        ) : (
                          <span>
                            {labelOf(INTERACTION_TYPES, origin.interaction_type)} · {origin.title} · {formatDate(origin.interaction_date)}
                          </span>
                        )}
                      </p>
                    ) : null}
                    {row.due_at ? (
                      <span>
                        <CalendarLink title={row.title} date={row.due_at} details={row.description} />
                      </span>
                    ) : null}
                  </div>
                  {access === "write" ? (
                    <div className="flex flex-wrap items-start gap-[var(--espacio-2)]">
                      {actionable ? <Button onClick={() => run(completeFollowup(row.id))}>Complete</Button> : null}
                      <Button variant="secondary" onClick={() => setMenu(menu === row.id ? null : row.id)}>
                        More
                      </Button>
                    </div>
                  ) : null}
                </div>
                {access === "write" && menu === row.id ? (
                  <div className="mt-[var(--espacio-3)] flex flex-wrap items-end gap-[var(--espacio-2)] border-t border-borde pt-[var(--espacio-3)]">
                    <Field label="Status">
                      <select
                        className={controlClass}
                        value={row.status}
                        onChange={(event) => run(setFollowupStatus(row.id, event.target.value))}
                      >
                        {FOLLOWUP_STATUS.map(([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Button variant="secondary" onClick={() => run(postponeFollowup(row.id, row.due_at))}>
                      Postpone 7 days
                    </Button>
                    <Button
                      variant="secondary"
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
                  <div className="mt-[var(--espacio-3)] grid gap-[var(--espacio-3)] border-t border-borde pt-[var(--espacio-3)] md:grid-cols-2">
                    <Field label="Title">
                      <input className={controlClass} value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} />
                    </Field>
                    <Field label="Due date">
                      <input className={controlClass} type="date" value={draft.due} onChange={(event) => setDraft((current) => ({ ...current, due: event.target.value }))} />
                    </Field>
                    <div className="md:col-span-2">
                      <Field label="Description">
                        <input className={controlClass} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} />
                      </Field>
                    </div>
                    <div>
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
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function FollowupsPage() {
  return (
    <Suspense fallback={<div className="min-h-24 bg-fondo-alt px-[var(--espacio-4)] py-[var(--espacio-4)]" aria-busy="true"><p className="tipo-ui text-texto-secundario">Loading…</p></div>}>
      <Followups />
    </Suspense>
  );
}
