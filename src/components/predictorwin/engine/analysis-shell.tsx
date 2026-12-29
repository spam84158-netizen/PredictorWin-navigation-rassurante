import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Coins,
  Database,
  Flame,
  Gauge,
  Grid3X3,
  Layers,
  Orbit,
  Plane,
  RefreshCw,
  Rocket,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Zap,
} from "lucide-react";
import type { ReactNode } from "react";
import { ENGINE_VERSION, type GameDef, type GameId } from "@/lib/engine/games";
import type { TemporalAssessment } from "@/lib/engine/timing";

export type PipelineStage = "idle" | "data" | "history" | "compute" | "timing" | "done";

const PIPELINE_STEPS: readonly { id: Exclude<PipelineStage, "idle" | "done">; label: string }[] = [
  { id: "data", label: "Données" },
  { id: "history", label: "Historique" },
  { id: "compute", label: "Calculs" },
  { id: "timing", label: "Créneau" },
];

export function GameEmblem({ gameId, size = 20 }: { gameId: GameId; size?: number }) {
  switch (gameId) {
    case "aviator":
      return <Plane size={size} aria-hidden="true" />;
    case "lucky-jet":
      return <Rocket size={size} aria-hidden="true" />;
    case "jetx":
      return <Zap size={size} aria-hidden="true" />;
    case "spaceman":
      return <Orbit size={size} aria-hidden="true" />;
    case "mines":
      return <Grid3X3 size={size} aria-hidden="true" />;
    case "towers":
      return <Layers size={size} aria-hidden="true" />;
    case "instant-double":
      return <Coins size={size} aria-hidden="true" />;
    case "gates-of-olympus":
      return <Sparkles size={size} aria-hidden="true" />;
    default:
      return <Activity size={size} aria-hidden="true" />;
  }
}

export function gameProfile(gameId: GameId): {
  accentClass: string;
  subtitle: string;
  mechanicLabel: string;
} {
  switch (gameId) {
    case "aviator":
      return {
        accentClass: "pw-accent-aviator",
        subtitle: "Radar de vol · volatilité des multiplicateurs et distribution observée",
        mechanicLabel: "Aviation Crash · Spribe",
      };
    case "lucky-jet":
      return {
        accentClass: "pw-accent-lucky",
        subtitle: "Télémétrie double-mise · cote cible principale et filet de sécurité",
        mechanicLabel: "Rocket Crash · 1win Games",
      };
    case "jetx":
      return {
        accentClass: "pw-accent-jetx",
        subtitle: "Altitude & paliers · agrégats publics JetX et comparaison théorique",
        mechanicLabel: "Jet Crash · SmartSoft",
      };
    case "spaceman":
      return {
        accentClass: "pw-accent-spaceman",
        subtitle: "Double cote 50/50 · cote de sécurité calculée par le moteur",
        mechanicLabel: "Orbital Crash · Pragmatic Play",
      };
    case "mines":
      return {
        accentClass: "pw-accent-mines",
        subtitle: "Grille réelle 5 × 5 · balayage mathématique et exploration locale",
        mechanicLabel: "Grille 25 cases · Spribe",
      };
    case "towers":
      return {
        accentClass: "pw-accent-towers",
        subtitle: "Tour verticale · analyse étage par étage et risque cumulé",
        mechanicLabel: "Escalier de risque · Multi-niveaux",
      };
    case "instant-double":
      return {
        accentClass: "pw-accent-double",
        subtitle: "Suivi binaire instantané · fréquence de gain et séries observées",
        mechanicLabel: "Tirage instantané · Journal",
      };
    case "gates-of-olympus":
      return {
        accentClass: "pw-accent-olympus",
        subtitle: "Haute volatilité · retour mesuré, drawdown et séries sans gain",
        mechanicLabel: "Slot RNG · Pragmatic Play",
      };
    default:
      return {
        accentClass: "pw-accent-default",
        subtitle: "Analyse statistique et contrôle qualité des données",
        mechanicLabel: "Module PredictorWin",
      };
  }
}

export function GameIdentityStrip({ game }: { game: GameDef; dataCount?: number; sourceLabel?: string }) {
  const profile = gameProfile(game.id);
  return <header className={`pw-v4-hero pw-v4-hero-compact ${profile.accentClass}`}><div className="pw-v4-hero-main"><span className="pw-v4-emblem"><GameEmblem gameId={game.id} size={22} /></span><div className="pw-v4-hero-copy"><h1>{game.name}</h1></div></div></header>;
}

export function AnalysisPipeline({ stage }: { stage: PipelineStage; processingMs?: number | null | undefined }) {
  if (stage === "idle" || stage === "done") return null;
  return <div className="pw-v4-pipeline pw-v4-pipeline-compact" role="status" aria-live="polite"><div className="pw-v4-progress-copy"><span className="pw-analysis-spinner" aria-hidden="true" /><span>Analyse en cours · traitement de 5 secondes</span></div><div className="pw-v4-progress-track" role="progressbar" aria-label="Progression de l’analyse" aria-valuemin={0} aria-valuemax={100}><span /></div></div>;
}

export function TemporalResultCard({
  game,
  temporal,
  resultHeadline,
  resultDetail,
  multiplierValue,
  multiplierLabel = "Cote",
  dataUsed,
  qualityScore,
  qualityLabel,
  processingMs,
  simulation = false,
  onRelaunch,
  relaunchDisabled = false,
  children,
}: {
  game: GameDef;
  temporal: TemporalAssessment;
  resultHeadline: string;
  resultDetail?: string;
  multiplierValue: string;
  multiplierLabel?: string;
  dataUsed?: string;
  qualityScore?: number;
  qualityLabel?: string;
  processingMs?: number;
  simulation?: boolean;
  onRelaunch?: () => void;
  relaunchDisabled?: boolean;
  children?: ReactNode;
}) {
  const profile = gameProfile(game.id);
  const clock = temporal.proposedClock;
  const launchClock = temporal.launchedClock;
  return (
    <section className={`pw-v4-result pw-v4-result-compact ${profile.accentClass}`} aria-live="polite">
      <header className="pw-v4-result-head">
        <div>
          <span className="pw-v4-kicker">RÉSULTAT · {game.name.toUpperCase()}</span>
          <h2>{resultHeadline}</h2>
          {resultDetail && <p className="pw-v4-result-detail">{resultDetail}</p>}
        </div>
        <div className="pw-v4-head-badges">
          <span className={`pw-v4-status-badge is-${temporal.status}`}>{temporal.label}</span>
          {qualityLabel && <span className="pw-v4-quality-badge">{qualityLabel}{qualityScore != null ? ` · ${Math.round(qualityScore)} %` : ""}</span>}
          {simulation && <span className="pw-v4-status-badge">Entraînement</span>}
        </div>
      </header>

      <section className="pw-v4-result-section" aria-label="Informations temporelles">
        <h3><Clock3 size={15} /> Repères temporels</h3>
        <div className="pw-v4-fields-grid pw-v4-clock-grid">
          <div className="pw-v4-field-tile pw-v4-time-tile"><small>Heure estimée</small><strong className="pw-v4-mono">{clock?.hour ?? "Indisponible"}</strong></div>
          <div className="pw-v4-field-tile pw-v4-time-tile"><small>Minute estimée</small><strong className="pw-v4-mono">{clock?.minute ?? "—"}</strong></div>
          <div className="pw-v4-field-tile pw-v4-time-tile"><small>Seconde estimée</small><strong className="pw-v4-mono">{clock?.second ?? "—"}</strong></div>
        </div>
        <p className="pw-v4-reference-time"><span>Analyse lancée à</span><strong className="pw-v4-mono">{launchClock.formatted}</strong></p>
        <p className="prediction-disclaimer">{temporal.reason}</p>
      </section>

      <section className="pw-v4-result-section" aria-label="Cote et paramètre de jeu">
        <h3><Target size={15} /> Paramètre de jeu</h3>
        <div className="pw-v4-result-code"><span>{multiplierLabel}</span><strong className="pw-v4-mono">{multiplierValue || "—"}</strong></div>
      </section>

      {(dataUsed || processingMs != null) && <p className="pw-v4-data-source"><Database size={13} />{dataUsed && <> Données utilisées : {dataUsed}</>}{processingMs != null && <> · Traitement mesuré : {(processingMs / 1000).toFixed(2).replace(".", ",")} s</>}</p>}
      {children && <section className="pw-v4-result-section pw-v4-result-extra"><h3><Activity size={15} /> Détails de l’analyse</h3>{children}</section>}
      {onRelaunch && <button type="button" className="pw-v4-relaunch-btn" onClick={onRelaunch} disabled={relaunchDisabled}><RefreshCw size={14} /> Relancer l’analyse</button>}
    </section>
  );
}
