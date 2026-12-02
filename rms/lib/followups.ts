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

export async function setFollowupStatus(id: string, status: string) {
  return getSupabase()
    .from("rms_followups")
    .update({
      status,
      completed_at: status === "completed" ? new Date().toISOString() : null,
    })
    .eq("id", id);
}
