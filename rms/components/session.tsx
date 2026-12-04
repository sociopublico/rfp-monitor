"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";

export type Member = { id: string; email: string | null };
export type Access = "read" | "write" | null;

type SessionValue = {
  ready: boolean;
  configError: string | null;
  user: User | null;
  email: string | null;
  access: Access;
  isAdmin: boolean;
  members: Member[];
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

async function loadAccess(next: User | null) {
  if (!next) return { access: null as Access, isAdmin: false, members: [] as Member[] };
  const supabase = getSupabase();
  const [{ data: profile }, { data: level }] = await Promise.all([
    supabase.from("profiles").select("app_role").eq("id", next.id).maybeSingle(),
    supabase.rpc("current_module_access", { p_module: "rms" }),
  ]);
  const isAdmin = profile?.app_role === "admin";
  const access: Access = level === "write" || level === "read" ? level : null;
  if (!access) return { access, isAdmin, members: [] as Member[] };
  const { data: people } = await supabase.rpc("rms_members");
  return { access, isAdmin, members: (people ?? []) as Member[] };
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [access, setAccess] = useState<Access>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);

  useEffect(() => {
    let live = true;
    let supabase: ReturnType<typeof getSupabase>;
    try {
      supabase = getSupabase();
    } catch (error) {
      setConfigError(error instanceof Error ? error.message : "Falta la configuración de Supabase.");
      setReady(true);
      return;
    }

    let generation = 0;
    function apply(next: User | null) {
      const current = ++generation;
      setUser(next);
      if (!next) {
        setAccess(null);
        setIsAdmin(false);
        setMembers([]);
        setReady(true);
        return;
      }
      // ready queda en falso hasta conocer el permiso. Si no, el mail
      // aparece antes y el login manda a /sin-acceso/ con el acceso vacío.
      setReady(false);
      setAccess(null);
      setIsAdmin(false);
      setMembers([]);
      loadAccess(next)
        .then((result) => {
          if (!live || current !== generation) return;
          setAccess(result.access);
          setIsAdmin(result.isAdmin);
          setMembers(result.members);
        })
        .finally(() => {
          if (live && current === generation) setReady(true);
        });
    }

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      // La consulta de acceso no puede ir dentro de este callback: Auth
      // mantiene el lock y la llamada sale sin el token, como anónima.
      setTimeout(() => {
        if (live) apply(session?.user ?? null);
      }, 0);
    });
    return () => {
      live = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<SessionValue>(
    () => ({
      ready,
      configError,
      user,
      email: user?.email ?? null,
      access,
      isAdmin,
      members,
      signOut: async () => {
        await getSupabase().auth.signOut();
      },
    }),
    [ready, configError, user, access, isAdmin, members],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession fuera de SessionProvider");
  return value;
}
