import { describe, expect, it } from "vitest";
import { combination, minesAllSafeProbability } from "@/lib/engine/mines-probability";

describe("Mines uniform probability baseline", () => {
  it("computes combinations exactly for board-sized inputs", () => {
    expect(combination(25, 1)).toBe(25);
    expect(combination(25, 2)).toBe(300);
    expect(combination(22, 2)).toBe(231);
  });

  it("returns the one-pick baseline for 1, 3, 5 and 7 mines", () => {
    expect(minesAllSafeProbability(1, 1)).toBeCloseTo(0.96);
    expect(minesAllSafeProbability(3, 1)).toBeCloseTo(0.88);
    expect(minesAllSafeProbability(5, 1)).toBeCloseTo(0.8);
    expect(minesAllSafeProbability(7, 1)).toBeCloseTo(0.72);
  });

  it("accounts for sampling without replacement", () => {
    expect(minesAllSafeProbability(3, 2)).toBeCloseTo(231 / 300);
    expect(minesAllSafeProbability(3, 3)).toBeCloseTo((22 * 21 * 20) / (25 * 24 * 23));
  });

  it.each(
    [1, 3, 5, 7].flatMap((mines) =>
      [1, 2, 3, 4, 5].map((picks) => ({ mines, picks })),
    ),
  )("validates scenario $mines mines / $picks selected cells", ({ mines, picks }) => {
    const expected = Array.from({ length: picks }, (_, index) =>
      (25 - mines - index) / (25 - index),
    ).reduce((probability, step) => probability * step, 1);
    expect(minesAllSafeProbability(mines, picks)).toBeCloseTo(expected, 12);
    expect(minesAllSafeProbability(mines, picks)).toBeGreaterThan(0);
    expect(minesAllSafeProbability(mines, picks)).toBeLessThanOrEqual(1);
  });

  it("rejects invalid mine and pick counts", () => {
    expect(() => minesAllSafeProbability(25, 1)).toThrow(RangeError);
    expect(() => minesAllSafeProbability(3, 23)).toThrow(RangeError);
    expect(() => minesAllSafeProbability(-1, 1)).toThrow(RangeError);
    expect(() => minesAllSafeProbability(3, -1)).toThrow(RangeError);
  });
});
