"use client";

import { useMemo, useState } from "react";
import { useSession } from "@/components/session";
import { Button, Notice, controlClass } from "@/components/ui";
import { parseCsv } from "@/lib/csv";
import {
  IMPORT_FIELDS,
  buildImportPlan,
  guessField,
  mapTable,
  normalizeName,
  type ExistingIndex,
  type ImportField,
  type PlanItem,
} from "@/lib/import-plan";
import { getSupabase } from "@/lib/supabase";

export default function ImportPage() {
  const { access } = useSession();
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Record<number, ImportField | "">>({});
  const [plan, setPlan] = useState<PlanItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [running, setRunning] = useState(false);

  const preview = rows.slice(0, 5);

  const counts = useMemo(() => {
    const create = plan?.filter((item) => item.create).length ?? 0;
    const skip = plan?.filter((item) => !item.create).length ?? 0;
    return { create, skip };
  }, [plan]);

  function onFile(file: File | undefined) {
    if (!file) return;
    setPlan(null);
    setLog([]);
    setError(null);
    file.text().then((text) => {
      const parsed = parseCsv(text);
      if (parsed.headers.length === 0) {
        setError("El CSV está vacío.");
        return;
      }
      const next: Record<number, ImportField | ""> = {};
      parsed.headers.forEach((header, index) => {
        next[index] = guessField(header);
      });
      setHeaders(parsed.headers);
      setRows(parsed.rows);
      setMapping(next);
    });
  }

  async function review() {
    setError(null);
    const supabase = getSupabase();
    const [institutions, contacts, sources, proposals] = await Promise.all([
      supabase.from("rms_institutions").select("id,name"),
      supabase.from("rms_contacts").select("email,full_name,institution_id"),
      supabase.from("rms_rfp_sources").select("url"),
      supabase.from("rms_proposals").select("title,institution_id,rms_institutions(name)"),
    ]);
    const failure = [institutions, contacts, sources, proposals].find((item) => item.error);
    if (failure?.error) {
      setError(failure.error.message);
      return;
    }
    const institutionNames = new Map<string, string>();
    for (const row of institutions.data ?? []) institutionNames.set(normalizeName(row.name), row.id);
    const existing: ExistingIndex = {
      institutions: institutionNames,
      emails: new Set((contacts.data ?? []).map((row) => (row.email ?? "").toLowerCase()).filter(Boolean)),
      contactKeys: new Set(
        (contacts.data ?? []).map((row) => {
          const institutionName = [...institutionNames.entries()].find(([, id]) => id === row.institution_id)?.[0] ?? "";
          return `${institutionName}|${normalizeName(row.full_name ?? "")}`;
        }),
      ),
      sourceUrls: new Set((sources.data ?? []).map((row) => row.url)),
      proposals: new Set(
        (proposals.data ?? []).map((row) => {
          const joined = row.rms_institutions as { name: string } | { name: string }[] | null;
          const name = Array.isArray(joined) ? joined[0]?.name : joined?.name;
          return `${normalizeName(name ?? "")}|${normalizeName(row.title)}`;
        }),
      ),
    };
    setPlan(buildImportPlan(mapTable(headers, rows, mapping), existing));
  }

  async function confirm() {
    if (!plan) return;
    setRunning(true);
    setLog([]);
    const supabase = getSupabase();
    const known = await supabase.from("rms_institutions").select("id,name");
    const ids = new Map<string, string>();
    for (const row of known.data ?? []) ids.set(normalizeName(row.name), row.id);
    const notes: string[] = [];

    for (const item of plan) {
      if (!item.create) continue;
      if (item.kind === "institution") {
        const result = await supabase.from("rms_institutions").insert({
          name: item.payload.name,
          website: item.payload.website,
          country: item.payload.country,
          city: item.payload.city,
          institution_type: item.payload.institution_type,
          sector: item.payload.sector,
          notes: item.payload.notes,
        }).select("id,name").single();
        if (result.error || !result.data) notes.push(`Institución ${item.label}: ${result.error?.message ?? "error"}`);
        else ids.set(normalizeName(result.data.name), result.data.id);
      }
    }

    for (const item of plan) {
      if (!item.create || item.kind === "institution") continue;
      const institutionId = ids.get(normalizeName(String(item.payload.institution_name ?? "")));
      if (!institutionId && item.payload.institution_name) {
        notes.push(`${item.label}: no encontré la institución.`);
        continue;
      }
      if (item.kind === "source") {
        const result = await supabase.from("rms_rfp_sources").insert({
          institution_id: institutionId,
          url: item.payload.url,
          watch_status: item.payload.watch_status || "si",
        });
        if (result.error) notes.push(`Sitio ${item.label}: ${result.error.message}`);
      }
      if (item.kind === "contact") {
        const result = await supabase.from("rms_contacts").insert({
          first_name: item.payload.first_name,
          last_name: item.payload.last_name,
          email: item.payload.email,
          phone: item.payload.phone,
          job_title: item.payload.job_title,
          institution_id: institutionId ?? null,
        });
        if (result.error) notes.push(`Contacto ${item.label}: ${result.error.message}`);
      }
      if (item.kind === "proposal") {
        const result = await supabase.from("rms_proposals").insert({
          title: item.payload.title,
          institution_id: institutionId ?? null,
          amount: item.payload.amount ? Number(item.payload.amount) : null,
          currency: item.payload.currency,
          proposal_date: item.payload.proposal_date,
          notes: item.payload.notes,
        });
        if (result.error) notes.push(`Propuesta ${item.label}: ${result.error.message}`);
      }
    }

    setRunning(false);
    setLog(notes.length ? notes : ["Listo. Solo se crearon filas nuevas."]);
  }

  if (access !== "write") return <Notice>Hace falta acceso de escritura para importar.</Notice>;

  return (
    <div>
      <h1 className="mb-2 text-2xl font-medium text-ink">Importar CSV</h1>
      <p className="mb-4 text-sm text-muted">No borra ni modifica lo que ya está. Las filas repetidas se saltean.</p>
      <input
        type="file"
        accept=".csv,text/csv"
        onChange={(event) => onFile(event.target.files?.[0])}
      />
      {error ? <div className="mt-3"><Notice>{error}</Notice></div> : null}
      {headers.length > 0 ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr>
                {headers.map((header, index) => (
                  <th key={`${header}-${index}`} className="min-w-40 px-2 py-1 align-top">
                    <span className="mb-1 block text-muted">{header || `Columna ${index + 1}`}</span>
                    <select
                      className={controlClass}
                      value={mapping[index] ?? ""}
                      onChange={(event) => setMapping((current) => ({ ...current, [index]: event.target.value as ImportField | "" }))}
                    >
                      <option value="">Ignorar</option>
                      {IMPORT_FIELDS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                    </select>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {preview.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => <td key={cellIndex} className="px-2 py-1 text-navy">{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted">{rows.length} filas. Se muestran las primeras 5.</p>
          <div className="mt-3">
            <Button onClick={review}>Revisar</Button>
          </div>
        </div>
      ) : null}
      {plan ? (
        <div className="mt-6">
          <p className="mb-2 text-sm">{counts.create} para crear · {counts.skip} omitidas</p>
          <ul className="max-h-80 space-y-1 overflow-auto text-sm">
            {plan.map((item, index) => (
              <li key={`${item.kind}-${item.rowNumber}-${index}`} className={item.create ? "text-navy" : "text-muted"}>
                Fila {item.rowNumber}: {item.kind} · {item.label} · {item.reason}
              </li>
            ))}
          </ul>
          <div className="mt-3">
            <Button disabled={running || counts.create === 0} onClick={confirm}>
              {running ? "Importando…" : "Confirmar importación"}
            </Button>
          </div>
        </div>
      ) : null}
      {log.length > 0 ? (
        <ul className="mt-4 text-sm">
          {log.map((line) => <li key={line}>{line}</li>)}
        </ul>
      ) : null}
    </div>
  );
}
