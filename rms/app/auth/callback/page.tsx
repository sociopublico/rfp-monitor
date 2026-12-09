"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/ui";
import { getSupabase } from "@/lib/supabase";

export default function CallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const described = params.get("error_description") ?? hash.get("error_description");
    if (described) {
      setError(described);
      return;
    }
    const code = params.get("code");
    if (!code) {
      setError("The access code did not arrive.");
      return;
    }
    getSupabase()
      .auth.exchangeCodeForSession(code)
      .then(({ error: exchangeError }) => {
        if (exchangeError) {
          setError(exchangeError.message);
          return;
        }
        router.replace("/");
      });
  }, [router]);

  return (
    <div className="p-8">
      {error ? <Notice>{error}</Notice> : <p className="text-sm text-muted">Signing in…</p>}
    </div>
  );
}
