import {
  Play,
  Plane,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  analyzeCrash,
  autoCotes,
  simulateCrash,
  type AutoCotes,
  type CrashReport,
} from "@/lib/engine/crash";
import type { GameDef } from "@/lib/engine/games";
import { assessCrashTemporal, waitForAnalysisDuration, type TemporalAssessment } from "@/lib/engine/timing";
import { useGameData } from "@/hooks/use-game-data";
import {
  AnalysisPipeline,
  TemporalResultCard,
  gameProfile,
  type PipelineStage,
} from "./analysis-shell";

const fmt = (value: number, digits = 2) =>
  Number.isFinite(value) ? value.toFixed(digits).replace(".", ",") : "—";

interface CrashAnalysisOutput {
  report: CrashReport;
  temporal: TemporalAssessment;
  processingMs: number;
  simulation: boolean;
  cotes: AutoCotes;
}

export function CrashModule({ game }: { game: GameDef }) {
  const data = useGameData(game.id);
  const profile = gameProfile(game.id);

  // Aucune saisie : le moteur choisit les cotes depuis l'historique.
  const roundSeconds = game.defaultRoundSeconds;
  const split = 0.5;
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [simulation, setSimulation] = useState(false);
  const [output, setOutput] = useState<CrashAnalysisOutput | null>(null);

  const simulatedRounds = useMemo(
    () =>
      simulation ? simulateCrash(120, game.rtp ?? 0.97, 20261229, Date.now(), roundSeconds) : [],
    [simulation, game.rtp, roundSeconds],
  );
  const rounds = useMemo(
    () =>
      simulation
        ? simulatedRounds
        : data.rounds.map((round) => ({ value: round.value, at: round.at })),
    [simulation, simulatedRounds, data.rounds],
  );

  const liveCotes = useMemo(
    () => autoCotes(rounds.map((r) => r.value), game.rtp ?? 0.97),
    [rounds, game.rtp],
  );
  const target = output?.cotes.target ?? liveCotes.target;
  const busy = stage !== "idle" && stage !== "done";

  const runAnalysis = async () => {
    if (busy) return;
    setOutput(null);
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    const launchedAt = Date.now();

    setStage("data");
    await new Promise((r) => window.requestAnimationFrame(() => r(undefined)));

    setStage("history");
    const activeRounds = simulation
      ? simulateCrash(120, game.rtp ?? 0.97, 20261229, launchedAt, roundSeconds)
      : data.rounds.map((round) => ({ value: round.value, at: round.at }));

    setStage("compute");
    await new Promise((r) => window.setTimeout(r, 60));
    const cotes = autoCotes(
      activeRounds.map((r) => r.value),
      game.rtp ?? 0.97,
    );
    const fresh = analyzeCrash(activeRounds, {
      rtp: game.rtp ?? 0.97,
      target: cotes.target,
      safety: cotes.safety,
      split,
      roundSeconds,
      now: launchedAt,
    });

    setStage("timing");
    const assessedTemporal = assessCrashTemporal(
      game,
      launchedAt,
      fresh.window,
      fresh.n,
      simulation,
    );
    // Sans historique, afficher le calcul du modèle RTP et de la cadence de secours,
    // en le distinguant explicitement d'une estimation issue de données observées.
    const temporal = fresh.n === 0 && !simulation
      ? {
          ...assessedTemporal,
          label: "Estimation du modèle",
          reason: `Estimation calculée à partir du RTP de référence et de la cadence de secours (${Math.round(fresh.window.cadenceSeconds)} s/tour). Aucun historique réel n'est encore disponible.`,
          proposedAt: fresh.window.midAt,
          proposedClock: fresh.window.midClock,
          slotStartClock: fresh.window.startClock,
          slotEndClock: fresh.window.endClock,
          slotLabel: `${fresh.window.startClock.formatted} → ${fresh.window.endClock.formatted}`,
          offsetSeconds: Math.round((fresh.window.midAt - launchedAt) / 1000),
        }
      : assessedTemporal;

    await waitForAnalysisDuration(launchedAt);
    const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
    const processingMs = Math.max(fresh.processingMs, t1 - t0);

    setOutput({ report: fresh, temporal, processingMs, simulation, cotes });
    setStage("done");

    void data
      .recordRun(
        fresh.n,
        {
          resume: `Cible ${fmt(cotes.target)}× · sécurité ${fmt(cotes.safety)}× · ${temporal.slotLabel}`,
          cible: cotes.target,
          assurance: cotes.safety,
          coteAuto: true,
          chanceCible: Math.round(fresh.target.estimate * 1000) / 10,
          fiabilite: fresh.confidence.score,
          cadenceMesuree: fresh.window.cadenceMeasured,
          simulation,
        },
        simulation,
      )
      .then(
        () =>
          toast.success(
            simulation ? "Analyse d’entraînement terminée (non enregistrée)" : "Analyse enregistrée",
          ),
        () => toast.error("Analyse terminée, mais elle n’a pas pu être enregistrée."),
      );
  };

  return (
    <main className={`engine-page pw-v4-page ${profile.accentClass}`}>
      <section className="pw-v4-panel pw-v4-crash-launch">
        <div className="pw-v4-panel-head">
          <span className="pw-v4-kicker">{game.name.toUpperCase()}</span>
          <h1>{game.name}</h1>
        </div>
        <button
          type="button"
          className="launch-button"
          onClick={() => void runAnalysis()}
          disabled={busy}
        >
          <span className="launch-glow" />
          {busy ? <Plane size={20} style={{ transform: "translateY(-7px)", transition: "transform 450ms ease" }} /> : <Play size={18} />}
          {busy ? "ANALYSE EN COURS…" : "LANCER L’ANALYSE"}
        </button>
        <AnalysisPipeline stage={stage} processingMs={output?.processingMs} />
        {data.error && <p className="form-error" role="alert">Les données du jeu ne sont pas disponibles. Réessayez.</p>}
      </section>
      {output && (
        <TemporalResultCard
          game={game}
          temporal={output.temporal}
          resultHeadline={`Cote ${fmt(output.cotes.target)}×`}
          multiplierValue={`${fmt(output.cotes.target)}×`}
          multiplierLabel="Multiplicateur cible"
          dataUsed={`${output.report.n} tours analysés`}
          qualityScore={output.report.confidence.score}
          qualityLabel={output.report.dataQuality.status}
          processingMs={output.processingMs}
          simulation={output.simulation}
          onRelaunch={() => void runAnalysis()}
          relaunchDisabled={busy}
        />
      )}
    </main>
  );
}
