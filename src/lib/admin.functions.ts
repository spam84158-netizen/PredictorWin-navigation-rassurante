import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/direct-middleware";

function assertAdmin(claims: Record<string, unknown>) {
  const rawEmail = claims["email"];
  const email = typeof rawEmail === "string" ? rawEmail.toLowerCase().trim() : "";
  const allowed = ["spam84158@gmail.com", "mael91420@gmail.com", "halowedyuiiirei@gmail.com"];
  if (!allowed.includes(email)) throw new Error("Accès administrateur refusé.");
  return email;
}

export const getAdminProofQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    assertAdmin(context.claims as unknown as Record<string, unknown>);
    const db = context.supabase as any;
    const [proofResult, usersResult] = await Promise.all([
      db.from("proofs").select("id,user_id,file_path,original_name,mime_type,size_bytes,status,created_at,video_url").order("created_at", { ascending: false }).limit(150),
      db.rpc("predictorwin_admin_list_users"),
    ]);
    if (proofResult.error) throw new Error("Lecture des preuves impossible : " + proofResult.error.message);
    // A failure in the member-directory RPC must not hide the independent proof queue.
    const emails = new Map((usersResult.data ?? []).map((u: any) => [u.id, u.email]));
    const proofs = await Promise.all((proofResult.data ?? []).map(async (proof: any) => {
      if (proof.video_url) return { ...proof, user_email: emails.get(proof.user_id) ?? "E-mail indisponible", preview_url: null, preview_error: null };
      const { data, error } = await db.storage.from("proofs").createSignedUrl(proof.file_path, 300);
      return { ...proof, user_email: emails.get(proof.user_id) ?? "E-mail indisponible", preview_url: error ? null : data?.signedUrl ?? null, preview_error: error?.message ?? null };
    }));
    return { proofs };
  });

export const reviewProof = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ proofId: z.string().uuid(), status: z.enum(["approved", "rejected"]) }))
  .handler(async ({ data, context }) => {
    assertAdmin(context.claims as unknown as Record<string, unknown>);
    const { data: result, error } = await (context.supabase as any).rpc("predictorwin_admin_review_proof", {
      p_proof_id: data.proofId,
      p_status: data.status,
    });
    if (error) throw new Error("Décision impossible : " + error.message);
    const row = Array.isArray(result) ? result[0] : result;
    if (!row?.proof_id || row.status !== data.status) {
      throw new Error("La décision n’a pas été confirmée par Supabase.");
    }
    return {
      updated: Boolean(row.changed),
      alreadyApplied: !row.changed,
      proofId: row.proof_id,
      userId: row.user_id,
      status: row.status,
      notificationId: row.notification_id ?? null,
    };
  });

export const getAdminUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    assertAdmin(context.claims as unknown as Record<string, unknown>);
    const { data, error } = await (context.supabase as any).rpc("predictorwin_admin_list_users");
    if (error) throw new Error("Liste des comptes impossible : " + error.message);
    return { users: data ?? [] };
  });

export const setAccountBan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ userId: z.string().uuid(), banned: z.boolean(), reason: z.string().trim().max(500).default("") }))
  .handler(async ({ data, context }) => {
    assertAdmin(context.claims as unknown as Record<string, unknown>);
    if (data.userId === context.userId) throw new Error("Vous ne pouvez pas suspendre votre propre compte.");
    const { error } = await (context.supabase as any).rpc("predictorwin_admin_set_ban", {
      target_user_id: data.userId, should_ban: data.banned, ban_reason: data.reason,
    });
    if (error) throw new Error("Modification du compte impossible : " + error.message);
    return { updated: true, banned: data.banned };
  });

export const publishAdminNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    title: z.string().trim().min(1).max(120),
    body: z.string().trim().min(1).max(2000),
    imageUrl: z.string().trim().url().max(2048).refine((value) => value.startsWith("https://"), "L’image doit utiliser HTTPS.").optional().or(z.literal("")),
  }))
  .handler(async ({ data, context }) => {
    const email = assertAdmin(context.claims as unknown as Record<string, unknown>);
    const { error } = await (context.supabase as any).from("predictorwin_notifications").insert({
      title: data.title, body: data.body, image_url: data.imageUrl || null, created_by: email, active: true,
    });
    if (error) throw new Error("Publication impossible : " + error.message);
    return { published: true };
  });

export const getActiveNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as any).from("predictorwin_notifications")
      .select("id,title,body,image_url,created_at").eq("active", true)
      .order("created_at", { ascending: false }).limit(8);
    if (error) throw new Error("Notifications indisponibles : " + error.message);
    return { notifications: data ?? [] };
  });
