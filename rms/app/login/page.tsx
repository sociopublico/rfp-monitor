"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/components/session";
import { Button, Notice } from "@/components/ui";
import { getSupabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();
  const session = useSession();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!session.ready || !session.user) return;
    router.replace(session.access ? "/" : "/sin-acceso/");
  }, [session.ready, session.user, session.access, router]);

  async function signIn() {
    setError(null);
    const origin = window.location.origin;
    const { error: authError } = await getSupabase().auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${origin}/rfp-monitor/app/auth/callback/`,
        queryParams: { hd: "sociopublico.com", prompt: "select_account" },
      },
    });
    if (authError) setError(authError.message);
  }

  return (
    <div className="flex min-h-full items-center justify-center px-6 py-16">
      <div className="w-full max-w-md rounded-3xl border border-line bg-paper p-10">
        <h1 className="text-2xl font-medium tracking-tight text-ink">RFP Socio Monitor</h1>
        <p className="mt-2 text-sm text-muted">Sign in with your @sociopublico.com Google account.</p>
        {error ? (
          <div className="mt-4">
            <Notice>{error}</Notice>
          </div>
        ) : null}
        <div className="mt-8">
          <Button onClick={signIn}>Sign in with Google</Button>
        </div>
      </div>
    </div>
  );
}
