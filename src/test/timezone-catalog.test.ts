import { describe, expect, it } from "vitest";
import { TIMEZONE_CATALOG } from "@/lib/timezone-catalog";

describe("worldwide timezone catalog", () => {
  it("includes IANA zones across Africa, Europe, Asia and the Americas", () => {
    const catalog = TIMEZONE_CATALOG as readonly { zone: string; countryCode: string; aliases: readonly string[] }[];
    const names = new Set(catalog.map((item) => item.zone));
    expect(names.has("Africa/Abidjan")).toBe(true);
    expect(names.has("Europe/Paris")).toBe(true);
    expect(names.has("Asia/Tokyo")).toBe(true);
    expect(names.has("America/New_York")).toBe(true);
  });

  it("covers a global set of countries and preserves timezone aliases", () => {
    const catalog = TIMEZONE_CATALOG as readonly { zone: string; countryCode: string; aliases: readonly string[] }[];
    const countries = new Set(catalog.map((item) => item.countryCode).filter(Boolean));
    expect(catalog.length).toBeGreaterThan(300);
    expect(countries.size).toBeGreaterThan(200);
    expect(catalog.some((item) => item.aliases.includes("US/Pacific"))).toBe(true);
  });
});
