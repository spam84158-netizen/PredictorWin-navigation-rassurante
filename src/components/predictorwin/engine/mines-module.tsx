import { useState } from "react";
import { Clock3, Play, RefreshCw } from "lucide-react";
import type { GameDef } from "@/lib/engine/games";
import { waitForAnalysisDuration } from "@/lib/engine/timing";
import { minesCellProbability } from "@/lib/engine/ladder";
import { AnalysisPipeline, GameIdentityStrip, type PipelineStage } from "./analysis-shell";

const GRID_SIDE = 5;
const GRID_SIZE = GRID_SIDE * GRID_SIDE;
const ROWS = ["A", "B", "C", "D", "E"];

function coordinate(index: number): string {
  return `${ROWS[Math.floor(index / GRID_SIDE)]}${(index % GRID_SIDE) + 1}`;
}

function formatClock(value: number | null): string {
  if (value === null) return "—";
  return new Date(value).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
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
    // Sur une grille Mines équitable, chaque case non révélée a la même probabilité.
    // Sans seed/état officiel du fournisseur, aucune coordonnée sûre n'est calculable.
    setStage("compute");
    await waitForAnalysisDuration(started);
    setCompletedAt(Date.now());
    setStage("done");
  };

  const busy = stage !== "idle" && stage !== "done";
  const cellOdds = minesCellProbability(GRID_SIZE, mineCount, 0);
  const safeProbability = cellOdds.safeProbability * 100;

  return (
    <main className="engine-page pw-v4-page pw-accent-mines">
      <GameIdentityStrip game={game} />
      <section className="pw-v4-panel pw-mines-analysis">
        <div className="pw-v4-panel-head">
          <span className="pw-v4-kicker">ANALYSE MINES · GRILLE 5 × 5</span>
          <h2>Analyse de probabilité par case</h2>
          <p>Le calcul vérifie la structure et la probabilité théorique de chaque case. Il ne prétend pas connaître l'emplacement secret des mines.</p>
        </div>

        <label className="pw-v4-input-box">
          <span>Nombre de mines configuré dans le jeu</span>
          <div className="pw-v4-input-wrap">
            <input type="number" min={1} max={24} value={mineCount} disabled={busy} onChange={(event) => {
              setMineCount(Math.max(1, Math.min(24, Number(event.target.value) || 1)));
              setStage("idle");
              setCompletedAt(null);
            }} />
            <b>/ 25</b>
          </div>
        </label>

        <button type="button" className="launch-button" onClick={() => void runAnalysis()} disabled={busy}>
          <span className="launch-glow" />
          <Play size={17} />
          {busy ? "ANALYSE EN COURS…" : completedAt ? "RELANCER L’ANALYSE" : "LANCER L’ANALYSE"}
        </button>
        <AnalysisPipeline stage={stage} />

        {completedAt !== null && (
          <section className="pw-mines-result" aria-live="polite">
            <div className="pw-mines-result-head">
              <div><span className="pw-v4-kicker">RÉSULTAT MINES</span><h2>Grille analysée</h2></div>
              <strong className="pw-mines-count">25 cases</strong>
            </div>

            <div className="pw-v4-fields-grid pw-v4-clock-grid">
              <div className="pw-v4-field-tile pw-v4-time-tile"><small>Heure du calcul</small><strong className="pw-v4-mono">{formatClock(completedAt)}</strong></div>
              <div className="pw-v4-field-tile pw-v4-time-tile"><small>Minute</small><strong className="pw-v4-mono">{new Date(completedAt).getMinutes().toString().padStart(2, "0")}</strong></div>
              <div className="pw-v4-field-tile pw-v4-time-tile"><small>Seconde</small><strong className="pw-v4-mono">{new Date(completedAt).getSeconds().toString().padStart(2, "0")}</strong></div>
            </div>

            <div className="pw-mines-grid" role="group" aria-label="Grille Mines 5 par 5, probabilité identique pour chaque case">
              {Array.from({ length: GRID_SIZE }, (_, index) => (
                <div key={index} className="pw-mines-cell is-muted" aria-label={`Case ${coordinate(index)}`}>
                  <span>{coordinate(index)}</span>
                </div>
              ))}
            </div>

            <div className="pw-mines-instructions">
              <strong><Clock3 size={15} /> Résultat du calcul</strong>
              <p>Chaque case a la même probabilité théorique d'être libre : <b>{safeProbability.toFixed(1).replace(".", ",")} %</b>, sous l'hypothèse d'un tirage uniforme de {mineCount} mines sur 25 cases.</p>
              <p><b>Cases à sélectionner : aucune coordonnée sûre ne peut être déterminée.</b> Le fournisseur ne transmet pas à PredictorWin la disposition secrète ni une graine vérifiable avant le choix.</p>
              <small>Analyse lancée à {formatClock(launchedAt)}. Calcul terminé à {formatClock(completedAt)}. Ces horaires décrivent le traitement, pas un moment gagnant.</small>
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
