"use client";

import { Button, Empty, Field, Notice, PageHeader, controlClass } from "@/components/ui";

type Item = { id: string; name: string };

export function NameCatalog({
  title,
  createLabel,
  nameLabel,
  removeHint,
  empty,
  items,
  name,
  onName,
  draft,
  onDraft,
  canWrite,
  editingId,
  deletingId,
  onCreate,
  onStartRename,
  onRename,
  onStartRemove,
  onRemove,
  onCancelEdit,
  onCancelRemove,
  error,
}: {
  title: string;
  createLabel: string;
  nameLabel: string;
  removeHint: string;
  empty: string;
  items: Item[];
  name: string;
  onName: (value: string) => void;
  draft: string;
  onDraft: (value: string) => void;
  canWrite: boolean;
  editingId: string | null;
  deletingId: string | null;
  onCreate: () => void;
  onStartRename: (item: Item) => void;
  onRename: (item: Item) => void;
  onStartRemove: (item: Item) => void;
  onRemove: (item: Item) => void;
  onCancelEdit: () => void;
  onCancelRemove: () => void;
  error: string | null;
}) {
  return (
    <div>
      <PageHeader title={title} />
      {error ? <Notice>{error}</Notice> : null}
      {canWrite ? (
        <div className="mb-[var(--espacio-4)] flex max-w-md gap-[var(--espacio-2)]">
          <Field label={createLabel}>
            <input className={controlClass} value={name} onChange={(event) => onName(event.target.value)} />
          </Field>
          <div className="self-end">
            <Button onClick={onCreate}>Create</Button>
          </div>
        </div>
      ) : null}
      {items.length === 0 ? <Empty title={empty} /> : (
        <ul className="record-list border border-borde">
          {items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-[var(--espacio-3)] px-[var(--espacio-4)] py-[var(--espacio-3)]">
              {deletingId === item.id ? (
                <>
                  <span className="min-w-0">
                    <span className="tipo-ui text-texto">{item.name}</span>
                    <span className="tipo-ui mt-[var(--espacio-1)] block text-texto-secundario">{removeHint}</span>
                  </span>
                  <span className="flex shrink-0 gap-[var(--espacio-2)]">
                    <Button variant="danger" onClick={() => onRemove(item)}>Delete</Button>
                    <Button variant="ghost" onClick={onCancelRemove}>Cancel</Button>
                  </span>
                </>
              ) : editingId === item.id ? (
                <form
                  className="flex min-w-0 flex-1 items-center gap-[var(--espacio-2)]"
                  onSubmit={(event) => {
                    event.preventDefault();
                    onRename(item);
                  }}
                >
                  <input
                    className={controlClass}
                    value={draft}
                    autoFocus
                    aria-label={nameLabel}
                    onChange={(event) => onDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") onCancelEdit();
                    }}
                  />
                  <Button type="submit">Save</Button>
                  <Button variant="ghost" onClick={onCancelEdit}>Cancel</Button>
                </form>
              ) : (
                <>
                  <span className="tipo-ui">{item.name}</span>
                  {canWrite ? (
                    <span className="flex shrink-0 gap-[var(--espacio-2)]">
                      <Button variant="ghost" onClick={() => onStartRename(item)}>Edit</Button>
                      <Button variant="danger" onClick={() => onStartRemove(item)}>Delete</Button>
                    </span>
                  ) : null}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
