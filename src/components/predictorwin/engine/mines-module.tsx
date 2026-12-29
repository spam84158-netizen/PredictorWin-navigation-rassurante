import { useState } from "react";
import { Play, RefreshCw } from "lucide-react";
import type { GameDef } from "@/lib/engine/games";
import { waitForAnalysisDuration } from "@/lib/engine/timing";
import { AnalysisPipeline, GameIdentityStrip, type PipelineStage } from "./analysis-shell";

const GRID_SIZE = 25;
const MINE_OPTIONS = [1, 3, 5, 7] as const;
const PICK_OPTIONS = [1, 2, 3, 4, 5] as const;
function choose(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let value = 1;
  for (let i = 1; i <= k; i++) value = (value * (n - i + 1)) / i;
  return value;
}

function formatClock(value: number | null): string {
  if (value === null) return "—";
  return new Date(value).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function MinesModule({ game }: { game: GameDef }) {
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [mineCount, setMineCount] = useState(3);
  const [launchedAt, setLaunchedAt] = useState<number | null>(null);
  const [completedAt, setCompletedAt] = useState<number | null>(null);
  const [targetAt, setTargetAt] = useState<number | null>(null);
  const [pickCount, setPickCount] = useState(1);

  const runAnalysis = async () => {
    if (stage !== "idle" && stage !== "done") return;
    const started = Date.now();
    setLaunchedAt(started);
    setCompletedAt(null);
    setTargetAt(started + 76_000);
    setStage("data");
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    setStage("history");
    setStage("compute");
    await waitForAnalysisDuration(started);
    const completed = Date.now();
    setCompletedAt(completed);
    setStage("done");
  };

  const busy = stage !== "idle" && stage !== "done";
  const safeCells = GRID_SIZE - mineCount;
  const safeProbability = choose(safeCells, pickCount) / choose(GRID_SIZE, pickCount);

  return <main className="engine-page pw-v4-page pw-accent-mines pw-analysis-page">
    <GameIdentityStrip game={game}/>
    <section className="pw-v4-panel pw-mines-analysis pw-analysis-config">
      <div className="pw-v4-panel-head"><span className="pw-v4-kicker">PLATEAU 1WIN · 5 × 5</span><h2>Paramètres de la grille</h2></div>
      <div className="pw-mines-choice-group" role="group" aria-label="Nombre de mines sur 1win">
        <span>Nombre de mines</span>
        <div>{MINE_OPTIONS.map((value) => <button key={value} type="button" className={mineCount === value ? "is-active" : ""} aria-pressed={mineCount === value} disabled={busy} onClick={() => {setMineCount(value);setStage("idle");setCompletedAt(null);}}>{value}</button>)}</div>
      </div>
      <div className="pw-mines-choice-group" role="group" aria-label="Nombre de cases sélectionnées">
        <span>Cases sélectionnées pour le calcul</span>
        <div>{PICK_OPTIONS.map((value) => <button key={value} type="button" className={pickCount === value ? "is-active" : ""} aria-pressed={pickCount === value} disabled={busy || value > safeCells} onClick={() => setPickCount(value)}>{value}</button>)}</div>
      </div>
      <button type="button" className="launch-button" onClick={() => void runAnalysis()} disabled={busy}><span className="launch-glow"/><Play size={17}/>{busy ? "ANALYSE EN COURS…" : completedAt ? "RELANCER L’ANALYSE" : "LANCER L’ANALYSE"}</button>
      <AnalysisPipeline stage={stage}/>
      {completedAt !== null && <section className="pw-mines-result" aria-live="polite">
        <div className="pw-mines-result-head"><div><span className="pw-v4-kicker">RÉSULTAT MINES</span><h2>Grille 5 × 5</h2></div><strong className="pw-mines-count">{safeCells} cases libres · {mineCount} mines</strong></div>
        <div className="pw-mines-board-live" role="img" aria-label="Plateau Mines 5 par 5. Toutes les cases sont affichées de manière identique, sans classement prédictif.">
          {Array.from({length: GRID_SIZE}, (_, index) => <span key={index} className="pw-mines-tile" aria-hidden="true"><i/></span>)}
        </div>
        <div className="pw-mines-result-meta"><span>Probabilité théorique que {pickCount} choix soient tous sûrs <strong>{(safeProbability * 100).toFixed(2).replace(".", ",")} %</strong></span><span>Base uniforme <strong>{safeCells} / 25 cases sûres</strong></span></div>
        <div className="pw-mines-result-meta"><span>Analyse lancée <strong>{formatClock(launchedAt)}</strong></span><span>Traitement terminé <strong>{formatClock(completedAt)}</strong></span></div>
        <div className="pw-mines-result-meta"><span>Heure cible de consultation <strong>{formatClock(targetAt)}</strong></span><span>Classement individuel <strong>Non disponible</strong></span><span>Mines configurées <strong>{mineCount}</strong></span></div>
        <p className="pw-mines-reference-note">Toutes les cases ont la même probabilité de base sous l’hypothèse d’un placement uniforme. Aucune case n’est mise en avant : aucun historique vérifié ne permet actuellement d’établir un biais statistique. Le calcul ci-dessus concerne une sélection de cases, pas une prédiction de leur emplacement.</p>
        <button type="button" className="pw-v4-relaunch-btn" onClick={() => void runAnalysis()} disabled={busy}><RefreshCw size={14}/> Relancer l’analyse</button>
      </section>}
    </section>
  </main>;
}
