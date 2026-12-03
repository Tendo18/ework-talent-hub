import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type Role = "admin" | "recruiter" | "job_seeker";
export type Profile = { id: string; email: string; full_name: string | null; company: string | null; role: Role };

const ROLE_LABEL: Record<Role, string> = { admin: "Admin", recruiter: "Recruiter", job_seeker: "Candidate" };

export function roleDisplayLabel(role: Role): string {
  return ROLE_LABEL[role];
}

export function homeForRole(role: Role): "/jobs" | "/my-applications" {
  return role === "job_seeker" ? "/my-applications" : "/jobs";
}

type AuthState = {
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
  error: string | null;
  reload: () => void;
};

const AuthCtx = createContext<AuthState | null>(null);

export async function fetchProfile(userId: string): Promise<Profile> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id,email,full_name,company,role")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("No profile found for this account.");
  return data as Profile;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e: AuthChangeEvent, s: Session | null) => setSession(s));
    supabase.auth.getSession().then(({ data }: { data: { session: Session | null } }) => setSession(data.session));
    return () => data.subscription.unsubscribe();
  }, []);

  const uid = session?.user.id;
  useEffect(() => {
    let alive = true;
    if (!uid) {
      supabase.auth.getSession().then(({ data }: { data: { session: Session | null } }) => {
        if (alive && !data.session) { setProfile(null); setLoading(false); }
      });
      return () => { alive = false; };
    }
    setLoading(true);
    setError(null);
    fetchProfile(uid)
      .then((p) => alive && setProfile(p))
      .catch((e: Error) => alive && setError(e.message))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [uid, tick]);

  return (
    <AuthCtx.Provider value={{ loading, session, profile, error, reload: () => setTick((t) => t + 1) }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
