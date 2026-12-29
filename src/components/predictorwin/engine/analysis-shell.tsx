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

export function GameIdentityStrip({
  game,
  dataCount,
  sourceLabel,
}: {
  game: GameDef;
  dataCount?: number;
  sourceLabel?: string;
}) {
  const profile = gameProfile(game.id);
  return (
    <header className={`pw-v4-hero ${profile.accentClass}`}>
      <div className="pw-v4-hero-main">
        <span className="pw-v4-emblem">
          <GameEmblem gameId={game.id} size={22} />
        </span>
        <div className="pw-v4-hero-copy">
          <span className="pw-v4-kicker">
            {game.kicker} · {ENGINE_VERSION}
          </span>
          <h1>{game.name}</h1>
          <p>{profile.subtitle}</p>
        </div>
      </div>
      <div className="pw-v4-hero-meta">
        <div>
          <small>Éditeur</small>
          <strong>{game.editor}</strong>
        </div>
        <div>
          <small>RTP annoncé</small>
          <strong>{game.rtp != null ? `${(game.rtp * 100).toFixed(1).replace(".", ",")} %` : "Variable"}</strong>
        </div>
        {dataCount != null && (
          <div>
            <small>{sourceLabel ?? "Données"}</small>
            <strong>{dataCount}</strong>
          </div>
        )}
      </div>
    </header>
  );
}

export function AnalysisPipeline({
  stage,
  processingMs,
}: {
  stage: PipelineStage;
  processingMs?: number | null | undefined;
}) {
  if (stage === "idle") return null;
  const order: PipelineStage[] = ["data", "history", "compute", "timing", "done"];
  const currentIndex = order.indexOf(stage);

  return (
    <div className="pw-v4-pipeline" role="status" aria-live="polite">
      <div className="pw-v4-pipeline-steps">
        {PIPELINE_STEPS.map((step, idx) => {
          const isDone = stage === "done" || currentIndex > idx;
          const isActive = stage !== "done" && currentIndex === idx;
          return (
            <div
              key={step.id}
              className={`pw-v4-step ${isDone ? "is-done" : ""} ${isActive ? "is-active" : ""}`}
            >
              <span className="pw-v4-step-dot">
                {isDone ? <CheckCircle2 size={13} /> : <span>{idx + 1}</span>}
              </span>
              <span className="pw-v4-step-label">{step.label}</span>
            </div>
          );
        })}
      </div>
      <div className="pw-v4-pipeline-foot">
        {stage === "done" ? (
          <span>
            Traitement réel terminé{processingMs != null ? ` en ${processingMs.toFixed(1).replace(".", ",")} ms` : ""}.
          </span>
        ) : (
          <span>Traitement réel en cours ({PIPELINE_STEPS[Math.min(currentIndex, PIPELINE_STEPS.length - 1)]?.label.toLowerCase()})…</span>
        )}
      </div>
    </div>
  );
}

export function TemporalResultCard({
  game,
  temporal,
  resultHeadline,
  resultDetail,
  multiplierValue,
  multiplierLabel = "Cote / Multiplicateur",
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
  dataUsed: string;
  qualityScore: number;
  qualityLabel: string;
  processingMs: number;
  simulation?: boolean;
  onRelaunch?: () => void;
  relaunchDisabled?: boolean;
  children?: ReactNode;
}) {
  const profile = gameProfile(game.id);
  const statusClass =
    temporal.status === "in-window"
      ? "is-in-window"
      : temporal.status === "outside-window"
        ? "is-outside-window"
        : "is-unavailable";

  const hourDisplay = temporal.proposedClock ? temporal.proposedClock.hour : "—";
  const minuteDisplay = temporal.proposedClock ? temporal.proposedClock.minute : "—";
  const secondDisplay = temporal.proposedClock ? temporal.proposedClock.second : "—";

  const pct = (v: number) => `${(v * 100).toFixed(1).replace(".", ",")} %`;

  return (
    <section className={`pw-v4-result ${profile.accentClass}`} aria-live="polite">
      <div className="pw-v4-result-head">
        <div>
          <span className="pw-v4-kicker">
            RÉSULTAT STRUCTURÉ · {game.name.toUpperCase()}
            {simulation ? " · MODE ENTRAÎNEMENT" : ""}
          </span>
          <h2>Rapport d’analyse</h2>
        </div>
        <div className="pw-v4-head-badges">
          <span className={`pw-v4-status-badge ${statusClass}`}>
            {temporal.status === "in-window" ? (
              <ShieldCheck size={14} />
            ) : temporal.status === "outside-window" ? (
              <AlertTriangle size={14} />
            ) : (
              <ShieldAlert size={14} />
            )}
            {temporal.label}
          </span>
          <span className="pw-v4-quality-badge">
            <Gauge size={14} />
            Qualité {qualityScore}/100 ({qualityLabel})
          </span>
        </div>
      </div>

      {/* Champs strictement séparés : HEURE / MINUTE / SECONDE / CRÉNEAU / RÉSULTAT / COTE */}
      <div className="pw-v4-fields-grid">
        <div className="pw-v4-field-tile pw-v4-time-tile">
          <small>
            <Clock3 size={12} /> Heure
          </small>
          <strong className="pw-v4-mono">{hourDisplay}</strong>
        </div>
        <div className="pw-v4-field-tile pw-v4-time-tile">
          <small>
            <Clock3 size={12} /> Minute
          </small>
          <strong className="pw-v4-mono">{minuteDisplay}</strong>
        </div>
        <div className="pw-v4-field-tile pw-v4-time-tile">
          <small>
            <Clock3 size={12} /> Seconde
          </small>
          <strong className="pw-v4-mono">{secondDisplay}</strong>
        </div>
        <div className="pw-v4-field-tile pw-v4-slot-tile">
          <small>Créneau proposé</small>
          <strong className="pw-v4-mono">{temporal.slotLabel}</strong>
        </div>
        <div className="pw-v4-field-tile pw-v4-outcome-tile">
          <small>
            <Target size={12} /> Résultat
          </small>
          <strong>{resultHeadline}</strong>
          {resultDetail && <span>{resultDetail}</span>}
        </div>
        <div className="pw-v4-field-tile pw-v4-odds-tile">
          <small>
            <Flame size={12} /> {multiplierLabel}
          </small>
          <strong className="pw-v4-mono">{multiplierValue}</strong>
        </div>
      </div>

      <div className="pw-v4-temporal-note">
        <p>{temporal.reason}</p>
        {temporal.exposure && (
          <div className="pw-v4-exposure-row">
            <span>
              Plage 3–6 min ({temporal.exposure.windowStartClock.formatted} →{" "}
              {temporal.exposure.windowEndClock.formatted}) :{" "}
              <strong>~{temporal.exposure.roundsIn3to6Min} tours</strong> (cadence{" "}
              {temporal.cadenceSeconds.toFixed(1).replace(".", ",")} s/tour
              {temporal.cadenceMeasured ? ", mesurée" : ", secours"})
            </span>
            {temporal.exposure.probabilityIn3to6Min != null && (
              <span>
                Exposition cumulée sur ces tours :{" "}
                <strong>{pct(temporal.exposure.probabilityIn3to6Min)}</strong>
              </span>
            )}
          </div>
        )}
      </div>

      {children}

      <footer className="pw-v4-result-foot">
        <div className="pw-v4-meta-chips">
          <span>
            <Clock3 size={12} /> Lancée à <strong>{temporal.launchedClock.formatted}</strong>
          </span>
          <span>
            <Database size={12} /> {dataUsed}
          </span>
          <span>
            <Activity size={12} /> Calcul : <strong>{processingMs.toFixed(1).replace(".", ",")} ms</strong>
          </span>
        </div>
        {onRelaunch && (
          <button
            type="button"
            className="pw-v4-relaunch-btn"
            onClick={onRelaunch}
            disabled={relaunchDisabled}
          >
            <RefreshCw size={14} /> Nouvelle analyse
          </button>
        )}
      </footer>
    </section>
  );
}
