/**
 * Fonctions serveur (TanStack Start) pour interroger les sources externes configurées.
 * Les clés API restent strictement côté serveur (process.env), jamais exposées au navigateur.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { GAME_IDS, type GameId } from "@/lib/engine/games";
import {
  EXTERNAL_SOURCES,
  GAMEDATA365_GAME_SLUGS,
  type ExternalAggregateResult,
  type ExternalFeedResult,
  type ExternalRound,
} from "@/lib/engine/sources";

const gameSchema = z.enum(GAME_IDS);

export const getExternalSourcesStatus = createServerFn({ method: "GET" }).handler(async () => {
  const hasGameData365 = Boolean(process.env["GAMEDATA365_API_KEY"]?.trim());
  const pythonUrl = process.env["PYTHON_ENGINE_URL"]?.trim() || "";
  return {
    sources: EXTERNAL_SOURCES.map((s) => ({
      ...s,
      configured:
        s.id === "gamedata365"
          ? hasGameData365
          : s.id === "python-engine"
            ? Boolean(pythonUrl)
            : true,
    })),
  };
});

/** Récupère les derniers tours crash depuis GameData365 si GAMEDATA365_API_KEY est défini. */
export const fetchExternalCrashRounds = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({ game: gameSchema, limit: z.number().int().min(1).max(1000).default(100) }),
  )
  .handler(async ({ data }): Promise<ExternalFeedResult> => {
    const apiKey = process.env["GAMEDATA365_API_KEY"]?.trim();
    const fetchedAt = Date.now();
    if (!apiKey) {
      return {
        ok: false,
        configured: false,
        source: "gamedata365",
        game: data.game,
        rounds: [],
        fetchedAt,
        error: "GAMEDATA365_API_KEY non configurée dans l'environnement serveur.",
      };
    }
    const slug = GAMEDATA365_GAME_SLUGS[data.game as GameId];
    if (!slug) {
      return {
        ok: false,
        configured: true,
        source: "gamedata365",
        game: data.game,
        rounds: [],
        fetchedAt,
        error: `Jeu non couvert par l'adaptateur GameData365 : ${data.game}`,
      };
    }
    try {
      const url = `https://api.gamedata365.com/v1/crash/history?game=${encodeURIComponent(slug)}&limit=${data.limit}`;
      const res = await fetch(url, {
        headers: { "X-API-Key": apiKey, Accept: "application/json" },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        return {
          ok: false,
          configured: true,
          source: "gamedata365",
          game: data.game,
          rounds: [],
          fetchedAt,
          error: `GameData365 HTTP ${res.status}`,
        };
      }
      const payload = (await res.json()) as Record<string, unknown>;
      const rawItems = Array.isArray(payload["rounds"])
        ? payload["rounds"]
        : Array.isArray(payload["results"])
          ? payload["results"]
          : Array.isArray(payload["data"])
            ? payload["data"]
            : [];
      const rounds: ExternalRound[] = [];
      for (const item of rawItems) {
        if (!item || typeof item !== "object") continue;
        const rec = item as Record<string, unknown>;
        const mult = Number(rec["multiplier"] ?? rec["crash"] ?? rec["value"]);
        const tsRaw = rec["timestamp"] ?? rec["ended_at"] ?? rec["time"] ?? rec["created_at"];
        const ts =
          typeof tsRaw === "string" ? Date.parse(tsRaw) : typeof tsRaw === "number" ? tsRaw : NaN;
        if (Number.isFinite(mult) && mult >= 1) {
          rounds.push({
            roundId: String(rec["round_id"] ?? rec["id"] ?? `${slug}-${rounds.length}`),
            value: Math.round(mult * 100) / 100,
            at: Number.isFinite(ts) && ts > 0 ? ts : null,
            source: "gamedata365",
          });
        }
      }
      // Ordonner du plus ancien au plus récent
      rounds.reverse();
      return {
        ok: true,
        configured: true,
        source: "gamedata365",
        game: data.game,
        rounds,
        fetchedAt,
      };
    } catch (e) {
      return {
        ok: false,
        configured: true,
        source: "gamedata365",
        game: data.game,
        rounds: [],
        fetchedAt,
        error: e instanceof Error ? e.message : "Erreur réseau GameData365.",
      };
    }
  });

/** Lit le dataset public gratuit JetX (CC BY 4.0, sans clé API, agrégats quotidiens). */
export const fetchJetxPublicStats = createServerFn({ method: "GET" }).handler(
  async (): Promise<ExternalAggregateResult> => {
    const fetchedAt = Date.now();
    try {
      const res = await fetch("https://jetxtracker.com/api/v1/game.json", {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        return {
          ok: false,
          source: "jetxtracker",
          game: "jetx",
          fetchedAt,
          error: `HTTP ${res.status}`,
        };
      }
      const json = (await res.json()) as Record<string, unknown>;
      const windows = Array.isArray(json["windows"]) ? json["windows"] : [];
      const w30 = (windows.find((w) => (w as Record<string, unknown>)["period"] === "30d") ??
        windows[0]) as Record<string, unknown> | undefined;
      if (!w30) {
        return {
          ok: false,
          source: "jetxtracker",
          game: "jetx",
          fetchedAt,
          error: "Aucune fenêtre trouvée.",
        };
      }
      return {
        ok: true,
        source: "jetxtracker",
        game: "jetx",
        fetchedAt,
        data: {
          period: String(w30["period"] ?? "30d"),
          periodEnd: String(w30["period_end"] ?? ""),
          totalRounds: Number(w30["total_rounds"] ?? 0),
          avgMultiplier: Number(w30["avg_multiplier"] ?? 0),
          maxMultiplier: Number(w30["max_multiplier"] ?? 0),
          bigRoundRatePct: Number(w30["big_round_rate_pct"] ?? 0),
          theoreticalRtpPct: Number(w30["theoretical_rtp_pct"] ?? 97),
          modelVersion: String(w30["model_version"] ?? ""),
        },
      };
    } catch (e) {
      return {
        ok: false,
        source: "jetxtracker",
        game: "jetx",
        fetchedAt,
        error: e instanceof Error ? e.message : "Erreur réseau jetxtracker.",
      };
    }
  },
);

/** Appelle le serveur Python FastAPI optionnel (PYTHON_ENGINE_URL) pour une analyse enrichie. */
export const runPythonCrashAnalysis = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      game: gameSchema,
      rtp: z.number().min(0.5).max(0.999),
      target: z.number().min(1.01).max(1000),
      safety: z.number().min(1.01).max(1000),
      roundSeconds: z.number().min(1).max(600),
      rounds: z.array(z.object({ value: z.number().min(1), at: z.number().nullable() })).max(5000),
    }),
  )
  .handler(async ({ data }) => {
    const baseUrl = process.env["PYTHON_ENGINE_URL"]?.trim().replace(/\/$/, "");
    if (!baseUrl) {
      return {
        ok: false,
        configured: false,
        error: "PYTHON_ENGINE_URL non configurée.",
        resultJson: null as string | null,
      };
    }
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const token = process.env["PYTHON_ENGINE_TOKEN"]?.trim();
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const res = await fetch(`${baseUrl}/api/v1/analyze/crash`, {
        method: "POST",
        headers,
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok)
        return {
          ok: false,
          configured: true,
          error: `Python Engine HTTP ${res.status}`,
          resultJson: null as string | null,
        };
      // JSON sérialisé : le client fait JSON.parse(resultJson).
      const resultJson = JSON.stringify(await res.json());
      return {
        ok: true,
        configured: true,
        error: null as string | null,
        resultJson: resultJson as string | null,
      };
    } catch (e) {
      return {
        ok: false,
        configured: true,
        error: e instanceof Error ? e.message : "Serveur Python injoignable.",
        resultJson: null as string | null,
      };
    }
  });
