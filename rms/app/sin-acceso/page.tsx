"use client";

import { useSession } from "@/components/session";
import { Button } from "@/components/ui";

export default function NoAccessPage() {
  const session = useSession();
  return (
    <div className="mx-auto max-w-lg px-6 py-16">
      <h1 className="tipo-titulo text-texto">No access</h1>
      <p className="tipo-ui mt-[var(--espacio-2)] text-texto-secundario">
        {session.email ? `${session.email} does not have access to RFP Socio Monitor.` : "Your account does not have access."} Ask an admin to grant it.
      </p>
      <div className="mt-6">
        <Button variant="ghost" onClick={() => session.signOut()}>
          Sign out
        </Button>
      </div>
    </div>
  );
}
