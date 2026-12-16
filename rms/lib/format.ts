export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = value.length <= 10 ? new Date(`${value}T12:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const [year, month, day] = date.toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).split("-");
  return `${day}-${month}-${year}`;
}

export function todayKey() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
}

export function dateKey(value: string) {
  const date = value.length <= 10 ? new Date(`${value}T12:00:00`) : new Date(value);
  return date.toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
}

export function googleCalendarUrl(title: string, isoDate: string, details?: string) {
  const day = isoDate.slice(0, 10);
  const start = day.split("-").join("");
  const end = addDaysKey(day, 1).split("-").join("");
  const params = new URLSearchParams({ action: "TEMPLATE", text: title, dates: `${start}/${end}` });
  if (details) params.set("details", details);
  return `https://calendar.google.com/calendar/render?${params}`;
}

export function deadlineWindow(today = todayKey(), before = 10, after = 5) {
  return { from: addDaysKey(today, -after), to: addDaysKey(today, before) };
}

export function deadlinePhrase(value: string, today = todayKey()) {
  const days = Math.round((Date.parse(`${dateKey(value)}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Closed yesterday";
  if (days < 0) return `Closed ${-days} days ago`;
  return `In ${days} days`;
}

export function addDaysKey(from: string, days: number) {
  const [year, month, day] = from.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function addMonthsKey(from: string, months: number) {
  const [year, month, day] = from.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  const clamped = Math.min(day, lastDay);
  return new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), clamped)).toISOString().slice(0, 10);
}

export type DueTone = "overdue" | "today" | "upcoming" | "none";

export function dueTone(value: string | null | undefined, today = todayKey()): DueTone {
  if (!value) return "none";
  const key = dateKey(value);
  if (key < today) return "overdue";
  if (key === today) return "today";
  return "upcoming";
}

export function dueTextClass(tone: DueTone) {
  if (tone === "overdue") return "font-medium text-danger";
  if (tone === "today") return "font-medium text-orange";
  return "text-muted";
}

export function relativeDue(value: string | null | undefined, today = todayKey()) {
  if (!value) return "No date";
  const key = dateKey(value);
  const days = Math.round((Date.parse(`${key}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Overdue yesterday";
  if (days < 0) return `${-days} days overdue`;
  return `In ${days} days`;
}

export function plusDays(iso: string | null, days: number) {
  const base = iso ? new Date(iso) : new Date();
  base.setDate(base.getDate() + days);
  return base.toISOString();
}

export function memberName(member: { email: string | null; display_name?: string | null } | null | undefined) {
  return member?.display_name || member?.email || "someone on the team";
}

export function memberLabel(members: { id: string; email: string | null; display_name?: string | null }[], id: string | null | undefined) {
  if (!id) return "—";
  return memberName(members.find((member) => member.id === id));
}

export function money(amount: number | string | null | undefined, currency: string | null | undefined) {
  if (amount === null || amount === undefined || amount === "") return "—";
  const number = typeof amount === "number" ? amount : Number(amount);
  if (Number.isNaN(number)) return "—";
  return `${currency ?? ""} ${number.toLocaleString("en-US")}`.trim();
}

export function likeTerm(raw: string) {
  return raw.trim().replace(/[%_,()]/g, "").slice(0, 80);
}

export function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}
