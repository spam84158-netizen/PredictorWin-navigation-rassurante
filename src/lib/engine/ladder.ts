import { mulberry32 } from "./stats";

/** Un palier d'un jeu à étapes (case de Mines, étage de Towers). */
export interface LadderStep {
  step: number;
  /** Probabilité de réussir cette étape, sachant les précédentes réussies. */
  stepProbability: number;
  /** Probabilité d'avoir réussi toutes les étapes jusqu'ici. */
  survival: number;
  /** Multiplicateur sans marge (1 / survie). */
  fairMultiplier: number;
  /** Multiplicateur avec le taux de retour annoncé. */
  payoutMultiplier: number;
  /** Gain net en cas de succès pour 1 unité misée. */
  netOnSuccess: number;
  /** Écart-type (volatilité) par unité misée si l'on vise ce palier. */
  volatility: number;
  /** Risque marginal d'échouer exactement à cette étape. */
  marginalRisk: number;
}

export function buildLadder(stepProbabilities: readonly number[], rtp: number): LadderStep[] {
  let survival = 1;
  return stepProbabilities.map((p, i) => {
    const prevSurvival = survival;
    survival *= p;
    const payoutMultiplier = survival > 0 ? rtp / survival : Infinity;
    const netOnSuccess = payoutMultiplier - 1;
    const ev = rtp - 1;
    const variance = survival * (netOnSuccess - ev) ** 2 + (1 - survival) * (-1 - ev) ** 2;
    return {
      step: i + 1,
      stepProbability: p,
      survival,
      fairMultiplier: survival > 0 ? 1 / survival : Infinity,
      payoutMultiplier,
      netOnSuccess,
      volatility: Math.sqrt(Math.max(0, variance)),
      marginalRisk: prevSurvival * (1 - p),
    };
  });
}

/** Mines : tirage sans remise sur une grille de `cells` cases contenant `mines` mines. */
export function minesLadder(mines: number, rtp: number, cells = 25): LadderStep[] {
  const safe = cells - mines;
  const probs: number[] = [];
  for (let i = 0; i < safe; i++) probs.push((safe - i) / (cells - i));
  return buildLadder(probs, rtp);
}

/** Probabilité exacte par case après ouverture de `openedSafe` cases sûres (distribution uniforme). */
export function minesCellProbability(cells: number, mines: number, openedSafe: number): {
  remainingCells: number;
  remainingSafe: number;
  mineProbability: number;
  safeProbability: number;
} {
  const remainingCells = Math.max(0, cells - openedSafe);
  const remainingSafe = Math.max(0, remainingCells - mines);
  return {
    remainingCells,
    remainingSafe,
    mineProbability: remainingCells > 0 ? Math.min(1, mines / remainingCells) : 0,
    safeProbability: remainingCells > 0 ? remainingSafe / remainingCells : 0,
  };
}

export interface TowerPreset {
  id: string;
  label: string;
  columns: number;
  safe: number;
}

/** Réglages courants ; à ajuster selon la table réellement jouée. */
export const TOWER_PRESETS: readonly TowerPreset[] = [
  { id: "facile", label: "Facile · 3 sûres sur 4", columns: 4, safe: 3 },
  { id: "moyen", label: "Moyen · 2 sûres sur 3", columns: 3, safe: 2 },
  { id: "difficile", label: "Difficile · 1 sûre sur 2", columns: 2, safe: 1 },
  { id: "expert", label: "Expert · 1 sûre sur 3", columns: 3, safe: 1 },
];

export function towersLadder(levels: number, columns: number, safe: number, rtp: number): LadderStep[] {
  return buildLadder(
    Array.from({ length: levels }, () => safe / columns),
    rtp,
  );
}

export interface LadderScenario {
  id: "principal" | "securite";
  name: string;
  step: number;
  survival: number;
  multiplier: number;
  volatility: number;
  /** Espérance par unité misée : toujours rtp - 1, quel que soit le palier. */
  ev: number;
}

export function ladderScenarios(ladder: readonly LadderStep[], target: number, safety: number, rtp: number): LadderScenario[] {
  const pick = (step: number) => ladder[Math.min(ladder.length, Math.max(1, step)) - 1];
  const t = pick(target);
  const s = pick(safety);
  const out: LadderScenario[] = [];
  if (t)
    out.push({ id: "principal", name: "Principal", step: t.step, survival: t.survival, multiplier: t.payoutMultiplier, volatility: t.volatility, ev: rtp - 1 });
  if (s)
    out.push({ id: "securite", name: "Sécurité", step: s.step, survival: s.survival, multiplier: s.payoutMultiplier, volatility: s.volatility, ev: rtp - 1 });
  return out;
}

/** Place les mines d'une partie de SIMULATION locale (jamais une prédiction d'une vraie grille). */
export function drawMines(cells: number, mines: number, seed: number): Set<number> {
  const rnd = mulberry32(seed);
  const idx = Array.from({ length: cells }, (_, i) => i);
  for (let i = cells - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const a = idx[i] ?? 0;
    idx[i] = idx[j] ?? 0;
    idx[j] = a;
  }
  return new Set(idx.slice(0, mines));
}

/** Position sûre de chaque étage d'une tour de SIMULATION locale. */
export function drawTower(levels: number, columns: number, safe: number, seed: number): Set<number>[] {
  return Array.from({ length: levels }, (_, l) => {
    const traps = drawMines(columns, columns - safe, seed + l * 7919);
    const ok = new Set<number>();
    for (let c = 0; c < columns; c++) if (!traps.has(c)) ok.add(c);
    return ok;
  });
}
