import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/direct-middleware";
import { matchesProofSignature } from "@/lib/proof-validation";

const allowedTypes = ["image/jpeg","image/png","image/webp","video/mp4","video/webm","video/quicktime"] as const;
const adminEmails = ["spam84158@gmail.com","mael91420@gmail.com","halowedyuiiirei@gmail.com"];

function assertAdmin(claims: Record<string, unknown>) {
  const email = String(claims['email'] ?? "").trim().toLowerCase();
  if (!adminEmails.includes(email)) throw new Error("Accès administrateur refusé.");
}

export const registerAiMediaUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    storagePath: z.string().min(10).max(500),
    originalName: z.string().trim().min(1).max(255),
    mimeType: z.enum(allowedTypes),
    sizeBytes: z.number().int().positive().max(50 * 1024 * 1024),
    prompt: z.string().max(2000).default(""),
  }))
  .handler(async ({ data, context }) => {
    if (!data.storagePath.startsWith(context.userId + "/") || data.storagePath.includes("..")) {
      throw new Error("Chemin de fichier invalide.");
    }
    const storage = context.supabase.storage.from("predictorwin-ai-uploads");
    const downloaded = await storage.download(data.storagePath);
    if (downloaded.error || !downloaded.data) throw new Error("Le fichier n'a pas été reçu dans le stockage privé.");
    if (downloaded.data.size !== data.sizeBytes) {
      await storage.remove([data.storagePath]);
      throw new Error("La taille du fichier reçu ne correspond pas au fichier sélectionné.");
    }
    const signature = new Uint8Array(await downloaded.data.slice(0, 16).arrayBuffer());
    if (!matchesProofSignature(data.mimeType, signature)) {
      await storage.remove([data.storagePath]);
      throw new Error("Le contenu du fichier ne correspond pas à son format.");
    }
    const inserted = await (context.supabase as any).from("ai_media_uploads").insert({
      user_id: context.userId,
      storage_path: data.storagePath,
      original_name: data.originalName,
      mime_type: data.mimeType,
      size_bytes: data.sizeBytes,
      prompt: data.prompt,
      status: "pending",
    }).select("id").single();
    if (inserted.error) {
      await storage.remove([data.storagePath]);
      throw new Error("Fichier reçu, mais son enregistrement a échoué : " + inserted.error.message);
    }
    return { id: inserted.data.id, status: "pending" as const };
  });

export const getMyAiMedia = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as any).from("ai_media_uploads")
      .select("id,original_name,mime_type,size_bytes,prompt,status,created_at,storage_path")
      .eq("user_id", context.userId).order("created_at", { ascending: false }).limit(30);
    if (error) throw new Error("Historique des fichiers indisponible.");
    const items = await Promise.all((data ?? []).map(async (item: any) => {
      const signed = await context.supabase.storage.from("predictorwin-ai-uploads").createSignedUrl(item.storage_path, 3600);
      if (signed.error || !signed.data?.signedUrl) {
        throw new Error("Aperçu impossible pour " + item.original_name + " : " + (signed.error?.message ?? "URL signée absente."));
      }
      return { ...item, previewUrl: signed.data.signedUrl };
    }));
    return { items };
  });

export const getAdminAiMedia = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    assertAdmin(context.claims as unknown as Record<string, unknown>);
    const db = context.supabase as any;
    const [media, users] = await Promise.all([
      db.from("ai_media_uploads").select("id,user_id,storage_path,original_name,mime_type,size_bytes,prompt,status,admin_note,created_at,reviewed_at").order("created_at", { ascending: false }).limit(250),
      db.rpc("predictorwin_admin_list_users"),
    ]);
    if (media.error) throw new Error("Lecture des fichiers IA impossible : " + media.error.message);
    // Keep media moderation available even if the independent member-directory RPC fails.
    const emails = new Map((users.data ?? []).map((u: any) => [u.id, u.email]));
    const items = await Promise.all((media.data ?? []).map(async (item: any) => {
      const signed = await db.storage.from("predictorwin-ai-uploads").createSignedUrl(item.storage_path, 3600);
      return { ...item, userEmail: emails.get(item.user_id) ?? "E-mail indisponible", previewUrl: signed.error ? null : signed.data?.signedUrl ?? null, previewError: signed.error?.message ?? null };
    }));
    const senderMap = new Map<string, { userId: string; email: string; fileCount: number; lastSentAt: string }>();
    for (const item of items) {
      const current = senderMap.get(item.user_id);
      if (current) current.fileCount += 1;
      else senderMap.set(item.user_id, { userId: item.user_id, email: item.userEmail, fileCount: 1, lastSentAt: item.created_at });
    }
    return { items, senders: [...senderMap.values()] };
  });

export const reviewAiMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid(), status: z.enum(["reviewed","rejected"]), note: z.string().max(1000).default("") }))
  .handler(async ({ data, context }) => {
    assertAdmin(context.claims as unknown as Record<string, unknown>);
    const db = context.supabase as any;
    const { data: updated, error } = await db.from("ai_media_uploads").update({
      status: data.status, admin_note: data.note, reviewed_at: new Date().toISOString(),
    }).eq("id", data.id).eq("status", "pending").select("id,user_id,status").maybeSingle();
    if (error) throw new Error("Mise à jour du statut impossible : " + error.message);
    if (updated) return { updated: true, id: updated.id, userId: updated.user_id, status: updated.status };
    const { data: existing, error: readError } = await db.from("ai_media_uploads")
      .select("id,user_id,status").eq("id", data.id).maybeSingle();
    if (readError) throw new Error("Vérification du statut impossible : " + readError.message);
    if (!existing) throw new Error("Ce fichier n’existe plus ou n’est pas accessible.");
    if (existing.status === data.status) return { updated: false, alreadyApplied: true, id: existing.id, userId: existing.user_id, status: existing.status };
    throw new Error("Ce fichier a déjà été traité. Actualisez la liste avant de continuer.");
  });
