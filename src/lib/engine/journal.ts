import { maxDrawdown, mean, median, quantile, std, wilson, type Interval } from "./stats";
import type { Round } from "./crash";

/** Analyse d'un journal de parties : chaque valeur est le retour obtenu pour 1 misé (0 = perdu). */
export interface JournalReport {
  n: number;
  computedAt: number;
  lastDataAt: number | null;
  hitRate: Interval;
  wins: number;
  /** Retour moyen mesuré (1 = équilibre). */
  meanReturn: number;
  medianReturn: number;
  q1Return: number;
  q3Return: number;
  returnLow: number;
  returnHigh: number;
  std: number;
  best: number;
  net: number;
  drawdown: number;
  losingStreak: { current: number; longest: number };
  winningStreak: { current: number; longest: number };
  recentReturn: number | null;
  cumulative: number[];
  /** Écart réduit entre le retour mesuré et le taux annoncé, si connu. */
  zVsPublished: number | null;
  verdict: string;
  confidence: { score: number; level: "aucune" | "faible" | "modérée" | "élevée" };
  processingMs: number;
}

export function analyzeJournal(rounds: readonly Round[], rtp: number | null, now: number): JournalReport {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const values = rounds.map((r) => r.value).filter((v) => Number.isFinite(v) && v >= 0);
  const sorted = [...values].sort((a, b) => a - b);
  const n = values.length;
  const wins = values.filter((v) => v > 1).length;
  const m = mean(values);
  const s = std(values);
  const half = n > 1 ? (1.96 * s) / Math.sqrt(n) : 0;
  const cumulative: number[] = [];
  let total = 0;
  let loseRun = 0;
  let longestLose = 0;
  let winRun = 0;
  let longestWin = 0;
  for (const v of values) {
    total += v - 1;
    cumulative.push(total);
    if (v > 1) {
      winRun++;
      loseRun = 0;
      longestWin = Math.max(longestWin, winRun);
    } else {
      loseRun++;
      winRun = 0;
      longestLose = Math.max(longestLose, loseRun);
    }
  }
  const tail = values.slice(-20);
  const recentReturn = n >= 20 ? mean(tail) : null;
  const z = rtp != null && n > 1 && s > 0 ? (m - rtp) / (s / Math.sqrt(n)) : null;
  const stamps = rounds.map((r) => r.at).filter((t): t is number => t != null);
  const score = Math.round(100 * Math.min(1, n / 300));
  const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
  return {
    n,
    computedAt: now,
    lastDataAt: stamps.length ? Math.max(...stamps) : null,
    hitRate: wilson(wins, n),
    wins,
    meanReturn: m,
    medianReturn: median(values),
    q1Return: quantile(sorted, 0.25),
    q3Return: quantile(sorted, 0.75),
    returnLow: Math.max(0, m - half),
    returnHigh: m + half,
    std: s,
    best: n ? Math.max(...values) : 0,
    net: total,
    drawdown: maxDrawdown(cumulative),
    losingStreak: { current: loseRun, longest: longestLose },
    winningStreak: { current: winRun, longest: longestWin },
    recentReturn,
    cumulative,
    zVsPublished: z,
    verdict:
      n < 30
        ? "Échantillon trop court pour conclure : au moins 30 parties sont nécessaires."
        : z == null
          ? "Aucun taux annoncé à comparer : seul votre retour mesuré est affiché."
          : Math.abs(z) < 1.96
            ? "Votre retour mesuré est compatible avec le taux annoncé : l'écart s'explique par le hasard."
            : "Votre retour mesuré s'écarte du taux annoncé sur cet échantillon. Cela n'annonce pas les parties suivantes.",
    confidence: { score, level: n === 0 ? "aucune" : score < 35 ? "faible" : score < 65 ? "modérée" : "élevée" },
    processingMs: Math.max(0, t1 - t0),
  };
}
