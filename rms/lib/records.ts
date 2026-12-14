export function one<T>(value: T | T[] | null | undefined): T | null {
  if (value == null) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export type FollowupOrigin = {
  interaction_type: string;
  title: string;
  interaction_date: string;
};

export type FollowupLink = {
  contact_id: string | null;
  institution_id: string | null;
  proposal_id: string | null;
  rms_contacts?: { full_name: string } | { full_name: string }[] | null;
  rms_institutions?: { name: string } | { name: string }[] | null;
  rms_proposals?: { title: string } | { title: string }[] | null;
  rms_interactions?: FollowupOrigin | FollowupOrigin[] | null;
};

export const FOLLOWUP_LINK_SELECT =
  "id,title,description,task_type,due_at,priority,status,assigned_to,contact_id,institution_id,proposal_id,rms_contacts(full_name),rms_institutions(name),rms_proposals(title),rms_interactions(interaction_type,title,interaction_date)";

export function followupOriginHref(row: FollowupLink): string | null {
  if (!one(row.rms_interactions)) return null;
  if (row.contact_id) return `/contactos/ficha/?id=${row.contact_id}`;
  if (row.institution_id) return `/instituciones/ficha/?id=${row.institution_id}`;
  return null;
}

export function followupTarget(row: FollowupLink): { href: string; label: string } | null {
  const contact = one(row.rms_contacts)?.full_name;
  if (row.contact_id) return { href: `/contactos/ficha/?id=${row.contact_id}`, label: contact || "Contact" };
  const proposal = one(row.rms_proposals)?.title;
  if (row.proposal_id) return { href: `/propuestas/ficha/?id=${row.proposal_id}`, label: proposal || "Proposal" };
  const institution = one(row.rms_institutions)?.name;
  if (row.institution_id) return { href: `/instituciones/ficha/?id=${row.institution_id}`, label: institution || "Institution" };
  return null;
}
