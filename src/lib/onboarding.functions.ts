import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/direct-middleware";
import { validateProofMeta, matchesProofSignature, normalizeVideoUrl, latestProofStatus } from "./proof-validation";
export const getOnboarding = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [profile, proofs] = await Promise.all([
      context.supabase
        .from("profiles")
        .select("preferred_platform")
        .eq("id", context.userId)
        .maybeSingle(),
      context.supabase
        .from("proofs")
        .select("id,original_name,status,created_at,file_path,mime_type")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(20),
    ]);
    if (profile.error || proofs.error) throw new Error("Votre parcours ne peut pas être chargé.");
    const proofRows = proofs.data ?? [];
    const withPreviews = await Promise.all(proofRows.map(async (proof) => {
      const { data: signed } = await context.supabase.storage.from("proofs").createSignedUrl(proof.file_path, 60 * 60);
      return { ...proof, preview_url: signed?.signedUrl ?? null };
    }));
    return { profile: profile.data, proofs: withPreviews };
  });
export const savePlatform = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ platform: z.literal("1Win") }))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("profiles")
      .upsert({ id: context.userId, preferred_platform: data.platform });
    if (error) throw new Error("La préférence ne peut pas être enregistrée.");
    return { saved: true };
  });
export const submitProof = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => {
    if (!(input instanceof FormData)) throw new Error("Fichiers requis.");
    const files = input.getAll("files").filter((f): f is File => f instanceof File);
    const videoUrl = normalizeVideoUrl(String(input.get("videoUrl") ?? ""));
    if ((!files.length && !videoUrl) || files.length > 10) throw new Error("Choisissez jusqu’à 10 fichiers ou ajoutez un lien vidéo.");
    if (files.reduce((total, file) => total + file.size, 0) > 100 * 1024 * 1024) throw new Error("La taille totale des preuves doit rester sous 100 Mo.");
    for (const file of files) {
      const error = validateProofMeta(file);
      if (error) throw new Error(`${file.name} : ${error}`);
    }
    return { files, videoUrl };
  })
  .handler(async ({ data, context }) => {
    const ensured = await context.supabase
      .from("profiles")
      .upsert({ id: context.userId }, { onConflict: "id", ignoreDuplicates: true });
    if (ensured.error) throw new Error("Votre profil ne peut pas être préparé. Réessayez.");
    const storage = context.supabase.storage.from("proofs");
    const uploaded: string[] = [];
    try {
      for (const file of data.files) {
        const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
        if (!matchesProofSignature(file.type, bytes)) throw new Error(`${file.name} : le contenu ne correspond pas à son format.`);
        const path = `${context.userId}/${crypto.randomUUID()}`;
        const result = await storage.upload(path, file, { contentType: file.type, upsert: false });
        if (result.error) throw new Error(`Échec de l’import de ${file.name}.`);
        uploaded.push(path);
      }
      const rows = data.files.map((file, index) => ({
        user_id: context.userId,
        file_path: uploaded[index]!,
        original_name: file.name.slice(0, 255),
        mime_type: file.type,
        size_bytes: file.size,
        status: "pending",
      }));
      const linked = data.videoUrl ? [{ user_id: context.userId, file_path: `${context.userId}/links/${crypto.randomUUID()}`, original_name: "Lien vidéo de vérification", mime_type: "video/mp4", size_bytes: 1, status: "pending", video_url: data.videoUrl }] : [];
      const inserted = await context.supabase.from("proofs").insert([...rows, ...linked]).select("id");
      if (inserted.error) throw new Error("Les preuves n’ont pas été enregistrées. Réessayez.");
      return { ids: inserted.data.map((row) => row.id), count: inserted.data.length };
    } catch (error) {
      if (uploaded.length) await storage.remove(uploaded);
      throw error;
    }
  });


/**
 * Accès aux moteurs : la dernière preuve envoyée doit avoir été approuvée.
 * Le statut est lu côté serveur ; un utilisateur ne peut pas s'auto-approuver.
 */
export const getGameAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("proofs")
      .select("status,created_at")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error("Le statut de votre inscription ne peut pas être vérifié.");
    return { status: latestProofStatus(data ?? []) };
  });
