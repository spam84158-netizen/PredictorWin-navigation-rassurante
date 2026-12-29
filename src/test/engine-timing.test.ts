import { describe, expect, it } from "vitest";
import { analyzeCrash, simulateCrash } from "../lib/engine/crash";
import { getGame } from "../lib/engine/games";
import {
  assessCrashTemporal,
  assessNonCrashTemporal,
  computeWindowExposure,
  measureRoundsCadence,
  splitClockMs,
} from "../lib/engine/timing";

describe("timing engine (règle temporelle 3–6 minutes)", () => {
  const launchedAt = Date.UTC(2026, 11, 29, 10, 0, 0);

  it("sépare correctement heure, minute et seconde", () => {
    const parts = splitClockMs(launchedAt);
    expect(parts.hour.length).toBe(2);
    expect(parts.minute.length).toBe(2);
    expect(parts.second.length).toBe(2);
    expect(parts.formatted).toBe(`${parts.hour}:${parts.minute}:${parts.second}`);
  });

  it("calcule le nombre de tours et l'exposition dans la fenêtre 3–6 min", () => {
    const exp = computeWindowExposure(launchedAt, 20, 0.2);
    expect(exp).not.toBeNull();
    expect(exp!.roundsUntilStart).toBe(9); // 180 / 20
    expect(exp!.roundsIn3to6Min).toBe(9); // 180 / 20
    expect(exp!.probabilityIn3to6Min).toBeCloseTo(1 - Math.pow(0.8, 9), 6);
  });

  it("retourne unavailable pour un jeu crash sans historique réel", () => {
    const aviator = getGame("aviator")!;
    const report = analyzeCrash([], {
      rtp: 0.97,
      target: 3,
      safety: 1.5,
      split: 0.5,
      roundSeconds: 24,
      now: launchedAt,
    });
    const res = assessCrashTemporal(aviator, launchedAt, report.window, 0, false);
    expect(res.status).toBe("unavailable");
    expect(res.proposedClock).toBeNull();
    expect(res.exposure).not.toBeNull();
  });

  it("évalue honnêtement un historique crash réel sans forcer 3–6 min", () => {
    const lucky = getGame("lucky-jet")!;
    const rounds = simulateCrash(80, 0.97, 42, launchedAt, 20);
    const report = analyzeCrash(rounds, {
      rtp: 0.97,
      target: 4,
      safety: 2,
      split: 0.5,
      roundSeconds: 20,
      now: launchedAt,
    });
    const res = assessCrashTemporal(lucky, launchedAt, report.window, rounds.length, false);
    expect(["in-window", "outside-window"]).toContain(res.status);
    expect(res.proposedClock).not.toBeNull();
    expect(res.cadenceMeasured).toBe(true);
  });

  it("marque les jeux indépendants (Mines, Towers, Instant Double, Gates) comme non prédictibles dans le temps", () => {
    for (const id of ["mines", "towers", "instant-double", "gates-of-olympus"]) {
      const game = getGame(id)!;
      const res = assessNonCrashTemporal({
        game,
        launchedAt,
        cadenceSeconds: game.defaultRoundSeconds,
        cadenceMeasured: false,
        eventProbabilityPerRound: 0.5,
      });
      expect(res.status).toBe("unavailable");
      expect(res.proposedClock).toBeNull();
      expect(res.exposure).not.toBeNull();
    }
  });

  it("mesure la cadence médiane lorsque >= 5 intervalles valides existent", () => {
    const stamps = [0, 15_000, 30_000, 48_000, 63_000, 78_000, 93_000];
    const cad = measureRoundsCadence(stamps, 30);
    expect(cad.measured).toBe(true);
    expect(cad.seconds).toBe(15);
    expect(cad.intervals).toBe(6);
  });
});
