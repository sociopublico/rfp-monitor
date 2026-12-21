"use client";

import { useState } from "react";
import { DefinitionList, FilterBar, NameCatalog, RecordHeader, RecordList, Section } from "@/components/page";
import { DueChip, FollowupChip, InstitutionChip, PriorityChip, ProposalChip, RelationshipChip } from "@/components/status";
import { Button, Chip, Empty, Field, IconButton, Notice, PageHeader, Pager, PencilIcon, RemoveIcon, Tabs, TextLink, controlClass } from "@/components/ui";

const NEUTRALS = [
  ["blanco", "var(--blanco)"],
  ["gris claro", "var(--gris-claro)"],
  ["casi negro", "var(--casi-negro)"],
  ["gris oscuro", "var(--gris-oscuro)"],
  ["texto secundario", "var(--texto-secundario)"],
] as const;

const ACCENTS = [
  ["verde frío", "var(--verde-frio)", "var(--verde-frio-claro)"],
  ["azul", "var(--azul)", "var(--azul-claro)"],
  ["amarillo", "var(--amarillo)", "var(--amarillo-claro)"],
  ["naranja", "var(--naranja)", "var(--naranja-claro)"],
  ["rosa", "var(--rosa)", "var(--rosa-claro)"],
  ["violeta", "var(--violeta)", "var(--violeta-claro)"],
  ["verde cálido", "var(--verde-calido)", "var(--verde-calido-claro)"],
] as const;

function Swatch({ name, color }: { name: string; color: string }) {
  return (
    <div>
      <div style={{ background: color, height: 48, border: "1px solid var(--borde)" }} />
      <p className="tipo-etiqueta mt-1 text-texto">{name}</p>
    </div>
  );
}

function KitHeading({ title, origin, note }: { title: string; origin: "library" | "app"; note?: string }) {
  return (
    <div className="mb-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="tipo-subtitulo">{title}</h2>
        <Chip tone={origin === "library" ? "info" : "neutral"}>{origin === "library" ? "Library" : "App"}</Chip>
      </div>
      {note ? <p className="tipo-ui mt-1 text-texto-secundario">{note}</p> : null}
    </div>
  );
}

export default function UiKitPage() {
  return (
    <div className="space-y-8 bg-fondo text-texto">
      <header>
        <h1 className="tipo-titulo">UI kit</h1>
        <p className="tipo-bajada mt-2 text-texto-secundario">Muestras de la identidad. No está en el menú. Cada bloque dice si sale de la librería @sociopublico/ui-interna o si es de esta app.</p>
      </header>
      <p className="tipo-etiqueta text-texto-secundario">From the library</p>
      <section>
        <KitHeading title="Neutros" origin="library" note="Tokens de la librería." />
        <div className="grid grid-cols-2 gap-3 min-[720px]:grid-cols-5">
          {NEUTRALS.map(([name, color]) => (
            <Swatch key={name} name={name} color={color} />
          ))}
        </div>
      </section>
      <section>
        <KitHeading title="Acentos" origin="library" note="Tokens de la librería." />
        <div className="grid grid-cols-2 gap-3 min-[720px]:grid-cols-4">
          {ACCENTS.map(([name, saturated, light]) => (
            <div key={name}>
              <div className="grid grid-cols-2">
                <div style={{ background: saturated, height: 48 }} />
                <div style={{ background: light, height: 48, border: "1px solid var(--borde)" }} />
              </div>
              <p className="tipo-etiqueta mt-1">{name}</p>
            </div>
          ))}
        </div>
      </section>
      <section>
        <KitHeading title="Tipo" origin="library" note="Clases de la librería. Las familias las carga esta app." />
        <p className="tipo-titulo">Título Geist</p>
        <p className="tipo-subtitulo">Subtítulo Geist</p>
        <p className="tipo-bajada">Bajada Geist</p>
        <p className="tipo-ui">Interfaz Geist</p>
        <p className="tipo-ui-fuerte">Interfaz fuerte</p>
        <p className="tipo-parrafo">Párrafo en STIX Two Text, para lectura sostenida de una descripción.</p>
        <p className="tipo-dato">dato 14</p>
        <p className="tipo-etiqueta">etiqueta</p>
      </section>
      <Catalog />
    </div>
  );
}

function Catalog() {
  const [tab, setTab] = useState("one");
  const [page, setPage] = useState(0);
  const [name, setName] = useState("");
  const [draft, setDraft] = useState("Alpha");
  const [items, setItems] = useState([{ id: "1", name: "Alpha" }, { id: "2", name: "Beta" }]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  return (
    <div className="space-y-8">
      <section>
        <KitHeading title="Button" origin="library" note="Ghost es el alias de esta app para secondary." />
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button disabled>Disabled</Button>
          <Button loading>Saving…</Button>
          <Button href="/ui-kit/">Link</Button>
          <Button label="Edit">+</Button>
        </div>
      </section>
      <section>
        <KitHeading title="Field" origin="library" />
        <div className="grid max-w-xl gap-3">
          <Field label="Default">
            <input className={controlClass} placeholder="Placeholder" />
          </Field>
          <Field label="With value" hint="Hint stays secondary.">
            <input className={controlClass} defaultValue="Filled" />
          </Field>
          <Field label="Error" error="This value is required.">
            <input className={controlClass} defaultValue="Wrong" />
          </Field>
          <Field label="Disabled">
            <input className={controlClass} disabled defaultValue="Off" />
          </Field>
        </div>
      </section>
      <section>
        <KitHeading title="Notice, Empty, Chip, TextLink" origin="library" />
        <div className="flex flex-col gap-3">
          <Notice tone="info" label="Info">Information.</Notice>
          <Notice tone="ok" label="Ok">Saved.</Notice>
          <Notice tone="aviso" label="Aviso">Check this.</Notice>
          <Notice tone="error">Something failed.</Notice>
          <Empty title="Nothing here" detail="Detail in secondary text." />
          <div className="flex flex-wrap gap-2">
            <Chip tone="neutral">Neutral</Chip>
            <Chip tone="info">Info</Chip>
            <Chip tone="ok">Ok</Chip>
            <Chip tone="aviso">Aviso</Chip>
            <Chip tone="error">Error</Chip>
            <Chip tone="violet">Violet</Chip>
          </div>
          <TextLink href="/ui-kit/">Text link</TextLink>
        </div>
      </section>
      <section>
        <KitHeading title="Tabs, PageHeader, Pager" origin="library" />
        <Tabs tabs={[{ id: "one", label: "One", count: 2 }, { id: "two", label: "Two" }]} value={tab} onChange={setTab} />
        <PageHeader title="Page title" action={{ href: "/ui-kit/", label: "New" }} />
        <Pager page={page} count={25} pageSize={10} onPage={setPage} />
      </section>
      <p className="tipo-etiqueta text-texto-secundario">From the app</p>
      <section>
        <KitHeading title="IconButton" origin="app" note="Acción chica de una fila. La librería no la exporta." />
        <div className="flex flex-wrap items-center gap-3">
          <IconButton label="Edit"><PencilIcon /></IconButton>
          <IconButton label="Remove"><RemoveIcon /></IconButton>
        </div>
      </section>
      <section>
        <KitHeading title="Status" origin="app" note="Usan Chip de la librería. El tono de cada estado lo decide esta app." />
        <div className="flex flex-wrap gap-2">
          <ProposalChip status="won" />
          <ProposalChip status="in_process" />
          <ProposalChip status="lost" />
          <ProposalChip status="cancelled" />
          <ProposalChip status="draft" />
          <InstitutionChip status="active" />
          <InstitutionChip status="paused" />
          <InstitutionChip status="archived" />
          <RelationshipChip status="active" />
          <RelationshipChip status="warm" />
          <RelationshipChip status="cold" />
          <RelationshipChip status="inactive" />
          <FollowupChip status="completed" />
          <FollowupChip status="in_progress" />
          <FollowupChip status="pending" />
          <FollowupChip status="cancelled" />
          <PriorityChip priority="high" />
          <PriorityChip priority="medium" />
          <DueChip tone="overdue">Overdue</DueChip>
          <DueChip tone="today">Today</DueChip>
          <DueChip tone="upcoming">In 3 days</DueChip>
          <DueChip tone="none">No date</DueChip>
        </div>
      </section>
      <section>
        <KitHeading title="Section" origin="app" />
        <Section title="Section" action={<TextLink href="/ui-kit/">Action</TextLink>}>
          <p className="tipo-ui">Section body.</p>
        </Section>
      </section>
      <section>
        <KitHeading title="RecordHeader" origin="app" note="Usa PageHeader de la librería, con la meta en la bajada. Las acciones quedan arriba a la derecha." />
        <RecordHeader title="Record" meta="Secondary meta" actions={<Button variant="secondary" label="Edit">Edit</Button>} />
      </section>
      <section>
        <KitHeading title="DefinitionList" origin="app" />
        <DefinitionList items={[{ term: "Institution", description: "Example" }, { term: "Date", description: "15 Dec 2026" }]} />
      </section>
      <section>
        <KitHeading title="FilterBar" origin="app" />
        <FilterBar>
          <Field label="Status">
            <select className={controlClass} defaultValue=""><option value="">Any</option></select>
          </Field>
        </FilterBar>
      </section>
      <section>
        <KitHeading title="RecordList" origin="app" />
        <div className="space-y-3">
          <RecordList loaded={false} />
          <RecordList loaded error="Could not load." />
          <RecordList loaded empty="No rows." />
          <RecordList loaded>
            <li className="px-4 py-3">First row</li>
            <li className="px-4 py-3">Second row</li>
          </RecordList>
        </div>
      </section>
      <section>
        <KitHeading title="NameCatalog" origin="app" />
        <NameCatalog
        title="Catalog"
        createLabel="New item"
        nameLabel="Item name"
        removeHint="This removes the sample only."
        empty="No items."
        items={items}
        name={name}
        onName={setName}
        draft={draft}
        onDraft={setDraft}
        canWrite
        editingId={editingId}
        deletingId={deletingId}
        onCreate={() => {
          const next = name.trim();
          if (!next) return;
          setItems((current) => [...current, { id: String(Date.now()), name: next }]);
          setName("");
        }}
        onStartRename={(item) => {
          setDeletingId(null);
          setEditingId(item.id);
          setDraft(item.name);
        }}
        onRename={(item) => {
          setItems((current) => current.map((row) => (row.id === item.id ? { ...row, name: draft } : row)));
          setEditingId(null);
        }}
        onStartRemove={(item) => {
          setEditingId(null);
          setDeletingId(item.id);
        }}
        onRemove={(item) => {
          setItems((current) => current.filter((row) => row.id !== item.id));
          setDeletingId(null);
        }}
        onCancelEdit={() => setEditingId(null)}
        onCancelRemove={() => setDeletingId(null)}
        error={null}
      />
      </section>
    </div>
  );
}
