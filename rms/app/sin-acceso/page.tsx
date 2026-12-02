"use client";

import { useSession } from "@/components/session";
import { Button } from "@/components/ui";

export default function NoAccessPage() {
  const session = useSession();
  return (
    <div className="mx-auto max-w-lg px-6 py-16">
      <h1 className="text-2xl font-medium text-ink">Sin acceso</h1>
      <p className="mt-2 text-sm text-muted">
        {session.email ? `${session.email} no tiene acceso a RFP Socio Monitor.` : "Tu usuario no tiene acceso."} Pedile a un admin que te lo dé.
      </p>
      <div className="mt-6">
        <Button variant="ghost" onClick={() => session.signOut()}>
          Salir
        </Button>
      </div>
    </div>
  );
}
