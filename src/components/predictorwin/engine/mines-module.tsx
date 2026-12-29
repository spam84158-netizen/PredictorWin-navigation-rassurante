import { useState } from "react";
import { Play, RefreshCw } from "lucide-react";
import type { GameDef } from "@/lib/engine/games";
import { waitForAnalysisDuration } from "@/lib/engine/timing";
import { AnalysisPipeline, GameIdentityStrip, type PipelineStage } from "./analysis-shell";

const GRID_SIZE = 25;
const MINE_LIMIT = 24;

function formatClock(value: number | null): string {
  if (value === null) return "—";
  return new Date(value).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function MinesModule({ game }: { game: GameDef }) {
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [mineCount, setMineCount] = useState(3);
  const [launchedAt, setLaunchedAt] = useState<number | null>(null);
  const [completedAt, setCompletedAt] = useState<number | null>(null);

  const runAnalysis = async () => {
    if (stage !== "idle" && stage !== "done") return;
    const started = Date.now();
    setLaunchedAt(started);
    setCompletedAt(null);
    setStage("data");
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    setStage("history");
    setStage("compute");
    await waitForAnalysisDuration(started);
    setCompletedAt(Date.now());
    setStage("done");
  };

  const busy = stage !== "idle" && stage !== "done";
  const safeCells = GRID_SIZE - mineCount;

  return <main className="engine-page pw-v4-page pw-accent-mines pw-analysis-page">
    <GameIdentityStrip game={game}/>
    <section className="pw-v4-panel pw-mines-analysis pw-analysis-config">
      <div className="pw-v4-panel-head"><span className="pw-v4-kicker">PLATEAU 1WIN · 5 × 5</span><h2>Paramètres de la grille</h2></div>
      <label className="pw-v4-input-box"><span>Nombre de mines</span><div className="pw-v4-input-wrap"><input type="number" min={1} max={MINE_LIMIT} value={mineCount} disabled={busy} onChange={(event) => { setMineCount(Math.max(1, Math.min(MINE_LIMIT, Number(event.target.value) || 1))); setStage("idle"); setCompletedAt(null); }}/><b>/ {MINE_LIMIT}</b></div></label>
      <div className="pw-mines-presets" aria-label="Réglages rapides du nombre de mines">{[1,2,3,5,7,10,15,20,24].map((value) => <button key={value} type="button" className={mineCount === value ? "is-active" : ""} disabled={busy} onClick={() => {setMineCount(value);setStage("idle");setCompletedAt(null);}}>{value}</button>)}</div>
      <button type="button" className="launch-button" onClick={() => void runAnalysis()} disabled={busy}><span className="launch-glow"/><Play size={17}/>{busy ? "ANALYSE EN COURS…" : completedAt ? "RELANCER L’ANALYSE" : "LANCER L’ANALYSE"}</button>
      <AnalysisPipeline stage={stage}/>
      {completedAt !== null && <section className="pw-mines-result" aria-live="polite">
        <div className="pw-mines-result-head"><div><span className="pw-v4-kicker">RÉSULTAT MINES</span><h2>Grille 5 × 5</h2></div><strong className="pw-mines-count">{safeCells} cases libres · {mineCount} mines</strong></div>
        <div className="pw-mines-board-live" role="img" aria-label={`Plateau Mines 5 par 5. ${mineCount} mines configurées, ${safeCells} cases potentiellement libres. Aucune position n'est révélée.`}>
          {Array.from({length: GRID_SIZE}, (_, index) => <span key={index} className="pw-mines-tile" aria-hidden="true"><i/></span>)}
        </div>
        <div className="pw-mines-result-meta"><span>Analyse lancée <strong>{formatClock(launchedAt)}</strong></span><span>Traitement terminé <strong>{formatClock(completedAt)}</strong></span></div>
        <p className="pw-mines-result-note">Aucune case n’est marquée : la disposition de la manche n’est pas accessible avant son résultat.</p>
        <button type="button" className="pw-v4-relaunch-btn" onClick={() => void runAnalysis()} disabled={busy}><RefreshCw size={14}/> Relancer l’analyse</button>
      </section>}
    </section>
  </main>;
}
