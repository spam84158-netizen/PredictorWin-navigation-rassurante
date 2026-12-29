import { describe, it, expect } from "vitest";
import { validateProofMeta, matchesProofSignature, MAX_PROOF_BYTES } from "@/lib/proof-validation";
describe("Private proof input rules", () => {
  it("accepts the supported photo and video types", () => {
    for (const type of [
      "image/jpeg",
      "image/png",
      "image/webp",
      "video/mp4",
      "video/webm",
      "video/quicktime",
    ])
      expect(validateProofMeta({ type, size: 100 })).toBeNull();
  });
  it("rejects empty, oversized and unsupported files", () => {
    expect(validateProofMeta({ type: "image/png", size: 0 })).not.toBeNull();
    expect(validateProofMeta({ type: "video/mp4", size: MAX_PROOF_BYTES + 1 })).not.toBeNull();
    expect(validateProofMeta({ type: "text/html", size: 20 })).not.toBeNull();
  });
  it("rejects a file disguised as an image", () => {
    expect(
      matchesProofSignature("image/png", new TextEncoder().encode("<script>alert(1)</script>")),
    ).toBe(false);
    expect(
      matchesProofSignature("image/png", new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])),
    ).toBe(true);
  });
});
