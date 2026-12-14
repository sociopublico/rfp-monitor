import { addMonthsKey, dateKey, todayKey } from "@/lib/format";

export type Engagement = "active" | "warm" | "cold" | "inactive";

// Calendar months in the same date key the rest of the CRM uses (ART).
// Less than 1 month is active. The boundary day belongs to the older band:
// exactly 1 month is warm, exactly 2 is cold, exactly 3 is inactive.
export function engagementOf(lastDate: string | null | undefined, today = todayKey()): Engagement | null {
  if (!lastDate) return null;
  const key = dateKey(lastDate);
  if (key > addMonthsKey(today, -1)) return "active";
  if (key > addMonthsKey(today, -2)) return "warm";
  if (key > addMonthsKey(today, -3)) return "cold";
  return "inactive";
}
