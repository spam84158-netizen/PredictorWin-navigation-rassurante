/**
 * Vérification cryptographique (provably fair) côté navigateur ou serveur (Web Crypto API).
 * Permet uniquement de VÉRIFIER un tour déjà terminé à partir de ses graines publiées.
 * Ne prédit jamais un tour futur : le server seed n'est révélé qu'après la fin du tour/de la session.
 */

export type ProvablyFairScheme =
  "spribe-aviator" | "aviator-studio" | "hmac-sha256-crash" | "hmac-sha256-mines";

export interface CrashVerificationInput {
  scheme: Exclude<ProvablyFairScheme, "hmac-sha256-mines">;
  serverSeed: string;
  clientSeeds: string[];
  nonce?: number;
  /** Avantage maison (ex. 0.03 pour 97 % RTP, 0.04 pour 96 % RTP). */
  houseEdge?: number;
}

export interface CrashVerificationResult {
  scheme: CrashVerificationInput["scheme"];
  hashHex: string;
  hexSlice: string;
  raw52: number;
  multiplier: number;
  formula: string;
  expectedMultiplier?: number | undefined;
  matches?: boolean | undefined;
}

function bytesToHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha512Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-512", data);
  return bytesToHex(digest);
}

async function hmacSha256Hex(keyText: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(keyText),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return bytesToHex(sig);
}

const TWO_POW_52 = 2 ** 52;

/**
 * Recalcule un multiplicateur crash depuis ses graines révélées.
 * Formules documentées :
 * - Spribe Aviator : SHA-512(serverSeed + c1 + c2 + c3), h = first 13 hex, floor(97 * 2^52 / (2^52 - h)) / 100
 * - Aviator Studio : SHA-512(c1 + c2 + c3 + serverSeed), h = first 13 hex, floor(96 * 2^52 / (2^52 - h)) / 100
 * - HMAC-SHA256 générique : HMAC_SHA256(serverSeed, clientSeed + ":" + nonce), h = first 13 hex
 */
export async function verifyCrashRound(
  input: CrashVerificationInput,
  expectedMultiplier?: number,
): Promise<CrashVerificationResult> {
  const serverSeed = input.serverSeed.trim();
  const clients = input.clientSeeds.map((s) => s.trim()).filter(Boolean);
  if (!serverSeed) throw new Error("serverSeed manquant.");

  let hashHex = "";
  let multiplier = 1;
  let formula = "";

  if (input.scheme === "spribe-aviator") {
    const combined = serverSeed + clients.slice(0, 3).join("");
    hashHex = await sha512Hex(combined);
    const hexSlice = hashHex.slice(0, 13);
    const raw52 = parseInt(hexSlice, 16);
    multiplier = Math.max(1, Math.floor((97 * TWO_POW_52) / (TWO_POW_52 - raw52)) / 100);
    formula = "floor(97 × 2^52 / (2^52 - h)) / 100 (SHA-512)";
    const matches =
      expectedMultiplier != null ? Math.abs(multiplier - expectedMultiplier) < 0.009 : undefined;
    return {
      scheme: input.scheme,
      hashHex,
      hexSlice,
      raw52,
      multiplier,
      formula,
      expectedMultiplier,
      matches,
    };
  }

  if (input.scheme === "aviator-studio") {
    const combined = clients.slice(0, 3).join("") + serverSeed;
    hashHex = await sha512Hex(combined);
    const hexSlice = hashHex.slice(0, 13);
    const raw52 = parseInt(hexSlice, 16);
    multiplier = Math.max(1, Math.floor((96 * TWO_POW_52) / (TWO_POW_52 - raw52)) / 100);
    formula = "floor(96 × 2^52 / (2^52 - h)) / 100 (SHA-512)";
    const matches =
      expectedMultiplier != null ? Math.abs(multiplier - expectedMultiplier) < 0.009 : undefined;
    return {
      scheme: input.scheme,
      hashHex,
      hexSlice,
      raw52,
      multiplier,
      formula,
      expectedMultiplier,
      matches,
    };
  }

  const nonce = input.nonce ?? 0;
  const edge = Math.min(0.2, Math.max(0, input.houseEdge ?? 0.03));
  const clientSeed = clients[0] ?? "";
  hashHex = await hmacSha256Hex(serverSeed, `${clientSeed}:${nonce}`);
  const hexSlice = hashHex.slice(0, 13);
  const raw52 = parseInt(hexSlice, 16);
  const u = raw52 / TWO_POW_52;
  multiplier = Math.max(1, Math.floor(((1 - edge) / Math.max(1e-12, 1 - u)) * 100) / 100);
  formula = `floor(((1 - ${edge}) / (1 - h / 2^52)) × 100) / 100 (HMAC-SHA256)`;
  const matches =
    expectedMultiplier != null ? Math.abs(multiplier - expectedMultiplier) < 0.009 : undefined;
  return {
    scheme: input.scheme,
    hashHex,
    hexSlice,
    raw52,
    multiplier,
    formula,
    expectedMultiplier,
    matches,
  };
}

/** Vérifie que SHA-256(serverSeed) correspond bien au hash d'engagement publié avant la session. */
export async function verifyServerSeedHash(
  serverSeed: string,
  publishedHashSha256: string,
): Promise<boolean> {
  const data = new TextEncoder().encode(serverSeed.trim());
  const digest = await crypto.subtle.digest("SHA-256", data);
  return bytesToHex(digest).toLowerCase() === publishedHashSha256.trim().toLowerCase();
}

export interface HashChainResult {
  checked: number;
  valid: boolean;
  /** Index (dans la liste fournie) du premier maillon cassé, ou null. */
  brokenAt: number | null;
}

async function sha256HexOfHex(hex: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(hex));
  return bytesToHex(digest);
}

/**
 * Vérifie une chaîne de hash de type « hash chain » (jeux crash style Bustabit) :
 * les hash sont fournis du plus récent au plus ancien et chaque hash[i+1] doit valoir SHA-256(hash[i]).
 * Une chaîne valide prouve que les résultats étaient fixés à l'avance et non modifiés en cours de session.
 */
export async function verifyHashChain(
  hashesNewestFirst: readonly string[],
): Promise<HashChainResult> {
  const hs = hashesNewestFirst.map((h) => h.trim().toLowerCase()).filter(Boolean);
  for (let i = 0; i + 1 < hs.length; i++) {
    if ((await sha256HexOfHex(hs[i]!)) !== hs[i + 1])
      return { checked: i + 1, valid: false, brokenAt: i + 1 };
  }
  return { checked: Math.max(0, hs.length - 1), valid: hs.length > 1, brokenAt: null };
}

/**
 * Multiplicateur « style Bustabit » : HMAC-SHA256(clé = hash du jeu, message = sel public),
 * 1 tour sur `instantEvery` à 1.00, puis floor((100·e − h) / (e − h)) / 100 sur 52 bits.
 * Schéma à confirmer auprès de l'opérateur : chaque site peut publier sa propre variante.
 */
export async function bustabitStyleCrash(
  gameHash: string,
  salt: string,
  instantEvery = 33,
): Promise<number> {
  const hex = await hmacSha256Hex(gameHash.trim(), salt);
  const full = BigInt("0x" + hex);
  if (full % BigInt(instantEvery) === 0n) return 1;
  const h = parseInt(hex.slice(0, 13), 16);
  const e = TWO_POW_52;
  return Math.floor((100 * e - h) / (e - h)) / 100;
}
