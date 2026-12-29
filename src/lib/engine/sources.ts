/**
 * Catalogue vérifié des sources de données externes et des adaptateurs supportés.
 * Aucune clé API n'est stockée dans le code : tout passe par variables d'environnement serveur.
 */
import type { GameId } from "./games";

export interface ExternalSourceSpec {
  id: string;
  name: string;
  baseUrl: string;
  authEnvVar: string | null;
  games: readonly GameId[];
  mode: "live-rounds" | "daily-aggregates" | "self-hosted-python";
  freeTier: string;
  limitations: string;
  docsUrl: string;
}

export const EXTERNAL_SOURCES: readonly ExternalSourceSpec[] = [
  {
    id: "gamedata365",
    name: "GameData365 Crash Results API",
    baseUrl: "https://api.gamedata365.com",
    authEnvVar: "GAMEDATA365_API_KEY",
    games: ["lucky-jet", "jetx", "spaceman", "aviator"],
    mode: "live-rounds",
    freeTier: "Clé gratuite jusqu'à 3 jeux (quota mensuel remis à zéro le 1er de chaque mois) ; plans payants pour plus d'historique.",
    limitations:
      "Service tiers indépendant (non affilié aux éditeurs). Couvre lucky_jet, jetx, spaceman et plusieurs variantes Aviator selon l'abonnement. Clé obligatoire côté serveur uniquement.",
    docsUrl: "https://gamedata365.com/api-access/docs",
  },
  {
    id: "jetxtracker",
    name: "JetX Open Dataset (CC BY 4.0)",
    baseUrl: "https://jetxtracker.com/api/v1/game.json",
    authEnvVar: null,
    games: ["jetx"],
    mode: "daily-aggregates",
    freeTier: "Gratuit, sans clé, CORS activé, mise à jour quotidienne (~00:40 UTC).",
    limitations: "Statistiques agrégées (7j, 30j, 90j, all) uniquement : pas de microdonnées tour par tour.",
    docsUrl: "https://jetxtracker.com/jetx/dataset",
  },
  {
    id: "python-engine",
    name: "PredictorWin Python Engine (FastAPI)",
    baseUrl: "http://127.0.0.1:8000",
    authEnvVar: "PYTHON_ENGINE_URL",
    games: ["lucky-jet", "aviator", "jetx", "spaceman", "mines", "towers", "instant-double", "gates-of-olympus"],
    mode: "self-hosted-python",
    freeTier: "Auto-hébergeable gratuitement (Render/Railway/Fly.io free tier ou local).",
    limitations: "Optionnel : le moteur TypeScript intégré reste autonome si le serveur Python n'est pas démarré.",
    docsUrl: "python-engine/README.md",
  },
];

export const GAMEDATA365_GAME_SLUGS: Partial<Record<GameId, string>> = {
  "lucky-jet": "lucky_jet",
  jetx: "jetx",
  spaceman: "spaceman",
  aviator: "aviator",
};

export interface ExternalRound {
  roundId: string;
  value: number;
  at: number | null;
  source: string;
}

export interface ExternalFeedResult {
  ok: boolean;
  configured: boolean;
  source: string;
  game: GameId;
  rounds: ExternalRound[];
  fetchedAt: number;
  error?: string;
}

export interface ExternalAggregateResult {
  ok: boolean;
  source: string;
  game: GameId;
  fetchedAt: number;
  data?: {
    period: string;
    periodEnd: string;
    totalRounds: number;
    avgMultiplier: number;
    maxMultiplier: number;
    bigRoundRatePct: number;
    theoreticalRtpPct: number;
    modelVersion: string;
  };
  error?: string;
}
