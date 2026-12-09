"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ProposalForm, emptyProposal } from "@/components/ProposalForm";
import { PageHeader } from "@/components/ui";

function Form() {
  const params = useSearchParams();
  return <ProposalForm initial={emptyProposal(params.get("institucion") ?? "")} />;
}

export default function NewProposalPage() {
  return (
    <div>
      <PageHeader title="New proposal" />
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Form />
      </Suspense>
    </div>
  );
}
