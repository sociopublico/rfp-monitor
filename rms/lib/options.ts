export const INSTITUTION_STATUS = [
  ["active", "Activa"],
  ["paused", "Pausada"],
  ["archived", "Archivada"],
] as const;

export const WATCH_STATUS = [
  ["si", "Sí"],
  ["otro", "Otro"],
  ["no", "No"],
] as const;

export const FINDING_STATUS = [
  ["new", "Nuevo"],
  ["reviewing", "En revisión"],
  ["pursuing", "En curso"],
  ["dismissed", "Descartado"],
] as const;

export const RELATIONSHIP_STATUS = [
  ["prospect", "Prospecto"],
  ["active", "Activo"],
  ["warm", "Tibio"],
  ["cold", "Frío"],
  ["inactive", "Inactivo"],
] as const;

export const INTERACTION_TYPES = [
  ["email_sent", "Email enviado"],
  ["email_received", "Email recibido"],
  ["meeting", "Reunión"],
  ["call", "Llamada"],
  ["linkedin", "LinkedIn"],
  ["event", "Evento"],
  ["referral", "Introducción / referido"],
  ["informal", "Conversación informal"],
  ["other", "Otro"],
] as const;

export const PROPOSAL_STATUS = [
  ["draft", "Borrador"],
  ["sent", "Enviada"],
  ["in_discussion", "En conversación"],
  ["under_review", "En revisión"],
  ["won", "Ganada"],
  ["lost", "Perdida"],
  ["paused", "Pausada"],
  ["cancelled", "Cancelada"],
] as const;

export const YES_NO = [
  ["si", "Sí"],
  ["no", "No"],
] as const;

export const PROPOSAL_ORIGIN = [
  ["activada_por_sp", "Activada por SP"],
  ["rfp", "RFP"],
  ["pedida_por_cliente", "Pedida por el cliente"],
] as const;

export function yesNoKey(value: boolean | null | undefined) {
  if (value === true) return "si";
  if (value === false) return "no";
  return "";
}

export function yesNoValue(value: string): boolean | null {
  if (value === "si") return true;
  if (value === "no") return false;
  return null;
}

export function yesNoLabel(value: boolean | null | undefined) {
  if (value === true) return "Sí";
  if (value === false) return "No";
  return "—";
}

export const FOLLOWUP_TYPES = [
  ["follow_up", "Follow-up"],
  ["send_proposal", "Enviar propuesta"],
  ["prep_meeting", "Preparar reunión"],
  ["contact", "Contactar"],
  ["review_document", "Revisar documento"],
  ["other", "Otro"],
] as const;

export const FOLLOWUP_STATUS = [
  ["pending", "Pendiente"],
  ["in_progress", "En curso"],
  ["completed", "Completada"],
  ["cancelled", "Cancelada"],
] as const;

export const PRIORITIES = [
  ["low", "Baja"],
  ["medium", "Media"],
  ["high", "Alta"],
] as const;

export const DOCUMENT_TYPES = [
  ["propuesta", "Propuesta"],
  ["portfolio", "Portfolio"],
  ["minuta", "Minuta"],
  ["brief", "Brief"],
  ["otro", "Otro"],
] as const;

export const CURRENCIES = ["USD", "EUR", "ARS", "UYU"] as const;

export function labelOf(options: readonly (readonly [string, string])[], value: string | null | undefined) {
  return options.find(([key]) => key === value)?.[1] ?? value ?? "—";
}
