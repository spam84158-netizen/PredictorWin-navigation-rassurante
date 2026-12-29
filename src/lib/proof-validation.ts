export const MAX_PROOF_BYTES = 50 * 1024 * 1024;
export const proofTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
  "video/quicktime",
];
export function validateProofMeta(file: { type: string; size: number }) {
  if (!proofTypes.includes(file.type))
    return "Choisissez une photo JPG, PNG, WebP ou une vidéo MP4, WebM, MOV.";
  if (file.size <= 0) return "Ce fichier est vide.";
  if (file.size > MAX_PROOF_BYTES) return "Le fichier doit faire moins de 50 Mo.";
  return null;
}
export function matchesProofSignature(type: string, bytes: Uint8Array) {
  const text = (a: number, b: number) => String.fromCharCode(...bytes.slice(a, b));
  if (type === "image/jpeg") return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (type === "image/png")
    return (
      bytes[0] === 137 &&
      text(1, 4) === "PNG" &&
      bytes[4] === 13 &&
      bytes[5] === 10 &&
      bytes[6] === 26 &&
      bytes[7] === 10
    );
  if (type === "image/webp") return text(0, 4) === "RIFF" && text(8, 12) === "WEBP";
  if (type === "video/webm")
    return bytes[0] === 26 && bytes[1] === 69 && bytes[2] === 223 && bytes[3] === 163;
  if (type === "video/mp4" || type === "video/quicktime") return text(4, 8) === "ftyp";
  return false;
}

export function normalizeVideoUrl(value: string): string | null {
  if (!value.trim()) return null;
  if (value.length > 2048) throw new Error("Le lien vidéo est trop long.");
  let url: URL; try { url = new URL(value.trim()); } catch { throw new Error("Saisissez un lien vidéo HTTPS valide."); }
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Utilisez un lien HTTPS sans identifiants intégrés.");
  return url.href;
}
export function latestProofStatus(proofs: { status: string; created_at: string }[]): "missing" | "pending" | "approved" | "rejected" {
  if (!proofs.length) return "missing";
  const latest = proofs.reduce((a, b) => a.created_at > b.created_at ? a : b).created_at;
  const batch = proofs.filter(p => p.created_at === latest);
  if (batch.some(p => p.status === "rejected")) return "rejected";
  return batch.every(p => p.status === "approved") ? "approved" : "pending";
}
