import { describe, expect, it } from "vitest";
import { analyzeCrash, roundsForProbability, simulateCrash, theoreticalSurvival } from "@/lib/engine/crash";
import { minesLadder, towersLadder } from "@/lib/engine/ladder";
import { analyzeJournal } from "@/lib/engine/journal";
import { wilson } from "@/lib/engine/stats";

const base = { rtp: 0.97, target: 4, safety: 2, split: 0.5, roundSeconds: 20, now: 1_800_000_000_000 };

describe("Moteur Crash", () => {
  it("ne revendique aucune fiabilité sans données", () => {
    const r = analyzeCrash([], base);
    expect(r.confidence.score).toBe(0);
    expect(r.confidence.level).toBe("aucune");
    expect(r.target.estimate).toBeCloseTo(0.97 / 4, 6);
  });

  it("suit le modèle de référence P(X ≥ x) = rtp / x", () => {
    expect(theoreticalSurvival(0.97, 2)).toBeCloseTo(0.485, 6);
    expect(theoreticalSurvival(0.97, 1)).toBe(1);
  });

  it("assurance cote 2 avec la moitié de la mise : mise récupérée si la cote 4 n'est pas atteinte", () => {
    const s = analyzeCrash([], base).scenarios.find((x) => x.id === "securite");
    expect(s?.outcomes[1]?.net).toBeCloseTo(0, 9);
    expect(s?.outcomes[0]?.net).toBeCloseTo(2, 9);
    expect(s?.outcomes[2]?.net).toBe(-1);
  });

  it("l'espérance de référence reste négative pour chaque scénario", () => {
    for (const s of analyzeCrash([], base).scenarios) expect(s.evTheoretical).toBeCloseTo(-0.03, 6);
  });

  it("calcule la fenêtre horaire à partir de la cadence", () => {
    expect(roundsForProbability(0.25, 0.5)).toBe(3);
    const r = analyzeCrash([], base);
    expect(r.window.endAt - base.now).toBe(r.window.rounds80 * 20_000);
    expect(r.window.cadenceMeasured).toBe(false);
  });

  it("mesure la cadence et les fréquences sur un historique horodaté", () => {
    const rounds = [1.2, 5, 2.4, 1.01, 8, 3.2, 1.5, 4, 2, 1.1].map((value, i) => ({ value, at: base.now - (10 - i) * 30_000 }));
    const r = analyzeCrash(rounds, base);
    expect(r.n).toBe(10);
    expect(r.target.count).toBe(3);
    expect(r.window.cadenceMeasured).toBe(true);
    expect(r.window.cadenceSeconds).toBeCloseTo(30, 6);
    expect(r.streak.current).toBe(2);
  });

  it("la simulation est reproductible et proche du modèle", () => {
    const a = simulateCrash(2000, 0.97, 7, base.now, 20);
    expect(simulateCrash(2000, 0.97, 7, base.now, 20)).toEqual(a);
    const share = a.filter((r) => r.value >= 2).length / a.length;
    expect(Math.abs(share - 0.485)).toBeLessThan(0.04);
  });
});

describe("Moteurs Mines, Towers et journal", () => {
  it("Mines : 3 mines, première case sûre à 22/25", () => {
    const l = minesLadder(3, 0.97);
    expect(l[0]?.survival).toBeCloseTo(22 / 25, 9);
    expect(l[1]?.survival).toBeCloseTo((22 / 25) * (21 / 24), 9);
    expect(l).toHaveLength(22);
  });

  it("Towers : 2 sûres sur 3 pendant 4 étages", () => {
    expect(towersLadder(8, 3, 2, 0.97)[3]?.survival).toBeCloseTo((2 / 3) ** 4, 9);
  });

  it("Journal : retour mesuré et série sans gain", () => {
    const r = analyzeJournal([0, 0, 2.5, 0, 1.5, 0, 0].map((value) => ({ value, at: null })), 0.965, 0);
    expect(r.meanReturn).toBeCloseTo(4 / 7, 9);
    expect(r.wins).toBe(2);
    expect(r.losingStreak.longest).toBe(2);
    expect(r.losingStreak.current).toBe(2);
  });

  it("Wilson : intervalle encadrant la fréquence observée", () => {
    const w = wilson(25, 100);
    expect(w.low).toBeLessThan(0.25);
    expect(w.high).toBeGreaterThan(0.25);
    expect(w.low).toBeGreaterThan(0.16);
  });
});
