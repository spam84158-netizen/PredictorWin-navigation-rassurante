import { describe, it, expect } from "vitest";
import { safeReturnTo } from "@/lib/auth-navigation";
import { normalizeVideoUrl, latestProofStatus } from "@/lib/proof-validation";
describe("Parcours Supabase autonome", () => {
  it("rejette les redirections externes et autorise seulement le parcours interne", () => {
    expect(safeReturnTo("https://evil.test")).toBe("/plateformes"); expect(safeReturnTo("//evil.test")).toBe("/plateformes"); expect(safeReturnTo("/jeux/aviator")).toBe("/jeux/aviator"); expect(safeReturnTo("/inscription")).toBe("/inscription"); expect(safeReturnTo("/admin")).toBe("/plateformes");
  });
  it("accepte un lien vidéo HTTPS comme alternative aux fichiers", () => { expect(normalizeVideoUrl(" https://video.example.test/proof.mp4 ")).toBe("https://video.example.test/proof.mp4"); expect(normalizeVideoUrl("")).toBeNull(); });
  it("refuse les liens non HTTPS et les identifiants dans le lien", () => { expect(() => normalizeVideoUrl("javascript:alert(1)")).toThrow(); expect(() => normalizeVideoUrl("http://video.test/p.mp4")).toThrow(); expect(() => normalizeVideoUrl("https://user:password@video.test/p.mp4")).toThrow(); });
  it("n'autorise l'accès qu'après validation de chaque preuve du dernier envoi", () => { expect(latestProofStatus([{status:"approved",created_at:"2026-12-28T00:00:00Z"},{status:"pending",created_at:"2026-12-28T00:00:00Z"}])).toBe("pending"); expect(latestProofStatus([{status:"approved",created_at:"2026-12-28T00:00:00Z"},{status:"approved",created_at:"2026-12-28T00:00:00Z"}])).toBe("approved"); });
  it("un nouvel envoi annule l'ancien accès et un refus prévaut dans un lot", () => { expect(latestProofStatus([{status:"approved",created_at:"2026-12-27T00:00:00Z"},{status:"pending",created_at:"2026-12-28T00:00:00Z"}])).toBe("pending"); expect(latestProofStatus([{status:"approved",created_at:"2026-12-28T00:00:00Z"},{status:"rejected",created_at:"2026-12-28T00:00:00Z"}])).toBe("rejected"); expect(latestProofStatus([])).toBe("missing"); });
});
