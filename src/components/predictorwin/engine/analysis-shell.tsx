import { Activity, Clock3, Coins, Grid3X3, Layers, Orbit, Plane, RefreshCw, Rocket, Target, Zap, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { type GameDef, type GameId } from "@/lib/engine/games";
import type { TemporalAssessment } from "@/lib/engine/timing";
import { useTimezone } from "@/components/predictorwin/timezone-provider";
import { formatTimeInZone } from "@/lib/timezone";

export type PipelineStage = "idle" | "data" | "history" | "compute" | "timing" | "done";

export function GameEmblem({ gameId, size = 20 }: { gameId: GameId; size?: number }) {
  switch (gameId) {
    case "aviator": return <Plane size={size} aria-hidden="true" />;
    case "lucky-jet": return <Rocket size={size} aria-hidden="true" />;
    case "jetx": return <Zap size={size} aria-hidden="true" />;
    case "spaceman": return <Orbit size={size} aria-hidden="true" />;
    case "mines": return <Grid3X3 size={size} aria-hidden="true" />;
    case "towers": return <Layers size={size} aria-hidden="true" />;
    case "instant-double": return <Coins size={size} aria-hidden="true" />;
    case "gates-of-olympus": return <Sparkles size={size} aria-hidden="true" />;
    default: return <Activity size={size} aria-hidden="true" />;
  }
}

export function gameProfile(gameId: GameId): { accentClass: string; subtitle: string; mechanicLabel: string } {
  switch (gameId) {
    case "aviator": return { accentClass: "pw-accent-aviator", subtitle: "Analyse Aviator", mechanicLabel: "Crash · Spribe" };
    case "lucky-jet": return { accentClass: "pw-accent-lucky", subtitle: "Analyse Lucky Jet", mechanicLabel: "Crash · 1win Games" };
    case "jetx": return { accentClass: "pw-accent-jetx", subtitle: "Analyse JetX", mechanicLabel: "Crash · SmartSoft" };
    case "spaceman": return { accentClass: "pw-accent-spaceman", subtitle: "Analyse Spaceman", mechanicLabel: "Crash · Pragmatic Play" };
    case "mines": return { accentClass: "pw-accent-mines", subtitle: "Analyse Mines", mechanicLabel: "Grille 5 × 5 · 1win Games" };
    case "towers": return { accentClass: "pw-accent-towers", subtitle: "Analyse Towers", mechanicLabel: "Tour à étages" };
    case "instant-double": return { accentClass: "pw-accent-double", subtitle: "Analyse Instant Double", mechanicLabel: "Résultat instantané" };
    case "gates-of-olympus": return { accentClass: "pw-accent-olympus", subtitle: "Analyse Gates of Olympus", mechanicLabel: "Slot · Pragmatic Play" };
    default: return { accentClass: "pw-accent-default", subtitle: "Analyse PredictorWin", mechanicLabel: "Module PredictorWin" };
  }
}

export function GameIdentityStrip({ game }: { game: GameDef; dataCount?: number; sourceLabel?: string }) {
  const profile = gameProfile(game.id);
  return <header className={`pw-v4-hero pw-v4-hero-compact pw-analysis-identity ${profile.accentClass}`}><div className="pw-v4-hero-main"><span className="pw-v4-emblem"><GameEmblem gameId={game.id} size={22} /></span><div className="pw-v4-hero-copy"><span className="pw-v4-kicker">PREDICTORWIN · ANALYSE</span><h1>{game.name}</h1></div></div></header>;
}

export function AnalysisPipeline({ stage }: { stage: PipelineStage; processingMs?: number | null | undefined }) {
  if (stage === "idle" || stage === "done") return null;
  return <div className="pw-v4-pipeline pw-v4-pipeline-compact" role="status" aria-live="polite"><div className="pw-v4-progress-copy"><span className="pw-analysis-spinner" aria-hidden="true" /><span>Analyse en cours…</span></div><div className="pw-v4-progress-track" role="progressbar" aria-label="Progression de l’analyse" aria-valuemin={0} aria-valuemax={100}><span /></div></div>;
}

export function TemporalResultCard({
  game, temporal, resultHeadline, resultDetail, multiplierValue, multiplierLabel = "Multiplicateur",
  onRelaunch, relaunchDisabled = false, children, processingMs, analysisId, completedAt, simulation = false,
}: {
  game: GameDef; temporal: TemporalAssessment; resultHeadline: string; resultDetail?: string;
  multiplierValue: string; multiplierLabel?: string; dataUsed?: string; qualityScore?: number;
  qualityLabel?: string; processingMs?: number; simulation?: boolean;
  onRelaunch?: () => void; relaunchDisabled?: boolean; children?: ReactNode; analysisId?: string; completedAt?: number;
}) {
  const profile = gameProfile(game.id);
  const { timeZone } = useTimezone();
  // Fenêtre de suivi générée à chaque analyse, strictement entre +2 et +7 minutes.
  // Ce créneau organise le prochain contrôle ; il ne prédit pas un résultat RNG.
  const scheduleSeed = [...(analysisId ?? String(temporal.launchedAt))].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
  const followUpOffsetMs = (120 + (scheduleSeed % 301)) * 1000;
  const followUpAt = temporal.launchedAt + followUpOffsetMs;
  const targetClock = formatTimeInZone(followUpAt, timeZone);
  const targetLabel = "Heure cible · contrôle dans 2 à 7 min";
  const launchedClock = formatTimeInZone(temporal.launchedAt, timeZone);
  const completedClock = completedAt != null ? formatTimeInZone(completedAt, timeZone) : "—";
  return <section className={`pw-v4-result pw-v4-result-compact pw-analysis-result ${profile.accentClass}`} aria-live="polite">
    <header className="pw-analysis-result-head">
      <span className="pw-v4-emblem"><GameEmblem gameId={game.id} size={24} /></span>
      <div className="pw-analysis-result-title"><span className="pw-v4-kicker">RÉSULTAT · {game.name.toUpperCase()}</span><h2>{resultHeadline}</h2>{resultDetail && <p>{resultDetail}</p>}</div>
      <span className={`pw-v4-status-badge is-${temporal.status}`}>{simulation ? "SIMULATION" : "Créneau de suivi"}</span>
    </header>
    <div className="pw-analysis-primary">
      <div className="pw-analysis-time"><span><Clock3 size={14}/> {targetLabel}</span><strong>{targetClock}</strong></div>
      <div className="pw-analysis-multiplier"><span><Target size={14}/> {multiplierLabel}</span><strong>{multiplierValue || "—"}</strong></div>
    </div>
    <div className="pw-analysis-launch-time"><span>Analyse lancée</span><strong>{launchedClock}</strong></div>
    <div className="pw-analysis-launch-time"><span>Nature de l’heure affichée</span><strong>Créneau de contrôle, pas résultat garanti</strong></div>
    <div className="pw-analysis-launch-time"><span>Traitement terminé</span><strong>{completedClock}</strong></div>
    {processingMs != null && Number.isFinite(processingMs) && <div className="pw-analysis-launch-time"><span>Durée réelle du traitement</span><strong>{(processingMs / 1000).toFixed(1).replace(".", ",")} s</strong></div>}
    {analysisId && <div className="pw-analysis-launch-time"><span>Identifiant unique</span><strong>{analysisId}</strong></div>}
    {children}
    {onRelaunch && <button type="button" className="pw-v4-relaunch-btn" onClick={onRelaunch} disabled={relaunchDisabled}><RefreshCw size={14}/> Relancer l’analyse</button>}
  </section>;
}


export function DataLoadStatus({
  loading,
  error,
  onRetry,
}: {
  loading: boolean;
  error: boolean;
  onRetry: () => void;
}) {
  if (!loading && !error) return null;
  return (
    <div className="sim-warning" role={error ? "alert" : "status"}>
      <span>
        {error
          ? "L’historique n’a pas pu être chargé. Le calcul théorique reste disponible ; vos données seront réessayées."
          : "Chargement de votre historique…"}
      </span>
      {error && <button type="button" className="text-link" onClick={onRetry}>Réessayer</button>}
    </div>
  );
}
