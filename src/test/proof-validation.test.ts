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
  it("recognizes valid video container signatures", () => {
    expect(matchesProofSignature("video/mp4", new Uint8Array([0,0,0,0,102,116,121,112,105,115,111,109]))).toBe(true);
    expect(matchesProofSignature("video/quicktime", new Uint8Array([0,0,0,0,102,116,121,112,113,116,32,32]))).toBe(true);
    expect(matchesProofSignature("video/webm", new Uint8Array([26,69,223,163,0,0,0,0]))).toBe(true);
    expect(matchesProofSignature("video/mp4", new TextEncoder().encode("not a video file"))).toBe(false);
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
