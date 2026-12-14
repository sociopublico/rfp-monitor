import { getSupabase } from "@/lib/supabase";

const PAGE = 1000;
const CHUNK = 100;

async function rowsIn<T>(table: "rms_interaction_contacts" | "rms_interactions", column: string, ids: string[], select: string) {
  const collected: T[] = [];
  for (let index = 0; index < ids.length; index += CHUNK) {
    const slice = ids.slice(index, index + CHUNK);
    let from = 0;
    while (true) {
      const result = await getSupabase().from(table).select(select).in(column, slice).range(from, from + PAGE - 1);
      if (result.error) throw new Error(result.error.message);
      const page = (result.data ?? []) as T[];
      collected.push(...page);
      if (page.length < PAGE) break;
      from += PAGE;
    }
  }
  return collected;
}

export async function lastInteractionDates(contactIds: string[]) {
  const unique = [...new Set(contactIds)];
  const dates: Record<string, string | null> = {};
  for (const id of unique) dates[id] = null;
  if (unique.length === 0) return dates;

  const links = await rowsIn<{ contact_id: string; interaction_id: string }>(
    "rms_interaction_contacts",
    "contact_id",
    unique,
    "contact_id,interaction_id",
  );
  const interactionIds = [...new Set(links.map((link) => link.interaction_id))];
  const interactions = await rowsIn<{ id: string; interaction_date: string }>(
    "rms_interactions",
    "id",
    interactionIds,
    "id,interaction_date",
  );
  const byInteraction = new Map(interactions.map((row) => [row.id, row.interaction_date]));
  for (const link of links) {
    const date = byInteraction.get(link.interaction_id);
    if (!date) continue;
    const current = dates[link.contact_id];
    if (!current || date > current) dates[link.contact_id] = date;
  }
  return dates;
}
