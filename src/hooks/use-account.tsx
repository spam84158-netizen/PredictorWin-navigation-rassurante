import { useContext } from "react";
import { AccountContext } from "@/integrations/auth/session-provider";
export interface AccountUser { id: string; email: string | null; name: string | null; image: string | null; }
export function useAccount() { return useContext(AccountContext); }
