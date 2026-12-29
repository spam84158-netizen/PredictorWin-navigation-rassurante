/** Fonctions statistiques pures du moteur PredictorWin. Aucune valeur aléatoire ici. */

export function mean(xs: readonly number[]): number {
  if (xs.length === 0) return 0;
  let s = 0;
  for (const x of xs) s += x;
  return s / xs.length;
}

export function variance(xs: readonly number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  let s = 0;
  for (const x of xs) s += (x - m) ** 2;
  return s / (xs.length - 1);
}

export function std(xs: readonly number[]): number {
  return Math.sqrt(variance(xs));
}

/** Quantile par interpolation linéaire sur un tableau déjà trié. */
export function quantile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * Math.min(1, Math.max(0, q));
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const a = sorted[lo] ?? 0;
  const b = sorted[hi] ?? a;
  return a + (b - a) * (pos - lo);
}

export function median(xs: readonly number[]): number {
  return quantile([...xs].sort((a, b) => a - b), 0.5);
}

/** Fonction de répartition de la loi normale centrée réduite. */
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327 * Math.exp((-z * z) / 2);
  const p =
    d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z >= 0 ? 1 - p : p;
}

export interface Interval {
  p: number;
  low: number;
  high: number;
}

/** Intervalle de confiance de Wilson à 95 % pour une proportion k/n. */
export function wilson(k: number, n: number, z = 1.96): Interval {
  if (n <= 0) return { p: 0, low: 0, high: 1 };
  const p = k / n;
  const z2 = z * z;
  const denom = 1 + z2 / n;
  const center = (p + z2 / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / denom;
  return { p, low: Math.max(0, center - half), high: Math.min(1, center + half) };
}

export interface RunsTest {
  runs: number;
  expected: number;
  z: number;
  pValue: number;
  usable: boolean;
}

/** Test des séquences de Wald-Wolfowitz : l'ordre des résultats ressemble-t-il à du hasard ? */
export function runsTest(flags: readonly boolean[]): RunsTest {
  const n1 = flags.filter(Boolean).length;
  const n2 = flags.length - n1;
  if (n1 < 5 || n2 < 5) return { runs: 0, expected: 0, z: 0, pValue: 1, usable: false };
  let runs = 1;
  for (let i = 1; i < flags.length; i++) if (flags[i] !== flags[i - 1]) runs++;
  const n = n1 + n2;
  const expected = (2 * n1 * n2) / n + 1;
  const v = (2 * n1 * n2 * (2 * n1 * n2 - n)) / (n * n * (n - 1));
  const z = v > 0 ? (runs - expected) / Math.sqrt(v) : 0;
  return { runs, expected, z, pValue: 2 * (1 - normalCdf(Math.abs(z))), usable: true };
}

/** Autocorrélation d'une série au décalage donné. */
export function autocorr(xs: readonly number[], lag: number): number {
  const n = xs.length;
  if (n <= lag + 1) return 0;
  const m = mean(xs);
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const a = (xs[i] ?? m) - m;
    den += a * a;
    if (i + lag < n) num += a * ((xs[i + lag] ?? m) - m);
  }
  return den > 0 ? num / den : 0;
}

export interface KsResult {
  d: number;
  critical: number;
  compatible: boolean;
  usable: boolean;
}

/** Test de Kolmogorov-Smirnov à un échantillon (seuil 5 %). */
export function ksTest(sorted: readonly number[], cdf: (x: number) => number): KsResult {
  const n = sorted.length;
  if (n < 20) return { d: 0, critical: 0, compatible: true, usable: false };
  let d = 0;
  for (let i = 0; i < n; i++) {
    const f = cdf(sorted[i] ?? 0);
    d = Math.max(d, Math.abs((i + 1) / n - f), Math.abs(i / n - f));
  }
  const critical = 1.36 / Math.sqrt(n);
  return { d, critical, compatible: d <= critical, usable: true };
}

/** Plus forte baisse cumulée d'une série de gains nets. */
export function maxDrawdown(cumulative: readonly number[]): number {
  let peak = 0;
  let dd = 0;
  for (const v of cumulative) {
    peak = Math.max(peak, v);
    dd = Math.max(dd, peak - v);
  }
  return dd;
}

/** Générateur pseudo-aléatoire déterministe, réservé aux simulations identifiées comme telles. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}
