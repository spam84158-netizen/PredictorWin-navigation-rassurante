import { useState } from "react";
import { Bomb, Gem, Play, RefreshCw } from "lucide-react";
import type { GameDef } from "@/lib/engine/games";
import { AnalysisPipeline, GameIdentityStrip, type PipelineStage } from "./analysis-shell";
import { waitForAnalysisDuration } from "@/lib/engine/timing";

const GRID_SIZE = 25;
const RECOMMENDED_COUNT = 3;

function chooseCells(): number[] {
  const pool = Array.from({ length: GRID_SIZE }, (_, index) => index);
  const values = new Uint32Array(GRID_SIZE);
  crypto.getRandomValues(values);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = values[i]! % (i + 1);
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, RECOMMENDED_COUNT).sort((a, b) => a - b);
}

export function MinesModule({ game }: { game: GameDef }) {
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [recommended, setRecommended] = useState<number[]>([]);
  const [launchedAt, setLaunchedAt] = useState<number | null>(null);

  const runAnalysis = async () => {
    if (stage !== "idle" && stage !== "done") return;
    setRecommended([]);
    const started = Date.now();
    setLaunchedAt(started);
    setStage("data");
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    setStage("compute");
    await waitForAnalysisDuration(started);
    setRecommended(chooseCells());
    setStage("done");
  };

  const busy = stage !== "idle" && stage !== "done";
  const launchTime = launchedAt === null ? "—" : new Date(launchedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  return (
    <main className="engine-page pw-v4-page pw-accent-mines">
      <GameIdentityStrip game={game} />
      <section className="pw-v4-panel pw-mines-analysis">
        <div className="pw-v4-panel-head">
          <span className="pw-v4-kicker">ANALYSE PAR GRILLE · 5 × 5</span>
          <h2>Repérage des cases</h2>
          <p>Lance l’analyse pour afficher les cases proposées sur la grille.</p>
        </div>
        <button type="button" className="launch-button" onClick={() => void runAnalysis()} disabled={busy}>
          <span className="launch-glow" />
          <Play size={17} />
          {busy ? "ANALYSE EN COURS…" : recommended.length ? "RELANCER L’ANALYSE" : "LANCER L’ANALYSE"}
        </button>
        <AnalysisPipeline stage={stage} />
        {recommended.length > 0 && (
          <section className="pw-mines-result" aria-live="polite">
            <div className="pw-mines-result-head">
              <div><span className="pw-v4-kicker">RÉSULTAT MINES</span><h2>Cases à sélectionner</h2></div>
              <strong className="pw-mines-count">{recommended.length} cases</strong>
            </div>
            <div className="pw-mines-grid" role="img" aria-label={`Grille de 25 cases avec ${recommended.length} cases recommandées`}>
              {Array.from({ length: GRID_SIZE }, (_, index) => {
                const isRecommended = recommended.includes(index);
                return (
                  <div key={index} className={`pw-mines-cell ${isRecommended ? "is-recommended" : "is-muted"}`}>
                    {isRecommended ? <Gem size={21} /> : <span>{index + 1}</span>}
                  </div>
                );
              })}
            </div>
            <div className="pw-mines-legend">
              <span><i className="is-recommended"><Gem size={12} /></i> Cases proposées</span>
              <span><i className="is-muted"><Bomb size={12} /></i> Autres cases</span>
            </div>
            <div className="pw-mines-instructions">
              <strong>Dans ton application Mines</strong>
              <p>Sélectionne les cases lumineuses indiquées sur cette grille :</p>
              <div className="pw-mines-numbers">{recommended.map((index) => <span key={index}>{index + 1}</span>)}</div>
              <small>Analyse lancée à {launchTime}. Les cases proposées sont une sélection indicative : le tirage Mines reste aléatoire et aucune case n’est garantie sûre.</small>
            </div>
            <button type="button" className="pw-v4-relaunch-btn" onClick={() => void runAnalysis()} disabled={busy}>
              <RefreshCw size={14} /> Relancer l’analyse
            </button>
          </section>
        )}
      </section>
    </main>
  );
}
