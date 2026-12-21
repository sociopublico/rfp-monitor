"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "@/components/session";
import { Button, Field, Notice, controlClass } from "@/components/ui";
import { DOCUMENT_TYPES, labelOf } from "@/lib/options";
import { parseDocumentUrl } from "@/lib/drive-url";
import { HTTP_URL_ERROR } from "@/lib/http-url";
import { fail, formatDate } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";

type Doc = {
  id: string;
  file_name: string;
  url: string;
  document_type: string;
  description: string | null;
  created_at: string;
};

export function DocumentsSection({
  institutionId,
  contactId,
  proposalId,
  interactionId,
  deferForm = false,
  embedded = false,
  showForm,
  hideWhenEmpty = false,
  addButton = false,
}: {
  institutionId?: string;
  contactId?: string;
  proposalId?: string;
  interactionId?: string;
  deferForm?: boolean;
  embedded?: boolean;
  showForm?: boolean;
  hideWhenEmpty?: boolean;
  addButton?: boolean;
}) {
  const { access } = useSession();
  const canWrite = access === "write";
  const [adding, setAdding] = useState(false);
  const [rows, setRows] = useState<Doc[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [url, setUrl] = useState("");
  const [documentType, setDocumentType] = useState("otro");
  const [description, setDescription] = useState("");

  const load = useCallback(async () => {
    const column = interactionId
      ? "interaction_id"
      : proposalId
        ? "proposal_id"
        : contactId
          ? "contact_id"
          : "institution_id";
    const value = interactionId ?? proposalId ?? contactId ?? institutionId;
    if (!value) return;
    const result = await getSupabase()
      .from("rms_documents")
      .select("id,file_name,url,document_type,description,created_at")
      .eq(column, value)
      .order("created_at", { ascending: false });
    fail(result.error);
    setRows((result.data ?? []) as Doc[]);
  }, [institutionId, contactId, proposalId, interactionId]);

  useEffect(() => {
    load().catch((reason: Error) => setError(reason.message));
  }, [load]);

  async function link() {
    setError(null);
    const anyLink = Boolean(contactId || interactionId);
    const parsed = parseDocumentUrl(url, anyLink);
    if (!parsed) {
      setError(anyLink ? HTTP_URL_ERROR : "The URL has to be from drive.google.com or docs.google.com.");
      return;
    }
    if (!fileName.trim()) {
      setError("Document name is required.");
      return;
    }
    const result = await getSupabase().from("rms_documents").insert({
      file_name: fileName.trim(),
      url: parsed.url,
      drive_file_id: parsed.fileId,
      document_type: documentType,
      description: description.trim() || null,
      storage_provider: "google_drive",
      institution_id: institutionId ?? null,
      contact_id: contactId ?? null,
      proposal_id: proposalId ?? null,
      interaction_id: interactionId ?? null,
    });
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setFileName("");
    setUrl("");
    setDescription("");
    if (deferForm || addButton) setAdding(false);
    await load();
  }

  async function remove(id: string) {
    if (!window.confirm("This removes the link in the CRM. The file in Drive is left as is.")) return;
    const result = await getSupabase().from("rms_documents").delete().eq("id", id);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    await load();
  }

  const formVisible = canWrite && (showForm !== undefined ? showForm : addButton ? adding : (!deferForm || adding));
  const list = (
    <ul className="flex flex-col gap-[var(--espacio-2)]">
      {rows.map((row) => (
        <li key={row.id} className="flex flex-wrap items-center justify-between gap-[var(--espacio-2)] border border-borde bg-superficie px-[var(--espacio-3)] py-[var(--espacio-2)]">
          <div>
            <a href={row.url} target="_blank" rel="noreferrer" className="text-link">
              {row.file_name}
            </a>
            <p className="tipo-ui text-texto-secundario">
              {labelOf(DOCUMENT_TYPES, row.document_type)} · {formatDate(row.created_at)}
              {row.description ? ` · ${row.description}` : ""}
            </p>
          </div>
          {canWrite ? (
            <Button variant="danger" onClick={() => remove(row.id)}>
              Remove link
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
  const form = (
        <div className="mt-[var(--espacio-3)] grid gap-[var(--espacio-3)] border border-borde bg-superficie p-[var(--espacio-5)] md:grid-cols-2">
          <Field label="Name">
            <input className={controlClass} value={fileName} onChange={(event) => setFileName(event.target.value)} />
          </Field>
          <Field label={contactId || interactionId ? "Link" : "Google Drive link"}>
            <input className={controlClass} value={url} onChange={(event) => setUrl(event.target.value)} placeholder={contactId || interactionId ? "https://" : "https://drive.google.com/..."} />
          </Field>
          <Field label="Type">
            <select className={controlClass} value={documentType} onChange={(event) => setDocumentType(event.target.value)}>
              {DOCUMENT_TYPES.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Description">
            <input className={controlClass} value={description} onChange={(event) => setDescription(event.target.value)} />
          </Field>
          <div className="md:col-span-2">
            <Button onClick={link}>Link</Button>
          </div>
        </div>
  );

  if (hideWhenEmpty && !addButton && rows.length === 0 && !formVisible && !error) return null;

  return (
    <section className={embedded ? "" : "mt-[var(--espacio-6)]"}>
      {hideWhenEmpty ? null : (
        <div className="mb-[var(--espacio-3)] flex flex-wrap items-center gap-[var(--espacio-3)]">
          {embedded ? null : <h2 className="tipo-subtitulo text-texto">Documents</h2>}
          {canWrite && deferForm && showForm === undefined ? (
            <Button variant="secondary" onClick={() => setAdding((open) => !open)}>
              Add documents
            </Button>
          ) : null}
        </div>
      )}
      {error ? <Notice>{error}</Notice> : null}
      {hideWhenEmpty ? (
        addButton ? (
          <div>
            {rows.length > 0 ? <div className="mb-[var(--espacio-3)]">{list}</div> : null}
            {canWrite ? (
              <Button variant="secondary" onClick={() => setAdding((open) => !open)}>
                Add document
              </Button>
            ) : null}
          </div>
        ) : rows.length > 0 ? (
          <details className="mt-[var(--espacio-2)]">
            <summary className="tipo-ui cursor-pointer text-texto underline underline-offset-[var(--foco-separacion)]">Documents</summary>
            <div className="mt-[var(--espacio-2)]">{list}</div>
          </details>
        ) : null
      ) : (
        <>
          {rows.length === 0 ? <p className="tipo-ui text-texto-secundario">No linked documents yet.</p> : null}
          {list}
        </>
      )}
      {formVisible ? form : null}
    </section>
  );
}
