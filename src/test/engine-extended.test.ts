import { describe, expect, it } from "vitest";
import { analyzeCrash, simulateCrash } from "@/lib/engine/crash";
import { parseImportedRounds } from "@/lib/engine/import";
import { minesCellProbability, minesLadder, towersLadder } from "@/lib/engine/ladder";
import { analyzeJournal } from "@/lib/engine/journal";
import { verifyCrashRound, verifyServerSeedHash } from "@/lib/engine/provably-fair";

const base = { rtp: 0.97, target: 4, safety: 2, split: 0.5, roundSeconds: 20, now: 1_800_000_000_000 };

describe("Moteur Crash renforcé", () => {
  it("signale les données vides et insuffisantes et sépare heure/minute/seconde", () => {
    const empty = analyzeCrash([], base);
    expect(empty.dataQuality.status).toBe("empty");
    expect(empty.dataQuality.warnings.length).toBeGreaterThan(0);
    expect(empty.window.startClock.hour).toMatch(/^\d{2}$/);
    expect(empty.window.startClock.minute).toMatch(/^\d{2}$/);
    expect(empty.window.startClock.second).toMatch(/^\d{2}$/);
    expect(empty.processingMs).toBeGreaterThanOrEqual(0);
  });

  it("rejette les valeurs invalides et calcule distribution + backtest hors échantillon", () => {
    const sim = simulateCrash(100, 0.97, 42, base.now, 20);
    const report = analyzeCrash([...sim, { value: 0.5, at: null }, { value: NaN, at: null }], base);
    expect(report.dataQuality.rejectedRounds).toBe(2);
    expect(report.n).toBe(100);
    expect(report.distribution.length).toBe(7);
    expect(report.distribution.reduce((s, b) => s + b.count, 0)).toBe(100);
    expect(report.evaluation.usable).toBe(true);
    expect(report.evaluation.evaluated).toBe(70);
    expect(report.evaluation.logLossModel).toBeGreaterThan(0);
    expect(report.evaluation.calibrationError).toBeGreaterThanOrEqual(0);
    expect(report.recent?.trend).toMatch(/hausse|baisse|stable/);
  });
});

describe("Importateur CSV / JSON / texte", () => {
  it("importe du texte libre et compte les rejets", () => {
    const res = parseImportedRounds("1.25 3,40 0.50 invalid 10.00x");
    expect(res.format).toBe("text");
    expect(res.rounds.map((r) => r.value)).toEqual([1.25, 3.4, 10]);
    expect(res.rejected).toBe(2);
  });

  it("importe du CSV horodaté", () => {
    const res = parseImportedRounds("multiplier;timestamp\n2.45;2026-12-29T08:00:00Z\n1.10;2026-12-29T08:00:22Z");
    expect(res.format).toBe("csv");
    expect(res.rounds).toHaveLength(2);
    expect(res.rounds[0]?.at).toBe(Date.parse("2026-12-29T08:00:00Z"));
  });

  it("importe du JSON structuré", () => {
    const res = parseImportedRounds(JSON.stringify({ rounds: [{ value: 1.8, at: 1800000000000 }, { value: 6.2 }] }));
    expect(res.format).toBe("json");
    expect(res.rounds).toHaveLength(2);
    expect(res.rounds[0]?.at).toBe(1800000000000);
  });
});

describe("Mines, Towers et Journal enrichis", () => {
  it("calcule la probabilité exacte restante case par case", () => {
    const p = minesCellProbability(25, 3, 2);
    expect(p.remainingCells).toBe(23);
    expect(p.remainingSafe).toBe(20);
    expect(p.mineProbability).toBeCloseTo(3 / 23, 9);
    const l = minesLadder(3, 0.97);
    expect(l[0]?.marginalRisk).toBeCloseTo(3 / 25, 9);
    expect(l[0]?.volatility).toBeGreaterThan(0);
  });

  it("Towers expose risque marginal et volatilité par étage", () => {
    const t = towersLadder(6, 3, 2, 0.97);
    expect(t[1]?.marginalRisk).toBeCloseTo((2 / 3) * (1 / 3), 9);
  });

  it("Journal calcule médiane, quartiles et série gagnante", () => {
    const r = analyzeJournal([0, 2, 3, 0, 1.5, 4, 2].map((value) => ({ value, at: null })), 0.965, 0);
    expect(r.winningStreak.longest).toBe(3);
    expect(r.medianReturn).toBe(2);
    expect(r.processingMs).toBeGreaterThanOrEqual(0);
  });
});

describe("Vérificateur provably fair", () => {
  it("calcule de façon déterministe Spribe Aviator et HMAC-SHA256", async () => {
    const r1 = await verifyCrashRound({
      scheme: "spribe-aviator",
      serverSeed: "server-demo-seed",
      clientSeeds: ["c1", "c2", "c3"],
    });
    expect(r1.multiplier).toBeGreaterThanOrEqual(1);
    expect(r1.hashHex).toHaveLength(128);
    const r1Again = await verifyCrashRound(
      { scheme: "spribe-aviator", serverSeed: "server-demo-seed", clientSeeds: ["c1", "c2", "c3"] },
      r1.multiplier,
    );
    expect(r1Again.matches).toBe(true);

    const r2 = await verifyCrashRound({
      scheme: "hmac-sha256-crash",
      serverSeed: "server-demo-seed",
      clientSeeds: ["client-demo"],
      nonce: 1,
      houseEdge: 0.03,
    });
    expect(r2.multiplier).toBeGreaterThanOrEqual(1);
    expect(r2.hashHex).toHaveLength(64);
  });

  it("vérifie le hash d'engagement SHA-256 du serverSeed", async () => {
    const ok = await verifyServerSeedHash("abc", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(ok).toBe(true);
    const bad = await verifyServerSeedHash("abc", "0000000000000000000000000000000000000000000000000000000000000000");
    expect(bad).toBe(false);
  });
});
