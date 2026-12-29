import {
  Play,
  Plane,
} from "lucide-react";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  analyzeCrash,
  autoCotes,
  MIN_RELIABLE_ROUNDS,
  type AutoCotes,
  type CrashReport,
} from "@/lib/engine/crash";
import type { GameDef } from "@/lib/engine/games";
import { assessCrashTemporal, waitForAnalysisDuration, type TemporalAssessment } from "@/lib/engine/timing";
import { useGameData } from "@/hooks/use-game-data";
import { analyzeCrashWithPython } from "@/lib/python-engine.functions";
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
  cotes: AutoCotes;
  proCotes: AutoCotes;
  analysisId: string;
  completedAt: number;
  pythonStatus: "insufficient-data" | "concordant" | "different" | "unavailable";
}

export function CrashModule({ game }: { game: GameDef }) {
  const data = useGameData(game.id);
  const profile = gameProfile(game.id);
  const runPython = useServerFn(analyzeCrashWithPython);

  // Aucune saisie : le moteur choisit les cotes depuis l'historique.
  const roundSeconds = game.defaultRoundSeconds;
  const split = 0.5;
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [output, setOutput] = useState<CrashAnalysisOutput | null>(null);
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
    let refreshedRounds = data.rounds;
    try {
      refreshedRounds = await data.refreshRounds();
    } catch {
      // Keep the last successfully loaded real sample; never synthesize rounds.
    }
    const activeRounds = refreshedRounds.map((round) => ({ value: round.value, at: round.at }));

    setStage("compute");
    await new Promise((r) => window.setTimeout(r, 60));
    const cotes = autoCotes(
      activeRounds.map((r) => r.value),
      game.rtp ?? 0.97,
      { safetyLevel: 0.70, targetLevel: 0.40, prior: 60 },
    );
    const proCotes = autoCotes(
      activeRounds.map((r) => r.value),
      game.rtp ?? 0.97,
      { safetyLevel: 0.85, targetLevel: 0.25, prior: 120 },
    );
    const fresh = analyzeCrash(activeRounds, {
      rtp: game.rtp ?? 0.97,
      target: cotes.target,
      safety: cotes.safety,
      split,
      roundSeconds,
      now: launchedAt,
    });

    let pythonStatus: CrashAnalysisOutput["pythonStatus"] = "insufficient-data";
    if (fresh.n >= MIN_RELIABLE_ROUNDS) {
      try {
        const python = await runPython({
          data: {
            game: game.id as "aviator" | "lucky-jet" | "jetx" | "spaceman",
            rtp: game.rtp ?? 0.97,
            target: cotes.target,
            safety: cotes.safety,
            roundSeconds,
            rounds: activeRounds,
          },
        });
        if (!python.available) {
          pythonStatus = "unavailable";
        } else {
          pythonStatus =
            python.result.n === fresh.n &&
            Math.abs((python.result.target?.x ?? Number.NaN) - cotes.target) < 0.001
              ? "concordant"
              : "different";
        }
      } catch {
        pythonStatus = "unavailable";
      }
    }

    setStage("timing");
    const assessedTemporal = assessCrashTemporal(
      game,
      launchedAt,
      fresh.window,
      fresh.n,
      false,
    );
    const temporal = assessedTemporal;

    await waitForAnalysisDuration(launchedAt);
    const completedAt = Date.now();
    try {
      await data.recordRun(
        fresh.n,
        {
          resume: fresh.n >= MIN_RELIABLE_ROUNDS
            ? `Cible ${fmt(cotes.target)}× · sécurité ${fmt(cotes.safety)}× · ${temporal.slotLabel}`
            : `${fresh.n} tour(s) réel(s) : échantillon insuffisant, aucune cote recommandée`,
          analysisId, completedAt, launchedAt,
          targetAt: temporal.proposedAt ?? null,
          heureCible: temporal.proposedAt ? new Date(temporal.proposedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : null,
          heureCibleMode: temporal.proposedAt ? "estimation_issue_des_donnees" : "aucune_estimation_disponible",
          cible: fresh.n >= MIN_RELIABLE_ROUNDS ? cotes.target : null,
          assurance: fresh.n >= MIN_RELIABLE_ROUNDS ? cotes.safety : null,
          coteAuto: fresh.n >= MIN_RELIABLE_ROUNDS,
          chanceCible: fresh.n >= MIN_RELIABLE_ROUNDS ? Math.round(fresh.target.estimate * 1000) / 10 : null,
          fiabilite: fresh.n >= MIN_RELIABLE_ROUNDS ? fresh.confidence.score : null,
          cadenceMesuree: fresh.n >= MIN_RELIABLE_ROUNDS && fresh.window.cadenceMeasured,
          pythonEngine: pythonStatus,
        },
        false,
      );
      const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
      const processingMs = Math.max(fresh.processingMs, t1 - t0);
      setOutput({ report: fresh, temporal, processingMs, cotes, proCotes, analysisId, completedAt, pythonStatus });
      setStage("done");
      toast.success("Analyse enregistrée");
    } catch {
      setStage("idle");
      toast.error("Analyse calculée, mais son enregistrement n’a pas été confirmé. Aucun résultat n’est publié.");
    }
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
          resultHeadline={output.report.n >= MIN_RELIABLE_ROUNDS ? `Analyse terminée · ${game.name}` : "Repère statistique provisoire"}
          resultDetail={output.report.n < MIN_RELIABLE_ROUNDS ? `${output.report.n} tour(s) réel(s) disponible(s) sur ${MIN_RELIABLE_ROUNDS} requis. Le multiplicateur affiché est uniquement un repère théorique basé sur le RTP, pas une prédiction validée. Ajoutez des tours réels horodatés pour débloquer l’analyse temporelle. Aucun historique fictif n’est créé.` : `${output.report.n} tours réels analysés. ${game.rtpNote}. Contrôle Python : ${output.pythonStatus === "concordant" ? "concordant" : output.pythonStatus === "different" ? "écart à examiner" : "indisponible"}.`}
          multiplierValue={`${fmt(output.cotes.target)}×`}
          multiplierLabel={output.report.n >= MIN_RELIABLE_ROUNDS ? "Multiplicateur cible estimé" : "Repère RTP · non validé"}
          processingMs={output.processingMs}
          completedAt={output.completedAt}
          onRelaunch={() => void runAnalysis()}
          relaunchDisabled={busy}
        >
          <div className="pw-analysis-launch-time">
            <span>Cote de sécurité · probabilité estimée</span>
            <strong>{fmt(output.cotes.safety)}× · {fmt(output.cotes.pSafety * 100, 1)} %</strong>
          </div>
          <div className="pw-analysis-launch-time">
            <span>Cote cible · probabilité estimée</span>
            <strong>{fmt(output.cotes.target)}× · {fmt(output.cotes.pTarget * 100, 1)} %</strong>
          </div>
          <div className="pw-analysis-launch-time">
            <span>Cote par défaut · cible / sécurité</span>
            <strong>{fmt(output.cotes.target)}× / {fmt(output.cotes.safety)}×</strong>
          </div>
          <div className="pw-analysis-launch-time">
            <span>Cote pro · cible / sécurité</span>
            <strong>{fmt(output.proCotes.target)}× / {fmt(output.proCotes.safety)}×</strong>
          </div>
          <div className="pw-analysis-launch-time">
            <span>Source du calcul</span>
            <strong>{output.cotes.source === "historique" ? "Historique réel lissé avec le RTP" : "Modèle RTP de référence"}</strong>
          </div>
        </TemporalResultCard>
      )}
    </main>
  );
}
