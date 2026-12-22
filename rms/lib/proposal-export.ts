import { COUNTED_PROPOSAL_STATUSES, PROPOSAL_ORIGIN, PROPOSAL_STATUS, SUBMITTED, labelOf, yesNoLabel } from "@/lib/options";
import { memberLabel } from "@/lib/format";
import { one } from "@/lib/records";
import { getSupabase } from "@/lib/supabase";

const PAGE = 1000;

export type ProposalExportFilters = {
  status: string;
  term: string;
  institution: string;
  owner: string;
  from: string;
  to: string;
};

type ContactEmbed = { full_name: string } | { full_name: string }[] | null;
type ServiceEmbed = { name: string } | { name: string }[] | null;

type ExportRow = {
  title: string;
  proposal_status: string | null;
  proposal_date: string | null;
  submission_deadline: string | null;
  questions_deadline: string | null;
  amount: number | null;
  contract_amount: number | null;
  currency: string | null;
  competitiva: boolean | null;
  origen: string | null;
  presentamos: string | null;
  description: string | null;
  notes: string | null;
  owner_user_id: string | null;
  rms_institutions: { name: string } | { name: string }[] | null;
  rms_proposal_contacts: { rms_contacts: ContactEmbed } | { rms_contacts: ContactEmbed }[] | null;
  rms_proposal_services: { rms_services: ServiceEmbed } | { rms_services: ServiceEmbed }[] | null;
};

const HEADERS = [
  "Title",
  "Institution",
  "Status",
  "Proposal date",
  "Questions deadline",
  "Submission deadline",
  "Budget",
  "Budget by contract",
  "Currency",
  "Origin",
  "Competitive",
  "Should we apply?",
  "Owner",
  "Services",
  "Contacts",
  "Description",
  "Notes",
];

function listOf<T>(value: T | T[] | null | undefined): T[] {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

function csvLabel(options: readonly (readonly [string, string])[], value: string | null | undefined) {
  if (!value) return "";
  const label = labelOf(options, value);
  return label === "—" ? "" : label;
}

function csvYesNo(value: boolean | null | undefined) {
  const label = yesNoLabel(value);
  return label === "—" ? "" : label;
}

function csvText(value: string | number | null | undefined) {
  if (value === null || value === undefined) return "";
  return String(value);
}

function namesOf(row: ExportRow) {
  const services = listOf(row.rms_proposal_services)
    .map((item) => one(item.rms_services)?.name)
    .filter((name): name is string => Boolean(name))
    .sort((left, right) => left.localeCompare(right));
  const contacts = listOf(row.rms_proposal_contacts)
    .map((item) => one(item.rms_contacts)?.full_name)
    .filter((name): name is string => Boolean(name))
    .sort((left, right) => left.localeCompare(right));
  return { services: services.join(", "), contacts: contacts.join(", ") };
}

function applyFilters<Q extends {
  in: (column: string, values: string[]) => Q;
  eq: (column: string, value: string) => Q;
  ilike: (column: string, value: string) => Q;
  gte: (column: string, value: string) => Q;
  lte: (column: string, value: string) => Q;
}>(query: Q, filters: ProposalExportFilters) {
  let next = query;
  if (filters.status === "counted") next = next.in("proposal_status", [...COUNTED_PROPOSAL_STATUSES]);
  else if (filters.status) next = next.eq("proposal_status", filters.status);
  if (filters.term) next = next.ilike("title", `%${filters.term}%`);
  if (filters.institution) next = next.eq("institution_id", filters.institution);
  if (filters.owner) next = next.eq("owner_user_id", filters.owner);
  if (filters.from) next = next.gte("proposal_date", filters.from);
  if (filters.to) next = next.lte("proposal_date", filters.to);
  return next;
}

export async function loadProposalExportRows(
  filters: ProposalExportFilters,
  members: { id: string; email: string | null; display_name?: string | null }[],
) {
  const rows: ExportRow[] = [];
  for (let from = 0; ; from += PAGE) {
    let query = getSupabase()
      .from("rms_proposals")
      .select("title,proposal_status,proposal_date,submission_deadline,questions_deadline,amount,contract_amount,currency,competitiva,origen,presentamos,description,notes,owner_user_id,rms_institutions(name),rms_proposal_contacts(rms_contacts(full_name)),rms_proposal_services(rms_services(name))")
      .order("updated_at", { ascending: false });
    query = applyFilters(query, filters);
    const result = await query.range(from, from + PAGE - 1);
    if (result.error) throw new Error(result.error.message);
    const chunk = (result.data ?? []) as unknown as ExportRow[];
    rows.push(...chunk);
    if (chunk.length < PAGE) break;
  }
  return rows.map((row) => {
    const names = namesOf(row);
    return [
      row.title,
      one(row.rms_institutions)?.name ?? "",
      csvLabel(PROPOSAL_STATUS, row.proposal_status),
      csvText(row.proposal_date),
      csvText(row.questions_deadline),
      csvText(row.submission_deadline),
      csvText(row.amount),
      csvText(row.contract_amount),
      csvText(row.currency),
      csvLabel(PROPOSAL_ORIGIN, row.origen),
      csvYesNo(row.competitiva),
      csvLabel(SUBMITTED, row.presentamos),
      row.owner_user_id ? memberLabel(members, row.owner_user_id) : "",
      names.services,
      names.contacts,
      csvText(row.description),
      csvText(row.notes),
    ];
  });
}

export function proposalExportCsv(rows: string[][]) {
  return { headers: HEADERS, rows };
}
