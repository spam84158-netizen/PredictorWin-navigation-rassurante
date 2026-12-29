import { useState } from "react";
import { Play, RefreshCw } from "lucide-react";
import type { GameDef } from "@/lib/engine/games";
import { waitForAnalysisDuration } from "@/lib/engine/timing";
import { useGameData } from "@/hooks/use-game-data";
import { toast } from "sonner";
import { AnalysisPipeline, GameIdentityStrip, type PipelineStage } from "./analysis-shell";

const GRID_SIZE = 25;
const MINE_OPTIONS = [1, 3, 5, 7] as const;

function formatClock(value: number | null): string {
  if (value === null) return "—";
  return new Date(value).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function MinesModule({ game }: { game: GameDef }) {
  const data = useGameData(game.id);
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [mineCount, setMineCount] = useState(3);
  const [launchedAt, setLaunchedAt] = useState<number | null>(null);
  const [completedAt, setCompletedAt] = useState<number | null>(null);
  const [targetAt, setTargetAt] = useState<number | null>(null);
  const [referenceCells, setReferenceCells] = useState<number[]>([]);

  const runAnalysis = async () => {
    if (stage !== "idle" && stage !== "done") return;
    const started = Date.now();
    setLaunchedAt(started);
    setCompletedAt(null);
    setTargetAt(started + 76_000);
    const seed = Math.floor(started / 1000);
    const chosen = new Set<number>();
    let cursor = seed % GRID_SIZE;
    while (chosen.size < Math.min(3, GRID_SIZE - mineCount)) { chosen.add(cursor); cursor = (cursor + 7) % GRID_SIZE; }
    const selectedCells = [...chosen].sort((a, b) => a - b);
    setReferenceCells(selectedCells);
    setStage("data");
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    setStage("history");
    setStage("compute");
    await waitForAnalysisDuration(started);
    const completed = Date.now();
    setCompletedAt(completed);
    setStage("done");
    void data.recordRun(0, { resume: `Repère de consultation ${formatClock(started + 76_000)} · ${selectedCells.length} cases repérées · ${mineCount} mines`, launchedAt: started, completedAt: completed, targetAt: started + 76_000, referenceCells: selectedCells.join(","), mineCount, simulation: true, simulationLabel: "Repères pédagogiques non prédictifs" }, false).then(() => toast.success("Résultat Mines enregistré"), () => toast.error("Résultat affiché, mais son enregistrement a échoué."));
  };

  const busy = stage !== "idle" && stage !== "done";
  const safeCells = GRID_SIZE - mineCount;

  return <main className="engine-page pw-v4-page pw-accent-mines pw-analysis-page">
    <GameIdentityStrip game={game}/>
    <section className="pw-v4-panel pw-mines-analysis pw-analysis-config">
      <div className="pw-v4-panel-head"><span className="pw-v4-kicker">PLATEAU 1WIN · 5 × 5</span><h2>Paramètres de la grille</h2></div>
      <div className="pw-mines-choice-group" role="group" aria-label="Nombre de mines sur 1win">
        <span>Nombre de mines</span>
        <div>{MINE_OPTIONS.map((value) => <button key={value} type="button" className={mineCount === value ? "is-active" : ""} aria-pressed={mineCount === value} disabled={busy} onClick={() => {setMineCount(value);setStage("idle");setCompletedAt(null);}}>{value}</button>)}</div>
      </div>
      <button type="button" className="launch-button" onClick={() => void runAnalysis()} disabled={busy}><span className="launch-glow"/><Play size={17}/>{busy ? "ANALYSE EN COURS…" : completedAt ? "RELANCER L’ANALYSE" : "LANCER L’ANALYSE"}</button>
      <AnalysisPipeline stage={stage}/>
      {completedAt !== null && <section className="pw-mines-result" aria-live="polite">
        <div className="pw-mines-result-head"><div><span className="pw-v4-kicker">RÉSULTAT MINES</span><h2>Grille 5 × 5</h2></div><strong className="pw-mines-count">{safeCells} cases libres · {mineCount} mines</strong></div>
        <div className="pw-mines-board-live" role="img" aria-label={`Plateau Mines 5 par 5. ${mineCount} mines configurées, ${safeCells} cases potentiellement libres. {referenceCells.length} repères simulés signalés.`}>
          {Array.from({length: GRID_SIZE}, (_, index) => <span key={index} className={`pw-mines-tile ${referenceCells.includes(index) ? "is-reference" : ""}`} aria-hidden="true"><i/></span>)}
        </div>
        <div className="pw-mines-result-meta"><span>Analyse lancée <strong>{formatClock(launchedAt)}</strong></span><span>Traitement terminé <strong>{formatClock(completedAt)}</strong></span></div>
        <div className="pw-mines-result-meta"><span>Heure cible de consultation <strong>{formatClock(targetAt)}</strong></span><span>Cases repérées <strong>{referenceCells.length} / 25</strong></span><span>Mines configurées <strong>{mineCount}</strong></span></div>
        <p className="pw-mines-reference-note">Repères visuels simulés pour l’entraînement uniquement. Ils ne révèlent pas les mines du fournisseur et ne garantissent aucune case sans risque. L’heure cible est un rappel de consultation, pas une prédiction du tirage.</p>
        <button type="button" className="pw-v4-relaunch-btn" onClick={() => void runAnalysis()} disabled={busy}><RefreshCw size={14}/> Relancer l’analyse</button>
      </section>}
    </section>
  </main>;
}
