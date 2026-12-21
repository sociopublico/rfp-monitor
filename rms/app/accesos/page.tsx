"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useSession } from "@/components/session";
import { Button, Field, Notice, PageHeader, controlClass } from "@/components/ui";
import { getSupabase } from "@/lib/supabase";

type Profile = { id: string; email: string | null; app_role: string };
type Grant = { user_id: string; access: "read" | "write" };
type Pending = { email: string; access: "read" | "write" };
type Level = "read" | "write";

export default function AccessPage() {
  const session = useSession();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [grants, setGrants] = useState<Record<string, Level>>({});
  const [pending, setPending] = useState<Pending[]>([]);
  const [email, setEmail] = useState("");
  const [level, setLevel] = useState<Level>("write");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!session.isAdmin) return;
    Promise.all([
      getSupabase().from("profiles").select("id,email,app_role").order("email"),
      getSupabase().from("module_grants").select("user_id,access").eq("module_key", "rms"),
      getSupabase().from("module_email_grants").select("email,access").eq("module_key", "rms").order("email"),
    ]).then(([people, access, invited]) => {
      if (people.error) {
        setError(people.error.message);
        return;
      }
      if (access.error) {
        setError(access.error.message);
        return;
      }
      if (invited.error) {
        setError(invited.error.message);
        return;
      }
      setProfiles((people.data ?? []) as Profile[]);
      const next: Record<string, Level> = {};
      for (const row of (access.data ?? []) as Grant[]) next[row.user_id] = row.access;
      setGrants(next);
      setPending((invited.data ?? []) as Pending[]);
    }).finally(() => setLoaded(true));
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
      return false;
    }
    setGrants((current) => {
      const next = { ...current };
      if (value === "none") delete next[userId];
      else next[userId] = value as Level;
      return next;
    });
    setOk("Access updated.");
    return true;
  }

  async function changePending(address: string, value: string) {
    setError(null);
    setOk(null);
    const result =
      value === "none"
        ? await getSupabase().from("module_email_grants").delete().eq("email", address).eq("module_key", "rms")
        : await getSupabase().from("module_email_grants").upsert({
            email: address,
            module_key: "rms",
            access: value,
            granted_by: session.user?.id ?? null,
          });
    if (result.error) {
      setError(result.error.message);
      return false;
    }
    setPending((current) => {
      if (value === "none") return current.filter((row) => row.email !== address);
      const next = current.filter((row) => row.email !== address);
      next.push({ email: address, access: value as Level });
      next.sort((a, b) => a.email.localeCompare(b.email));
      return next;
    });
    setOk("Access updated.");
    return true;
  }

  async function addUser(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setOk(null);
    const address = email.trim().toLowerCase();
    if (!/^[^\s@]+@sociopublico\.com$/.test(address)) {
      setError("Use a @sociopublico.com account.");
      return;
    }
    const lookup = await getSupabase().from("profiles").select("id,email,app_role").eq("email", address).maybeSingle();
    if (lookup.error) {
      setError(lookup.error.message);
      return;
    }
    const profile = lookup.data as Profile | null;
    if (profile?.app_role === "admin") {
      setOk("Admins already have full access.");
      setEmail("");
      return;
    }
    if (profile) {
      const saved = await change(profile.id, level);
      if (!saved) return;
      setProfiles((current) => (current.some((row) => row.id === profile.id) ? current : [...current, profile]));
      setEmail("");
      return;
    }
    const saved = await changePending(address, level);
    if (saved) setEmail("");
  }

  const known = new Set(profiles.map((profile) => (profile.email ?? "").toLowerCase()));
  const waiting = pending.filter((row) => !known.has(row.email));

  if (!session.isAdmin) {
    return <Notice>Only an admin can manage access.</Notice>;
  }

  return (
    <div>
      <PageHeader title="Access" />
      <p className="tipo-ui mb-[var(--espacio-4)] text-texto-secundario">
        Admins always have access. Add a @sociopublico.com account with read or write. If they have not signed in yet, it applies when they do.
      </p>
      <form onSubmit={addUser} className="mb-[var(--espacio-4)] grid gap-[var(--espacio-2)] sm:grid-cols-[minmax(16rem,1fr)_10rem_auto] sm:items-end">
        <Field label="Email">
          <input
            className={controlClass}
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@sociopublico.com"
            required
          />
        </Field>
        <Field label="Access">
          <select className={controlClass} value={level} onChange={(event) => setLevel(event.target.value as Level)}>
            <option value="read">Read</option>
            <option value="write">Write</option>
          </select>
        </Field>
        <div className="self-end">
          <Button type="submit">Add</Button>
        </div>
      </form>
      {error ? <div className="mb-[var(--espacio-4)]"><Notice>{error}</Notice></div> : null}
      {ok ? <div className="mb-[var(--espacio-4)]"><Notice tone="ok">{ok}</Notice></div> : null}
      {!loaded ? (
        <div className="min-h-24 bg-fondo-alt px-[var(--espacio-4)] py-[var(--espacio-4)]" aria-busy="true">
          <p className="tipo-ui text-texto-secundario">Loading…</p>
        </div>
      ) : (
      <div className="overflow-x-auto border border-borde bg-superficie">
        <table className="w-full text-left">
          <thead className="border-b border-borde">
            <tr>
              <th className="tipo-ui-fuerte px-[var(--espacio-3)] py-[var(--espacio-2)] text-texto">Person</th>
              <th className="tipo-ui-fuerte whitespace-nowrap px-[var(--espacio-3)] py-[var(--espacio-2)] text-texto">RMS</th>
            </tr>
          </thead>
          <tbody>
            {profiles.map((profile) => (
              <tr key={profile.id} className="border-b border-borde last:border-0 odd:bg-superficie even:bg-fondo-alt">
                <td className="tipo-ui px-[var(--espacio-3)] py-[var(--espacio-2)] text-texto">{profile.email ?? profile.id}</td>
                <td className="px-[var(--espacio-3)] py-[var(--espacio-2)]">
                  {profile.app_role === "admin" ? (
                    <span className="tipo-ui text-texto">Full access</span>
                  ) : (
                    <select
                      className={`${controlClass} min-w-40`}
                      aria-label={`Access for ${profile.email ?? profile.id}`}
                      value={grants[profile.id] ?? "none"}
                      onChange={(event) => change(profile.id, event.target.value)}
                    >
                      <option value="none">No access</option>
                      <option value="read">Read</option>
                      <option value="write">Write</option>
                    </select>
                  )}
                </td>
              </tr>
            ))}
            {waiting.map((row) => (
              <tr key={row.email} className="border-b border-borde last:border-0 odd:bg-superficie even:bg-fondo-alt">
                <td className="tipo-ui px-[var(--espacio-3)] py-[var(--espacio-2)] text-texto">
                  {row.email}
                  <span className="text-texto-secundario"> · pending sign-in</span>
                </td>
                <td className="px-[var(--espacio-3)] py-[var(--espacio-2)]">
                  <select
                    className={`${controlClass} min-w-40`}
                    aria-label={`Access for ${row.email}`}
                    value={row.access}
                    onChange={(event) => changePending(row.email, event.target.value)}
                  >
                    <option value="none">No access</option>
                    <option value="read">Read</option>
                    <option value="write">Write</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
    </div>
  );
}
