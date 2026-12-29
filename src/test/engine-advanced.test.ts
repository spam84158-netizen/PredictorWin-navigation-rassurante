import { describe, expect, it } from "vitest";
import { simulateCrash } from "@/lib/engine/crash";
import {
  analyzeAdvanced,
  chiSquareFit,
  chiSquarePValue,
  detectChangePoints,
  edgeByTarget,
  estimateRtp,
  ljungBox,
  monteCarlo,
  runStrategy,
  streaks,
} from "@/lib/engine/advanced";
import { bustabitStyleCrash, verifyHashChain } from "@/lib/engine/provably-fair";

const values = (n: number, seed = 42, rtp = 0.97) =>
  simulateCrash(n, rtp, seed, 1_800_000_000_000, 20).map((r) => r.value);

describe("Moteur avancé", () => {
  it("calcule une p-value khi-deux correcte", () => {
    expect(chiSquarePValue(3.841, 1)).toBeCloseTo(0.05, 2);
    expect(chiSquarePValue(18.307, 10)).toBeCloseTo(0.05, 2);
  });

  it("ne détecte pas de dépendance sur des tirages indépendants, mais en détecte sur une série corrélée", () => {
    const v = values(1000);
    expect(ljungBox(v).dependent).toBe(false);
    const corr: number[] = [];
    let x = 2;
    for (let i = 0; i < 500; i++) {
      x = 1 + Math.abs(0.9 * (x - 1) + (Math.sin(i * 1.7) + 1) * 0.3);
      corr.push(x);
    }
    expect(ljungBox(corr).dependent).toBe(true);
  });

  it("valide la distribution et estime le RTP avec intervalle", () => {
    const v = values(3000, 7);
    expect(chiSquareFit(v, 0.97).deviates).toBe(false);
    const r = estimateRtp(v, 0.97);
    expect(r.low).toBeLessThan(r.estimate);
    expect(r.high).toBeGreaterThan(r.estimate);
    expect(Math.abs(r.estimate - 0.97)).toBeLessThan(0.06);
    expect(chiSquareFit(v, 0.6).deviates).toBe(true);
  });

  it("détecte une rupture de régime", () => {
    const v = [...values(300, 1), ...values(300, 2).map((x) => Math.max(1, x * 4))];
    expect(detectChangePoints(v).length).toBeGreaterThan(0);
  });

  it("séries : la probabilité du tour suivant ne dépend pas de la série", () => {
    const s = streaks(values(500), 2, 0.97);
    expect(s.nextHitProbability).toBeCloseTo(0.485, 3);
    expect(s.longestBelow).toBeGreaterThan(0);
  });

  it("espérance négative et Kelly nul sous le modèle", () => {
    for (const e of edgeByTarget([], 0.97)) {
      expect(e.evModel).toBeLessThan(0);
      expect(e.kelly).toBe(0);
    }
  });

  it("backtest et Monte Carlo reproductibles", () => {
    const strat = { kind: "martingale" as const, bankroll: 100, stake: 1, target: 2, maxSteps: 6 };
    const bt = runStrategy(strat, values(500));
    expect(bt.rounds).toBeGreaterThan(0);
    const a = monteCarlo(strat, { rounds: 200, simulations: 500, rtp: 0.97, seed: 5 });
    const b = monteCarlo(strat, { rounds: 200, simulations: 500, rtp: 0.97, seed: 5 });
    expect(a.meanFinal).toBe(b.meanFinal);
    expect(a.meanFinal).toBeLessThan(100);
    expect(a.percentiles.p5).toBeLessThanOrEqual(a.percentiles.p95);
  });

  it("synthèse : verdict conforme sur données saines, insuffisant sur peu de données", () => {
    const strat = { kind: "fixed" as const, bankroll: 100, stake: 1, target: 2 };
    const ok = analyzeAdvanced(values(2000, 11), { rtp: 0.97, strategy: strat, mcSims: 300 });
    expect(ok.verdict).toBe("conforme");
    expect(ok.findings.length).toBeGreaterThan(1);
    expect(analyzeAdvanced(values(20), { rtp: 0.97, strategy: strat, mcSims: 50 }).verdict).toBe(
      "insuffisant",
    );
  });
});

describe("Provably fair : chaîne de hash", () => {
  it("valide une chaîne SHA-256 et détecte un maillon cassé", async () => {
    const sha = async (s: string) =>
      Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    const chain = ["seed-terminal"];
    for (let i = 0; i < 5; i++) chain.push(await sha(chain[chain.length - 1]!));
    const ok = await verifyHashChain(chain);
    expect(ok.valid).toBe(true);
    const bad = [...chain];
    bad[3] = "0".repeat(64);
    expect((await verifyHashChain(bad)).valid).toBe(false);
    const m = await bustabitStyleCrash(chain[1]!, "sel-public");
    expect(m).toBeGreaterThanOrEqual(1);
  });
});
