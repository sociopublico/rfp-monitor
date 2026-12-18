import { HTTP_URL_ERROR, httpUrlError } from "@/lib/http-url";

export const IMPORT_FIELDS = [
  ["institution_name", "Institution"],
  ["website", "Website"],
  ["institution_type", "Type"],
  ["sector", "Sector"],
  ["institution_notes", "Notes"],
  ["rfp_url", "RFP URL"],
  ["rfp_watch", "Has an RFP site"],
  ["contact_first_name", "First name"],
  ["contact_last_name", "Last name"],
  ["contact_email", "Email"],
  ["contact_phone", "Phone"],
  ["contact_job", "Job title"],
  ["proposal_title", "Proposal"],
  ["proposal_amount", "Budget"],
  ["proposal_currency", "Currency"],
  ["proposal_date", "Proposal date"],
  ["proposal_notes", "Proposal notes"],
] as const;

export type ImportField = (typeof IMPORT_FIELDS)[number][0];

const GUESSES: [RegExp, ImportField][] = [
  [/tiene sitio|has an rfp site|rfp site/i, "rfp_watch"],
  [/^link$/i, "rfp_url"],
  [/mail|correo|e-?mail/i, "contact_email"],
  [/apellido|last name|surname/i, "contact_last_name"],
  [/tel[eé]fono|phone/i, "contact_phone"],
  [/cargo|puesto|job title|position/i, "contact_job"],
  [/fecha de propuesta|proposal date/i, "proposal_date"],
  [/notas de propuesta|proposal notes/i, "proposal_notes"],
  [/propuesta|proposal/i, "proposal_title"],
  [/monto|amount|budget/i, "proposal_amount"],
  [/moneda|currency/i, "proposal_currency"],
  [/sector/i, "sector"],
  [/tipo|type/i, "institution_type"],
  [/nota|comentario|notes|comment/i, "institution_notes"],
  [/web|website/i, "website"],
  [/url/i, "rfp_url"],
  [/instituc|organiz|organi/i, "institution_name"],
  [/^nombre$|^name$/i, "institution_name"],
  [/contacto|persona|first name|contact/i, "contact_first_name"],
];

export function guessField(header: string): ImportField | "" {
  const clean = header.trim();
  for (const [pattern, field] of GUESSES) {
    if (pattern.test(clean)) return field;
  }
  return "";
}

export function normalizeName(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("es");
}

export function normalizeWatch(value: string) {
  const text = value.trim().toLocaleLowerCase("es");
  if (!text) return null;
  if (text === "si" || text === "sí" || text === "yes") return "si";
  if (text === "otro" || text === "other") return "otro";
  if (text === "no") return "no";
  return null;
}

export function parseLooseDate(value: string) {
  const text = value.trim();
  if (!text) return null;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/.exec(text);
  if (dmy) {
    const day = dmy[1].padStart(2, "0");
    const month = dmy[2].padStart(2, "0");
    return `${dmy[3]}-${month}-${day}`;
  }
  return null;
}

export type MappedRow = Partial<Record<ImportField, string>>;

export function mapTable(headers: string[], rows: string[][], mapping: Record<number, ImportField | "">) {
  return rows.map((row, index) => {
    const mapped: MappedRow = {};
    headers.forEach((_, column) => {
      const field = mapping[column];
      if (!field) return;
      mapped[field] = row[column]?.trim() ?? "";
    });
    return { rowNumber: index + 2, mapped };
  });
}

export type ExistingIndex = {
  institutions: Map<string, string>;
  emails: Set<string>;
  contactKeys: Set<string>;
  sourceUrls: Set<string>;
  proposals: Set<string>;
};

export type PlanItem = {
  kind: "institution" | "source" | "contact" | "proposal";
  label: string;
  create: boolean;
  reason: string;
  rowNumber: number;
  payload: Record<string, string | null>;
};

function filled(row: MappedRow) {
  return Object.values(row).some((value) => (value ?? "").trim().length > 0);
}

export function buildImportPlan(
  rows: { rowNumber: number; mapped: MappedRow }[],
  existing: ExistingIndex,
): PlanItem[] {
  const items: PlanItem[] = [];
  const seenInstitutions = new Map(existing.institutions);
  const seenEmails = new Set(existing.emails);
  const seenContacts = new Set(existing.contactKeys);
  const seenUrls = new Set(existing.sourceUrls);
  const seenProposals = new Set(existing.proposals);
  const queuedInstitutions = new Set<string>();

  for (const { rowNumber, mapped } of rows) {
    if (!filled(mapped)) continue;
    const name = (mapped.institution_name ?? "").trim();
    const key = normalizeName(name);
    const url = (mapped.rfp_url ?? "").trim();
    const email = (mapped.contact_email ?? "").trim().toLowerCase();
    const first = (mapped.contact_first_name ?? "").trim();
    const last = (mapped.contact_last_name ?? "").trim();
    const proposal = (mapped.proposal_title ?? "").trim();
    const wantsChild = Boolean(url || email || first || proposal);

    if (!key && wantsChild) {
      items.push({
        kind: "institution",
        label: `Row ${rowNumber}`,
        create: false,
        reason: "Institution name is missing.",
        rowNumber,
        payload: {},
      });
      continue;
    }

    if (key) {
      const known = seenInstitutions.has(key);
      const website = mapped.website?.trim() ?? "";
      const websiteError = httpUrlError(website);
      if (!known && !queuedInstitutions.has(key)) {
        if (websiteError) {
          items.push({
            kind: "institution",
            label: name,
            create: false,
            reason: websiteError,
            rowNumber,
            payload: { name },
          });
        } else {
          queuedInstitutions.add(key);
          seenInstitutions.set(key, "");
          items.push({
            kind: "institution",
            label: name,
            create: true,
            reason: "New",
            rowNumber,
            payload: {
              name,
              website: website || null,
              institution_type: mapped.institution_type?.trim() || null,
              sector: mapped.sector?.trim() || null,
              notes: mapped.institution_notes?.trim() || null,
            },
          });
        }
      } else if (known && !queuedInstitutions.has(key)) {
        items.push({
          kind: "institution",
          label: name,
          create: false,
          reason: "Already exists. Left unchanged.",
          rowNumber,
          payload: { name },
        });
        queuedInstitutions.add(key);
      }
    }

    if (url) {
      const watchRaw = (mapped.rfp_watch ?? "").trim();
      const watch = watchRaw ? normalizeWatch(watchRaw) : "si";
      let reason = "New site";
      let create = true;
      if (httpUrlError(url)) {
        create = false;
        reason = HTTP_URL_ERROR;
      } else if (!watch) {
        create = false;
        reason = "“Has an RFP site” must be YES, OTHER, or NO.";
      } else if (seenUrls.has(url)) {
        create = false;
        reason = "That URL is already saved.";
      } else if (!key) {
        create = false;
        reason = "A site needs an institution.";
      } else {
        seenUrls.add(url);
      }
      items.push({
        kind: "source",
        label: url,
        create,
        reason,
        rowNumber,
        payload: {
          institution_name: name,
          url: create ? url : null,
          watch_status: watch,
        },
      });
    } else if ((mapped.rfp_watch ?? "").trim() && normalizeWatch(mapped.rfp_watch ?? "") === null) {
      items.push({
        kind: "source",
        label: mapped.rfp_watch ?? "",
        create: false,
        reason: "“Has an RFP site” must be YES, OTHER, or NO.",
        rowNumber,
        payload: {},
      });
    }

    if (email || first) {
      const contactKey = `${key}|${normalizeName(`${first} ${last}`)}`;
      let create = true;
      let reason = "New contact";
      if (email && !email.includes("@")) {
        create = false;
        reason = "That email does not look valid.";
      } else if (email && seenEmails.has(email)) {
        create = false;
        reason = "That email already exists. Left unchanged.";
      } else if (!email && first && seenContacts.has(contactKey)) {
        create = false;
        reason = "A contact with that name already exists at the institution.";
      } else if (!key && !email) {
        create = false;
        reason = "A contact needs an institution or an email.";
      } else {
        if (email) seenEmails.add(email);
        if (first) seenContacts.add(contactKey);
      }
      items.push({
        kind: "contact",
        label: email || `${first} ${last}`.trim(),
        create,
        reason,
        rowNumber,
        payload: {
          institution_name: name,
          first_name: first || email,
          last_name: last || null,
          email: email || null,
          phone: mapped.contact_phone?.trim() || null,
          job_title: mapped.contact_job?.trim() || null,
        },
      });
    }

    if (proposal) {
      const proposalKey = `${key}|${normalizeName(proposal)}`;
      const amountRaw = (mapped.proposal_amount ?? "").trim();
      const amount = amountRaw.includes(",")
        ? amountRaw.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "")
        : amountRaw.replace(/[^\d.]/g, "");
      let create = true;
      let reason = "New proposal";
      if (!key) {
        create = false;
        reason = "A proposal needs an institution.";
      } else if (amount && Number.isNaN(Number(amount))) {
        create = false;
        reason = "Budget is not a number.";
      } else if ((mapped.proposal_date ?? "").trim() && !parseLooseDate(mapped.proposal_date ?? "")) {
        create = false;
        reason = "Could not read the date. Use YYYY-MM-DD or DD/MM/YYYY.";
      } else if (seenProposals.has(proposalKey)) {
        create = false;
        reason = "A proposal with that title already exists for the institution.";
      } else {
        seenProposals.add(proposalKey);
      }
      items.push({
        kind: "proposal",
        label: proposal,
        create,
        reason,
        rowNumber,
        payload: {
          institution_name: name,
          title: proposal,
          amount: amount || null,
          currency: mapped.proposal_currency?.trim() || null,
          proposal_date: parseLooseDate(mapped.proposal_date ?? ""),
          notes: mapped.proposal_notes?.trim() || null,
        },
      });
    }
  }

  return items;
}
