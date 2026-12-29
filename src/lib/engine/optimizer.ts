/**
 * Optimiseur de session « pro » : cherche, par Monte Carlo, la stratégie qui maximise
 * la probabilité d'atteindre un objectif (ou minimise la perte), applique des garde-fous
 * temps réel et compare les sources/jeux par RTP mesuré.
 *
 * Résultat mathématique intégré : dans un jeu à espérance négative, aucune stratégie ne
 * rend l'espérance positive. En revanche, la manière de miser change fortement la
 * probabilité d'atteindre un objectif précis (théorème de Dubins-Savage : jouer gros et
 * peu de fois est optimal) et le risque de ruine.
 */
import { clamp, mulberry32, quantile } from "./stats";
import { estimateRtp } from "./advanced";

export interface SessionGoal {
  bankroll: number;
  /** Montant visé : la session s'arrête dès qu'il est atteint. */
  goal: number;
  /** Plancher : la session s'arrête si la bankroll descend sous ce montant (0 = jusqu'à la ruine). */
  stopLoss: number;
  /** Nombre maximal de tours joués. */
  maxRounds: number;
}

export interface Candidate {
  id: string;
  label: string;
  /** Cote de retrait. */
  target: number;
  /** Fraction de la bankroll restante misée à chaque tour (1 = tout, "bold" = mise juste nécessaire). */
  sizing: number | "bold";
}

export interface CandidateResult extends Candidate {
  pGoal: number;
  pStop: number;
  pTimeout: number;
  meanFinal: number;
  expectedLoss: number;
  medianRounds: number;
  p5Final: number;
}

export interface OptimizerResult {
  goal: SessionGoal;
  rtp: number;
  simulations: number;
  source: "model" | "bootstrap";
  /** Borne supérieure (jeu équitable) : (bankroll − plancher) / (objectif − plancher). */
  theoreticalCeiling: number;
  bestForGoal: CandidateResult;
  safest: CandidateResult;
  ranking: CandidateResult[];
  notes: string[];
}

const TARGETS = [1.1, 1.2, 1.5, 2, 3, 5, 10];
const FRACTIONS = [0.01, 0.02, 0.05, 0.1, 0.25];

export function defaultCandidates(goal: SessionGoal): Candidate[] {
  const out: Candidate[] = [];
  for (const t of TARGETS)
    for (const f of FRACTIONS)
      out.push({
        id: `${t}-${f}`,
        label: `${t}× · ${f * 100} % de la bankroll`,
        target: t,
        sizing: f,
      });
  const oneShot = goal.goal / goal.bankroll;
  if (oneShot > 1.01)
    out.push({
      id: "one-shot",
      label: `Coup unique à ${oneShot.toFixed(2)}× (tout miser)`,
      target: Math.floor(oneShot * 100 + 0.999) / 100,
      sizing: 1,
    });
  for (const t of [2, 3, 5])
    out.push({ id: `bold-${t}`, label: `Mise audacieuse à ${t}×`, target: t, sizing: "bold" });
  return out;
}

function simulateSession(
  c: Candidate,
  g: SessionGoal,
  draw: () => number,
): { final: number; outcome: "goal" | "stop" | "timeout"; rounds: number } {
  let bank = g.bankroll;
  const floor = Math.max(0, g.stopLoss);
  for (let r = 0; r < g.maxRounds; r++) {
    if (bank >= g.goal) return { final: bank, outcome: "goal", rounds: r };
    if (bank <= floor + 1e-9 || bank < 0.01) return { final: bank, outcome: "stop", rounds: r };
    const available = bank - floor;
    let stake: number;
    if (c.sizing === "bold") stake = Math.min(available, (g.goal - bank) / (c.target - 1));
    else stake = Math.min(available, Math.max(0.01, bank * c.sizing));
    const x = draw();
    bank += x >= c.target ? stake * (c.target - 1) : -stake;
  }
  if (bank >= g.goal) return { final: bank, outcome: "goal", rounds: g.maxRounds };
  return { final: bank, outcome: bank <= floor + 1e-9 ? "stop" : "timeout", rounds: g.maxRounds };
}

export function optimizeSession(
  goal: SessionGoal,
  opts: {
    rtp: number;
    simulations?: number;
    history?: readonly number[];
    seed?: number;
    candidates?: Candidate[];
  },
): OptimizerResult {
  const sims = opts.simulations ?? 2000;
  const hist = opts.history && opts.history.length >= 50 ? opts.history : null;
  const candidates = opts.candidates ?? defaultCandidates(goal);
  const results: CandidateResult[] = candidates.map((c, idx) => {
    const rnd = mulberry32((opts.seed ?? 99) + idx * 7919);
    const draw = hist
      ? () => hist[Math.floor(rnd() * hist.length)]!
      : () => Math.max(1, Math.floor((opts.rtp / Math.max(rnd(), 1e-12)) * 100) / 100);
    let goalN = 0;
    let stopN = 0;
    let sum = 0;
    const finals: number[] = [];
    const rounds: number[] = [];
    for (let s = 0; s < sims; s++) {
      const r = simulateSession(c, goal, draw);
      if (r.outcome === "goal") goalN++;
      else if (r.outcome === "stop") stopN++;
      sum += r.final;
      finals.push(r.final);
      rounds.push(r.rounds);
    }
    finals.sort((a, b) => a - b);
    rounds.sort((a, b) => a - b);
    const meanFinal = sum / sims;
    return {
      ...c,
      pGoal: goalN / sims,
      pStop: stopN / sims,
      pTimeout: (sims - goalN - stopN) / sims,
      meanFinal,
      expectedLoss: goal.bankroll - meanFinal,
      medianRounds: quantile(rounds, 0.5),
      p5Final: quantile(finals, 0.05),
    };
  });
  const ranking = [...results].sort((a, b) => b.pGoal - a.pGoal || a.expectedLoss - b.expectedLoss);
  const safest = [...results].sort(
    (a, b) => a.pStop - b.pStop || a.expectedLoss - b.expectedLoss,
  )[0]!;
  const floor = Math.max(0, goal.stopLoss);
  // Borne d'un jeu équitable (martingale de Doob) : P(objectif) ≤ (bankroll − plancher) / (objectif − plancher).
  const ceiling = clamp((goal.bankroll - floor) / Math.max(1e-9, goal.goal - floor), 0, 1);
  const best = ranking[0]!;
  const notes = [
    `Meilleure chance d'atteindre ${goal.goal} : ${(best.pGoal * 100).toFixed(1)} % avec « ${best.label} ».`,
    `Plafond théorique : ${(ceiling * 100).toFixed(1)} %. Même un jeu équitable ne permet pas mieux ; avec un RTP de ${(opts.rtp * 100).toFixed(0)} %, le réel est en dessous.`,
    `Option la plus prudente : « ${safest.label} » (arrêt sur perte ${(safest.pStop * 100).toFixed(1)} %, perte moyenne ${safest.expectedLoss.toFixed(2)}).`,
  ];
  const worst = ranking[ranking.length - 1]!;
  if (worst.pGoal < best.pGoal / 2)
    notes.push(
      `Écart entre la meilleure et la pire méthode : ${(best.pGoal * 100).toFixed(1)} % contre ${(worst.pGoal * 100).toFixed(1)} %. Miser petit et souvent fait baisser vos chances.`,
    );
  return {
    goal,
    rtp: opts.rtp,
    simulations: sims,
    source: hist ? "bootstrap" : "model",
    theoreticalCeiling: ceiling,
    bestForGoal: best,
    safest,
    ranking,
    notes,
  };
}

// ---------- garde-fous temps réel ----------

export interface SessionBet {
  stake: number;
  /** Gain net du tour (négatif si perdu). */
  net: number;
  at: number;
}

export interface GuardRules {
  bankrollStart: number;
  stopLoss: number;
  takeProfit: number;
  maxBets: number;
  maxMinutes: number;
  /** Mise max autorisée en fraction de la bankroll de départ. */
  maxStakeFraction: number;
}

export interface GuardAlert {
  level: "stop" | "warning" | "info";
  code:
    | "stop-loss"
    | "take-profit"
    | "max-bets"
    | "max-time"
    | "chasing"
    | "oversized"
    | "fast-pace"
    | "ok";
  message: string;
}

/** Évalue une session en cours et renvoie les alertes : arrêt, poursuite des pertes, mises trop grosses, rythme. */
export function guardSession(
  bets: readonly SessionBet[],
  rules: GuardRules,
  now: number,
): GuardAlert[] {
  const alerts: GuardAlert[] = [];
  const pnl = bets.reduce((s, b) => s + b.net, 0);
  const bank = rules.bankrollStart + pnl;
  if (bank <= rules.bankrollStart - rules.stopLoss)
    alerts.push({
      level: "stop",
      code: "stop-loss",
      message: `Limite de perte atteinte (${pnl.toFixed(2)}). Arrêtez la session.`,
    });
  if (pnl >= rules.takeProfit)
    alerts.push({
      level: "stop",
      code: "take-profit",
      message: `Objectif atteint (+${pnl.toFixed(2)}). Encaissez et arrêtez : l'avantage de la maison reprendra le gain avec le temps.`,
    });
  if (bets.length >= rules.maxBets)
    alerts.push({
      level: "stop",
      code: "max-bets",
      message: `${bets.length} mises jouées : limite de session atteinte.`,
    });
  const first = bets[0];
  if (first && (now - first.at) / 60000 >= rules.maxMinutes)
    alerts.push({
      level: "stop",
      code: "max-time",
      message: `Session de plus de ${rules.maxMinutes} min : faites une pause.`,
    });
  // poursuite des pertes : mise qui augmente après 2 pertes consécutives
  for (let i = 2; i < bets.length; i++) {
    const a = bets[i - 2]!;
    const b = bets[i - 1]!;
    const c = bets[i]!;
    if (a.net < 0 && b.net < 0 && c.stake > b.stake * 1.5 && b.stake > a.stake) {
      alerts.push({
        level: "warning",
        code: "chasing",
        message:
          "Mises en hausse après plusieurs pertes : comportement de poursuite des pertes détecté.",
      });
      break;
    }
  }
  if (bets.some((b) => b.stake > rules.bankrollStart * rules.maxStakeFraction))
    alerts.push({
      level: "warning",
      code: "oversized",
      message: `Mise supérieure à ${(rules.maxStakeFraction * 100).toFixed(0)} % de la bankroll de départ.`,
    });
  if (bets.length >= 10 && first) {
    const perMin = bets.length / Math.max(1, (now - first.at) / 60000);
    if (perMin > 4)
      alerts.push({
        level: "info",
        code: "fast-pace",
        message: `Rythme élevé (${perMin.toFixed(1)} mises/min) : la perte attendue augmente avec le nombre de mises.`,
      });
  }
  if (!alerts.length)
    alerts.push({ level: "info", code: "ok", message: "Session dans les limites fixées." });
  return alerts;
}

// ---------- comparaison de sources / jeux ----------

export interface SourceRanking {
  name: string;
  n: number;
  rtp: number;
  low: number;
  high: number;
  houseEdge: number;
}

/** Classe plusieurs jeux ou sites par RTP mesuré : jouer là où l'avantage maison est le plus faible. */
export function compareSources(
  sources: Record<string, readonly number[]>,
  announced = 0.97,
): SourceRanking[] {
  return Object.entries(sources)
    .map(([name, values]) => {
      const r = estimateRtp(values, announced, 300);
      return {
        name,
        n: values.length,
        rtp: r.estimate,
        low: r.low,
        high: r.high,
        houseEdge: 1 - r.estimate,
      };
    })
    .sort((a, b) => (Number.isFinite(b.rtp) ? b.rtp : -1) - (Number.isFinite(a.rtp) ? a.rtp : -1));
}
