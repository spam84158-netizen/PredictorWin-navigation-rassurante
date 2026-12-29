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
  GameIdentityStrip,
  DataLoadStatus,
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
  analysisId: string;
  completedAt: number;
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
    const analysisId = crypto.randomUUID();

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
          label: "En attente de données",
          reason: "",
          proposedAt: null,
          proposedClock: null,
          slotStartClock: null,
          slotEndClock: null,
          slotLabel: "",
          offsetSeconds: null,
        }
      : assessedTemporal;

    await waitForAnalysisDuration(launchedAt);
    const completedAt = Date.now();
    const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
    const processingMs = Math.max(fresh.processingMs, t1 - t0);

    setOutput({ report: fresh, temporal, processingMs, simulation, cotes, analysisId, completedAt });
    setStage("done");

    void data
      .recordRun(
        fresh.n,
        {
          resume: `Cible ${fmt(cotes.target)}× · sécurité ${fmt(cotes.safety)}× · ${temporal.slotLabel}`, analysisId, completedAt, launchedAt, targetAt: temporal.proposedAt ?? null, heureCible: temporal.proposedAt ? new Date(temporal.proposedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : null, heureCibleMode: temporal.proposedAt ? "estimation_issue_des_donnees" : "aucune_estimation_disponible",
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
    <main className={`engine-page pw-v4-page pw-analysis-page ${profile.accentClass}`}>
      <GameIdentityStrip game={game} />
      <DataLoadStatus loading={data.loading} error={data.error} onRetry={data.retry} />
      <section className="pw-v4-panel pw-v4-crash-launch pw-analysis-config">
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

      </section>
      {output && (
        <TemporalResultCard
          game={game}
          analysisId={output.analysisId}
          temporal={output.temporal}
          resultHeadline={output.report.n > 0 || output.simulation ? `Analyse terminée · ${game.name}` : "Historique requis"}
          resultDetail={output.report.n === 0 && !output.simulation ? `Aucun tour réel disponible. Modèle de référence utilisé : ${fmt((game.rtp ?? 0.97) * 100, 1)} %. ${game.rtpNote}.` : `${output.report.n} tours analysés. ${game.rtpNote}.`}
          multiplierValue={output.report.n > 0 || output.simulation ? `${fmt(output.cotes.target)}×` : "—"}
          multiplierLabel="Multiplicateur cible"
          processingMs={output.processingMs}
          completedAt={output.completedAt}
          onRelaunch={() => void runAnalysis()}
          relaunchDisabled={busy}
        />
      )}
    </main>
  );
}
