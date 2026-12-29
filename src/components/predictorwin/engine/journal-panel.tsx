import {
  Activity,
  BarChart3,
  BookOpenCheck,
  Flame,
  Play,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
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
  AnalysisPipeline,
  TemporalResultCard,
  type PipelineStage,
} from "./analysis-shell";
import { Card, Metric, RoundsPanel } from "./parts";

const num = (value: number, digits = 2) =>
  Number.isFinite(value) ? value.toFixed(digits).replace(".", ",") : "—";

interface JournalAnalysisOutput {
  report: JournalReport;
  temporal: TemporalAssessment;
  processingMs: number;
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

    setStage("data");
    await new Promise((r) => window.requestAnimationFrame(() => r(undefined)));

    setStage("history");
    const rounds = data.rounds.map((round) => ({ value: round.value, at: round.at }));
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
      eventProbabilityPerRound: report.n > 0 ? report.hitRate.p : null,
      roundsCount: report.n,
    });

    await waitForAnalysisDuration(launchedAt);
    const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
    const processingMs = Math.max(report.processingMs, t1 - t0);

    setOutput({ report, temporal, processingMs });
    setStage("done");

    void data
      .recordRun(
        report.n,
        {
          resume: `Retour mesuré ${num(report.meanReturn * 100, 1)} % · gains ${report.wins}/${report.n}`,
          retour: Math.round(report.meanReturn * 1000) / 10,
          fiabilite: report.confidence.score,
          simulation: false,
        },
        false,
      )
      .then(
        () => toast.success("Analyse enregistrée"),
        () => toast.error("Analyse calculée, mais elle n’a pas pu être enregistrée."),
      );
  };

  // Mini courbe SVG cumulative du journal (sans librairie externe)
  const sparkPath = useMemo(() => {
    if (!output || output.report.cumulative.length < 2) return null;
    const pts = output.report.cumulative;
    const min = Math.min(0, ...pts);
    const max = Math.max(0.1, ...pts);
    const span = max - min || 1;
    const w = 320;
    const h = 64;
    return pts
      .map((val, i) => {
        const x = (i / (pts.length - 1)) * w;
        const y = h - ((val - min) / span) * (h - 8) - 4;
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [output]);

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
          temporal={output.temporal}
          resultHeadline={`Retour ${num(output.report.meanReturn * 100, 1)} %`}
          resultDetail={`${output.report.wins}/${output.report.n} gains (${num(output.report.hitRate.p * 100, 1)} %)`}
          multiplierValue={`${num(output.report.best)}×`}
          multiplierLabel={isSlots ? "Meilleur spin observé" : "Plus fort retour observé"}
          dataUsed={`${output.report.n} entrée(s) réelle(s)${
            liveCadence.measured ? " horodatée(s)" : ""
          }`}
          qualityScore={output.report.confidence.score}
          qualityLabel={output.report.confidence.level}
          processingMs={output.processingMs}
          onRelaunch={() => void runAnalysis()}
          relaunchDisabled={busy}
        >
          <div className="metric-row pw-v4-journal-metrics">
            <Metric label="Fréquence gain (IC95)">
              {num(output.report.hitRate.p * 100, 1)} %
            </Metric>
            <Metric label="Résultat net">
              {output.report.net > 0 ? "+" : ""}
              {num(output.report.net, 1)} u
            </Metric>
            <Metric label="Drawdown max">-{num(output.report.drawdown, 1)} u</Metric>
            <Metric label="Écart-type (volatilité)">{num(output.report.std, 2)}</Metric>
          </div>

          <div className="pw-v4-streak-grid">
            <div className="pw-v4-streak-card">
              <span>
                <TrendingUp size={14} /> Série gagnante
              </span>
              <strong>
                Actuelle : {output.report.winningStreak.current} · Record :{" "}
                {output.report.winningStreak.longest}
              </strong>
            </div>
            <div className="pw-v4-streak-card">
              <span>
                <TrendingDown size={14} /> Série sans gain (&le; 1×)
              </span>
              <strong>
                Actuelle : {output.report.losingStreak.current} · Record :{" "}
                {output.report.losingStreak.longest}
              </strong>
            </div>
            <div className="pw-v4-streak-card">
              <span>
                {isSlots ? <Flame size={14} /> : <Activity size={14} />}
                {isSlots ? " Z-score vs 96,5 %" : " Récent (20 derniers)"}
              </span>
              <strong>
                {isSlots
                  ? output.report.zVsPublished != null
                    ? `${num(output.report.zVsPublished, 2)} σ`
                    : "—"
                  : output.report.recentReturn != null
                    ? `${num(output.report.recentReturn * 100, 1)} %`
                    : "20+ requis"}
              </strong>
            </div>
          </div>

          {sparkPath && (
            <div className="pw-v4-spark-wrap">
              <div className="pw-v4-spark-head">
                <span>
                  <BarChart3 size={13} /> Évolution cumulée nette (unités)
                </span>
                <span className="pw-v4-mono">
                  {output.report.net >= 0 ? "+" : ""}
                  {num(output.report.net, 1)} u
                </span>
              </div>
              <svg viewBox="0 0 320 64" className="pw-v4-spark" role="img" aria-label="Courbe cumulée de la session">
                <line x1="0" y1="32" x2="320" y2="32" stroke="currentColor" strokeOpacity="0.16" strokeDasharray="3 3" />
                <path d={sparkPath} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          )}

          <p className="prediction-disclaimer">{output.report.verdict}</p>
        </TemporalResultCard>
      )}
    </>
  );
}
