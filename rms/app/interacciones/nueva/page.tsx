"use client";

import { useRouter } from "next/navigation";
import { InteractionForm } from "@/components/InteractionForm";
import { PageHeader } from "@/components/ui";

export default function NewInteractionPage() {
  const router = useRouter();
  return (
    <div>
      <PageHeader title="New interaction" />
      <InteractionForm onLogged={() => router.push("/interacciones/")} onCancel={() => router.push("/interacciones/")} />
    </div>
  );
}
