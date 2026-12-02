"use client";

import { useEffect, useState } from "react";
import { FollowupForm } from "@/components/FollowupForm";
import { useSession } from "@/components/session";
import { Button, Empty, Notice, controlClass } from "@/components/ui";
import { FOLLOWUP_STATUS, FOLLOWUP_TYPES, PRIORITIES, labelOf } from "@/lib/options";
import { dateKey, formatDate, memberLabel, todayKey } from "@/lib/format";
import { completeFollowup, postponeFollowup, setFollowupStatus } from "@/lib/followups";
import { getSupabase } from "@/lib/supabase";

type Row = {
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
  ["hoy", "Hoy"],
  ["proximos", "Próximos"],
  ["vencidas", "Vencidas"],
  ["completadas", "Completadas"],
  ["todas", "Todas"],
] as const;

export default function FollowupsPage() {
  const { access, members } = useSession();
  const [view, setView] = useState<(typeof VIEWS)[number][0]>("hoy");
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: "", due: "", description: "" });

  useEffect(() => {
    getSupabase()
      .from("rms_followups")
      .select("id,title,description,task_type,due_at,priority,status,assigned_to")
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
  const soon = new Date();
  soon.setDate(soon.getDate() + 7);
  const soonKey = soon.toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
  const visible = rows.filter((row) => {
    const due = row.due_at ? dateKey(row.due_at) : "";
    if (view === "completadas") return row.status === "completed";
    if (view === "todas") return true;
    if (row.status === "completed" || row.status === "cancelled") return false;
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
    setTick((value) => value + 1);
  }

  return (
    <div>
      <h1 className="mb-4 text-2xl font-medium text-ink">Seguimiento</h1>
      {error ? <Notice>{error}</Notice> : null}
      <div className="mb-4 flex flex-wrap gap-2">
        {VIEWS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setView(key)}
            className={`rounded-full px-3 py-1 text-sm ${view === key ? "bg-cyan text-white" : "bg-paper text-navy"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {access === "write" ? (
        <div className="mb-6">
          <FollowupForm onSaved={() => setTick((value) => value + 1)} />
        </div>
      ) : null}
      {visible.length === 0 ? <Empty>No hay seguimientos en esta vista.</Empty> : null}
      <ul className="space-y-2">
        {visible.map((row) => (
          <li key={row.id} className="rounded-xl border border-line bg-paper px-3 py-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-ink">{row.title}</p>
                <p className="text-xs text-muted">
                  {labelOf(FOLLOWUP_TYPES, row.task_type)} · {labelOf(PRIORITIES, row.priority)} · {formatDate(row.due_at)} · {memberLabel(members, row.assigned_to)}
                </p>
                {row.description ? <p className="mt-1 text-sm">{row.description}</p> : null}
              </div>
              {access === "write" ? (
                <div className="flex flex-wrap gap-2">
                  <select
                    className={controlClass}
                    value={row.status}
                    onChange={(event) => run(setFollowupStatus(row.id, event.target.value))}
                  >
                    {FOLLOWUP_STATUS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                  </select>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setEditing(row.id);
                      setDraft({
                        title: row.title,
                        due: row.due_at ? dateKey(row.due_at) : "",
                        description: row.description ?? "",
                      });
                    }}
                  >
                    Editar
                  </Button>
                  <Button variant="ghost" onClick={() => run(postponeFollowup(row.id, row.due_at))}>Posponer 7 días</Button>
                  {row.status !== "completed" ? <Button onClick={() => run(completeFollowup(row.id))}>Completar</Button> : null}
                </div>
              ) : (
                <span className="text-xs text-muted">{labelOf(FOLLOWUP_STATUS, row.status)}</span>
              )}
            </div>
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
                  Guardar
                </Button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
