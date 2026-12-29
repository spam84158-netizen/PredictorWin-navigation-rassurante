import { describe, expect, it } from "vitest";
import { TIMEZONE_CATALOG } from "@/lib/timezone-catalog";

describe("worldwide timezone catalog", () => {
  it("includes IANA zones across Africa, Europe, Asia and the Americas", () => {
    const names = new Set(TIMEZONE_CATALOG.map((item) => item.zone));
    expect(names.has("Africa/Abidjan")).toBe(true);
    expect(names.has("Europe/Paris")).toBe(true);
    expect(names.has("Asia/Tokyo")).toBe(true);
    expect(names.has("America/New_York")).toBe(true);
  });

  it("covers a global set of countries and preserves timezone aliases", () => {
    const countries = new Set(TIMEZONE_CATALOG.map((item) => item.countryCode).filter(Boolean));
    expect(TIMEZONE_CATALOG.length).toBeGreaterThan(300);
    expect(countries.size).toBeGreaterThan(200);
    expect(TIMEZONE_CATALOG.some((item) => item.aliases.includes("US/Pacific"))).toBe(true);
  });
});
