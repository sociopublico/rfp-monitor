import { Chip, type ChipTone } from "@/components/ui";
import { ENGAGEMENT, INSTITUTION_STATUS, PROPOSAL_STATUS, labelOf } from "@/lib/options";

function relationshipTone(status: string | null | undefined): ChipTone {
  if (status === "active") return "green";
  if (status === "warm") return "orange";
  if (status === "cold") return "danger";
  return "muted";
}

function proposalTone(status: string | null | undefined): ChipTone {
  if (status === "won") return "green";
  if (status === "lost") return "danger";
  if (status === "sent" || status === "in_discussion") return "cyan";
  if (status === "under_review") return "orange";
  return "muted";
}

function institutionTone(status: string | null | undefined): ChipTone {
  if (status === "active") return "green";
  if (status === "paused") return "orange";
  return "muted";
}

export function RelationshipChip({ status }: { status: string | null | undefined }) {
  return <Chip tone={relationshipTone(status)}>{labelOf(ENGAGEMENT, status)}</Chip>;
}

export function ProposalChip({ status }: { status: string | null | undefined }) {
  return <Chip tone={proposalTone(status)}>{labelOf(PROPOSAL_STATUS, status)}</Chip>;
}

export function InstitutionChip({ status }: { status: string | null | undefined }) {
  return <Chip tone={institutionTone(status)}>{labelOf(INSTITUTION_STATUS, status)}</Chip>;
}
