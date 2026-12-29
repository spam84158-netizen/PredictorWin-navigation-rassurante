import { describe, expect, it } from "vitest";
import { autoCotes, simulateCrash } from "../lib/engine/crash";

describe("autoCotes", () => {
  it("modèle seul sans historique", () => {
    const c = autoCotes([], 0.97);
    expect(c.source).toBe("modele");
    expect(c.safety).toBeGreaterThanOrEqual(1.1);
    expect(c.target).toBeGreaterThan(c.safety);
    expect(c.pSafety).toBeGreaterThanOrEqual(0.7);
    expect(c.pTarget).toBeGreaterThanOrEqual(0.4);
  });
  it("utilise l'historique", () => {
    const v = simulateCrash(500, 0.97, 42, Date.now(), 25).map((r) => r.value);
    const c = autoCotes(v, 0.97);
    expect(c.source).toBe("historique");
    expect(c.dataWeight).toBeGreaterThan(0.85);
    expect(c.safety).toBeGreaterThan(1.1);
    expect(c.safety).toBeLessThan(1.8);
    expect(c.target).toBeGreaterThan(1.8);
    expect(c.target).toBeLessThan(3.5);
  });
});
