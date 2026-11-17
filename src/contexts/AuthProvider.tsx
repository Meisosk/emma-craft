import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { AuthContext } from "./AuthContext";

export function AuthProvider(props: { children: ReactNode }) {
  const { children } = props;
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewAsAnonymous, setViewAsAnonymous] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  const effectiveSession = useMemo(
    () => (viewAsAnonymous ? null : session),
    [viewAsAnonymous, session]
  );

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error: error?.message ?? null };
  }

  async function signOut() {
    await supabase.auth.signOut();
    setViewAsAnonymous(false);
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        loading,
        effectiveSession,
        effectiveUser: effectiveSession?.user ?? null,
        viewAsAnonymous,
        setViewAsAnonymous,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
