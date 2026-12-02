"use client";

import { useEffect, useState } from "react";
import { useSession } from "@/components/session";
import { Notice, PageHeader, controlClass } from "@/components/ui";
import { getSupabase } from "@/lib/supabase";

type Profile = { id: string; email: string | null; app_role: string };
type Grant = { user_id: string; access: "read" | "write" };

export default function AccessPage() {
  const session = useSession();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [grants, setGrants] = useState<Record<string, "read" | "write">>({});
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  useEffect(() => {
    if (!session.isAdmin) return;
    Promise.all([
      getSupabase().from("profiles").select("id,email,app_role").order("email"),
      getSupabase().from("module_grants").select("user_id,access").eq("module_key", "rms"),
    ]).then(([people, access]) => {
      if (people.error) {
        setError(people.error.message);
        return;
      }
      if (access.error) {
        setError(access.error.message);
        return;
      }
      setProfiles((people.data ?? []) as Profile[]);
      const next: Record<string, "read" | "write"> = {};
      for (const row of (access.data ?? []) as Grant[]) next[row.user_id] = row.access;
      setGrants(next);
    });
  }, [session.isAdmin]);

  async function change(userId: string, value: string) {
    setError(null);
    setOk(null);
    const result =
      value === "none"
        ? await getSupabase().from("module_grants").delete().eq("user_id", userId).eq("module_key", "rms")
        : await getSupabase().from("module_grants").upsert({
            user_id: userId,
            module_key: "rms",
            access: value,
            granted_by: session.user?.id ?? null,
          });
    if (result.error) {
      setError(result.error.message);
      return;
    }
    setGrants((current) => {
      const next = { ...current };
      if (value === "none") delete next[userId];
      else next[userId] = value as "read" | "write";
      return next;
    });
    setOk("Acceso actualizado.");
  }

  if (!session.isAdmin) {
    return <Notice>Solo un admin puede administrar accesos.</Notice>;
  }

  return (
    <div>
      <PageHeader title="Accesos" />
      <p className="mb-4 text-sm text-muted">
        Admin entra siempre. El resto necesita lectura o escritura en este módulo. No cambia el rol del SMS.
      </p>
      {error ? <Notice>{error}</Notice> : null}
      {ok ? <Notice tone="ok">{ok}</Notice> : null}
      <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-paper">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-muted">
            <tr>
              <th className="px-3 py-2 font-medium">Persona</th>
              <th className="px-3 py-2 font-medium">Rol SMS</th>
              <th className="px-3 py-2 font-medium">RMS</th>
            </tr>
          </thead>
          <tbody>
            {profiles.map((profile) => (
              <tr key={profile.id} className="border-b border-line last:border-0">
                <td className="px-3 py-2">{profile.email ?? profile.id}</td>
                <td className="px-3 py-2">{profile.app_role}</td>
                <td className="px-3 py-2">
                  {profile.app_role === "admin" ? (
                    <span>Acceso total</span>
                  ) : (
                    <select
                      className={controlClass}
                      value={grants[profile.id] ?? "none"}
                      onChange={(event) => change(profile.id, event.target.value)}
                    >
                      <option value="none">Sin acceso</option>
                      <option value="read">Lectura</option>
                      <option value="write">Escritura</option>
                    </select>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
