import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/direct-middleware";
import { validateProofMeta, matchesProofSignature, latestProofStatus } from "./proof-validation";
import { PREDICTORWIN_ADMIN_EMAILS } from "./admin-access";

export const getOnboarding = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [profile, proofs, notifications] = await Promise.all([
      context.supabase.from("profiles").select("preferred_platform").eq("id", context.userId).maybeSingle(),
      context.supabase.from("proofs").select("id,original_name,status,created_at,file_path,mime_type")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(20),
      (context.supabase as any).from("predictorwin_user_notifications")
        .select("id,title,body,notification_type,created_at,read_at")
        .eq("user_id", context.userId).order("created_at", { ascending: false }).limit(10),
    ]);
    if (proofs.error) throw new Error("Les preuves de votre compte ne peuvent pas être chargées. Réessayez.");
    if (notifications.error) throw new Error("Les notifications de validation ne peuvent pas être chargées. Réessayez.");
    const proofRows = proofs.data ?? [];
    const withPreviews = await Promise.all(proofRows.map(async (proof) => {
      const { data: signed, error: signedError } = await context.supabase.storage.from("proofs").createSignedUrl(proof.file_path, 60 * 60);
      return { ...proof, preview_url: signed?.signedUrl ?? null, preview_error: signedError?.message ?? null };
    }));
    return { profile: profile.error ? null : profile.data, proofs: withPreviews, notifications: notifications.data ?? [] };
  });

export const savePlatform = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ platform: z.literal("1Win") }))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("profiles").upsert({ id: context.userId, preferred_platform: data.platform });
    if (error) throw new Error("La préférence ne peut pas être enregistrée.");
    return { saved: true };
  });

export const submitProof = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    if (!(input instanceof FormData)) throw new Error("Fichiers requis.");
    const files = input.getAll("files").filter((f): f is File => f instanceof File);
    if (files.length !== 1) throw new Error("Choisissez une seule photo ou une seule vidéo.");
    for (const file of files) {
      const error = validateProofMeta(file);
      if (error) throw new Error(`${file.name} : ${error}`);
    }
    return { files };
  })
  .handler(async ({ data, context }) => {
    const ensured = await context.supabase.from("profiles").upsert({ id: context.userId }, { onConflict: "id", ignoreDuplicates: true });
    if (ensured.error) throw new Error("Votre profil ne peut pas être préparé. Réessayez.");
    const storage = context.supabase.storage.from("proofs");
    const uploaded: string[] = [];
    try {
      for (const file of data.files) {
        const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
        if (!matchesProofSignature(file.type, bytes)) throw new Error(`${file.name} : le contenu ne correspond pas à son format.`);
        const path = `${context.userId}/${crypto.randomUUID()}`;
        const result = await storage.upload(path, file, { contentType: file.type, upsert: false });
        if (result.error) throw new Error(`Envoi impossible pour « ${file.name} » : ${result.error.message}`);
        uploaded.push(path);
      }
      const rows = data.files.map((file, index) => ({
        user_id: context.userId, file_path: uploaded[index]!, original_name: file.name.slice(0, 255),
        mime_type: file.type, size_bytes: file.size, status: "pending",
      }));
      const inserted = await context.supabase.from("proofs").insert(rows).select("id");
      if (inserted.error) throw new Error(`Fichier envoyé, mais enregistrement impossible : ${inserted.error.message}`);
      return { ids: inserted.data.map((row) => row.id), count: inserted.data.length };
    } catch (error) {
      if (uploaded.length) await storage.remove(uploaded);
      throw error;
    }
  });

/** Tout compte PredictorWin authentifié accède immédiatement aux modules. */
export const getGameAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ game: z.string().min(1).max(64) }))
  .handler(async ({ data, context }) => {
    const email = String(context.claims["email"] ?? "").trim().toLowerCase();
    const isAdmin = PREDICTORWIN_ADMIN_EMAILS.some((admin) => admin === email);
    const { data: allowed, error } = await (context.supabase as any).rpc(
      "predictorwin_has_game_access",
      { p_game: data.game },
    );
    if (error) throw new Error("Le statut d’accès au module ne peut pas être vérifié.");
    const { data: referralData, error: referralError } = await (context.supabase as any).rpc("predictorwin_referral_status");
    if (referralError) throw new Error("Le statut de parrainage ne peut pas être chargé.");
    const referral = (referralData ?? {}) as { referral_count?: number | string | null; referral_code?: string | null };
    return {
      status: allowed ? "approved" as const : "pending" as const,
      referralCount: Number(referral.referral_count ?? 0),
      referralRequired: ["aviator", "jetx", "instant-double"].includes(data.game.toLowerCase()) ? 5 : 0,
      referralCode: referral.referral_code ?? "",
      isAdmin,
    };
  });

/**
 * Enregistre les métadonnées d'un fichier déjà envoyé directement vers Supabase Storage.
 * Le serveur relit le fichier et vérifie sa signature avant de créer la demande.
 */
export const registerUploadedProof = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    filePath: z.string().min(10).max(500),
    originalName: z.string().trim().min(1).max(255),
    mimeType: z.enum(["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "video/quicktime"]),
    sizeBytes: z.number().int().positive().max(50 * 1024 * 1024),
  }))
  .handler(async ({ data, context }) => {
    if (!data.filePath.startsWith(context.userId + "/") || data.filePath.includes("..")) {
      throw new Error("Chemin de fichier invalide.");
    }
    const storage = context.supabase.storage.from("proofs");
    const downloaded = await storage.download(data.filePath);
    if (downloaded.error || !downloaded.data) {
      throw new Error("Le fichier envoyé est introuvable dans le stockage privé. Réessayez l’envoi.");
    }
    if (downloaded.data.size !== data.sizeBytes) {
      await storage.remove([data.filePath]);
      throw new Error("La taille du fichier reçu ne correspond pas au fichier sélectionné.");
    }
    const signature = new Uint8Array(await downloaded.data.slice(0, 16).arrayBuffer());
    if (!matchesProofSignature(data.mimeType, signature)) {
      await storage.remove([data.filePath]);
      throw new Error("Le contenu du fichier ne correspond pas à son format.");
    }
    const inserted = await context.supabase.from("proofs").insert({
      user_id: context.userId,
      file_path: data.filePath,
      original_name: data.originalName,
      mime_type: data.mimeType,
      size_bytes: data.sizeBytes,
      status: "pending",
    }).select("id").single();
    if (inserted.error) {
      await storage.remove([data.filePath]);
      throw new Error("Le fichier est envoyé, mais la demande n’a pas été enregistrée. Réessayez.");
    }
    return { id: inserted.data.id, status: "pending" as const };
  });

