"use client";

import { useEffect, useState } from "react";
import { DocumentsSection } from "@/components/DocumentsSection";
import { InteractionForm } from "@/components/InteractionForm";
import { useSession } from "@/components/session";
import { Button, Empty, Notice, PageHeader, controlClass } from "@/components/ui";
import { INTERACTION_TYPES, labelOf } from "@/lib/options";
import { formatDate } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";

type Row = {
  id: string;
  title: string;
  interaction_type: string;
  interaction_date: string;
  description: string | null;
  rms_institutions: { name: string } | { name: string }[] | null;
};

function EditRow({ row, onDone }: { row: Row; onDone: () => void }) {
  const [title, setTitle] = useState(row.title);
  const [date, setDate] = useState(row.interaction_date);
  const [description, setDescription] = useState(row.description ?? "");
  const [type, setType] = useState(row.interaction_type);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const result = await getSupabase().from("rms_interactions").update({
      title: title.trim(),
      interaction_date: date,
      description: description.trim() || null,
      interaction_type: type,
    }).eq("id", row.id);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    onDone();
  }

  return (
    <div className="mt-2 grid gap-2 md:grid-cols-2">
      {error ? <Notice>{error}</Notice> : null}
      <select className={controlClass} value={type} onChange={(event) => setType(event.target.value)}>
        {INTERACTION_TYPES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
      <input className={controlClass} type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      <input className={controlClass} value={title} onChange={(event) => setTitle(event.target.value)} />
      <input className={controlClass} value={description} onChange={(event) => setDescription(event.target.value)} />
      <Button onClick={save}>Guardar</Button>
    </div>
  );
}

export default function InteractionsPage() {
  const { access } = useSession();
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [editing, setEditing] = useState<string | null>(null);

  useEffect(() => {
    getSupabase()
      .from("rms_interactions")
      .select("id,title,interaction_type,interaction_date,description,rms_institutions(name)")
      .order("interaction_date", { ascending: false })
      .limit(100)
      .then((result) => {
        if (result.error) {
          setError(result.error.message);
          return;
        }
        setRows((result.data ?? []) as unknown as Row[]);
      });
  }, [tick]);

  return (
    <div>
      <PageHeader title="Interacciones" />
      {error ? <Notice>{error}</Notice> : null}
      {access === "write" ? (
        <div className="mb-6">
          <InteractionForm onSaved={() => setTick((value) => value + 1)} />
        </div>
      ) : null}
      {rows.length === 0 ? <Empty>Todavía no hay interacciones.</Empty> : null}
      <ol className="space-y-3 border-l border-line pl-4">
        {rows.map((row) => {
          const institution = Array.isArray(row.rms_institutions) ? row.rms_institutions[0]?.name : row.rms_institutions?.name;
          return (
            <li key={row.id}>
              <p className="text-xs text-muted">{formatDate(row.interaction_date)} · {labelOf(INTERACTION_TYPES, row.interaction_type)}{institution ? ` · ${institution}` : ""}</p>
              <p className="text-sm font-medium text-ink">{row.title}</p>
              {row.description ? <p className="text-sm text-navy">{row.description}</p> : null}
              <details className="mt-2">
                <summary className="cursor-pointer text-xs text-cyan">Documentos</summary>
                <DocumentsSection interactionId={row.id} />
              </details>
              {access === "write" ? (
                <div className="mt-2 flex gap-2">
                  <Button variant="ghost" onClick={() => setEditing(editing === row.id ? null : row.id)}>Editar</Button>
                  <Button
                    variant="danger"
                    onClick={async () => {
                      if (!window.confirm("¿Eliminar esta interacción?")) return;
                      const result = await getSupabase().from("rms_interactions").delete().eq("id", row.id);
                      if (result.error) setError(result.error.message);
                      else setTick((value) => value + 1);
                    }}
                  >
                    Eliminar
                  </Button>
                </div>
              ) : null}
              {editing === row.id ? <EditRow row={row} onDone={() => { setEditing(null); setTick((value) => value + 1); }} /> : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
