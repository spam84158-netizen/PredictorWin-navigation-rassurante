import {
  autocorr,
  clamp,
  ksTest,
  maxDrawdown,
  mean,
  mulberry32,
  quantile,
  runsTest,
  std,
  wilson,
  type Interval,
  type KsResult,
  type RunsTest,
} from "./stats";

/** Un tour observé : multiplicateur final et heure d'observation (ms), si connue. */
export interface Round {
  value: number;
  at: number | null;
}

export interface CrashParams {
  /** Taux de retour annoncé (0-1) : modèle de référence P(X ≥ x) = rtp / x. */
  rtp: number;
  /** Cote visée par le scénario principal. */
  target: number;
  /** Cote d'assurance du scénario de sécurité. */
  safety: number;
  /** Part de la mise retirée à la cote d'assurance (0-1). */
  split: number;
  /** Durée d'un tour utilisée si la cadence n'est pas mesurable (secondes). */
  roundSeconds: number;
  /** Heure du calcul (ms). */
  now: number;
}

/** Poids, en tours équivalents, du modèle de référence dans l'estimation retenue. */
export const PRIOR_ROUNDS = 40;
/** Nombre minimal de tours réels recommandé avant d'interpréter les créneaux. */
export const MIN_RELIABLE_ROUNDS = 20;
const MAX_GAP_MS = 10 * 60 * 1000;

export function theoreticalSurvival(rtp: number, x: number): number {
  return x <= 1 ? 1 : Math.min(1, rtp / x);
}

export interface AutoCotes {
  target: number;
  safety: number;
  /** Probabilité estimée (empirique + modèle) d'atteindre chaque cote. */
  pTarget: number;
  pSafety: number;
  /** Poids de l'historique réel dans l'estimation (0 = modèle seul). */
  dataWeight: number;
  source: "historique" | "modele";
}

const COTE_GRID: number[] = (() => {
  const g: number[] = [];
  for (let x = 1.1; x <= 3.001; x += 0.05) g.push(Math.round(x * 100) / 100);
  for (let x = 3.25; x <= 20.001; x += 0.25) g.push(Math.round(x * 100) / 100);
  return g;
})();

/**
 * Choisit automatiquement la cote de sécurité et la cote cible à partir de
 * l'historique, sans saisie utilisateur. La survie empirique est lissée vers
 * le modèle RTP (prior de 60 tours) pour éviter de suivre le bruit d'un petit
 * échantillon. Sécurité = plus haute cote encore atteinte ≥ 70 % du temps,
 * cible = plus haute cote atteinte ≥ 40 % du temps.
 */
export function autoCotes(
  values: readonly number[],
  rtp: number,
  opts: { safetyLevel?: number; targetLevel?: number; prior?: number } = {},
): AutoCotes {
  const safetyLevel = opts.safetyLevel ?? 0.7;
  const targetLevel = opts.targetLevel ?? 0.4;
  const prior = opts.prior ?? 60;
  const clean = values.filter((v) => Number.isFinite(v) && v >= 1);
  const n = clean.length;
  const sorted = [...clean].sort((a, b) => a - b);
  const survival = (x: number) => {
    const theo = theoreticalSurvival(rtp, x);
    if (n === 0) return theo;
    let lo = 0;
    let hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((sorted[mid] ?? 0) < x) lo = mid + 1;
      else hi = mid;
    }
    const hits = n - lo;
    return (hits + prior * theo) / (n + prior);
  };
  const pick = (level: number, min: number) => {
    let best = min;
    for (const x of COTE_GRID) {
      if (x < min) continue;
      if (survival(x) >= level) best = x;
      else break;
    }
    return best;
  };
  const safety = pick(safetyLevel, 1.1);
  let target = pick(targetLevel, safety + 0.05);
  if (target <= safety) target = Math.round((safety + 0.1) * 100) / 100;
  return {
    target,
    safety,
    pTarget: survival(target),
    pSafety: survival(safety),
    dataWeight: n / (n + prior),
    source: n > 0 ? "historique" : "modele",
  };
}

export interface ThresholdStat {
  x: number;
  count: number;
  observed: Interval;
  theoretical: number;
  /** Estimation retenue : observations pondérées par le modèle de référence. */
  estimate: number;
}

export interface Outcome {
  label: string;
  probability: number;
  net: number;
}

export interface Scenario {
  id: "principal" | "securite" | "prudent";
  name: string;
  description: string;
  outcomes: Outcome[];
  /** Probabilité de ne pas perdre la mise. */
  pNoLoss: number;
  /** Espérance par unité misée, selon l'estimation retenue. */
  ev: number;
  /** Espérance selon le seul modèle de référence. */
  evTheoretical: number;
  volatility: number;
  replay: { net: number; drawdown: number; wins: number; series: number[] } | null;
}

export interface ClockParts {
  hour: string;
  minute: string;
  second: string;
  formatted: string;
}

export interface TimeWindow {
  /** Probabilité estimée par tour d'atteindre la cote. */
  p: number;
  cadenceSeconds: number;
  cadenceMeasured: boolean;
  cadenceCv: number;
  intervals: number;
  expectedRounds: number;
  rounds25: number;
  rounds50: number;
  rounds80: number;
  startAt: number;
  midAt: number;
  endAt: number;
  startClock: ClockParts;
  midClock: ClockParts;
  endClock: ClockParts;
}

export interface ConfidencePart {
  label: string;
  score: number;
  max: number;
  detail: string;
}

export interface ModelEvaluation {
  usable: boolean;
  evaluated: number;
  brierModel: number;
  brierBaseline: number;
  skill: number;
  logLossModel: number;
  logLossBaseline: number;
  hitRatePredicted: number;
  hitRateObserved: number;
  calibrationError: number;
  verdict: string;
}

export interface DataQualityReport {
  totalInput: number;
  validRounds: number;
  rejectedRounds: number;
  timestampedRounds: number;
  status: "empty" | "insufficient" | "partial" | "ready";
  warnings: string[];
}

export interface DistributionBucket {
  label: string;
  min: number;
  max: number;
  count: number;
  observedShare: number;
  theoreticalShare: number;
}

export interface CrashReport {
  n: number;
  computedAt: number;
  lastDataAt: number | null;
  firstDataAt: number | null;
  timestamped: number;
  dataQuality: DataQualityReport;
  descriptive: {
    mean: number;
    median: number;
    q1: number;
    q3: number;
    min: number;
    max: number;
    std: number;
  } | null;
  distribution: DistributionBucket[];
  thresholds: ThresholdStat[];
  target: ThresholdStat;
  safety: ThresholdStat;
  ks: KsResult;
  runs: RunsTest;
  autocorrelation: { lag: number; value: number }[];
  autocorrBand: number;
  streak: { current: number; longest: number; currentProbability: number };
  recent: { n: number; target: number; safety: number; median: number; trend: "hausse" | "baisse" | "stable" } | null;
  extremes: { index: number; value: number }[];
  window: TimeWindow;
  safetyWindow: TimeWindow;
  scenarios: Scenario[];
  evaluation: ModelEvaluation;
  confidence: { score: number; level: "aucune" | "faible" | "modérée" | "élevée"; parts: ConfidencePart[] };
  survivalCurve: { x: number; observed: number | null; theoretical: number }[];
  rollingTarget: number[];
  processingMs: number;
}

function splitClock(ms: number): ClockParts {
  if (!Number.isFinite(ms)) return { hour: "--", minute: "--", second: "--", formatted: "--:--:--" };
  const d = new Date(ms);
  const hour = String(d.getHours()).padStart(2, "0");
  const minute = String(d.getMinutes()).padStart(2, "0");
  const second = String(d.getSeconds()).padStart(2, "0");
  return { hour, minute, second, formatted: `${hour}:${minute}:${second}` };
}

function estimate(count: number, n: number, theoretical: number): number {
  return (count + PRIOR_ROUNDS * theoretical) / (n + PRIOR_ROUNDS);
}

function thresholdStat(values: readonly number[], x: number, rtp: number): ThresholdStat {
  const count = values.filter((v) => v >= x).length;
  const theoretical = theoreticalSurvival(rtp, x);
  return {
    x,
    count,
    observed: wilson(count, values.length),
    theoretical,
    estimate: estimate(count, values.length, theoretical),
  };
}

/** Nombre de tours pour qu'au moins un tour atteigne la cote avec la probabilité q. */
export function roundsForProbability(p: number, q: number): number {
  if (p <= 0) return Infinity;
  if (p >= 1) return 1;
  return Math.max(1, Math.ceil(Math.log(1 - q) / Math.log(1 - p)));
}

function cadence(rounds: readonly Round[], fallback: number) {
  const gaps: number[] = [];
  for (let i = 1; i < rounds.length; i++) {
    const a = rounds[i - 1]?.at;
    const b = rounds[i]?.at;
    if (a != null && b != null && b > a && b - a < MAX_GAP_MS) gaps.push((b - a) / 1000);
  }
  if (gaps.length < 5) return { seconds: fallback, measured: false, cv: 0, intervals: gaps.length };
  const sorted = [...gaps].sort((x, y) => x - y);
  const med = quantile(sorted, 0.5);
  return { seconds: med, measured: true, cv: med > 0 ? std(gaps) / mean(gaps) : 0, intervals: gaps.length };
}

function timeWindow(
  p: number,
  cad: { seconds: number; measured: boolean; cv: number; intervals: number },
  now: number,
): TimeWindow {
  const r25 = roundsForProbability(p, 0.25);
  const r50 = roundsForProbability(p, 0.5);
  const r80 = roundsForProbability(p, 0.8);
  const ms = cad.seconds * 1000;
  const startAt = now + r25 * ms;
  const midAt = now + r50 * ms;
  const endAt = now + r80 * ms;
  return {
    p,
    cadenceSeconds: cad.seconds,
    cadenceMeasured: cad.measured,
    cadenceCv: cad.cv,
    intervals: cad.intervals,
    expectedRounds: p > 0 ? 1 / p : Infinity,
    rounds25: r25,
    rounds50: r50,
    rounds80: r80,
    startAt,
    midAt,
    endAt,
    startClock: splitClock(startAt),
    midClock: splitClock(midAt),
    endClock: splitClock(endAt),
  };
}

function buildDistribution(values: readonly number[], rtp: number): DistributionBucket[] {
  const edges = [1, 1.5, 2, 3, 5, 10, 50, Infinity];
  const labels = ["1,00–1,49×", "1,50–1,99×", "2,00–2,99×", "3,00–4,99×", "5,00–9,99×", "10,00–49,99×", "50,00×+"];
  const n = values.length;
  return labels.map((label, i) => {
    const min = edges[i]!;
    const max = edges[i + 1]!;
    const count = values.filter((v) => v >= min && v < max).length;
    const pMin = theoreticalSurvival(rtp, min);
    const pMax = Number.isFinite(max) ? theoreticalSurvival(rtp, max) : 0;
    return {
      label,
      min,
      max,
      count,
      observedShare: n > 0 ? count / n : 0,
      theoreticalShare: Math.max(0, pMin - pMax),
    };
  });
}

function scenarioFrom(
  id: Scenario["id"],
  name: string,
  description: string,
  outcomes: Outcome[],
  theoOutcomes: Outcome[],
  values: readonly number[],
  payoff: (v: number) => number,
): Scenario {
  const ev = outcomes.reduce((s, o) => s + o.probability * o.net, 0);
  const evTheoretical = theoOutcomes.reduce((s, o) => s + o.probability * o.net, 0);
  const vol = Math.sqrt(outcomes.reduce((s, o) => s + o.probability * (o.net - ev) ** 2, 0));
  let replay: Scenario["replay"] = null;
  if (values.length > 0) {
    const series: number[] = [];
    let total = 0;
    let wins = 0;
    for (const v of values) {
      const net = payoff(v);
      if (net > 0) wins++;
      total += net;
      series.push(total);
    }
    replay = { net: total, drawdown: maxDrawdown(series), wins, series };
  }
  return {
    id,
    name,
    description,
    outcomes,
    pNoLoss: outcomes.filter((o) => o.net >= -1e-9).reduce((s, o) => s + o.probability, 0),
    ev,
    evTheoretical,
    volatility: vol,
    replay,
  };
}

function buildScenarios(values: readonly number[], p: CrashParams, pT: number, pS: number): Scenario[] {
  const { target: T, safety: S, split: f, rtp } = p;
  const tT = theoreticalSurvival(rtp, T);
  const tS = theoreticalSurvival(rtp, S);
  const partialNet = f * S - 1;
  const fullNet = f * S + (1 - f) * T - 1;
  const fmt = (x: number) => x.toFixed(2).replace(".", ",");
  return [
    scenarioFrom(
      "principal",
      `Principal · cote ${fmt(T)}`,
      `Sortie complète à ${fmt(T)}×.`,
      [
        { label: `Atteint ${fmt(T)}×`, probability: pT, net: T - 1 },
        { label: `S'arrête avant ${fmt(T)}×`, probability: 1 - pT, net: -1 },
      ],
      [
        { label: "", probability: tT, net: T - 1 },
        { label: "", probability: 1 - tT, net: -1 },
      ],
      values,
      (v) => (v >= T ? T - 1 : -1),
    ),
    scenarioFrom(
      "securite",
      `Sécurité · assurance ${fmt(S)}`,
      `${Math.round(f * 100)} % sort à ${fmt(S)}×, le reste à ${fmt(T)}×.`,
      [
        { label: `Atteint ${fmt(T)}×`, probability: pT, net: fullNet },
        { label: `Entre ${fmt(S)}× et ${fmt(T)}×`, probability: Math.max(0, pS - pT), net: partialNet },
        { label: `S'arrête avant ${fmt(S)}×`, probability: 1 - pS, net: -1 },
      ],
      [
        { label: "", probability: tT, net: fullNet },
        { label: "", probability: Math.max(0, tS - tT), net: partialNet },
        { label: "", probability: 1 - tS, net: -1 },
      ],
      values,
      (v) => (v >= T ? fullNet : v >= S ? partialNet : -1),
    ),
    scenarioFrom(
      "prudent",
      `Alternatif · tout à ${fmt(S)}`,
      `Sortie complète dès ${fmt(S)}×.`,
      [
        { label: `Atteint ${fmt(S)}×`, probability: pS, net: S - 1 },
        { label: `S'arrête avant ${fmt(S)}×`, probability: 1 - pS, net: -1 },
      ],
      [
        { label: "", probability: tS, net: S - 1 },
        { label: "", probability: 1 - tS, net: -1 },
      ],
      values,
      (v) => (v >= S ? S - 1 : -1),
    ),
  ];
}

function logLoss(p: number, y: number): number {
  const c = clamp(p, 1e-6, 1 - 1e-6);
  return -(y * Math.log(c) + (1 - y) * Math.log(1 - c));
}

/** Évaluation chronologique walk-forward : chaque prédiction n'utilise que les tours antérieurs. */
function evaluate(values: readonly number[], target: number, rtp: number): ModelEvaluation {
  const start = 30;
  const theo = theoreticalSurvival(rtp, target);
  if (values.length < start + 30) {
    return {
      usable: false,
      evaluated: 0,
      brierModel: 0,
      brierBaseline: 0,
      skill: 0,
      logLossModel: 0,
      logLossBaseline: 0,
      hitRatePredicted: 0,
      hitRateObserved: 0,
      calibrationError: 0,
      verdict: `Il faut au moins ${start + 30} tours pour évaluer le modèle hors échantillon.`,
    };
  }
  let hits = 0;
  for (let i = 0; i < start; i++) if ((values[i] ?? 0) >= target) hits++;
  let sm = 0;
  let sb = 0;
  let llm = 0;
  let llb = 0;
  let sumPred = 0;
  let sumObs = 0;
  let count = 0;
  for (let i = start; i < values.length; i++) {
    const y = (values[i] ?? 0) >= target ? 1 : 0;
    const pred = estimate(hits, i, theo);
    sm += (pred - y) ** 2;
    sb += (theo - y) ** 2;
    llm += logLoss(pred, y);
    llb += logLoss(theo, y);
    sumPred += pred;
    sumObs += y;
    count++;
    hits += y;
  }
  const brierModel = sm / count;
  const brierBaseline = sb / count;
  const skill = brierBaseline > 0 ? 1 - brierModel / brierBaseline : 0;
  const hitRatePredicted = sumPred / count;
  const hitRateObserved = sumObs / count;
  return {
    usable: true,
    evaluated: count,
    brierModel,
    brierBaseline,
    skill,
    logLossModel: llm / count,
    logLossBaseline: llb / count,
    hitRatePredicted,
    hitRateObserved,
    calibrationError: Math.abs(hitRatePredicted - hitRateObserved),
    verdict:
      skill > 0.02
        ? "Léger écart mesuré par rapport au modèle de référence. À confirmer sur davantage de tours."
        : "Aucun avantage prédictif démontré par rapport au modèle de référence.",
  };
}

export function analyzeCrash(input: readonly Round[], params: CrashParams): CrashReport {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
  const rounds = input.filter((r) => Number.isFinite(r.value) && r.value >= 1);
  const rejectedRounds = input.length - rounds.length;
  const values = rounds.map((r) => r.value);
  const n = values.length;
  const sorted = [...values].sort((a, b) => a - b);
  const { rtp, target, safety, now } = params;

  const grid = [...new Set([1.5, 2, 3, 5, 10, target, safety])].sort((a, b) => a - b);
  const thresholds = grid.map((x) => thresholdStat(values, x, rtp));
  const targetStat = thresholdStat(values, target, rtp);
  const safetyStat = thresholdStat(values, safety, rtp);

  const med = quantile(sorted, 0.5);
  const logs = values.map((v) => Math.log(v));
  const ks = ksTest(sorted, (x) => (x < 1 ? 0 : 1 - Math.min(1, rtp / x)));
  const runs = runsTest(values.map((v) => v >= med));

  let current = 0;
  let longest = 0;
  let run = 0;
  for (const v of values) {
    run = v >= target ? 0 : run + 1;
    longest = Math.max(longest, run);
  }
  current = run;

  const tail = values.slice(-20);
  const tailSorted = [...tail].sort((a, b) => a - b);
  const recentTargetRate = tail.length ? tail.filter((v) => v >= target).length / tail.length : 0;
  const diffTrend = recentTargetRate - targetStat.theoretical;
  const recent =
    n >= 30
      ? {
          n: tail.length,
          target: recentTargetRate,
          safety: tail.filter((v) => v >= safety).length / tail.length,
          median: quantile(tailSorted, 0.5),
          trend: (diffTrend > 0.08 ? "hausse" : diffTrend < -0.08 ? "baisse" : "stable") as "hausse" | "baisse" | "stable",
        }
      : null;

  const logSorted = [...logs].sort((a, b) => a - b);
  const logMed = quantile(logSorted, 0.5);
  const mad = quantile(
    logs.map((l) => Math.abs(l - logMed)).sort((a, b) => a - b),
    0.5,
  );
  const extremes: { index: number; value: number }[] = [];
  if (n >= 20 && mad > 0)
    logs.forEach((l, index) => {
      if ((0.6745 * (l - logMed)) / mad > 3.5) extremes.push({ index, value: values[index] ?? 0 });
    });

  const cad = cadence(rounds, params.roundSeconds);
  const window = timeWindow(targetStat.estimate, cad, now);
  const safetyWindow = timeWindow(safetyStat.estimate, cad, now);
  const evaluation = evaluate(values, target, rtp);

  const width = targetStat.observed.high - targetStat.observed.low;
  const parts: ConfidencePart[] = [
    {
      label: "Taille de l'échantillon",
      score: Math.round(40 * clamp(n / 200, 0, 1)),
      max: 40,
      detail: `${n} tour${n > 1 ? "s" : ""} sur 200 conseillés`,
    },
    {
      label: "Précision de la fréquence",
      score: n === 0 ? 0 : Math.round(25 * clamp(1 - width / 0.4, 0, 1)),
      max: 25,
      detail: n === 0 ? "Aucune donnée" : `Intervalle à 95 % large de ${(width * 100).toFixed(1)} points`,
    },
    {
      label: "Cadence mesurée",
      score: cad.measured ? Math.round(15 * clamp(1 - cad.cv, 0, 1)) : 0,
      max: 15,
      detail: cad.measured ? `${cad.intervals} intervalles horodatés` : "Durée de tour saisie, non mesurée",
    },
    {
      label: "Cohérence avec le modèle",
      score: ks.usable && ks.compatible ? 10 : 0,
      max: 10,
      detail: !ks.usable ? "20 tours minimum" : ks.compatible ? "Distribution compatible" : "Écart à la distribution de référence",
    },
    {
      label: "Ordre des tours",
      score: runs.usable && runs.pValue > 0.05 ? 10 : 0,
      max: 10,
      detail: !runs.usable ? "Données insuffisantes" : runs.pValue > 0.05 ? "Aucune structure détectée" : "Structure inhabituelle détectée",
    },
  ];
  const score = parts.reduce((s, p) => s + p.score, 0);

  const curveX = [1.2, 1.5, 2, 2.5, 3, 4, 5, 7, 10, 15, 20];
  const rollingTarget: number[] = [];
  const w = 20;
  if (n >= w) {
    let c = 0;
    for (let i = 0; i < n; i++) {
      if ((values[i] ?? 0) >= target) c++;
      if (i >= w && (values[i - w] ?? 0) >= target) c--;
      if (i >= w - 1) rollingTarget.push(c / w);
    }
  }

  const stamps = rounds.map((r) => r.at).filter((t): t is number => t != null);
  const warnings: string[] = [];
  if (n === 0) warnings.push("Aucun tour réel saisi : l'analyse repose uniquement sur le modèle théorique.");
  else if (n < MIN_RELIABLE_ROUNDS) warnings.push(`Échantillon court (${n}/${MIN_RELIABLE_ROUNDS} tours minimum recommandés).`);
  if (rejectedRounds > 0) warnings.push(`${rejectedRounds} valeur(s) invalide(s) (< 1,00× ou non numérique) exclue(s).`);
  if (!cad.measured) warnings.push(`Cadence non mesurée (${cad.intervals}/5 intervalles horodatés) : durée par défaut de ${params.roundSeconds}s utilisée.`);
  if (n >= 20 && !ks.compatible) warnings.push("La distribution observée s'écarte significativement du modèle RTP théorique (test KS p < 0,05).");

  const dataQuality: DataQualityReport = {
    totalInput: input.length,
    validRounds: n,
    rejectedRounds,
    timestampedRounds: stamps.length,
    status: n === 0 ? "empty" : n < MIN_RELIABLE_ROUNDS ? "insufficient" : cad.measured && n >= 60 ? "ready" : "partial",
    warnings,
  };

  const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();

  return {
    n,
    computedAt: now,
    lastDataAt: stamps.length ? Math.max(...stamps) : null,
    firstDataAt: stamps.length ? Math.min(...stamps) : null,
    timestamped: stamps.length,
    dataQuality,
    descriptive:
      n > 0
        ? {
            mean: mean(values),
            median: med,
            q1: quantile(sorted, 0.25),
            q3: quantile(sorted, 0.75),
            min: sorted[0] ?? 0,
            max: sorted[n - 1] ?? 0,
            std: std(values),
          }
        : null,
    distribution: buildDistribution(values, rtp),
    thresholds,
    target: targetStat,
    safety: safetyStat,
    ks,
    runs,
    autocorrelation: [1, 2, 3, 4, 5].map((lag) => ({ lag, value: autocorr(logs, lag) })),
    autocorrBand: n > 0 ? 1.96 / Math.sqrt(n) : 0,
    streak: { current, longest, currentProbability: Math.pow(1 - targetStat.estimate, current) },
    recent,
    extremes: extremes.slice(-5),
    window,
    safetyWindow,
    scenarios: buildScenarios(values, params, targetStat.estimate, safetyStat.estimate),
    evaluation,
    confidence: {
      score,
      level: n === 0 ? "aucune" : score < 35 ? "faible" : score < 65 ? "modérée" : "élevée",
      parts,
    },
    survivalCurve: curveX.map((x) => ({
      x,
      observed: n > 0 ? values.filter((v) => v >= x).length / n : null,
      theoretical: theoreticalSurvival(rtp, x),
    })),
    rollingTarget,
    processingMs: Math.max(0, t1 - t0),
  };
}

/**
 * Échantillon de SIMULATION tiré du modèle de référence. Ce ne sont pas des tours réels :
 * l'interface doit toujours l'indiquer.
 */
export function simulateCrash(count: number, rtp: number, seed: number, now: number, roundSeconds: number): Round[] {
  const rnd = mulberry32(seed);
  const out: Round[] = [];
  let t = now - 4000;
  const values: number[] = [];
  for (let i = 0; i < count; i++) {
    const u = Math.max(rnd(), 1e-6);
    values.push(Math.min(5000, Math.max(1, Math.floor((rtp / u) * 100) / 100)));
  }
  for (let i = count - 1; i >= 0; i--) {
    out.unshift({ value: values[i] ?? 1, at: Math.round(t) });
    t -= roundSeconds * 1000 * (0.75 + rnd() * 0.5);
  }
  return out;
}
