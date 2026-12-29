import type { ClockParts, TimeWindow } from "./crash";
import type { GameDef } from "./games";

export type TemporalStatus = "in-window" | "outside-window" | "unavailable";

export const ANALYSIS_PROCESSING_MS = 5_000;

/** Keep the visible analysis processing period at five seconds from user launch. */
export async function waitForAnalysisDuration(startedAt: number): Promise<void> {
  const remaining = ANALYSIS_PROCESSING_MS - (Date.now() - startedAt);
  if (remaining > 0) await new Promise<void>((resolve) => window.setTimeout(resolve, remaining));
}

export const WINDOW_MIN_SECONDS = 180; // 3 minutes
export const WINDOW_MAX_SECONDS = 360; // 6 minutes

export function splitClockMs(ms: number): ClockParts {
  const d = new Date(ms);
  const hour = String(d.getHours()).padStart(2, "0");
  const minute = String(d.getMinutes()).padStart(2, "0");
  const second = String(d.getSeconds()).padStart(2, "0");
  return { hour, minute, second, formatted: `${hour}:${minute}:${second}` };
}

export interface WindowExposure {
  /** Nombre estimé de tours entre +3 min et +6 min après le lancement. */
  roundsIn3to6Min: number;
  /** Nombre estimé de tours avant d'entrer dans la fenêtre (+3 min). */
  roundsUntilStart: number;
  /** Probabilité cumulée d'observer au moins une réussite sur les tours de la fenêtre 3–6 min. */
  probabilityIn3to6Min: number | null;
  /** Heure exacte de début de fenêtre (+3 min depuis lancement). */
  windowStartClock: ClockParts;
  /** Heure exacte de fin de fenêtre (+6 min depuis lancement). */
  windowEndClock: ClockParts;
}

export interface TemporalAssessment {
  status: TemporalStatus;
  /** Badge court affiché dans l'interface. */
  label: string;
  /** Explication concise et honnête du statut temporel. */
  reason: string;
  /** Heure exacte de lancement de l'analyse. */
  launchedAt: number;
  launchedClock: ClockParts;
  /** Heure proposée (q50 / moment médian) lorsqu'elle est calculable. */
  proposedAt: number | null;
  proposedClock: ClockParts | null;
  /** Début du créneau calculé (q25). */
  slotStartClock: ClockParts | null;
  /** Fin du créneau calculé (q80). */
  slotEndClock: ClockParts | null;
  /** Libellé du créneau affiché dans le champ CRÉNEAU. */
  slotLabel: string;
  /** Cadence réellement utilisée (secondes/tour). */
  cadenceSeconds: number;
  cadenceMeasured: boolean;
  /** Distance en secondes entre le lancement et le moment proposé (si calculable). */
  offsetSeconds: number | null;
  /** Exposition calculée sur la plage 3–6 minutes à partir de la cadence. */
  exposure: WindowExposure | null;
  /** Vrai si le créneau q25–q80 ou le moment médian chevauche 3–6 minutes. */
  overlaps3to6Min: boolean;
}

export function computeWindowExposure(
  launchedAt: number,
  cadenceSeconds: number,
  eventProbabilityPerRound: number | null,
): WindowExposure | null {
  if (!Number.isFinite(cadenceSeconds) || cadenceSeconds <= 0) return null;
  const roundsUntilStart = Math.max(0, Math.floor(WINDOW_MIN_SECONDS / cadenceSeconds));
  const roundsIn3to6Min = Math.max(
    1,
    Math.round((WINDOW_MAX_SECONDS - WINDOW_MIN_SECONDS) / cadenceSeconds),
  );
  const probabilityIn3to6Min =
    eventProbabilityPerRound != null &&
    Number.isFinite(eventProbabilityPerRound) &&
    eventProbabilityPerRound >= 0 &&
    eventProbabilityPerRound <= 1
      ? 1 - Math.pow(1 - eventProbabilityPerRound, roundsIn3to6Min)
      : null;

  return {
    roundsIn3to6Min,
    roundsUntilStart,
    probabilityIn3to6Min,
    windowStartClock: splitClockMs(launchedAt + WINDOW_MIN_SECONDS * 1000),
    windowEndClock: splitClockMs(launchedAt + WINDOW_MAX_SECONDS * 1000),
  };
}

/**
 * Évalue le créneau temporel pour un jeu de crash à partir de la vraie fenêtre
 * statistique (`TimeWindow`) produite par `analyzeCrash`.
 */
export function assessCrashTemporal(
  game: GameDef,
  launchedAt: number,
  win: TimeWindow,
  realRoundsCount: number,
  simulation: boolean,
): TemporalAssessment {
  const launchedClock = splitClockMs(launchedAt);
  if (simulation) {
    return {
      status: "unavailable",
      label: "Simulation · horaire non prédictible",
      reason: `Le scénario de ${game.name} est simulé à partir d'un modèle statistique. Il ne fournit aucune heure réelle de prochain événement.`,
      launchedAt,
      launchedClock,
      proposedAt: null,
      proposedClock: null,
      slotStartClock: null,
      slotEndClock: null,
      slotLabel: "Aucune heure cible issue de données réelles",
      cadenceSeconds: win.cadenceSeconds,
      cadenceMeasured: false,
      offsetSeconds: null,
      exposure: null,
      overlaps3to6Min: false,
    };
  }
  if (realRoundsCount < 20) {
    return {
      status: "unavailable",
      label: "Échantillon insuffisant",
      reason: `Seulement ${realRoundsCount} tour(s) réel(s) horodaté(s) disponible(s). Il en faut au moins 20 avant d'interpréter une fenêtre statistique. Aucun horaire n’est inventé.`,
      launchedAt,
      launchedClock,
      proposedAt: null,
      proposedClock: null,
      slotStartClock: null,
      slotEndClock: null,
      slotLabel: "Non calculable · 20 tours réels minimum",
      cadenceSeconds: win.cadenceSeconds,
      cadenceMeasured: win.cadenceMeasured,
      offsetSeconds: null,
      exposure: null,
      overlaps3to6Min: false,
    };
  }

  const startOffset = (win.startAt - launchedAt) / 1000;
  const midOffset = (win.midAt - launchedAt) / 1000;
  const endOffset = (win.endAt - launchedAt) / 1000;

  const overlaps =
    Number.isFinite(startOffset) &&
    Number.isFinite(endOffset) &&
    endOffset >= WINDOW_MIN_SECONDS &&
    startOffset <= WINDOW_MAX_SECONDS;

  const midInWindow =
    Number.isFinite(midOffset) &&
    midOffset >= WINDOW_MIN_SECONDS &&
    midOffset <= WINDOW_MAX_SECONDS;

  const exposure = computeWindowExposure(launchedAt, win.cadenceSeconds, win.p);

  if (realRoundsCount === 0 && !simulation) {
    return {
      status: "unavailable",
      label: "Historique requis",
      reason: `Aucun tour réel horodaté pour ${game.name} : le créneau est calculé uniquement à titre indicatif sur le modèle RTP et une cadence de secours (${Math.round(win.cadenceSeconds)} s/tour).`,
      launchedAt,
      launchedClock,
      proposedAt: null,
      proposedClock: null,
      slotStartClock: null,
      slotEndClock: null,
      slotLabel: "Non calculable sans historique",
      cadenceSeconds: win.cadenceSeconds,
      cadenceMeasured: false,
      offsetSeconds: null,
      exposure,
      overlaps3to6Min: false,
    };
  }

  const slotLabel = `${win.startClock.formatted} → ${win.endClock.formatted}`;
  const cadenceNote = win.cadenceMeasured
    ? `cadence mesurée (${win.cadenceSeconds.toFixed(1).replace(".", ",")} s/tour)`
    : `cadence de secours (${Math.round(win.cadenceSeconds)} s/tour, ajoutez 6+ tours horodatés)`;

  if (midInWindow || overlaps) {
    return {
      status: "in-window",
      label: midInWindow ? "Dans 3–6 min" : "Chevauche 3–6 min",
      reason: `Selon la probabilité estimée (${(win.p * 100).toFixed(1).replace(".", ",")} %/tour) et la ${cadenceNote}, la fenêtre statistique croise le créneau 3–6 min. Ce n’est pas une heure garantie de crash.`,
      launchedAt,
      launchedClock,
      proposedAt: Number.isFinite(win.midAt) ? win.midAt : null,
      proposedClock: Number.isFinite(win.midAt) ? win.midClock : null,
      slotStartClock: win.startClock,
      slotEndClock: win.endClock,
      slotLabel,
      cadenceSeconds: win.cadenceSeconds,
      cadenceMeasured: win.cadenceMeasured,
      offsetSeconds: Number.isFinite(midOffset) ? Math.round(midOffset) : null,
      exposure,
      overlaps3to6Min: true,
    };
  }

  const direction = midOffset < WINDOW_MIN_SECONDS ? "avant 3 minutes" : "au-delà de 6 minutes";
  return {
    status: "outside-window",
    label: "Hors 3–6 min",
    reason: `Le calcul réel place le médian ${direction} (${Math.max(1, Math.round(midOffset / 60))} min env.) avec ${cadenceNote}. Aucun horaire artificiel n’a été forcé dans 3–6 min.`,
    launchedAt,
    launchedClock,
    proposedAt: Number.isFinite(win.midAt) ? win.midAt : null,
    proposedClock: Number.isFinite(win.midAt) ? win.midClock : null,
    slotStartClock: win.startClock,
    slotEndClock: win.endClock,
    slotLabel,
    cadenceSeconds: win.cadenceSeconds,
    cadenceMeasured: win.cadenceMeasured,
    offsetSeconds: Number.isFinite(midOffset) ? Math.round(midOffset) : null,
    exposure,
    overlaps3to6Min: false,
  };
}

/**
 * Évalue honnêtement la règle temporelle pour un jeu sans horaire de tour prédictible
 * (Mines, Towers, Instant Double, Gates of Olympus).
 */
export function assessNonCrashTemporal(params: {
  game: GameDef;
  launchedAt: number;
  cadenceSeconds: number;
  cadenceMeasured: boolean;
  /** Probabilité de réussite par partie / tentative, si connue. */
  eventProbabilityPerRound: number | null;
  roundsCount?: number;
  reason?: string;
}): TemporalAssessment {
  const {
    game,
    launchedAt,
    cadenceSeconds,
    cadenceMeasured,
    eventProbabilityPerRound,
    roundsCount = 0,
  } = params;
  const launchedClock = splitClockMs(launchedAt);
  const exposure = computeWindowExposure(launchedAt, cadenceSeconds, eventProbabilityPerRound);

  const defaultReason =
    game.family === "mines"
      ? "Chaque grille Mines est tirée aléatoirement sans dépendance au temps : aucune heure, minute ou seconde ne favorise une case sûre."
      : game.family === "towers"
        ? "Chaque étage Towers est indépendant et tiré au hasard : le temps écoulé ne modifie pas la colonne sûre."
        : game.id === "instant-double"
          ? "Chaque tirage Instant Double est instantané et indépendant : aucune fenêtre horaire ne permet d’annoncer le résultat suivant."
          : "Les rotations Gates of Olympus suivent un RNG indépendant : aucune heure ni seconde n’augmente la probabilité d’un bonus.";

  const extra =
    roundsCount > 0 && cadenceMeasured
      ? ` Cadence mesurée sur votre historique : ${cadenceSeconds.toFixed(1).replace(".", ",")} s/tour.`
      : "";

  return {
    status: "unavailable",
    label: "Non prédictible dans le temps",
    reason: (params.reason ?? defaultReason) + extra,
    launchedAt,
    launchedClock,
    proposedAt: null,
    proposedClock: null,
    slotStartClock: null,
    slotEndClock: null,
    slotLabel: "Non applicable (tirage indépendant)",
    cadenceSeconds,
    cadenceMeasured,
    offsetSeconds: null,
    exposure,
    overlaps3to6Min: false,
  };
}

/**
 * Calcule la cadence médiane à partir des tours horodatés (pour les jeux de journal).
 */
export function measureRoundsCadence(
  timestamps: readonly (number | null | undefined)[],
  fallbackSeconds: number,
): { seconds: number; measured: boolean; intervals: number } {
  const valid = timestamps
    .filter((t): t is number => typeof t === "number" && Number.isFinite(t))
    .sort((a, b) => a - b);
  const gaps: number[] = [];
  for (let i = 1; i < valid.length; i++) {
    const gap = (valid[i]! - valid[i - 1]!) / 1000;
    if (gap > 0 && gap < 600) gaps.push(gap);
  }
  if (gaps.length < 5) {
    return { seconds: fallbackSeconds, measured: false, intervals: gaps.length };
  }
  const sorted = [...gaps].sort((a, b) => a - b);
  const mid = sorted[Math.floor(sorted.length / 2)] ?? fallbackSeconds;
  return { seconds: mid, measured: true, intervals: gaps.length };
}
