import { useMemo, useState } from "react";
import { analyzeAdvanced, type StrategyKind } from "@/lib/engine/advanced";

const pct = (v: number) =>
  Number.isFinite(v) ? `${(v * 100).toFixed(1).replace(".", ",")} %` : "—";
const num = (v: number, d = 2) => (Number.isFinite(v) ? v.toFixed(d).replace(".", ",") : "—");

const KIND_LABEL: Record<StrategyKind, string> = {
  fixed: "Mise fixe",
  split: "Mise partagée (assurance)",
  martingale: "Martingale ×2",
};

/** Analyse avancée : tests d'indépendance, RTP réel, ruptures, espérance, backtest et Monte Carlo. */
export function AdvancedPanel({
  values,
  rtp,
  target,
  safety,
}: {
  values: readonly number[];
  rtp: number;
  target: number;
  safety: number;
}) {
  const [kind, setKind] = useState<StrategyKind>("fixed");
  const [bankroll, setBankroll] = useState(100);
  const [stake, setStake] = useState(1);

  const report = useMemo(
    () =>
      analyzeAdvanced(values, {
        rtp,
        strategy: { kind, bankroll, stake, target, safety, split: 0.5, factor: 2, maxSteps: 6 },
        mcRounds: 200,
        mcSims: 2000,
        seed: 20261229,
      }),
    [values, rtp, kind, bankroll, stake, target, safety],
  );
  const mc = report.monteCarlo;

  return (
    <section className="prediction-config" aria-live="polite">
      <div className="prediction-config-heading">
        <span className="section-kicker">
          MOTEUR AVANCÉ · VERDICT {report.verdict.toUpperCase()}
        </span>
        <h2>Tests statistiques, risque et stratégie</h2>
      </div>

      <div className="prediction-fields">
        <label className="prediction-field">
          <span>Stratégie</span>
          <span className="prediction-input">
            <select value={kind} onChange={(e) => setKind(e.target.value as StrategyKind)}>
              {(Object.keys(KIND_LABEL) as StrategyKind[]).map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </span>
        </label>
        <label className="prediction-field">
          <span>Bankroll</span>
          <span className="prediction-input">
            <input
              type="number"
              min={1}
              value={bankroll}
              onChange={(e) => setBankroll(Math.max(1, Number(e.target.value) || 1))}
            />
          </span>
        </label>
        <label className="prediction-field">
          <span>Mise de base</span>
          <span className="prediction-input">
            <input
              type="number"
              min={0.01}
              step={0.01}
              value={stake}
              onChange={(e) => setStake(Math.max(0.01, Number(e.target.value) || 0.01))}
            />
          </span>
        </label>
      </div>

      <div className="prediction-options">
        <article className="prediction-option">
          <div className="prediction-option-copy">
            <span>INDÉPENDANCE & DISTRIBUTION</span>
            <h3>
              Ljung-Box p = {num(report.ljungBox.pValue, 3)} · Khi-deux p ={" "}
              {num(report.chiSquare.pValue, 3)}
            </h3>
            <p>
              {report.ljungBox.dependent
                ? "Dépendance détectée entre tours."
                : "Aucune dépendance détectée entre tours."}{" "}
              {report.chiSquare.deviates
                ? "Distribution non conforme au RTP annoncé."
                : "Distribution conforme au RTP annoncé."}{" "}
              Ruptures de régime : {report.changePoints.length}.
            </p>
          </div>
        </article>
        <article className="prediction-option">
          <div className="prediction-option-copy">
            <span>RTP RÉEL ESTIMÉ</span>
            <h3>
              {pct(report.rtp.estimate)} [{pct(report.rtp.low)} – {pct(report.rtp.high)}]
            </h3>
            <p>
              Annoncé : {pct(rtp)}.{" "}
              {report.rtp.inconsistent
                ? "Incompatible avec les données."
                : "Compatible avec les données."}{" "}
              Intervalle bootstrap 95 %.
            </p>
          </div>
        </article>
        <article className="prediction-option">
          <div className="prediction-option-copy">
            <span>SÉRIES À {num(target)}×</span>
            <h3>
              Record sous la cote : {report.streaks.longestBelow} (attendu ≈{" "}
              {num(report.streaks.expectedLongestBelow, 0)}) · En cours :{" "}
              {report.streaks.currentBelow}
            </h3>
            <p>
              Probabilité du prochain tour ≥ {num(target)}× :{" "}
              {pct(report.streaks.nextHitProbability)}, quelle que soit la série en cours.
            </p>
          </div>
        </article>
        <article className="prediction-option">
          <div className="prediction-option-copy">
            <span>ESPÉRANCE PAR COTE</span>
            <h3>
              {report.edges.map((e) => `${num(e.target, 1)}× ${pct(e.evObserved)}`).join(" · ")}
            </h3>
            <p>
              Gain moyen par unité misée. Fraction de Kelly max :{" "}
              {pct(Math.max(...report.edges.map((e) => e.kelly)))}.
            </p>
          </div>
        </article>
        <article className="prediction-option">
          <div className="prediction-option-copy">
            <span>BACKTEST SUR VOTRE HISTORIQUE</span>
            <h3>
              {report.backtest
                ? `${num(bankroll)} → ${num(report.backtest.final)} en ${report.backtest.rounds} tours`
                : "Aucun historique"}
            </h3>
            <p>
              {report.backtest
                ? `Gagnés : ${report.backtest.wins} · Pire série perdante : ${report.backtest.maxLosingStreak} · Drawdown max : ${num(report.backtest.maxDrawdown)}${report.backtest.ruined ? " · RUINE" : ""}`
                : "Ajoutez des tours pour rejouer la stratégie."}
            </p>
          </div>
        </article>
        <article className="prediction-option">
          <div className="prediction-option-copy">
            <span>
              MONTE CARLO · {mc.simulations} × {mc.roundsPerSim} TOURS (
              {mc.source === "bootstrap" ? "historique" : "modèle"})
            </span>
            <h3>
              Ruine {pct(mc.ruinProbability)} · Fin en gain {pct(mc.profitProbability)}
            </h3>
            <p>
              Bankroll finale : P5 {num(mc.percentiles.p5)} · médiane {num(mc.percentiles.p50)} ·
              P95 {num(mc.percentiles.p95)} · Perte moyenne/tour {num(mc.expectedLossPerRound, 3)}
            </p>
          </div>
        </article>
      </div>

      <ul className="prediction-disclaimer">
        {report.findings.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
    </section>
  );
}
