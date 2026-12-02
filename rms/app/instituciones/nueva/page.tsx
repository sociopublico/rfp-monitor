"use client";

import { InstitutionForm } from "@/components/InstitutionForm";
import { PageHeader } from "@/components/ui";

export default function NewInstitutionPage() {
  return (
    <div>
      <PageHeader title="Nueva institución" />
      <InstitutionForm />
    </div>
  );
}
