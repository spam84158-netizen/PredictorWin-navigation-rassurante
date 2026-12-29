import { useState } from "react";
import { Clock3, Play, RefreshCw } from "lucide-react";
import type { GameDef } from "@/lib/engine/games";
import { waitForAnalysisDuration } from "@/lib/engine/timing";
import { minesCellProbability } from "@/lib/engine/ladder";
import { AnalysisPipeline, GameIdentityStrip, type PipelineStage } from "./analysis-shell";

const GRID_SIZE = 25;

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
  const [analysisResult, setAnalysisResult] = useState<{ safeProbability: number; mineProbability: number; analyzedCells: number } | null>(null);

  const runAnalysis = async () => {
    if (stage !== "idle" && stage !== "done") return;
    const started = Date.now();
    setLaunchedAt(started);
    setCompletedAt(null);
    setAnalysisResult(null);
    setStage("data");
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    setStage("history");
    // Calculer séparément la probabilité exacte des 25 cases selon la loi uniforme.
    // Sans seed/état officiel du fournisseur, aucune coordonnée sûre n'est calculable.
    setStage("compute");
    const cellResults = Array.from({ length: GRID_SIZE }, () => minesCellProbability(GRID_SIZE, mineCount, 0));
    const firstCell = cellResults[0];
    setAnalysisResult(firstCell ? { safeProbability: firstCell.safeProbability, mineProbability: firstCell.mineProbability, analyzedCells: cellResults.length } : null);
    await waitForAnalysisDuration(started);
    setCompletedAt(Date.now());
    setStage("done");
  };

  const busy = stage !== "idle" && stage !== "done";
  const safeProbability = (analysisResult?.safeProbability ?? 0) * 100;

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
          <span>Nombre de mines configuré sur 1win (1 à 24)</span>
          <div className="pw-v4-input-wrap">
            <input type="number" min={1} max={24} value={mineCount} disabled={busy} onChange={(event) => {
              setMineCount(Math.max(1, Math.min(24, Number(event.target.value) || 1)));
              setStage("idle");
              setCompletedAt(null);
              setAnalysisResult(null);
            }} />
            <b>/ 24</b>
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
              <div className="pw-v4-field-tile pw-v4-time-tile"><small>Heure estimée du jeu</small><strong className="pw-v4-mono">Indisponible</strong></div>
              <div className="pw-v4-field-tile pw-v4-time-tile"><small>Minute estimée</small><strong className="pw-v4-mono">—</strong></div>
              <div className="pw-v4-field-tile pw-v4-time-tile"><small>Seconde estimée</small><strong className="pw-v4-mono">—</strong></div>
            </div>
            <p className="pw-v4-reference-time"><span>Analyse lancée à</span><strong className="pw-v4-mono">{formatClock(launchedAt)}</strong></p>
            <p className="pw-v4-reference-time"><span>Traitement terminé à</span><strong className="pw-v4-mono">{formatClock(completedAt)}</strong></p>

            <figure className="pw-mines-board-reference">
              <img
                src="/media/mines.png"
                alt="Grille Mines d’origine : cinq colonnes et cinq rangées de cases bleues sur un plateau sombre."
                width={499}
                height={499}
                loading="eager"
              />
              <figcaption>Plateau visuel du jeu — aucune case n’est signalée comme sûre sans donnée vérifiable du fournisseur.</figcaption>
            </figure>

            <div className="pw-mines-instructions">
              <strong><Clock3 size={15} /> Résultat du calcul</strong>
              <p>Les {analysisResult?.analyzedCells ?? 0} cases ont été évaluées. Probabilité théorique qu'une case soit libre : <b>{safeProbability.toFixed(1).replace(".", ",")} %</b> ; probabilité qu'elle contienne une mine : <b>{((analysisResult?.mineProbability ?? 0) * 100).toFixed(1).replace(".", ",")} %</b>, sous l'hypothèse d'un tirage uniforme de {mineCount} mines sur 25 cases.</p>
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
