import { createContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getSupabase, isSupabaseConfigured } from "@/integrations/supabase/direct-client";
import type { AccountUser } from "@/hooks/use-account";
import type { User } from "@supabase/supabase-js";
export const AccountContext = createContext<{ user: AccountUser | null; loading: boolean }>({ user: null, loading: true });
function account(u: User): AccountUser { return { id: u.id, email: u.email ?? null, name: typeof u.user_metadata["full_name"] === "string" ? u.user_metadata["full_name"] : null, image: typeof u.user_metadata["avatar_url"] === "string" ? u.user_metadata["avatar_url"] : null }; }
export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ user: AccountUser | null; loading: boolean }>({ user: null, loading: true });
  const query = useQueryClient();
  useEffect(() => {
    if (!isSupabaseConfigured()) { setState({ user: null, loading: false }); return; }
    const auth = getSupabase().auth; let active = true; let version = 0;
    const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
      version++;
      if (event === "SIGNED_OUT") query.clear();
      if (active) setState({ user: session?.user ? account(session.user) : null, loading: false });
    });
    const initial = version;
    void auth.getUser().then(({ data, error }) => { if (active && version === initial) setState({ user: !error && data.user ? account(data.user) : null, loading: false }); });
    return () => { active = false; subscription.unsubscribe(); };
  }, [query]);
  return <AccountContext.Provider value={state}>{children}</AccountContext.Provider>;
}
