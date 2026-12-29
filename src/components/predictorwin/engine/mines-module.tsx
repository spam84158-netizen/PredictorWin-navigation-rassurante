import { useState } from "react";
import { Calculator, RefreshCw } from "lucide-react";
import type { GameDef } from "@/lib/engine/games";
import { GameIdentityStrip, DataLoadStatus } from "./analysis-shell";
import { minesAllSafeProbability } from "@/lib/engine/mines-probability";
import { useGameData } from "@/hooks/use-game-data";

const GRID_SIZE = 25;
const MINE_OPTIONS = [1, 3, 5, 7] as const;
const PICK_OPTIONS = [1, 2, 3, 4, 5] as const;
function formatClock(value: number | null): string {
  if (value === null) return "—";
  return new Date(value).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function MinesModule({ game }: { game: GameDef }) {
  const data = useGameData(game.id);
  const [mineCount, setMineCount] = useState(3);
  const [launchedAt, setLaunchedAt] = useState<number | null>(null);
  const [completedAt, setCompletedAt] = useState<number | null>(null);
  const [analysisId, setAnalysisId] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pickCount, setPickCount] = useState(1);

  const runAnalysis = () => {
    const launchedAt = Date.now();
    const calculatedAt = Date.now();
    const id = crypto.randomUUID();
    const probability = minesAllSafeProbability(mineCount, pickCount);
    setAnalysisId(id);
    setLaunchedAt(launchedAt);
    setCompletedAt(calculatedAt);
    setSaveState("saving");
    setSaveError(null);
    void data.recordRun(0, {
      analysisId: id,
      launchedAt,
      completedAt: calculatedAt,
      targetAt: null,
      heureCible: null,
      mineCount,
      pickCount,
      safeProbability: probability,
      method: "uniform_without_replacement",
      resume: `${mineCount} mines · ${pickCount} case(s) · ${(probability * 100).toFixed(2)} % de chances que toutes soient sûres`,
    }, false).then(
      () => setSaveState("saved"),
      () => { setSaveState("error"); setSaveError("Le calcul est affiché, mais son enregistrement n’a pas été confirmé."); },
    );
  };

  const safeCells = GRID_SIZE - mineCount;
  const safeProbability = minesAllSafeProbability(mineCount, pickCount);

  return <main className="engine-page pw-v4-page pw-accent-mines pw-analysis-page">
    <GameIdentityStrip game={game}/>
    <DataLoadStatus loading={data.loading} error={data.error} onRetry={data.retry} />
    <section className="pw-v4-panel pw-mines-analysis pw-analysis-config">
      <div className="pw-v4-panel-head"><span className="pw-v4-kicker">PLATEAU 1WIN · 5 × 5</span><h2>Paramètres de la grille</h2></div>
      <div className="pw-mines-choice-group" role="group" aria-label="Nombre de mines sur 1win">
        <span>Nombre de mines</span>
        <div>{MINE_OPTIONS.map((value) => <button key={value} type="button" className={mineCount === value ? "is-active" : ""} aria-pressed={mineCount === value} onClick={() => {setMineCount(value);setCompletedAt(null);}}>{value}</button>)}</div>
      </div>
      <div className="pw-mines-choice-group" role="group" aria-label="Nombre de cases sélectionnées">
        <span>Cases sélectionnées pour le calcul</span>
        <div>{PICK_OPTIONS.map((value) => <button key={value} type="button" className={pickCount === value ? "is-active" : ""} aria-pressed={pickCount === value} disabled={value > safeCells} onClick={() => setPickCount(value)}>{value}</button>)}</div>
      </div>
      <button type="button" className="launch-button" onClick={runAnalysis}><span className="launch-glow"/><Calculator size={17}/>{completedAt ? "RECALCULER LA PROBABILITÉ" : "CALCULER LA PROBABILITÉ"}</button>
      {completedAt !== null && <section className="pw-mines-result" aria-live="polite">
        <div className="pw-mines-result-head"><div><span className="pw-v4-kicker">RÉSULTAT MINES</span><h2>Grille 5 × 5</h2></div><strong className="pw-mines-count">{safeCells} cases sans mine · {mineCount} mines</strong></div>
        <div className="pw-mines-board-live" role="img" aria-label="Plateau Mines 5 par 5. Toutes les cases sont affichées de manière identique, sans classement prédictif.">
          {Array.from({length: GRID_SIZE}, (_, index) => <span key={index} className="pw-mines-tile" aria-hidden="true"><i/></span>)}
        </div>
        <div className="pw-mines-result-meta"><span>Probabilité théorique que {pickCount} choix soient tous sûrs <strong>{(safeProbability * 100).toFixed(2).replace(".", ",")} %</strong></span><span>Base uniforme <strong>{safeCells} / 25 cases sûres</strong></span></div>
        <div className="pw-mines-result-meta"><span>Analyse lancée <strong>{formatClock(launchedAt)}</strong></span><span>Traitement terminé <strong>{formatClock(completedAt)}</strong></span></div>
        <div className="pw-mines-result-meta"><span>Identifiant unique <strong>{analysisId ?? "—"}</strong></span></div>
        <div className="pw-mines-result-meta"><span>Historique <strong>{saveState === "saving" ? "Enregistrement…" : saveState === "saved" ? "Enregistrée" : saveState === "error" ? "À vérifier" : "—"}</strong></span></div>
        {saveError && <p className="pw-mines-reference-note" role="status">{saveError}</p>}
        <div className="pw-mines-result-meta"><span>Classement individuel <strong>Non disponible</strong></span><span>Mines configurées <strong>{mineCount}</strong></span></div>
        <p className="pw-mines-reference-note">Toutes les cases ont la même probabilité de base sous l’hypothèse d’un placement uniforme. Aucune case n’est mise en avant : aucun historique vérifié ne permet actuellement d’établir un biais statistique. Le calcul ci-dessus concerne une sélection de cases, pas une prédiction de leur emplacement.</p>
        <button type="button" className="pw-v4-relaunch-btn" onClick={runAnalysis}><RefreshCw size={14}/> Relancer l’analyse</button>
      </section>}
    </section>
  </main>;
}
