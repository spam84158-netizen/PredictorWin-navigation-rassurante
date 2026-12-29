import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getSupabase } from "@/integrations/supabase/direct-client";
import { deviceTimeZone, isValidTimeZone } from "@/lib/timezone";

type TimezoneContextValue = {
  timeZone: string;
  selectedTimeZone: string | null;
  loading: boolean;
  saveTimeZone: (value: string | null) => Promise<void>;
};
const TimezoneContext = createContext<TimezoneContextValue | null>(null);

export function TimezoneProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  const [selectedTimeZone, setSelectedTimeZone] = useState<string | null>(null);
  const [deviceZone, setDeviceZone] = useState(deviceTimeZone);
  const [loading, setLoading] = useState(Boolean(userId));

  useEffect(() => {
    setDeviceZone(deviceTimeZone());
    const onStorage = () => setDeviceZone(deviceTimeZone());
    window.addEventListener("focus", onStorage);
    return () => window.removeEventListener("focus", onStorage);
  }, []);

  useEffect(() => {
    let active = true;
    if (!userId) {
      setSelectedTimeZone(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    void getSupabase().from("profiles").select("timezone").eq("id", userId).maybeSingle().then(({ data, error }) => {
      if (!active) return;
      const saved = !error && typeof data?.timezone === "string" && isValidTimeZone(data.timezone) ? data.timezone : null;
      setSelectedTimeZone(saved);
      setLoading(false);
    }).catch(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [userId]);

  const saveTimeZone = useCallback(async (value: string | null) => {
    if (value !== null && !isValidTimeZone(value)) throw new Error("Fuseau horaire invalide.");
    if (!userId) throw new Error("Connectez-vous pour enregistrer votre fuseau horaire.");
    const { error } = await getSupabase().from("profiles").upsert({ id: userId, timezone: value }, { onConflict: "id" });
    if (error) throw new Error("Impossible d’enregistrer le fuseau horaire. Réessayez.");
    setSelectedTimeZone(value);
  }, [userId]);

  const value = useMemo(() => ({
    timeZone: selectedTimeZone ?? deviceZone,
    selectedTimeZone,
    loading,
    saveTimeZone,
  }), [selectedTimeZone, deviceZone, loading, saveTimeZone]);

  return <TimezoneContext.Provider value={value}>{children}</TimezoneContext.Provider>;
}

export function useTimezone() {
  const value = useContext(TimezoneContext);
  if (!value) throw new Error("TimezoneProvider manquant.");
  return value;
}
