import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/direct-middleware";
import { PREDICTORWIN_ADMIN_EMAILS } from "@/lib/admin-access";

async function assertPythonGameAccess(
  supabase: unknown,
  game: string,
  email: string,
): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  if (PREDICTORWIN_ADMIN_EMAILS.some((admin) => admin.toLowerCase() === normalizedEmail)) return;
  const { data: allowed, error } = await (supabase as any).rpc(
    "predictorwin_has_game_access",
    { p_game: game },
  );
  if (error) throw new Error("Le statut de validation de votre compte ne peut pas être vérifié.");
  if (allowed !== true) throw new Error("Accès bloqué : votre compte doit être validé avant d’utiliser le moteur d’analyse.");
}

const crashInput = z.object({
  game: z.enum(["aviator", "lucky-jet", "jetx", "spaceman"]),
  rtp: z.number().min(0.5).max(0.999),
  target: z.number().min(1.01).max(1000),
  safety: z.number().min(1.01).max(1000),
  roundSeconds: z.number().min(1).max(600),
  rounds: z.array(z.object({
    value: z.number().min(1).max(1_000_000),
    at: z.number().int().nullable(),
  })).max(5000),
});

export const analyzeCrashWithPython = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(crashInput)
  .handler(async ({ data, context }) => {
    await assertPythonGameAccess(context.supabase, data.game, String(context.claims.email ?? ""));
    const baseUrl = process.env["PYTHON_ENGINE_URL"]?.trim().replace(/\/+$/, "");
    const token = process.env["PYTHON_ENGINE_TOKEN"]?.trim();
    if (!baseUrl || !token) {
      return { available: false as const, reason: "Moteur Python non configuré côté serveur." };
    }

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/api/v1/analyze/crash`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(2500),
        cache: "no-store",
      });
    } catch {
      return { available: false as const, reason: "Moteur Python momentanément injoignable." };
    }

    if (!response.ok) {
      return { available: false as const, reason: `Réponse Python Engine : HTTP ${response.status}.` };
    }

    const result = await response.json() as {
      n?: number;
      target?: { x?: number; estimate?: number };
      cadence?: { seconds?: number; measured?: boolean };
    };
    return { available: true as const, result };
  });


export const analyzeMinesWithPython = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    mineCount: z.union([z.literal(1), z.literal(3), z.literal(5), z.literal(7)]),
    pickCount: z.number().int().min(0).max(25),
  }))
  .handler(async ({ data, context }) => {
    await assertPythonGameAccess(context.supabase, "mines", String(context.claims.email ?? ""));
    const baseUrl = process.env["PYTHON_ENGINE_URL"]?.trim().replace(/\/+$/, "");
    const token = process.env["PYTHON_ENGINE_TOKEN"]?.trim();
    if (!baseUrl || !token) {
      return { available: false as const, reason: "Moteur Python non configuré côté serveur." };
    }
    let response: Response;
    try {
      response = await fetch(`${baseUrl}/api/v1/analyze/mines`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(2500),
        cache: "no-store",
      });
    } catch {
      return { available: false as const, reason: "Moteur Python momentanément injoignable." };
    }
    if (!response.ok) {
      return { available: false as const, reason: `Réponse Python Engine : HTTP ${response.status}.` };
    }
    const result = await response.json() as {
      mineCount?: number;
      pickCount?: number;
      safeProbability?: number;
      predictsCells?: boolean;
    };
    return { available: true as const, result };
  });
