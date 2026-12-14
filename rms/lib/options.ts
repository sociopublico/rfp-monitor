export const INSTITUTION_STATUS = [
  ["active", "Active"],
  ["paused", "Paused"],
  ["archived", "Archived"],
] as const;

export const WATCH_STATUS = [
  ["si", "Yes"],
  ["otro", "Other"],
  ["no", "No"],
] as const;

export const FINDING_STATUS = [
  ["new", "New"],
  ["reviewing", "In review"],
  ["pursuing", "In progress"],
  ["dismissed", "Dismissed"],
] as const;

export const RELATIONSHIP = [
  ["former_client", "Former client"],
  ["potential_client", "Potential client"],
  ["client", "Client"],
  ["other", "Other"],
] as const;

export const RELATIONSHIP_STATUS = [
  ["prospect", "Prospect"],
  ["active", "Active"],
  ["warm", "Warm"],
  ["cold", "Cold"],
  ["inactive", "Inactive"],
] as const;

export const INTERACTION_TYPES = [
  ["email_sent", "Email sent"],
  ["email_received", "Email received"],
  ["meeting", "Meeting"],
  ["call", "Call"],
  ["linkedin", "LinkedIn"],
  ["event", "Event"],
  ["referral", "Introduction / referral"],
  ["informal", "Informal conversation"],
  ["other", "Other"],
] as const;

export const PROPOSAL_STATUS = [
  ["draft", "Draft"],
  ["sent", "Sent"],
  ["in_discussion", "In discussion"],
  ["under_review", "In review"],
  ["won", "Won"],
  ["lost", "Lost"],
  ["paused", "Paused"],
  ["cancelled", "Canceled"],
] as const;

export const OPEN_PROPOSAL_STATUSES = ["draft", "sent", "in_discussion", "under_review"] as const;

export const COUNTED_PROPOSAL_STATUSES = [...OPEN_PROPOSAL_STATUSES, "won", "lost"] as const;

export const YES_NO = [
  ["si", "Yes"],
  ["no", "No"],
] as const;

export const SUBMITTED = [
  ["si", "Yes"],
  ["no", "No"],
  ["tal vez", "Maybe"],
] as const;

export const PROPOSAL_ORIGIN = [
  ["activada_por_sp", "Activated by SP"],
  ["rfp", "RFP"],
  ["pedida_por_cliente", "Requested by the client"],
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
  if (value === true) return "Yes";
  if (value === false) return "No";
  return "—";
}

export const FOLLOWUP_TYPES = [
  ["follow_up", "Follow-up"],
  ["send_proposal", "Send proposal"],
  ["send_email", "Send email"],
  ["prep_meeting", "Prepare meeting"],
  ["contact", "Reach out"],
  ["review_document", "Review document"],
  ["other", "Other"],
] as const;

export const FOLLOWUP_STATUS = [
  ["pending", "Pending"],
  ["in_progress", "In progress"],
  ["completed", "Completed"],
  ["cancelled", "Canceled"],
] as const;

export const PRIORITIES = [
  ["low", "Low"],
  ["medium", "Medium"],
  ["high", "High"],
] as const;

export const DOCUMENT_TYPES = [
  ["propuesta", "Proposal"],
  ["portfolio", "Portfolio"],
  ["minuta", "Minutes"],
  ["brief", "Brief"],
  ["otro", "Other"],
] as const;

export const CURRENCIES = ["USD", "EUR", "ARS", "UYU"] as const;

export function labelOf(options: readonly (readonly [string, string])[], value: string | null | undefined) {
  return options.find(([key]) => key === value)?.[1] ?? value ?? "—";
}
