"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";

export type Member = { id: string; email: string | null; display_name: string | null };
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
  const [profileResult, levelResult] = await Promise.all([
    supabase.from("profiles").select("app_role").eq("id", next.id).maybeSingle(),
    supabase.rpc("current_module_access", { p_module: "rms" }),
  ]);
  if (profileResult.error) throw new Error(profileResult.error.message);
  if (levelResult.error) throw new Error(levelResult.error.message);
  const isAdmin = profileResult.data?.app_role === "admin";
  const level = levelResult.data;
  const access: Access = level === "write" || level === "read" ? level : null;
  if (!access) return { access, isAdmin, members: [] as Member[] };
  const peopleResult = await supabase.rpc("rms_members");
  if (peopleResult.error) throw new Error(peopleResult.error.message);
  return { access, isAdmin, members: (peopleResult.data ?? []) as Member[] };
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [access, setAccess] = useState<Access>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const readyRef = useRef(false);
  const userIdRef = useRef<string | null>(null);

  useEffect(() => {
    let live = true;
    let supabase: ReturnType<typeof getSupabase>;
    try {
      supabase = getSupabase();
    } catch (error) {
      setConfigError(error instanceof Error ? error.message : "Supabase is not configured.");
      readyRef.current = true;
      setReady(true);
      return;
    }

    let generation = 0;
    function apply(next: User | null) {
      const current = ++generation;
      const sameUser = Boolean(next && readyRef.current && userIdRef.current === next.id);
      if (!next) {
        userIdRef.current = null;
        readyRef.current = true;
        setUser(null);
        setAccess(null);
        setIsAdmin(false);
        setMembers([]);
        setReady(true);
        return;
      }
      if (!sameUser) {
        // ready queda en falso solo hasta conocer el permiso de este usuario.
        // Si no, el mail aparece antes y el login manda a /sin-acceso/.
        // Un aviso posterior del mismo usuario (volver a la pestaña) no entra acá.
        userIdRef.current = next.id;
        readyRef.current = false;
        setUser(next);
        setReady(false);
        setAccess(null);
        setIsAdmin(false);
        setMembers([]);
      }
      loadAccess(next)
        .then((result) => {
          if (!live || current !== generation) return;
          userIdRef.current = next.id;
          readyRef.current = true;
          setUser(next);
          setAccess(result.access);
          setIsAdmin(result.isAdmin);
          setMembers(result.members);
          setReady(true);
        })
        .catch(() => {
          if (!live || current !== generation || sameUser) return;
          userIdRef.current = next.id;
          readyRef.current = true;
          setUser(next);
          setAccess(null);
          setIsAdmin(false);
          setMembers([]);
          setReady(true);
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
