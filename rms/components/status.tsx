import { Chip, type ChipTone } from "@/components/ui";
import type { DueTone } from "@/lib/format";
import { ENGAGEMENT, FOLLOWUP_STATUS, INSTITUTION_STATUS, PRIORITIES, PROPOSAL_STATUS, labelOf } from "@/lib/options";

function chipToneFor(kind: "ok" | "info" | "aviso" | "error" | "neutral"): ChipTone {
  return kind;
}

export function RelationshipChip({ status }: { status: string | null | undefined }) {
  const tone: ChipTone =
    status === "active" ? "ok" : status === "warm" ? "aviso" : status === "cold" ? "error" : "neutral";
  return <Chip tone={tone}>{labelOf(ENGAGEMENT, status)}</Chip>;
}

export function ProposalChip({ status }: { status: string | null | undefined }) {
  const tone: ChipTone =
    status === "won" ? "ok" : status === "in_process" ? "info" : status === "lost" || status === "cancelled" ? "error" : "neutral";
  return <Chip tone={tone}>{labelOf(PROPOSAL_STATUS, status)}</Chip>;
}

export function InstitutionChip({ status }: { status: string | null | undefined }) {
  const tone: ChipTone = status === "active" ? "ok" : status === "paused" ? "aviso" : "neutral";
  return <Chip tone={tone}>{labelOf(INSTITUTION_STATUS, status)}</Chip>;
}

export function FollowupChip({ status }: { status: string | null | undefined }) {
  const tone: ChipTone =
    status === "completed" ? "ok" : status === "in_progress" ? "info" : status === "pending" ? "aviso" : status === "cancelled" ? "error" : "neutral";
  return <Chip tone={tone}>{labelOf(FOLLOWUP_STATUS, status)}</Chip>;
}

export function PriorityChip({ priority }: { priority: string | null | undefined }) {
  const tone: ChipTone = priority === "high" ? "aviso" : "neutral";
  return <Chip tone={tone}>{labelOf(PRIORITIES, priority)}</Chip>;
}

export function DueChip({ tone, children }: { tone: DueTone; children: React.ReactNode }) {
  const chip: ChipTone = tone === "overdue" ? "error" : tone === "today" ? "aviso" : "neutral";
  return <Chip tone={chipToneFor(chip)}>{children}</Chip>;
}
