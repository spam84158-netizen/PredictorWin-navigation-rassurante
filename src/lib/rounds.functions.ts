import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/portable-types";
import { requireSupabaseAuth } from "@/integrations/supabase/direct-middleware";
import { GAME_IDS, ENGINE_VERSION } from "@/lib/engine/games";

const game = z.enum(GAME_IDS);

/** Tout utilisateur authentifié peut utiliser les modules. Les admins ne sont pas soumis à un parcours séparé. */
async function assertApprovedAccess(
  _supabase: SupabaseClient<Database>,
  _userId: string,
  _gameId?: string,
  _email?: string,
) {
  return;
}


export interface StoredRound {
  id: number;
  value: number;
  at: number | null;
  source: string;
}

export interface StoredRun {
  id: number;
  game: string;
  computedAt: number;
  sampleSize: number;
  engineVersion: string;
  summary: Record<string, string | number | boolean | null>;
}

export const listRounds = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ game }))
  .handler(async ({ data, context }): Promise<StoredRound[]> => {
    await assertApprovedAccess(context.supabase, context.userId, data.game, String((context.claims as Record<string, unknown>)["email"] ?? ""));
    const { data: rows, error } = await context.supabase
      .from("game_rounds")
      .select("id,value,observed_at,source")
      .eq("game", data.game)
      .order("id", { ascending: false })
      .limit(500);
    if (error) throw new Error("Vos tours ne peuvent pas être chargés.");
    return (rows ?? [])
      .map((r) => ({
        id: r.id,
        value: Number(r.value),
        at: r.observed_at ? new Date(r.observed_at).getTime() : null,
        source: r.source,
      }))
      .reverse();
  });

export const addRounds = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      game,
      source: z.enum(["manual", "import"]),
      rounds: z
        .array(z.object({ value: z.number().min(0).max(1_000_000), at: z.number().int().positive().nullable() }))
        .min(1)
        .max(500),
    }),
  )
  .handler(async ({ data, context }) => {
    await assertApprovedAccess(context.supabase, context.userId, data.game, String((context.claims as Record<string, unknown>)["email"] ?? ""));
    const { error } = await context.supabase.from("game_rounds").insert(
      data.rounds.map((r) => ({
        user_id: context.userId,
        game: data.game,
        value: Math.round(r.value * 100) / 100,
        observed_at: r.at ? new Date(r.at).toISOString() : null,
        source: data.source,
      })),
    );
    if (error) throw new Error("Les tours n'ont pas été enregistrés.");
    return { saved: data.rounds.length };
  });

export const deleteRound = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.number().int().positive() }))
  .handler(async ({ data, context }) => {
    const { data: existing, error: lookupError } = await context.supabase.from("game_rounds").select("game").eq("id", data.id).maybeSingle();
    if (lookupError) throw new Error("Le tour ne peut pas être vérifié.");
    if (!existing) throw new Error("Ce tour n’existe plus.");
    await assertApprovedAccess(context.supabase, context.userId, existing.game, String((context.claims as Record<string, unknown>)["email"] ?? ""));
    const { error } = await context.supabase.from("game_rounds").delete().eq("id", data.id);
    if (error) throw new Error("Le tour n'a pas été supprimé.");
    return { deleted: true };
  });

export const clearRounds = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ game }))
  .handler(async ({ data, context }) => {
    await assertApprovedAccess(context.supabase, context.userId, data.game, String((context.claims as Record<string, unknown>)["email"] ?? ""));
    const { error } = await context.supabase
      .from("game_rounds")
      .delete()
      .eq("game", data.game)
      .eq("user_id", context.userId);
    if (error) throw new Error("L'historique n'a pas été vidé.");
    return { cleared: true };
  });

export const listRuns = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ game: game.optional() }))
  .handler(async ({ data, context }): Promise<StoredRun[]> => {
    await assertApprovedAccess(context.supabase, context.userId, data.game, String((context.claims as Record<string, unknown>)["email"] ?? ""));
    let query = context.supabase
      .from("analysis_runs")
      .select("id,game,computed_at,sample_size,engine_version,summary")
      .order("id", { ascending: false })
      .limit(60);
    if (data.game) query = query.eq("game", data.game);
    const { data: rows, error } = await query;
    if (error) throw new Error("L'historique des analyses ne peut pas être chargé.");
    return (rows ?? []).map((r) => ({
      id: r.id,
      game: r.game,
      computedAt: new Date(r.computed_at).getTime(),
      sampleSize: r.sample_size,
      engineVersion: r.engine_version,
      summary: (r.summary ?? {}) as StoredRun["summary"],
    }));
  });

export const saveRun = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      game,
      sampleSize: z.number().int().min(0).max(100_000),
      summary: z
        .record(z.string().max(40), z.union([z.string().max(200), z.number(), z.boolean(), z.null()]))
        .refine(
          (summary) =>
            typeof summary["analysisId"] === "string" &&
            z.string().uuid().safeParse(summary["analysisId"]).success,
          { message: "Identifiant d’analyse manquant ou invalide." },
        ),
    }),
  )
  .handler(async ({ data, context }) => {
    await assertApprovedAccess(context.supabase, context.userId, data.game, String((context.claims as Record<string, unknown>)["email"] ?? ""));
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const { error } = await context.supabase.from("analysis_runs").upsert(
        {
          user_id: context.userId,
          game: data.game,
          sample_size: data.sampleSize,
          engine_version: ENGINE_VERSION,
          summary: data.summary,
        },
        { onConflict: "user_id,analysis_id", ignoreDuplicates: true },
      );
      if (!error) return { saved: true };
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 300));
    }
    throw new Error("L'analyse est calculée, mais son enregistrement n'a pas abouti après une nouvelle tentative.");
  });

export const clearRuns = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertApprovedAccess(context.supabase, context.userId, undefined, String((context.claims as Record<string, unknown>)["email"] ?? ""));
    const { error } = await context.supabase.from("analysis_runs").delete().eq("user_id", context.userId);
    if (error) throw new Error("L'historique n'a pas été vidé.");
    return { cleared: true };
  });
