/**
 * Moteur avancé : tests statistiques multi-lags, estimation du RTP réel,
 * détection de ruptures, séries, espérance/Kelly par cote, Monte Carlo de bankroll
 * et backtest de stratégies sur l'historique réel.
 *
 * Principe : un tour crash certifié est indépendant des précédents. Ce module mesure
 * honnêtement ce que les données montrent (anomalies, risque, espérance) ; il ne
 * prétend jamais deviner le prochain multiplicateur.
 */
import { clamp, mean, mulberry32, quantile } from "./stats";

// ---------- fonctions spéciales ----------

function logGamma(z: number): number {
  const g = 7;
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  z -= 1;
  let x = c[0]!;
  for (let i = 1; i < g + 2; i++) x += c[i]! / (z + i);
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

/** Gamma incomplète régularisée inférieure P(a, x). */
function gammaP(a: number, x: number): number {
  if (x <= 0) return 0;
  if (x < a + 1) {
    let sum = 1 / a;
    let term = sum;
    for (let n = 1; n < 500; n++) {
      term *= x / (a + n);
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * 1e-14) break;
    }
    return sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
  }
  // fraction continue (Lentz) pour Q, puis P = 1 - Q
  let b = x + 1 - a;
  let c = 1e300;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c;
    if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-14) break;
  }
  return 1 - Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
}

/** p-value de la queue droite d'un khi-deux à `df` degrés de liberté. */
export function chiSquarePValue(stat: number, df: number): number {
  if (!Number.isFinite(stat) || df <= 0) return 1;
  return clamp(1 - gammaP(df / 2, stat / 2), 0, 1);
}

// ---------- tests ----------

export interface LjungBoxResult {
  lags: number;
  q: number;
  pValue: number;
  acf: number[];
  /** true si une dépendance entre tours est statistiquement détectée (p < 0,01). */
  dependent: boolean;
}

/** Test de Ljung-Box sur le log des multiplicateurs : dépendance entre tours sur plusieurs lags. */
export function ljungBox(values: readonly number[], lags = 10): LjungBoxResult {
  const xs = values.filter((v) => v > 0).map((v) => Math.log(v));
  const n = xs.length;
  const h = Math.max(1, Math.min(lags, Math.floor(n / 4)));
  if (n < 12) return { lags: h, q: 0, pValue: 1, acf: [], dependent: false };
  const m = mean(xs);
  const denom = xs.reduce((s, x) => s + (x - m) ** 2, 0) || 1;
  const acf: number[] = [];
  let q = 0;
  for (let k = 1; k <= h; k++) {
    let num = 0;
    for (let i = k; i < n; i++) num += (xs[i]! - m) * (xs[i - k]! - m);
    const r = num / denom;
    acf.push(r);
    q += (r * r) / (n - k);
  }
  q *= n * (n + 2);
  const pValue = chiSquarePValue(q, h);
  return { lags: h, q, pValue, acf, dependent: pValue < 0.01 };
}

export interface ChiSquareFit {
  edges: number[];
  observed: number[];
  expected: number[];
  stat: number;
  df: number;
  pValue: number;
  /** true si la distribution observée s'écarte du modèle annoncé (p < 0,01). */
  deviates: boolean;
}

/** Ajustement khi-deux de la distribution observée au modèle P(X ≥ x) = rtp / x. */
export function chiSquareFit(
  values: readonly number[],
  rtp: number,
  edges: readonly number[] = [1.01, 1.2, 1.5, 2, 3, 5, 10, 25],
): ChiSquareFit {
  const n = values.length;
  const surv = (x: number) => (x <= 1 ? 1 : Math.min(1, rtp / x));
  const cuts = [1, ...edges, Infinity];
  const observed: number[] = [];
  const expected: number[] = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const lo = cuts[i]!;
    const hi = cuts[i + 1]!;
    observed.push(values.filter((v) => v >= lo && v < hi).length);
    expected.push(n * (surv(lo) - (hi === Infinity ? 0 : surv(hi))));
  }
  // fusion des classes à effectif attendu < 5
  const o: number[] = [];
  const e: number[] = [];
  let ao = 0;
  let ae = 0;
  for (let i = 0; i < observed.length; i++) {
    ao += observed[i]!;
    ae += expected[i]!;
    if (ae >= 5) {
      o.push(ao);
      e.push(ae);
      ao = 0;
      ae = 0;
    }
  }
  if (ae > 0 && e.length) {
    o[o.length - 1]! += ao;
    e[e.length - 1]! += ae;
  }
  const stat = e.reduce((s, ex, i) => s + (ex > 0 ? (o[i]! - ex) ** 2 / ex : 0), 0);
  const df = Math.max(0, e.length - 1);
  const pValue = df > 0 ? chiSquarePValue(stat, df) : 1;
  return {
    edges: [...edges],
    observed,
    expected,
    stat,
    df,
    pValue,
    deviates: df > 0 && pValue < 0.01,
  };
}

// ---------- estimation du RTP ----------

export interface RtpEstimate {
  estimate: number;
  low: number;
  high: number;
  announced: number;
  /** Écart estimé - annoncé, en points de pourcentage. */
  gapPoints: number;
  /** true si le RTP annoncé est hors de l'intervalle à 95 %. */
  inconsistent: boolean;
  samples: number;
}

function rtpPoint(values: readonly number[], grid: readonly number[]): number {
  const n = values.length;
  let num = 0;
  let den = 0;
  for (const x of grid) {
    const s = values.filter((v) => v >= x).length / n;
    const varEst = (x * x * Math.max(s * (1 - s), 1 / n)) / n;
    num += (x * s) / varEst;
    den += 1 / varEst;
  }
  return den > 0 ? num / den : 0;
}

/** RTP réel estimé (moyenne pondérée de x·P̂(X ≥ x)) avec intervalle bootstrap à 95 %. */
export function estimateRtp(
  values: readonly number[],
  announced: number,
  boot = 400,
  seed = 7,
): RtpEstimate {
  const grid = [1.5, 2, 3, 5];
  const n = values.length;
  if (n < 20)
    return {
      estimate: NaN,
      low: NaN,
      high: NaN,
      announced,
      gapPoints: NaN,
      inconsistent: false,
      samples: n,
    };
  const estimate = rtpPoint(values, grid);
  const rnd = mulberry32(seed);
  const reps: number[] = [];
  const sample = new Array<number>(n);
  for (let b = 0; b < boot; b++) {
    for (let i = 0; i < n; i++) sample[i] = values[Math.floor(rnd() * n)]!;
    reps.push(rtpPoint(sample, grid));
  }
  reps.sort((a, b) => a - b);
  const low = quantile(reps, 0.025);
  const high = quantile(reps, 0.975);
  return {
    estimate,
    low,
    high,
    announced,
    gapPoints: (estimate - announced) * 100,
    inconsistent: announced < low || announced > high,
    samples: n,
  };
}

// ---------- ruptures et séries ----------

export interface ChangePoint {
  index: number;
  direction: "hausse" | "baisse";
}

/**
 * CUSUM de Page bilatéral sur l'indicateur « tour ≥ pivot » standardisé (robuste aux queues lourdes) :
 * détecte les changements de régime (changement de jeu, de serveur ou mélange de sources).
 * Seuil h = 10 : environ une fausse alerte pour plusieurs dizaines de milliers de tours sains.
 */
export function detectChangePoints(
  values: readonly number[],
  pivot = 2,
  h = 10,
  k = 0.5,
): ChangePoint[] {
  const flags = values.filter((v) => v > 0).map((v) => (v >= pivot ? 1 : 0));
  if (flags.length < 30) return [];
  const p = clamp(mean(flags), 0.02, 0.98);
  const s = Math.sqrt(p * (1 - p));
  const out: ChangePoint[] = [];
  let up = 0;
  let down = 0;
  for (let i = 0; i < flags.length; i++) {
    const z = (flags[i]! - p) / s;
    up = Math.max(0, up + z - k);
    down = Math.max(0, down - z - k);
    if (up > h) {
      out.push({ index: i, direction: "hausse" });
      up = 0;
      down = 0;
    } else if (down > h) {
      out.push({ index: i, direction: "baisse" });
      up = 0;
      down = 0;
    }
  }
  return out;
}

export interface StreakReport {
  target: number;
  longestBelow: number;
  currentBelow: number;
  longestAbove: number;
  /** Série la plus longue attendue sous le modèle pour n tours. */
  expectedLongestBelow: number;
  /** Probabilité, sous le modèle, d'observer une série ≥ longestBelow. */
  pLongestBelow: number;
  /** Probabilité que le PROCHAIN tour atteigne la cible, quelle que soit la série en cours. */
  nextHitProbability: number;
}

/** Séries sous/au-dessus d'une cote. Rappel intégré : une série ne rend pas le tour suivant plus probable. */
export function streaks(values: readonly number[], target: number, rtp: number): StreakReport {
  const p = clamp(target <= 1 ? 1 : rtp / target, 1e-9, 1 - 1e-9);
  const q = 1 - p;
  let lb = 0;
  let la = 0;
  let cb = 0;
  let ca = 0;
  for (const v of values) {
    if (v >= target) {
      ca++;
      cb = 0;
    } else {
      cb++;
      ca = 0;
    }
    lb = Math.max(lb, cb);
    la = Math.max(la, ca);
  }
  const n = values.length;
  const expectedLongestBelow = n > 0 ? Math.log(n * p) / Math.log(1 / q) : 0;
  const pLongestBelow = lb > 0 ? 1 - Math.exp(-n * p * Math.pow(q, lb)) : 1;
  return {
    target,
    longestBelow: lb,
    currentBelow: cb,
    longestAbove: la,
    expectedLongestBelow: Math.max(0, expectedLongestBelow),
    pLongestBelow: clamp(pLongestBelow, 0, 1),
    nextHitProbability: p,
  };
}

// ---------- espérance et Kelly ----------

export interface TargetEdge {
  target: number;
  pModel: number;
  pObserved: number;
  /** Espérance par unité misée (modèle). */
  evModel: number;
  /** Espérance par unité misée (observé, rétréci vers le modèle). */
  evObserved: number;
  /** Fraction de Kelly (0 si espérance ≤ 0). */
  kelly: number;
}

export function edgeByTarget(
  values: readonly number[],
  rtp: number,
  targets: readonly number[] = [1.2, 1.5, 2, 3, 5, 10],
  priorRounds = 40,
): TargetEdge[] {
  const n = values.length;
  return targets.map((t) => {
    const pModel = Math.min(1, rtp / t);
    const hits = values.filter((v) => v >= t).length;
    const pObserved = (hits + priorRounds * pModel) / (n + priorRounds);
    const b = t - 1;
    const evModel = pModel * t - 1;
    const evObserved = pObserved * t - 1;
    const kelly = b > 0 ? Math.max(0, (pObserved * b - (1 - pObserved)) / b) : 0;
    return { target: t, pModel, pObserved, evModel, evObserved, kelly };
  });
}

// ---------- stratégies : backtest et Monte Carlo ----------

export type StrategyKind = "fixed" | "split" | "martingale";

export interface StrategyParams {
  kind: StrategyKind;
  bankroll: number;
  stake: number;
  target: number;
  /** Pour "split" : cote d'assurance et part retirée. */
  safety?: number;
  split?: number;
  /** Pour "martingale" : multiplicateur de mise après perte et nombre max de doublements. */
  factor?: number;
  maxSteps?: number;
  /** Arrêt si la bankroll atteint ce montant (optionnel). */
  takeProfit?: number;
}

export interface StrategyRun {
  final: number;
  ruined: boolean;
  rounds: number;
  maxDrawdown: number;
  wins: number;
  maxLosingStreak: number;
}

function playRound(p: StrategyParams, stake: number, x: number): number {
  if (p.kind === "split") {
    const safety = p.safety ?? 1.5;
    const part = clamp(p.split ?? 0.5, 0, 1);
    const a = stake * part;
    const bPart = stake - a;
    return (x >= safety ? a * safety : 0) + (x >= p.target ? bPart * p.target : 0) - stake;
  }
  return x >= p.target ? stake * (p.target - 1) : -stake;
}

/** Joue une stratégie sur une suite de multiplicateurs (historique réel ou simulé). */
export function runStrategy(p: StrategyParams, outcomes: readonly number[]): StrategyRun {
  let bank = p.bankroll;
  let peak = bank;
  let maxDd = 0;
  let stake = p.stake;
  let step = 0;
  let wins = 0;
  let ls = 0;
  let maxLs = 0;
  let played = 0;
  for (const x of outcomes) {
    if (p.takeProfit && bank >= p.takeProfit) break;
    const s = Math.min(stake, bank);
    if (s <= 0 || bank < p.stake * 0.0001) break;
    const pnl = playRound(p, s, x);
    bank += pnl;
    played++;
    if (pnl > 0) {
      wins++;
      ls = 0;
    } else {
      ls++;
      maxLs = Math.max(maxLs, ls);
    }
    if (p.kind === "martingale") {
      if (pnl > 0) {
        stake = p.stake;
        step = 0;
      } else if (step < (p.maxSteps ?? 6)) {
        stake *= p.factor ?? 2;
        step++;
      } else {
        stake = p.stake;
        step = 0;
      }
    }
    peak = Math.max(peak, bank);
    maxDd = Math.max(maxDd, peak - bank);
  }
  return {
    final: bank,
    ruined: bank < p.stake,
    rounds: played,
    maxDrawdown: maxDd,
    wins,
    maxLosingStreak: maxLs,
  };
}

export interface MonteCarloResult {
  simulations: number;
  roundsPerSim: number;
  source: "model" | "bootstrap";
  ruinProbability: number;
  profitProbability: number;
  meanFinal: number;
  expectedLossPerRound: number;
  percentiles: { p5: number; p25: number; p50: number; p75: number; p95: number };
  medianMaxDrawdown: number;
}

/** Monte Carlo : distribution de la bankroll finale, probabilité de ruine et de gain. */
export function monteCarlo(
  p: StrategyParams,
  opts: {
    rounds: number;
    simulations: number;
    rtp: number;
    history?: readonly number[];
    seed?: number;
  },
): MonteCarloResult {
  const rnd = mulberry32(opts.seed ?? 1234);
  const hist = opts.history && opts.history.length >= 50 ? opts.history : null;
  const draw = hist
    ? () => hist[Math.floor(rnd() * hist.length)]!
    : () => {
        const u = rnd();
        // P(X ≥ x) = rtp / x  ⇒  X = rtp / U (planché à 1)
        return Math.max(1, Math.floor((opts.rtp / Math.max(u, 1e-12)) * 100) / 100);
      };
  const finals: number[] = [];
  const dds: number[] = [];
  let ruined = 0;
  let totalRounds = 0;
  const seq = new Array<number>(opts.rounds);
  for (let s = 0; s < opts.simulations; s++) {
    for (let i = 0; i < opts.rounds; i++) seq[i] = draw();
    const r = runStrategy(p, seq);
    finals.push(r.final);
    dds.push(r.maxDrawdown);
    totalRounds += r.rounds;
    if (r.ruined) ruined++;
  }
  finals.sort((a, b) => a - b);
  dds.sort((a, b) => a - b);
  const meanFinal = mean(finals);
  return {
    simulations: opts.simulations,
    roundsPerSim: opts.rounds,
    source: hist ? "bootstrap" : "model",
    ruinProbability: ruined / opts.simulations,
    profitProbability: finals.filter((f) => f > p.bankroll).length / opts.simulations,
    meanFinal,
    expectedLossPerRound:
      totalRounds > 0 ? ((p.bankroll - meanFinal) * opts.simulations) / totalRounds : 0,
    percentiles: {
      p5: quantile(finals, 0.05),
      p25: quantile(finals, 0.25),
      p50: quantile(finals, 0.5),
      p75: quantile(finals, 0.75),
      p95: quantile(finals, 0.95),
    },
    medianMaxDrawdown: quantile(dds, 0.5),
  };
}

// ---------- synthèse ----------

export interface AdvancedReport {
  n: number;
  ljungBox: LjungBoxResult;
  chiSquare: ChiSquareFit;
  rtp: RtpEstimate;
  changePoints: ChangePoint[];
  streaks: StreakReport;
  edges: TargetEdge[];
  backtest: StrategyRun | null;
  monteCarlo: MonteCarloResult;
  /** Niveau global : "conforme" (rien d'exploitable), "anomalie" (à investiguer), "insuffisant". */
  verdict: "conforme" | "anomalie" | "insuffisant";
  findings: string[];
  processingMs: number;
}

export function analyzeAdvanced(
  values: readonly number[],
  opts: {
    rtp: number;
    strategy: StrategyParams;
    mcRounds?: number;
    mcSims?: number;
    seed?: number;
  },
): AdvancedReport {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const clean = values.filter((v) => Number.isFinite(v) && v >= 1);
  const n = clean.length;
  const lb = ljungBox(clean);
  const chi = chiSquareFit(clean, opts.rtp);
  const rtp = estimateRtp(clean, opts.rtp, 400, opts.seed ?? 7);
  const cps = detectChangePoints(clean);
  const st = streaks(clean, opts.strategy.target, opts.rtp);
  const edges = edgeByTarget(clean, opts.rtp);
  const backtest = n > 0 ? runStrategy(opts.strategy, clean) : null;
  const mc = monteCarlo(opts.strategy, {
    rounds: opts.mcRounds ?? 200,
    simulations: opts.mcSims ?? 2000,
    rtp: opts.rtp,
    history: clean,
    seed: opts.seed ?? 1234,
  });

  const findings: string[] = [];
  let verdict: AdvancedReport["verdict"] = "conforme";
  if (n < 50) {
    verdict = "insuffisant";
    findings.push(
      `Seulement ${n} tours valides : au moins 50 (idéalement 500+) sont nécessaires pour des tests fiables.`,
    );
  } else {
    if (lb.dependent)
      findings.push(
        `Dépendance entre tours détectée (Ljung-Box p = ${lb.pValue.toFixed(4)}) : vérifier la source des données.`,
      );
    if (chi.deviates)
      findings.push(
        `Distribution différente du modèle annoncé (khi-deux p = ${chi.pValue.toFixed(4)}).`,
      );
    if (rtp.inconsistent)
      findings.push(
        `RTP estimé ${(rtp.estimate * 100).toFixed(1)} % [${(rtp.low * 100).toFixed(1)} – ${(rtp.high * 100).toFixed(1)}], incompatible avec ${(opts.rtp * 100).toFixed(1)} % annoncé.`,
      );
    if (cps.length)
      findings.push(
        `${cps.length} rupture(s) de régime détectée(s) (CUSUM) : possible changement de jeu, de serveur ou mélange de sources.`,
      );
    if (findings.length) verdict = "anomalie";
    else
      findings.push(
        "Aucun écart significatif au modèle : les tours se comportent comme des tirages indépendants, aucun motif exploitable.",
      );
  }
  const best = edges.length
    ? edges.reduce((a, b) => (b.evObserved > a.evObserved ? b : a))
    : undefined;
  if (best && best.evObserved <= 0)
    findings.push(
      `Espérance négative à toutes les cotes testées (meilleure : ${best.target}× à ${(best.evObserved * 100).toFixed(1)} % par mise). Kelly recommande 0.`,
    );
  findings.push(
    `Monte Carlo (${mc.simulations} × ${mc.roundsPerSim} tours) : ruine ${(mc.ruinProbability * 100).toFixed(1)} %, fin en gain ${(mc.profitProbability * 100).toFixed(1)} %.`,
  );
  const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
  return {
    n,
    ljungBox: lb,
    chiSquare: chi,
    rtp,
    changePoints: cps,
    streaks: st,
    edges,
    backtest,
    monteCarlo: mc,
    verdict,
    findings,
    processingMs: t1 - t0,
  };
}
