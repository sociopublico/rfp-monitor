"use client";

import { ContactForm } from "@/components/ContactForm";
import { PageHeader } from "@/components/ui";

export default function NewContactPage() {
  return (
    <div>
      <PageHeader title="Nuevo contacto" />
      <ContactForm />
    </div>
  );
}
