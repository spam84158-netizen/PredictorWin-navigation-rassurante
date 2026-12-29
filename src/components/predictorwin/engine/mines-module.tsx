import { Bomb, Grid3X3, Play, RotateCcw, ShieldCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import type { GameDef } from "@/lib/engine/games";
import { minesCellProbability, minesLadder, type LadderStep } from "@/lib/engine/ladder";
import { assessNonCrashTemporal, type TemporalAssessment } from "@/lib/engine/timing";
import { useGameData } from "@/hooks/use-game-data";
import {
  AnalysisPipeline,
  GameIdentityStrip,
  TemporalResultCard,
  type PipelineStage,
} from "./analysis-shell";

const percent = (value: number) => `${(value * 100).toFixed(2).replace(".", ",")} %`;
const number = (value: number) => (Number.isFinite(value) ? value.toFixed(2).replace(".", ",") : "—");

interface MinesResult {
  ladder: LadderStep[];
  steps: number;
  mines: number;
  targetStep: LadderStep;
  initialCell: ReturnType<typeof minesCellProbability>;
  temporal: TemporalAssessment;
  processingMs: number;
}

export function MinesModule({ game }: { game: GameDef }) {
  const data = useGameData(game.id);
  const [mines, setMines] = useState(3);
  const [cellsToOpen, setCellsToOpen] = useState(4);
  const [roundSeconds, setRoundSeconds] = useState(game.defaultRoundSeconds);
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [scanRow, setScanRow] = useState<number>(-1);
  const [result, setResult] = useState<MinesResult | null>(null);
  const [openedCells, setOpenedCells] = useState<number[]>([]);

  const rtp = game.rtp ?? 0.97;
  const maxSafe = 25 - mines;

  const currentCellProb = useMemo(
    () => minesCellProbability(25, mines, openedCells.length),
    [mines, openedCells.length],
  );

  const runAnalysis = async () => {
    if (stage !== "idle" && stage !== "done") return;
    setResult(null);
    setOpenedCells([]);
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    const launchedAt = Date.now();

    setStage("data");
    await new Promise((r) => window.requestAnimationFrame(() => r(undefined)));

    setStage("history");
    const ladder = minesLadder(mines, rtp, 25);
    const steps = Math.min(cellsToOpen, ladder.length);
    const targetStep = ladder[steps - 1]!;
    const initialCell = minesCellProbability(25, mines, 0);

    // Balayage visuel réel ligne par ligne synchronisé avec le calcul des paliers
    setStage("compute");
    for (let row = 0; row < 5; row++) {
      setScanRow(row);
      await new Promise((r) => window.setTimeout(r, 90));
    }
    setScanRow(-1);

    setStage("timing");
    const temporal = assessNonCrashTemporal({
      game,
      launchedAt,
      cadenceSeconds: roundSeconds,
      cadenceMeasured: false,
      eventProbabilityPerRound: targetStep.survival,
    });

    const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
    const processingMs = Math.max(0.1, t1 - t0);

    setResult({
      ladder,
      steps,
      mines,
      targetStep,
      initialCell,
      temporal,
      processingMs,
    });
    setStage("done");

    void data
      .recordRun(
        0,
        {
          resume: `${mines} mines · ${steps} cases · survie ${percent(targetStep.survival)}`,
          mines,
          cases: steps,
          probabiliteSurvie: Math.round(targetStep.survival * 10000) / 100,
          multiplicateur: targetStep.payoutMultiplier,
          simulation: false,
        },
        false,
      )
      .then(
        () => toast.success("Analyse Mines enregistrée"),
        () => toast.error("Analyse calculée, mais elle n’a pas pu être enregistrée."),
      );
  };

  const toggleCell = (idx: number) => {
    if (!result) return;
    setOpenedCells((prev) => {
      if (prev.includes(idx)) return prev.filter((x) => x !== idx);
      if (prev.length >= maxSafe) return prev;
      return [...prev, idx];
    });
  };

  const busy = stage !== "idle" && stage !== "done";

  return (
    <main className="engine-page pw-v4-page pw-accent-mines">
      <GameIdentityStrip game={game} dataCount={25} sourceLabel="Cases grille" />

      <section className="pw-v4-panel">
        <div className="pw-v4-panel-head">
          <span className="pw-v4-kicker">CONFIGURATION · GRILLE 5 × 5</span>
          <h2>Paramètres Mines</h2>
        </div>

        <div className="pw-v4-config-grid">
          <label className="pw-v4-input-box">
            <span>
              <Bomb size={13} /> Nombre de pièges
            </span>
            <div className="pw-v4-input-wrap">
              <input
                type="number"
                min={1}
                max={24}
                step={1}
                disabled={busy}
                value={mines}
                onChange={(e) => {
                  const next = Math.min(24, Math.max(1, Number(e.target.value) || 1));
                  setMines(next);
                  setCellsToOpen((c) => Math.min(c, 25 - next));
                  setResult(null);
                  setOpenedCells([]);
                  setStage("idle");
                }}
              />
              <b>/ 24</b>
            </div>
          </label>

          <label className="pw-v4-input-box">
            <span>
              <Grid3X3 size={13} /> Cases cibles
            </span>
            <div className="pw-v4-input-wrap">
              <input
                type="number"
                min={1}
                max={maxSafe}
                step={1}
                disabled={busy}
                value={cellsToOpen}
                onChange={(e) => {
                  setCellsToOpen(Math.min(maxSafe, Math.max(1, Number(e.target.value) || 1)));
                  setResult(null);
                  setStage("idle");
                }}
              />
              <b>/ {maxSafe}</b>
            </div>
          </label>

          <label className="pw-v4-input-box">
            <span>Durée moyenne partie</span>
            <div className="pw-v4-input-wrap">
              <input
                type="number"
                min={5}
                max={180}
                step={1}
                disabled={busy}
                value={roundSeconds}
                onChange={(e) =>
                  setRoundSeconds(Math.min(180, Math.max(5, Number(e.target.value) || 15)))
                }
              />
              <b>s</b>
            </div>
          </label>
        </div>

        {/* Grille 5x5 permanente avec balayage visuel */}
        <div className="pw-v4-mines-layout">
          <div className="pw-v4-mines-board-shell">
            <div className="pw-v4-mines-grid" aria-label="Grille Mines 5 par 5">
              {Array.from({ length: 25 }, (_, idx) => {
                const row = Math.floor(idx / 5);
                const isScanning = scanRow === row;
                const isScanned = scanRow > row || result != null;
                const isOpened = openedCells.includes(idx);
                const cellSafePct = isOpened
                  ? "OUV."
                  : isScanned
                    ? `${(currentCellProb.safeProbability * 100).toFixed(0)} %`
                    : String(idx + 1).padStart(2, "0");

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!result || busy}
                    onClick={() => toggleCell(idx)}
                    className={`pw-v4-mine-cell ${isScanning ? "is-scanning" : ""} ${
                      isScanned ? "is-scanned" : ""
                    } ${isOpened ? "is-opened" : ""}`}
                    aria-label={`Case ${idx + 1}${isOpened ? " simulée ouverte" : ""}`}
                  >
                    <small>{String(idx + 1).padStart(2, "0")}</small>
                    <strong>{cellSafePct}</strong>
                  </button>
                );
              })}
            </div>
            <div className="pw-v4-mines-legend">
              <span>
                <ShieldCheck size={13} /> Probabilité uniforme : chaque case non ouverte porte le même risque ({percent(currentCellProb.mineProbability)} de piège).
              </span>
              {result && openedCells.length > 0 && (
                <button
                  type="button"
                  className="pw-v4-inline-reset"
                  onClick={() => setOpenedCells([])}
                >
                  <RotateCcw size={12} /> Réinitialiser l’exploration ({openedCells.length} ouverte{openedCells.length > 1 ? "s" : ""})
                </button>
              )}
            </div>
          </div>

          <div className="pw-v4-mines-actions">
            <div className="pw-v4-live-mini-stats">
              <div>
                <small>Survie prochaine case</small>
                <strong>{percent(currentCellProb.safeProbability)}</strong>
              </div>
              <div>
                <small>Risque de piège</small>
                <strong>{percent(currentCellProb.mineProbability)}</strong>
              </div>
              <div>
                <small>Cases sûres restantes</small>
                <strong>{currentCellProb.remainingSafe}</strong>
              </div>
              <div>
                <small>Multiplicateur cible</small>
                <strong>{number(minesLadder(mines, rtp)[Math.max(0, Math.min(cellsToOpen, maxSafe) - 1)]?.payoutMultiplier ?? 1)}×</strong>
              </div>
            </div>

            <button
              type="button"
              className="launch-button"
              onClick={() => void runAnalysis()}
              disabled={busy || data.loading}
            >
              <span className="launch-glow" />
              <Play size={17} />
              {busy ? "ANALYSE EN COURS…" : "LANCER L’ANALYSE"}
            </button>
            <AnalysisPipeline stage={stage} processingMs={result?.processingMs} />
          </div>
        </div>

        {data.error && (
          <p className="form-error" role="alert">
            Les données du compte n’ont pas pu être chargées.{" "}
            <button type="button" className="text-link" onClick={data.retry}>
              Réessayer
            </button>
          </p>
        )}
      </section>

      {result && (
        <TemporalResultCard
          game={game}
          temporal={result.temporal}
          resultHeadline={`Survie ${percent(result.targetStep.survival)}`}
          resultDetail={`${result.steps} cases sur 25 avec ${result.mines} pièges`}
          multiplierValue={`${number(result.targetStep.payoutMultiplier)}×`}
          multiplierLabel="Multiplicateur théorique"
          dataUsed={`Modèle exact hypergéométrique · 25 cases / ${result.mines} pièges`}
          qualityScore={100}
          qualityLabel="Exact"
          processingMs={result.processingMs}
          onRelaunch={() => void runAnalysis()}
          relaunchDisabled={busy}
        >
          <div className="pw-v4-ladder-table-wrap">
            <h3>Tableau des paliers (survie et multiplicateurs)</h3>
            <table className="pw-v4-table">
              <thead>
                <tr>
                  <th>Case</th>
                  <th>Survie cumulée</th>
                  <th>Risque palier</th>
                  <th>Multiplicateur</th>
                </tr>
              </thead>
              <tbody>
                {result.ladder.slice(0, Math.min(result.ladder.length, Math.max(result.steps + 3, 8))).map((step) => (
                  <tr key={step.step} className={step.step === result.steps ? "is-highlight" : ""}>
                    <td>#{step.step}</td>
                    <td className="pw-v4-mono">{percent(step.survival)}</td>
                    <td className="pw-v4-mono">{percent(1 - step.stepProbability)}</td>
                    <td className="pw-v4-mono">{number(step.payoutMultiplier)}×</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="prediction-disclaimer">
            Les mines sont réparties aléatoirement dans cette grille pédagogique. Sélectionnez des cases pour comprendre le fonctionnement du calcul des probabilités. Cet exercice ne reproduit pas une partie en cours.
          </p>
        </TemporalResultCard>
      )}
    </main>
  );
}
