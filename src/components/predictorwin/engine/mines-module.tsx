import { useRef, useState } from "react";
import { Calculator, RefreshCw } from "lucide-react";
import type { GameDef } from "@/lib/engine/games";
import { GameIdentityStrip, DataLoadStatus } from "./analysis-shell";
import { minesAllSafeProbability } from "@/lib/engine/mines-probability";
import { drawMines } from "@/lib/engine/ladder";
import { useGameData } from "@/hooks/use-game-data";
import { useTimezone } from "@/components/predictorwin/timezone-provider";
import { formatDateTimeInZone, formatTimeInZone } from "@/lib/timezone";

const GRID_SIZE = 25;
const MINE_OPTIONS = [1, 3, 5, 7] as const;
const PICK_OPTIONS = [1, 2, 3, 4, 5] as const;

function simulatedSuggestions(mineCount: number, pickCount: number, seed: number): number[] {
  const simulatedMines = drawMines(GRID_SIZE, mineCount, seed);
  const candidates = Array.from({ length: GRID_SIZE }, (_, index) => index).filter((index) => !simulatedMines.has(index));
  let state = seed >>> 0 || 1;
  for (let index = candidates.length - 1; index > 0; index--) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    const target = (state >>> 0) % (index + 1);
    [candidates[index], candidates[target]] = [candidates[target]!, candidates[index]!];
  }
  return candidates.slice(0, pickCount).sort((a, b) => a - b);
}

export function MinesModule({ game }: { game: GameDef }) {
  const data = useGameData(game.id);
  const { timeZone } = useTimezone();
  const [mineCount, setMineCount] = useState(3);
  const [pickCount, setPickCount] = useState(1);
  const [selectedCells, setSelectedCells] = useState<number[]>([]);
  const [launchedAt, setLaunchedAt] = useState<number | null>(null);
  const [completedAt, setCompletedAt] = useState<number | null>(null);
  const [analysisId, setAnalysisId] = useState<string | null>(null);
  const [resultCells, setResultCells] = useState<number[]>([]);
  const [resultProposedCells, setResultProposedCells] = useState<number[]>([]);
  const [resultMineCount, setResultMineCount] = useState(3);
  const [resultPickCount, setResultPickCount] = useState(1);
  const [resultProbability, setResultProbability] = useState<number | null>(null);
  const [previewProbability, setPreviewProbability] = useState<number | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const savingRef = useRef(false);

  const safeCells = GRID_SIZE - mineCount;
  const recentRuns = data.runs.filter((run) => run.game === game.id).slice(0, 8);

  const resetSelection = () => {
    setSelectedCells([]);
    setCompletedAt(null);
    setResultProbability(null);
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
        : current.length < pickCount
          ? [...current, index]
          : current,
    );
  };

  const changeMineCount = (value: number) => {
    setMineCount(value);
    setSelectedCells((current) => current.slice(0, Math.min(current.length, GRID_SIZE - value, pickCount)));
    setCompletedAt(null);
    setResultProbability(null);
    setSaveState("idle");
    setSaveError(null);
  };

  const changePickCount = (value: number) => {
    setPickCount(value);
    setSelectedCells((current) => current.slice(0, value));
    setCompletedAt(null);
    setResultProbability(null);
    setSaveState("idle");
    setSaveError(null);
  };

  const runAnalysis = async () => {
    if (savingRef.current || selectedCells.length !== pickCount) return;
    if (selectedCells.some((cell) => !Number.isInteger(cell) || cell < 0 || cell >= GRID_SIZE)) {
      setSaveError("La sélection contient une case invalide. Réinitialisez-la puis recommencez.");
      setSaveState("error");
      return;
    }

    savingRef.current = true;
    const started = Date.now();
    try {
      const id = crypto.randomUUID();
      const probability = minesAllSafeProbability(mineCount, selectedCells.length);
      const finished = Date.now();
      const cells = [...selectedCells].sort((a, b) => a - b);
      const simulationSeed = Number.parseInt(id.replace(/-/g, "").slice(0, 8), 16) >>> 0;
      const proposedCells = simulatedSuggestions(mineCount, pickCount, simulationSeed);
      setAnalysisId(id);
      setLaunchedAt(started);
      setCompletedAt(finished);
      setResultCells(cells);
      setResultProposedCells(proposedCells);
      setResultMineCount(mineCount);
      setResultPickCount(cells.length);
      setResultProbability(probability);
      setSaveState("saving");
      setSaveError(null);

      await data.recordRun(cells.length, {
        analysisId: id,
        launchedAt: started,
        completedAt: finished,
        targetAt: null,
        heureCible: null,
        mineCount,
        pickCount: cells.length,
        selectedCells: cells.map((cell) => cell + 1).join(","),
        safeProbability: probability,
        proposedCells: proposedCells.map((cell) => cell + 1).join(","),
        simulationSeed,
        simulation: true,
        method: "deterministic_simulated_board_uniform_without_replacement",
        resume: `${mineCount} mines · ${cells.length} case(s) choisie(s) · ${(probability * 100).toFixed(2)} % de probabilité théorique que toute la sélection soit sûre`,
      }, false);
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
          <span className="pw-v4-kicker">PLATEAU 1WIN · 5 × 5</span>
          <h2>Préparer votre analyse</h2>
          <p>Choisissez le nombre de mines, puis touchez les cases que vous souhaitez évaluer.</p>
        </div>

        <div className="pw-mines-choice-group" role="group" aria-label="Nombre de mines">
          <span>Nombre de mines</span>
          <div>{MINE_OPTIONS.map((value) => (
            <button key={value} type="button" className={mineCount === value ? "is-active" : ""} aria-pressed={mineCount === value} disabled={saveState === "saving"} onClick={() => changeMineCount(value)}>{value}</button>
          ))}</div>
        </div>

        <div className="pw-mines-choice-group" role="group" aria-label="Nombre de cases à sélectionner">
          <span>Cases à sélectionner</span>
          <div>{PICK_OPTIONS.map((value) => (
            <button key={value} type="button" className={pickCount === value ? "is-active" : ""} aria-pressed={pickCount === value} disabled={value > safeCells || saveState === "saving"} onClick={() => changePickCount(value)}>{value}</button>
          ))}</div>
        </div>

        <div className="pw-mines-selection-head">
          <strong>Sélectionnez {pickCount} case(s)</strong>
          <span aria-live="polite">{selectedCells.length} / {pickCount} choisie(s)</span>
          <button type="button" className="text-link" onClick={resetSelection} disabled={saveState === "saving"}>Effacer</button>
        </div>

        <div className="pw-mines-board-live pw-mines-select-board" role="group" aria-label="Grille interactive Mines 5 par 5" data-testid="mines-selection-grid">
          {Array.from({ length: GRID_SIZE }, (_, index) => {
            const selected = selectedCells.includes(index);
            return (
              <button
                key={index}
                type="button"
                className={`pw-mines-tile${selected ? " is-reference" : ""}`}
                aria-label={`Case ${index + 1}${selected ? ", sélectionnée" : ""}`}
                aria-pressed={selected}
                onClick={() => toggleCell(index)}
                disabled={saveState === "saving" || (!selected && selectedCells.length >= pickCount)}
              >
                <span className="pw-mines-cell-number">{index + 1}</span>
                {selected && <span className="sr-only">Sélectionnée</span>}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="pw-v4-relaunch-btn pw-mines-probability-action"
          disabled={selectedCells.length !== pickCount || saveState === "saving"}
          onClick={() => setPreviewProbability(minesAllSafeProbability(mineCount, selectedCells.length))}
        >
          <Calculator size={16} /> Recalculer la probabilité
        </button>
        {previewProbability !== null && (
          <p className="pw-mines-reference-note" role="status">
            Probabilité théorique de réussite de votre sélection : <strong>{(previewProbability * 100).toFixed(2).replace(".", ",")} %</strong>.
            Ce calcul complémentaire ne lance pas une analyse et ne propose aucune case sûre.
          </p>
        )}
        <button type="button" className="launch-button" disabled={selectedCells.length !== pickCount || saveState === "saving"} onClick={() => void runAnalysis()}>
          <span className="launch-glow" />
          <Calculator size={17} />
          {saveState === "saving" ? "ENREGISTREMENT DU RÉSULTAT…" : "LANCER L’ANALYSE"}
        </button>

        {completedAt !== null && resultProbability !== null && (
          <section className="pw-mines-result" aria-live="polite">
            <div className="pw-mines-result-head">
              <div><span className="pw-v4-kicker">RÉSULTAT MINES</span><h2>Votre sélection évaluée</h2></div>
              <strong className="pw-mines-count">{resultMineCount} mines · {GRID_SIZE - resultMineCount} cases sans mine</strong>
            </div>

            <div className="pw-mines-selection-head">
              <strong>Cases choisies par vous</strong>
              <span>{resultCells.length} / {resultPickCount}</span>
            </div>
            <div className="pw-mines-board-live pw-mines-result-board" role="img" aria-label="Grille des cases sélectionnées par l’utilisateur. Aucune case n’est prédite sûre." data-testid="mines-result-grid">
              {Array.from({ length: GRID_SIZE }, (_, index) => {
                const selected = resultCells.includes(index);
                const proposed = resultProposedCells.includes(index);
                return (
                  <span key={index} className={`pw-mines-tile${selected ? " is-reference" : ""}${proposed ? " is-proposed" : ""}`} aria-label={`Case ${index + 1}${selected ? ", choisie par vous" : ""}${proposed ? ", proposée par simulation" : ""}`}>
                    <span className="pw-mines-cell-number">{index + 1}</span>
                  </span>
                );
              })}
            </div>

            <div className="pw-mines-result-meta">
              <span>Propositions du moteur <strong>{resultProposedCells.map((cell) => cell + 1).join(", ")}</strong></span>
              <span>Mode <strong>SIMULATION déterministe</strong></span>
            </div>
            <div className="pw-mines-result-meta">
              <span>Probabilité théorique que toute la sélection soit sûre <strong>{(resultProbability * 100).toFixed(2).replace(".", ",")} %</strong></span>
              <span>Hypothèse <strong>placement uniforme, sans remise</strong></span>
            </div>
            <div className="pw-mines-result-meta">
              <span>Analyse lancée <strong>{formatTimeInZone(launchedAt, timeZone)}</strong></span>
              <span>Calcul terminé <strong>{formatTimeInZone(completedAt, timeZone)}</strong></span>
            </div>
            <div className="pw-mines-result-meta"><span>Identifiant du résultat <strong>{analysisId ?? "—"}</strong></span></div>
            <div className="pw-mines-result-meta">
              <span>Historique <strong>{saveState === "saving" ? "Enregistrement…" : saveState === "saved" ? "Enregistré" : saveState === "error" ? "Échec d’enregistrement" : "En attente"}</strong></span>
            </div>
            {saveError && <p className="pw-mines-reference-note" role="alert">{saveError}</p>}
            <p className="pw-mines-reference-note">
              Les cases proposées proviennent d’un plateau simulé reproductible, pas du plateau secret du fournisseur. Elles ne prédisent pas les vraies cases sûres et ne sont jamais garanties. La probabilité affichée est le calcul exact de votre sélection sous l’hypothèse d’un placement uniforme des mines.
            </p>
            <button type="button" className="pw-v4-relaunch-btn" onClick={() => void runAnalysis()} disabled={saveState === "saving" || selectedCells.length !== pickCount}>
              <RefreshCw size={14} /> Relancer l’analyse
            </button>
          </section>
        )}
      </section>

      <section className="pw-v4-panel pw-mines-history" aria-labelledby="mines-history-title">
        <div className="pw-v4-panel-head">
          <span className="pw-v4-kicker">VOTRE ESPACE</span>
          <h2 id="mines-history-title">Historique des analyses</h2>
          <p>Les derniers calculs enregistrés sur votre compte.</p>
        </div>
        {recentRuns.length > 0 ? (
          <div className="pw-mines-history-list">
            {recentRuns.map((run) => (
              <article className="pw-mines-history-item" key={run.id}>
                <div>
                  <strong>{String(run.summary["mineCount"] ?? "—")} mines · {String(run.summary["pickCount"] ?? "—")} {Number(run.summary["pickCount"]) === 1 ? "case" : "cases"}</strong>
                  <span>{formatDateTimeInZone(run.computedAt, timeZone)}</span>
                </div>
                <div>
                  <strong>{typeof run.summary["safeProbability"] === "number" ? (run.summary["safeProbability"] * 100).toFixed(2).replace(".", ",") + " %" : "—"}</strong>
                  <span>Probabilité théorique</span>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="pw-mines-reference-note">Aucune analyse enregistrée pour le moment. Votre prochain résultat apparaîtra ici.</p>
        )}
      </section>
    </main>
  );
}
