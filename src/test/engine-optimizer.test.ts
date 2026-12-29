import { describe, expect, it } from "vitest";
import { simulateCrash } from "@/lib/engine/crash";
import { compareSources, guardSession, optimizeSession } from "@/lib/engine/optimizer";

const vals = (n: number, seed: number, rtp = 0.97) =>
  simulateCrash(n, rtp, seed, 0, 20).map((r) => r.value);

describe("Optimiseur de session", () => {
  it("trouve une stratégie proche du plafond théorique pour doubler", () => {
    const res = optimizeSession(
      { bankroll: 100, goal: 200, stopLoss: 0, maxRounds: 500 },
      { rtp: 0.97, simulations: 1500, seed: 3 },
    );
    expect(res.theoreticalCeiling).toBeCloseTo(0.5, 3);
    expect(res.bestForGoal.pGoal).toBeGreaterThan(0.42);
    expect(res.bestForGoal.pGoal).toBeLessThan(0.53);
    const grind = res.ranking.find((r) => r.id === "1.1-0.01")!;
    expect(grind.pGoal).toBeLessThan(res.bestForGoal.pGoal / 2);
    expect(res.notes.length).toBeGreaterThanOrEqual(3);
  });
});

describe("Garde-fous", () => {
  const rules = {
    bankrollStart: 100,
    stopLoss: 30,
    takeProfit: 20,
    maxBets: 100,
    maxMinutes: 60,
    maxStakeFraction: 0.1,
  };
  it("déclenche stop-loss et poursuite des pertes", () => {
    const bets = [
      { stake: 2, net: -2, at: 0 },
      { stake: 4, net: -4, at: 1000 },
      { stake: 8, net: -8, at: 2000 },
      { stake: 16, net: -16, at: 3000 },
    ];
    const codes = guardSession(bets, rules, 4000).map((a) => a.code);
    expect(codes).toContain("stop-loss");
    expect(codes).toContain("chasing");
    expect(codes).toContain("oversized");
  });
  it("signale l'objectif atteint", () => {
    expect(guardSession([{ stake: 5, net: 25, at: 0 }], rules, 1000).map((a) => a.code)).toContain(
      "take-profit",
    );
  });
});

describe("Comparaison de sources", () => {
  it("classe le jeu au meilleur RTP en premier", () => {
    const r = compareSources({ siteA: vals(3000, 1, 0.9), siteB: vals(3000, 2, 0.99) });
    expect(r[0]!.name).toBe("siteB");
  });
});
