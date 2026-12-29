import { useMemo, useState } from "react";
import { optimizeSession } from "@/lib/engine/optimizer";

const pct = (v: number) =>
  Number.isFinite(v) ? `${(v * 100).toFixed(1).replace(".", ",")} %` : "—";
const num = (v: number, d = 2) => (Number.isFinite(v) ? v.toFixed(d).replace(".", ",") : "—");

/** Optimiseur de session : meilleure méthode pour atteindre un objectif, et option la plus prudente. */
export function OptimizerPanel({ values, rtp }: { values: readonly number[]; rtp: number }) {
  const [bankroll, setBankroll] = useState(100);
  const [goal, setGoal] = useState(150);
  const [stopLoss, setStopLoss] = useState(50);
  const [maxRounds, setMaxRounds] = useState(300);

  const res = useMemo(
    () =>
      optimizeSession(
        {
          bankroll,
          goal: Math.max(goal, bankroll + 0.01),
          stopLoss: Math.min(stopLoss, bankroll - 0.01),
          maxRounds,
        },
        { rtp, simulations: 1500, history: values, seed: 20261229 },
      ),
    [values, rtp, bankroll, goal, stopLoss, maxRounds],
  );

  const field = (label: string, value: number, set: (v: number) => void, min = 0) => (
    <label className="prediction-field">
      <span>{label}</span>
      <span className="prediction-input">
        <input
          type="number"
          min={min}
          value={value}
          onChange={(e) => set(Math.max(min, Number(e.target.value) || min))}
        />
      </span>
    </label>
  );

  return (
    <section className="prediction-config" aria-live="polite">
      <div className="prediction-config-heading">
        <span className="section-kicker">
          OPTIMISEUR DE SESSION · {res.simulations} SCÉNARIOS CALCULÉS (
          {res.source === "bootstrap" ? "VOTRE HISTORIQUE" : "MODÈLE"})
        </span>
        <h2>Quelle méthode donne le plus de chances d’atteindre mon objectif ?</h2>
      </div>
      <div className="prediction-fields">
        {field("Bankroll de départ", bankroll, setBankroll, 1)}
        {field("Objectif (arrêt en gain)", goal, setGoal, 1)}
        {field("Plancher (arrêt en perte)", stopLoss, setStopLoss, 0)}
        {field("Tours maximum", maxRounds, setMaxRounds, 1)}
      </div>
      <div className="prediction-options">
        <article className="prediction-option">
          <div className="prediction-option-copy">
            <span>MEILLEURE CHANCE D’ATTEINDRE L’OBJECTIF</span>
            <h3>
              {res.bestForGoal.label} : {pct(res.bestForGoal.pGoal)}
            </h3>
            <p>
              Arrêt sur perte {pct(res.bestForGoal.pStop)} · Perte moyenne{" "}
              {num(res.bestForGoal.expectedLoss)} · ~{num(res.bestForGoal.medianRounds, 0)} tours ·
              Plafond théorique {pct(res.theoreticalCeiling)}
            </p>
          </div>
        </article>
        <article className="prediction-option">
          <div className="prediction-option-copy">
            <span>OPTION LA PLUS PRUDENTE</span>
            <h3>
              {res.safest.label} : arrêt sur perte {pct(res.safest.pStop)}
            </h3>
            <p>
              Objectif atteint {pct(res.safest.pGoal)} · Perte moyenne{" "}
              {num(res.safest.expectedLoss)}
            </p>
          </div>
        </article>
      </div>
      <div className="prediction-options">
        {res.ranking.slice(0, 5).map((c, i) => (
          <article className="prediction-option" key={c.id}>
            <div className="prediction-option-copy">
              <span>#{i + 1}</span>
              <h3>{c.label}</h3>
              <p>
                Objectif {pct(c.pGoal)} · Perte {pct(c.pStop)} · Temps écoulé {pct(c.pTimeout)}
              </p>
            </div>
          </article>
        ))}
      </div>
      <ul className="prediction-disclaimer">
        {res.notes.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
    </section>
  );
}
