import { BookOpenCheck, Play, ShieldAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { analyzeJournal, type JournalReport } from "@/lib/engine/journal";
import type { GameDef } from "@/lib/engine/games";
import {
  assessNonCrashTemporal,
  measureRoundsCadence,
  waitForAnalysisDuration,
  type TemporalAssessment,
} from "@/lib/engine/timing";
import type { useGameData } from "@/hooks/use-game-data";
import {
  DataLoadStatus,
  AnalysisPipeline,
  TemporalResultCard,
  type PipelineStage,
} from "./analysis-shell";
import { Card, RoundsPanel } from "./parts";

const num = (value: number, digits = 2) =>
  Number.isFinite(value) ? value.toFixed(digits).replace(".", ",") : "—";

interface JournalAnalysisOutput {
  report: JournalReport;
  temporal: TemporalAssessment;
  processingMs: number;
  analysisId: string;
  completedAt: number;
  simulation: boolean;
}

export function JournalPanel({
  game,
  data,
  computedAt: _computedAt,
}: {
  game: GameDef;
  data: ReturnType<typeof useGameData>;
  computedAt: number;
}) {
  const isSlots = game.id === "gates-of-olympus";
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [roundSeconds, setRoundSeconds] = useState(game.defaultRoundSeconds);
  const [output, setOutput] = useState<JournalAnalysisOutput | null>(null);

  const liveCount = data.rounds.length;
  const liveCadence = useMemo(
    () =>
      measureRoundsCadence(
        data.rounds.map((r) => r.at),
        roundSeconds,
      ),
    [data.rounds, roundSeconds],
  );

  useEffect(() => {
    setOutput(null);
    setStage("idle");
  }, [data.rounds.length]);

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
    const simulation = data.rounds.length === 0;
    const seedBytes = new Uint32Array(1);
    crypto.getRandomValues(seedBytes);
    const seed = seedBytes[0] || 1;
    const rtpReference = game.rtp ?? 0.97;
    let randomState = seed >>> 0;
    const random = () => {
      randomState ^= randomState << 13;
      randomState ^= randomState >>> 17;
      randomState ^= randomState << 5;
      return (randomState >>> 0) / 4294967296;
    };
    // Scénarios distincts et explicitement hypothétiques : aucun résultat fournisseur n'est prétendu.
    const rounds = simulation
      ? Array.from({ length: 120 }, (_, index) => {
          const payout = isSlots
            ? (random() < rtpReference / 5 ? 5 : 0)
            : (random() < rtpReference / 2 ? 2 : 0);
          return { value: payout, at: launchedAt - (120 - index) * roundSeconds * 1000 };
        })
      : data.rounds.map((round) => ({ value: round.value, at: round.at }));
    const cad = measureRoundsCadence(
      rounds.map((r) => r.at),
      roundSeconds,
    );

    setStage("compute");
    await new Promise((r) => window.setTimeout(r, 80));
    const report = analyzeJournal(rounds, game.rtp, launchedAt);

    setStage("timing");
    const temporal = assessNonCrashTemporal({
      game,
      launchedAt,
      cadenceSeconds: cad.seconds,
      cadenceMeasured: cad.measured,
      eventProbabilityPerRound: simulation ? null : report.n > 0 ? report.hitRate.p : null,
      roundsCount: report.n,
    });

    await waitForAnalysisDuration(launchedAt);
    const completedAt = Date.now();
    const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
    const processingMs = Math.max(report.processingMs, t1 - t0);

    setOutput({ report, temporal, processingMs, analysisId, completedAt, simulation });
    setStage("done");

    void data
      .recordRun(
        report.n,
        {
          resume: simulation ? `Simulation ${isSlots ? "Gates of Olympus · scénario 5×/0×" : "Instant Double · scénario 2×/0×"} · retour moyen ${num(report.meanReturn * 100, 1)} %` : `Retour mesuré ${num(report.meanReturn * 100, 1)} % · gains ${report.wins}/${report.n}`, analysisId, completedAt, launchedAt, targetAt: null, heureCible: null, heureCibleMode: "aucune_estimation_disponible",
          retour: Math.round(report.meanReturn * 1000) / 10,
          fiabilite: report.confidence.score,
          simulation,
          simulationModel: simulation ? (isSlots ? "gates_scenario_5x_vs_zero" : "instant_double_scenario_2x_vs_zero") : null,
          simulationSeed: simulation ? seed : null,
          simulationAssumption: simulation ? `120 tours synthétiques ; retour ${isSlots ? "5× avec probabilité RTP/5, sinon 0×" : "2× avec probabilité RTP/2, sinon 0×"} ; RTP de référence ${num(rtpReference * 100, 1)} % ; aucune donnée fournisseur.` : null,
        },
        false,
      )
      .then(
        () => toast.success("Analyse enregistrée"),
        () => toast.error("Analyse calculée, mais elle n’a pas pu être enregistrée."),
      );
  };

  const quickPresets = isSlots
    ? [
        { label: "0×", value: 0 },
        { label: "0,5×", value: 0.5 },
        { label: "1,5×", value: 1.5 },
        { label: "5×", value: 5 },
        { label: "20×", value: 20 },
      ]
    : [
        { label: "Perdu · 0×", value: 0 },
        { label: "Remb. · 1×", value: 1 },
        { label: "Doublé · 2×", value: 2 },
      ];

  return (
    <>
      <DataLoadStatus loading={data.loading} error={data.error} onRetry={data.retry} />
      <section className="pw-v4-panel">
        <div className="pw-v4-panel-head">
          <span className="pw-v4-kicker">
            {isSlots ? "SESSION SLOT · HAUTE VOLATILITÉ" : "SESSION INSTANTANÉE · BINAIRE"}
          </span>
          <h2>
            {isSlots
              ? "Enregistrer vos rotations Gates of Olympus"
              : "Enregistrer vos tours Instant Double"}
          </h2>
          <p>
            {isSlots
              ? "Saisissez le multiplicateur de retour obtenu par spin (0 si perdu, 2 pour 2× la mise). Le moteur mesure le RTP réel, le drawdown et les séries sans gain."
              : "Saisissez le retour de chaque tour (0 = perdu, 1 = remboursé, 2 = doublé). Le moteur calcule la fréquence de gain réelle avec intervalle de Wilson."}
          </p>
        </div>

        <Card
          title={isSlots ? "Rotations enregistrées" : "Tours enregistrés"}
          icon={<BookOpenCheck size={18} />}
          hint={`${liveCount} entrée${liveCount > 1 ? "s" : ""} · ${
            liveCadence.measured
              ? `cadence mesurée ${num(liveCadence.seconds, 1)} s`
              : `cadence secours ${roundSeconds} s`
          }`}
        >
          <RoundsPanel
            rounds={data.rounds}
            persisted={data.persisted}
            busy={data.busy || busy}
            simulation={false}
            minValue={0}
            unit="retour pour 1 misé"
            placeholder={isSlots ? "ex. 3,20" : "ex. 2,00"}
            quick={quickPresets}
            onAdd={data.addRounds}
            onRemove={data.removeRound}
            onClear={data.clearAll}
          />
        </Card>

        <div className="pw-v4-config-grid pw-v4-journal-cfg">
          <label className="pw-v4-input-box">
            <span>Cadence par tour (secours)</span>
            <div className="pw-v4-input-wrap">
              <input
                type="number"
                min={2}
                max={120}
                disabled={busy}
                value={roundSeconds}
                onChange={(e) =>
                  setRoundSeconds(Math.min(120, Math.max(2, Number(e.target.value) || 2)))
                }
              />
              <b>s</b>
            </div>
          </label>
          <div className="pw-v4-input-box pw-v4-readonly-box">
            <span>Référence RTP</span>
            <strong>
              {game.rtp != null ? `${num(game.rtp * 100, 1)} % annoncé` : "Non publié (mesuré seul)"}
            </strong>
          </div>
          <div className="pw-v4-input-box pw-v4-readonly-box">
            <span>Échantillon actuel</span>
            <strong>
              {liveCount < 30 ? `${liveCount} / 30 recommandé` : `${liveCount} (exploitable)`}
            </strong>
          </div>
        </div>

        <button
          type="button"
          className="launch-button"
          disabled={busy}
          onClick={() => void runAnalysis()}
        >
          <span className="launch-glow" />
          <Play size={17} />
          {busy ? "ANALYSE EN COURS…" : "LANCER L’ANALYSE"}
        </button>
        <AnalysisPipeline stage={stage} processingMs={output?.processingMs} />

        {liveCount > 0 && liveCount < 30 && (
          <div className="sim-warning" role="status">
            <ShieldAlert size={15} />
            <span>
              Échantillon court ({liveCount} tours) : les statistiques deviennent significatives à partir de 30 entrées.
            </span>
          </div>
        )}
      </section>

      {output && (
        <TemporalResultCard
          game={game}
          analysisId={output.analysisId}
          temporal={output.temporal}
          simulation={output.simulation}
          resultHeadline={output.simulation ? `Scénario simulé · retour moyen ${num(output.report.meanReturn * 100, 1)} %` : `Retour mesuré ${num(output.report.meanReturn * 100, 1)} %`}
          resultDetail={output.simulation ? `120 tours synthétiques selon une hypothèse ${isSlots ? "haute volatilité (5× ou 0×)" : "binaire (2× ou 0×)"}. RTP de référence : ${num((game.rtp ?? 0.97) * 100, 1)} %. Ce scénario n'est ni un spin réel ni une prédiction.` : `${output.report.wins}/${output.report.n} gains (${num(output.report.hitRate.p * 100, 1)} %) · ${game.rtpNote}`}
          multiplierValue={num(output.report.best) + "×"}
          multiplierLabel={output.simulation ? "Maximum du scénario simulé" : isSlots ? "Meilleur spin observé" : "Plus fort retour observé"}
          processingMs={output.processingMs}
          completedAt={output.completedAt}
          onRelaunch={() => void runAnalysis()}
          relaunchDisabled={busy}
        />
      )}
    </>
  );
}
