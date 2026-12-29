/**
 * Importation et validation robuste des historiques de tours (CSV, JSON, texte collé).
 * Refuse silencieusement aucune ligne : compte les lignes rejetées et expose les raisons.
 */
import type { Round } from "./crash";

export interface ParseRoundsResult {
  rounds: Round[];
  rejected: number;
  format: "json" | "csv" | "text" | "empty";
  warnings: string[];
}

function parseTimestamp(raw: unknown): number | null {
  if (raw == null || raw === "") return null;
  if (typeof raw === "number" && Number.isFinite(raw)) {
    // Heuristique : secondes Unix vs millisecondes
    if (raw > 1e12) return Math.round(raw);
    if (raw > 1e9) return Math.round(raw * 1000);
    return null;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (/^\d{10,13}$/.test(trimmed)) return parseTimestamp(Number(trimmed));
    const ms = Date.parse(trimmed);
    return Number.isFinite(ms) && ms > 0 ? ms : null;
  }
  return null;
}

function parseNumeric(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  if (typeof raw === "string") {
    const cleaned = raw.trim().replace(/[x×]$/i, "").replace(",", ".");
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function parseImportedRounds(rawText: string, minValue = 1, maxValue = 1_000_000): ParseRoundsResult {
  const text = rawText.trim();
  if (!text) return { rounds: [], rejected: 0, format: "empty", warnings: ["Contenu vide."] };

  const warnings: string[] = [];
  let rejected = 0;

  // 1) JSON
  if (text.startsWith("[") || text.startsWith("{")) {
    try {
      const parsed = JSON.parse(text) as unknown;
      const list = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === "object"
          ? ((parsed as Record<string, unknown>)["rounds"] ??
              (parsed as Record<string, unknown>)["results"] ??
              (parsed as Record<string, unknown>)["data"] ??
              [])
          : [];
      if (!Array.isArray(list)) {
        return { rounds: [], rejected: 1, format: "json", warnings: ["JSON valide mais aucun tableau de tours trouvé."] };
      }
      const rounds: Round[] = [];
      for (const item of list) {
        if (typeof item === "number" || typeof item === "string") {
          const val = parseNumeric(item);
          if (val != null && val >= minValue && val <= maxValue) rounds.push({ value: val, at: null });
          else rejected++;
          continue;
        }
        if (item && typeof item === "object") {
          const rec = item as Record<string, unknown>;
          const val = parseNumeric(rec["multiplier"] ?? rec["value"] ?? rec["crash"] ?? rec["odds"] ?? rec["cote"]);
          const at = parseTimestamp(rec["timestamp"] ?? rec["observed_at"] ?? rec["at"] ?? rec["time"] ?? rec["created_at"]);
          if (val != null && val >= minValue && val <= maxValue) rounds.push({ value: val, at });
          else rejected++;
          continue;
        }
        rejected++;
      }
      return { rounds, rejected, format: "json", warnings };
    } catch {
      warnings.push("Format JSON invalide : tentative d'analyse en texte libre.");
    }
  }

  // 2) CSV / lignes horodatées
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const looksCsv = lines.length > 0 && lines.some((l) => l.includes(";") || l.includes("\t") || (l.includes(",") && !/\b\d+,\d{1,2}\b/.test(l)));
  if (looksCsv) {
    const rounds: Round[] = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]!;
      const sep = line.includes(";") ? ";" : line.includes("\t") ? "\t" : ",";
      const parts = line.split(sep).map((p) => p.trim());
      if (i === 0 && parts.some((p) => /value|multiplier|cote|crash|time|date/i.test(p))) continue;
      let val: number | null = null;
      let at: number | null = null;
      for (const p of parts) {
        if (val == null) {
          const maybeNum = parseNumeric(p);
          if (maybeNum != null && maybeNum >= minValue && maybeNum <= maxValue && p.length < 10) {
            val = maybeNum;
            continue;
          }
        }
        if (at == null) {
          const maybeTs = parseTimestamp(p);
          if (maybeTs != null) at = maybeTs;
        }
      }
      if (val != null) rounds.push({ value: val, at });
      else rejected++;
    }
    if (rounds.length > 0 || rejected > 0) {
      return { rounds, rejected, format: "csv", warnings };
    }
  }

  // 3) Texte libre (valeurs séparées par espaces, sauts de ligne, |, ;)
  const tokens = text
    .split(/[\s;|]+/)
    .map((t) => t.replace(/[x×]$/i, ""))
    .flatMap((t) => (/^\d+,\d{1,2}$/.test(t) ? [t.replace(",", ".")] : t.split(",")))
    .filter(Boolean);
  const rounds: Round[] = [];
  for (const tok of tokens) {
    const val = parseNumeric(tok);
    if (val != null && val >= minValue && val <= maxValue) rounds.push({ value: val, at: null });
    else rejected++;
  }
  return { rounds, rejected, format: "text", warnings };
}
