export function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = value.length <= 10 ? new Date(`${value}T12:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" });
}

export function todayKey() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
}

export function dateKey(value: string) {
  const date = value.length <= 10 ? new Date(`${value}T12:00:00`) : new Date(value);
  return date.toLocaleDateString("en-CA", { timeZone: "America/Argentina/Buenos_Aires" });
}

export function plusDays(iso: string | null, days: number) {
  const base = iso ? new Date(iso) : new Date();
  base.setDate(base.getDate() + days);
  return base.toISOString();
}

export function memberLabel(members: { id: string; email: string | null }[], id: string | null | undefined) {
  if (!id) return "—";
  return members.find((member) => member.id === id)?.email ?? "alguien del equipo";
}

export function money(amount: number | string | null | undefined, currency: string | null | undefined) {
  if (amount === null || amount === undefined || amount === "") return "—";
  const number = typeof amount === "number" ? amount : Number(amount);
  if (Number.isNaN(number)) return "—";
  return `${currency ?? ""} ${number.toLocaleString("es-AR")}`.trim();
}

export function likeTerm(raw: string) {
  return raw.trim().replace(/[%_,()]/g, "").slice(0, 80);
}

export function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}
