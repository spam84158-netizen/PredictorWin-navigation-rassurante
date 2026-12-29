import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Calculator, RefreshCw } from "lucide-react";
import type { GameDef } from "@/lib/engine/games";
import { GameIdentityStrip, DataLoadStatus } from "./analysis-shell";
import { minesAllSafeProbability } from "@/lib/engine/mines-probability";
import { useGameData } from "@/hooks/use-game-data";
import { analyzeMinesWithPython } from "@/lib/python-engine.functions";
import { waitForAnalysisDuration } from "@/lib/engine/timing";
import { useTimezone } from "@/components/predictorwin/timezone-provider";
import { formatTimeInZone } from "@/lib/timezone";

const GRID_SIZE = 25;
const MINE_OPTIONS = [1, 3, 5, 7] as const;
type MinePreset = (typeof MINE_OPTIONS)[number];

export function MinesModule({ game }: { game: GameDef }) {
  const data = useGameData(game.id);
  const { timeZone } = useTimezone();
  const runPythonMines = useServerFn(analyzeMinesWithPython);
  const [mineCount, setMineCount] = useState<MinePreset>(3);
  const [selectedCells, setSelectedCells] = useState<number[]>([]);
  const [gridVisible, setGridVisible] = useState(false);
  const [launchedAt, setLaunchedAt] = useState<number | null>(null);
  const [completedAt, setCompletedAt] = useState<number | null>(null);
  const [targetAt, setTargetAt] = useState<number | null>(null);
  const [analysisId, setAnalysisId] = useState<string | null>(null);
  const [resultCells, setResultCells] = useState<number[]>([]);
  const [resultMineCount, setResultMineCount] = useState(3);
  const [resultPickCount, setResultPickCount] = useState(1);
  const [resultProbability, setResultProbability] = useState<number | null>(null);
  const [pythonStatus, setPythonStatus] = useState<"not-run" | "concordant" | "different" | "unavailable">("not-run");
  const [previewProbability, setPreviewProbability] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const savingRef = useRef(false);

  const safeCells = GRID_SIZE - mineCount;

  const resetSelection = () => {
    setSelectedCells([]);
    setCompletedAt(null);
    setResultProbability(null);
    setPythonStatus("not-run");
    setPreviewProbability(null);
    setSaveState("idle");
    setSaveError(null);
  };

  const toggleCell = (index: number) => {
    if (savingRef.current || !Number.isInteger(index) || index < 0 || index >= GRID_SIZE) return;
    setCompletedAt(null);
    setResultProbability(null);
    setPreviewProbability(null);
    setSaveState("idle");
    setSaveError(null);
    setSelectedCells((current) =>
      current.includes(index)
        ? current.filter((cell) => cell !== index)
        : [...current, index],
    );
  };

  const changeMineCount = (value: number) => {
    if (!MINE_OPTIONS.includes(value as (typeof MINE_OPTIONS)[number])) return;
    const nextMineCount = value as MinePreset;
    const nextSafeCells = GRID_SIZE - nextMineCount;
    setMineCount(nextMineCount);
    setSelectedCells((current) => current.slice(0, nextSafeCells));
    setCompletedAt(null);
    setResultProbability(null);
    setPythonStatus("not-run");
    setSaveState("idle");
    setSaveError(null);
  };

  const runAnalysis = async () => {
    if (savingRef.current || selectedCells.length < 1) return;
    if (selectedCells.some((cell) => !Number.isInteger(cell) || cell < 0 || cell >= GRID_SIZE)) {
      setSaveError("La sélection contient une case invalide. Réinitialisez-la puis recommencez.");
      setSaveState("error");
      return;
    }

    savingRef.current = true;
    const started = Date.now();
    try {
      const id = crypto.randomUUID();
      const scheduleSeed = [...id].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
      const nextTargetAt = started + (120 + (scheduleSeed % 301)) * 1000;
      const cells = [...selectedCells].sort((a, b) => a - b);
      const probability = minesAllSafeProbability(mineCount, cells.length);
      let checkedByPython: "concordant" | "different" | "unavailable" = "unavailable";

      setSaveState("saving");
      setSaveError(null);
      try {
        const python = await runPythonMines({ data: { mineCount, pickCount: cells.length } });
        if (python.available) {
          checkedByPython =
            python.result.mineCount === mineCount &&
            python.result.pickCount === cells.length &&
            python.result.predictsCells === false &&
            typeof python.result.safeProbability === "number" &&
            Math.abs(python.result.safeProbability - probability) < 1e-12
              ? "concordant"
              : "different";
        }
      } catch {
        checkedByPython = "unavailable";
      }

      await waitForAnalysisDuration(started);
      const completed = Date.now();
      await data.recordRun(cells.length, {
        analysisId: id,
        launchedAt: started,
        completedAt: completed,
        targetAt: nextTargetAt,
        heureCible: new Date(nextTargetAt).toISOString(),
        mineCount,
        pickCount: cells.length,
        selectedCells: cells.map((cell) => cell + 1).join(","),
        safeProbability: probability,
        pythonEngine: checkedByPython,
        resume: `${mineCount} mines · ${cells.length} case(s) choisie(s) · ${(probability * 100).toFixed(2)} % de probabilité théorique que toute la sélection soit sûre`,
      }, false);

      setAnalysisId(id);
      setLaunchedAt(started);
      setCompletedAt(completed);
      setTargetAt(nextTargetAt);
      setResultCells(cells);
      setResultMineCount(mineCount);
      setResultPickCount(cells.length);
      setResultProbability(probability);
      setPythonStatus(checkedByPython);
      setSaveState("saved");
    } catch (error) {
      setSaveState("error");
      setSaveError(error instanceof Error ? error.message : "Le résultat est calculé, mais son enregistrement n’a pas été confirmé.");
    } finally {
      savingRef.current = false;
    }
  };

  return (
    <main className="engine-page pw-v4-page pw-accent-mines pw-analysis-page">
      <GameIdentityStrip game={game} />
      <DataLoadStatus loading={data.loading} error={data.error} onRetry={data.retry} />
      <section className="pw-v4-panel pw-mines-analysis pw-analysis-config">
        <div className="pw-v4-panel-head">
          <span className="pw-v4-kicker">MINES CLASSIC · PLATEAU 5 × 5</span>
          <h2>Configurer votre analyse</h2>
          <p>Choisissez le nombre de pièges, puis lancez l’analyse : le moteur affichera une grille avec des cases proposées en simulation.</p>
        </div>

        <div className="pw-mines-choice-group" role="group" aria-label="Nombre de mines">
          <span>Nombre de mines · Mines Classic</span>
          <div>{MINE_OPTIONS.map((value) => (
            <button key={value} type="button" className={mineCount === value ? "is-active" : ""} aria-pressed={mineCount === value} disabled={saveState === "saving" || gridVisible} onClick={() => changeMineCount(value)}>{value}</button>
          ))}</div>
        </div>

        {gridVisible && <>
        <div className="pw-mines-selection-head">
          <strong>Cases proposées par la simulation</strong>
          <span aria-live="polite">{selectedCells.length} case(s) sélectionnée(s)</span>
          <button type="button" className="text-link" onClick={resetSelection} disabled={saveState === "saving"}>Effacer</button>
        </div>

        <div className="pw-mines-board-live pw-mines-select-board" role="group" aria-label="Grille Mines 5 par 5 avec cases proposées par simulation" data-testid="mines-selection-grid">
          {Array.from({ length: GRID_SIZE }, (_, index) => {
            const selected = selectedCells.includes(index);
            return (
              <button
                key={index}
                type="button"
                className={`pw-mines-tile${selected ? " is-reference" : ""}`}
                aria-label={`Case ${index + 1}${selected ? ", proposée par la simulation" : ""}`}
                aria-pressed={selected}
                onClick={() => toggleCell(index)}
                disabled={saveState === "saving" || (!selected && selectedCells.length >= safeCells)}
              >
                <span className="pw-mines-cell-number">{index + 1}</span>
                {selected && <span className="sr-only">Proposée par la simulation</span>}
              </button>
            );
          })}
        </div>

        </>}
        <button
          type="button"
          className="launch-button"
          disabled={saveState === "saving" || (gridVisible && selectedCells.length === 0)}
          onClick={() => {
            if (!gridVisible) {
              const candidates = Array.from({ length: GRID_SIZE }, (_, index) => index);
              for (let index = candidates.length - 1; index > 0; index -= 1) {
                const swapIndex = Math.floor(Math.random() * (index + 1));
                [candidates[index], candidates[swapIndex]] = [candidates[swapIndex], candidates[index]];
              }
              const suggested = candidates.slice(0, Math.min(3, safeCells)).sort((a, b) => a - b);
              setGridVisible(true);
              setSelectedCells(suggested);
              setPreviewProbability(null);
              setSaveState("idle");
              setSaveError(null);
              return;
            }
            void runAnalysis();
          }}
        >
          <span className="launch-glow" />
          <Calculator size={17} />
          {saveState === "saving" ? "ENREGISTREMENT DU RÉSULTAT…" : gridVisible ? "ANALYSER MA SÉLECTION" : "LANCER L’ANALYSE"}
        </button>
        {completedAt !== null && resultProbability !== null && (
          <section className="pw-mines-result" aria-live="polite">
            <div className="pw-mines-result-head">
              <div><span className="pw-v4-kicker">RÉSULTAT MINES</span><h2>Votre sélection évaluée</h2></div>
              <strong className="pw-mines-count">{resultMineCount} mines · {GRID_SIZE - resultMineCount} cases sans mine</strong>
            </div>

            <div className="pw-mines-result-meta">
              <span>Cases proposées par simulation <strong>{resultCells.map((cell) => cell + 1).join(" · ")}</strong></span>
              <span>Cases proposées <strong>{resultCells.length}</strong></span>
            </div>
            <div className="pw-mines-result-meta">
              <span>Probabilité théorique pour les cases actuellement cochées <strong>{(minesAllSafeProbability(resultMineCount, resultCells.length) * 100).toFixed(2).replace(".", ",")} %</strong></span>
              <span>Hypothèse <strong>placement uniforme, sans remise</strong></span>
            </div>
            <div className="pw-mines-result-meta">
              <span>Cote par défaut · sélection actuelle <strong>{(1 / minesAllSafeProbability(resultMineCount, resultCells.length)).toFixed(2).replace(".", ",")}×</strong></span>
              <span>Cote pro · une case supplémentaire <strong>{(1 / minesAllSafeProbability(resultMineCount, Math.min(GRID_SIZE - resultMineCount, resultCells.length + 1))).toFixed(2).replace(".", ",")}×</strong></span>
            </div>
            <p className="pw-mines-reference-note">Cotes mathématiques brutes (inverse de la probabilité), sans commission ni garantie de gain. La cote pro correspond à une sélection d’une case supplémentaire.</p>
            <div className="pw-mines-result-meta">
              <span>Contrôle indépendant Python <strong>{pythonStatus === "concordant" ? "Résultat concordant" : pythonStatus === "different" ? "Écart détecté" : "Moteur indisponible"}</strong></span>
            </div>
            <div className="pw-mines-result-meta">
              <span>Analyse lancée <strong>{formatTimeInZone(launchedAt, timeZone)}</strong></span>
              <span>Calcul terminé <strong>{formatTimeInZone(completedAt, timeZone)}</strong></span>
            </div>
            <div className="pw-mines-result-meta">
              <span>Heure cible · contrôle dans 2 à 7 min <strong>{targetAt !== null ? formatTimeInZone(targetAt, timeZone) : "—"}</strong></span>
            </div>
            <div className="pw-mines-result-meta"><span>Identifiant du résultat <strong>{analysisId ?? "—"}</strong></span></div>
            <div className="pw-mines-result-meta">
              <span>Historique <strong>{saveState === "saving" ? "Enregistrement…" : saveState === "saved" ? "Enregistré" : saveState === "error" ? "Échec d’enregistrement" : "En attente"}</strong></span>
            </div>
            {saveError && <p className="pw-mines-reference-note" role="alert">{saveError}</p>}
            <p className="pw-mines-reference-note">
              Les cases affichées sont une proposition aléatoire de simulation, pas une détection des mines ni une prédiction des cases sûres. Le moteur calcule uniquement la probabilité mathématique que cette sélection soit sûre, sous l’hypothèse d’un placement uniforme des mines. L’heure affichée est un créneau de contrôle, pas une prédiction du prochain tirage.
            </p>
            <button type="button" className="pw-v4-relaunch-btn" onClick={() => {
              setGridVisible(false);
              setSelectedCells([]);
              setCompletedAt(null);
              setResultProbability(null);
              setAnalysisId(null);
              setLaunchedAt(null);
              setTargetAt(null);
              setSaveState("idle");
              setSaveError(null);
            }} disabled={saveState === "saving"}>
              <RefreshCw size={14} /> Nouvelle analyse
            </button>
          </section>
        )}
      </section>

    </main>
  );
}
