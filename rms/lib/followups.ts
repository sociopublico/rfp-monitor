import { plusDays } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";

export async function completeFollowup(id: string) {
  return getSupabase()
    .from("rms_followups")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", id);
}

export async function postponeFollowup(id: string, dueAt: string | null) {
  return getSupabase()
    .from("rms_followups")
    .update({ due_at: plusDays(dueAt, 7), status: "pending" })
    .eq("id", id);
}

export async function openFollowupContactIds() {
  const ids = new Set<string>();
  const pageSize = 1000;
  let from = 0;
  while (true) {
    const result = await getSupabase()
      .from("rms_followups")
      .select("contact_id")
      .in("status", ["pending", "in_progress"])
      .not("contact_id", "is", null)
      .range(from, from + pageSize - 1);
    if (result.error) throw new Error(result.error.message);
    const page = result.data ?? [];
    for (const row of page) ids.add(row.contact_id as string);
    if (page.length < pageSize) break;
    from += pageSize;
  }
  return ids;
}

export async function setFollowupStatus(id: string, status: string) {
  return getSupabase()
    .from("rms_followups")
    .update({
      status,
      completed_at: status === "completed" ? new Date().toISOString() : null,
    })
    .eq("id", id);
}
