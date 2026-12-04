"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ContactForm, emptyContact } from "@/components/ContactForm";
import { PageHeader } from "@/components/ui";

function NewContact() {
  const institution = useSearchParams().get("institucion") ?? "";
  return (
    <div>
      <PageHeader title="Nuevo contacto" />
      <ContactForm initial={{ ...emptyContact, institution_id: institution }} />
    </div>
  );
}

export default function NewContactPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Cargando…</p>}>
      <NewContact />
    </Suspense>
  );
}
