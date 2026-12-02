"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Notice } from "@/components/ui";
import { formatDate, todayKey } from "@/lib/format";
import { labelOf, PROPOSAL_STATUS } from "@/lib/options";
import { getSupabase } from "@/lib/supabase";

type Followup = { id: string; title: string; due_at: string | null; status: string };
type Contact = { id: string; full_name: string; email: string | null; created_at: string; last_contact_at: string | null };
type Interaction = { id: string; title: string; interaction_date: string };
type Proposal = {
  id: string;
  title: string;
  proposal_status: string;
  proposal_date: string | null;
  next_follow_up_at: string | null;
};

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-paper p-4">
      <h2 className="mb-3 text-sm font-medium text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Item({ href, title, meta }: { href: string; title: string; meta?: string }) {
  return (
    <li>
      <Link href={href} className="block rounded-lg px-2 py-1 hover:bg-canvas">
        <span className="text-sm text-navy">{title}</span>
        {meta ? <span className="mt-0.5 block text-xs text-muted">{meta}</span> : null}
      </Link>
    </li>
  );
}

export default function DashboardPage() {
  const [error, setError] = useState<string | null>(null);
  const [overdue, setOverdue] = useState<Followup[]>([]);
  const [upcoming, setUpcoming] = useState<Followup[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [stale, setStale] = useState<Contact[]>([]);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [active, setActive] = useState<Proposal[]>([]);
  const [waiting, setWaiting] = useState<Proposal[]>([]);
  const [noFollow, setNoFollow] = useState<Proposal[]>([]);
  const [oldSent, setOldSent] = useState<Proposal[]>([]);
  const [won, setWon] = useState(0);
  const [lost, setLost] = useState(0);

  useEffect(() => {
    const supabase = getSupabase();
    const today = todayKey();
    const week = new Date();
    week.setDate(week.getDate() + 7);
    const staleLimit = new Date();
    staleLimit.setDate(staleLimit.getDate() - 30);
    const oldLimit = new Date();
    oldLimit.setDate(oldLimit.getDate() - 15);
    const staleKey = staleLimit.toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
    const oldKey = oldLimit.toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });

    Promise.all([
      supabase.from("rms_followups").select("id,title,due_at,status").in("status", ["pending", "in_progress"]).order("due_at"),
      supabase.from("rms_contacts").select("id,full_name,email,created_at,last_contact_at").order("created_at", { ascending: false }).limit(6),
      supabase.from("rms_contacts").select("id,full_name,email,created_at,last_contact_at").or(`last_contact_at.is.null,last_contact_at.lt.${staleKey}`).limit(6),
      supabase.from("rms_interactions").select("id,title,interaction_date").order("interaction_date", { ascending: false }).limit(6),
      supabase.from("rms_proposals").select("id,title,proposal_status,proposal_date,next_follow_up_at").in("proposal_status", ["draft", "sent", "in_discussion", "under_review"]).order("updated_at", { ascending: false }).limit(8),
      supabase.from("rms_proposals").select("id", { count: "exact", head: true }).eq("proposal_status", "won"),
      supabase.from("rms_proposals").select("id", { count: "exact", head: true }).eq("proposal_status", "lost"),
    ]).then(([followups, recentContacts, staleContacts, recentInteractions, proposals, wonCount, lostCount]) => {
      const failure = [followups, recentContacts, staleContacts, recentInteractions, proposals, wonCount, lostCount].find((item) => item.error);
      if (failure?.error) {
        setError(failure.error.message);
        return;
      }
      const open = (followups.data ?? []) as Followup[];
      setOverdue(open.filter((row) => row.due_at && row.due_at.slice(0, 10) < today));
      setUpcoming(open.filter((row) => row.due_at && row.due_at.slice(0, 10) >= today && row.due_at.slice(0, 10) <= week.toISOString().slice(0, 10)));
      setContacts((recentContacts.data ?? []) as Contact[]);
      setStale((staleContacts.data ?? []) as Contact[]);
      setInteractions((recentInteractions.data ?? []) as Interaction[]);
      const rows = (proposals.data ?? []) as Proposal[];
      setActive(rows);
      setWaiting(rows.filter((row) => row.proposal_status === "sent"));
      setNoFollow(rows.filter((row) => !row.next_follow_up_at && row.proposal_status !== "draft"));
      setOldSent(rows.filter((row) => row.proposal_status === "sent" && row.proposal_date && row.proposal_date <= oldKey));
      setWon(wonCount.count ?? 0);
      setLost(lostCount.count ?? 0);
    });
  }, []);

  return (
    <div>
      <h1 className="mb-4 text-2xl font-medium text-ink">Hoy</h1>
      {error ? <Notice>{error}</Notice> : null}
      <div className="mb-4 flex gap-3 text-sm">
        <span className="rounded-lg bg-paper px-3 py-2">Ganadas: {won}</span>
        <span className="rounded-lg bg-paper px-3 py-2">Perdidas: {lost}</span>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Seguimientos vencidos">
          {overdue.length === 0 ? <p className="text-sm text-muted">Nada vencido.</p> : null}
          <ul>{overdue.map((row) => <Item key={row.id} href="/seguimiento/" title={row.title} meta={formatDate(row.due_at)} />)}</ul>
        </Card>
        <Card title="Próximos 7 días">
          {upcoming.length === 0 ? <p className="text-sm text-muted">Nada en la semana.</p> : null}
          <ul>{upcoming.map((row) => <Item key={row.id} href="/seguimiento/" title={row.title} meta={formatDate(row.due_at)} />)}</ul>
        </Card>
        <Card title="Propuestas activas">
          <ul>
            {active.map((row) => (
              <Item key={row.id} href={`/propuestas/ficha/?id=${row.id}`} title={row.title} meta={labelOf(PROPOSAL_STATUS, row.proposal_status)} />
            ))}
          </ul>
        </Card>
        <Card title="Enviadas sin respuesta">
          {waiting.length === 0 ? <p className="text-sm text-muted">No hay propuestas enviadas.</p> : null}
          <ul>{waiting.map((row) => <Item key={row.id} href={`/propuestas/ficha/?id=${row.id}`} title={row.title} meta={formatDate(row.proposal_date)} />)}</ul>
        </Card>
        <Card title="Enviadas hace más de 15 días">
          {oldSent.length === 0 ? <p className="text-sm text-muted">Ninguna.</p> : null}
          <ul>{oldSent.map((row) => <Item key={row.id} href={`/propuestas/ficha/?id=${row.id}`} title={row.title} meta={formatDate(row.proposal_date)} />)}</ul>
        </Card>
        <Card title="Sin próximo seguimiento">
          {noFollow.length === 0 ? <p className="text-sm text-muted">Todas tienen fecha.</p> : null}
          <ul>{noFollow.map((row) => <Item key={row.id} href={`/propuestas/ficha/?id=${row.id}`} title={row.title} />)}</ul>
        </Card>
        <Card title="Contactos nuevos">
          <ul>{contacts.map((row) => <Item key={row.id} href={`/contactos/ficha/?id=${row.id}`} title={row.full_name} meta={row.email ?? undefined} />)}</ul>
        </Card>
        <Card title="Contactos que piden atención">
          <ul>{stale.map((row) => <Item key={row.id} href={`/contactos/ficha/?id=${row.id}`} title={row.full_name} meta={row.last_contact_at ? `Último ${formatDate(row.last_contact_at)}` : "Sin contacto"} />)}</ul>
        </Card>
        <Card title="Últimas interacciones">
          <ul>{interactions.map((row) => <Item key={row.id} href="/interacciones/" title={row.title} meta={formatDate(row.interaction_date)} />)}</ul>
        </Card>
      </div>
    </div>
  );
}
