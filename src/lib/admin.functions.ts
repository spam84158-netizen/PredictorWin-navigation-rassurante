import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/direct-middleware";
import { PREDICTORWIN_ADMIN_EMAILS } from "@/lib/admin-access";

function assertAdmin(claims: Record<string, unknown>) {
  const email = typeof claims["email"] === "string" ? claims["email"].toLowerCase().trim() : "";
  const configured = (process.env["PREDICTORWIN_ADMIN_EMAILS"] ?? "")
    .split(",").map((value) => value.toLowerCase().trim()).filter(Boolean);
  const allowed = new Set<string>([...PREDICTORWIN_ADMIN_EMAILS, ...configured]);
  if (!email || !allowed.has(email)) throw new Error("Accès administrateur refusé.");
  return email;
}

export const getAdminProofQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    assertAdmin(context.claims as unknown as Record<string, unknown>);
    const { supabaseAdmin } = await import("@/integrations/supabase/direct-admin.server");
    const { data, error } = await supabaseAdmin.from("proofs")
      .select("id,user_id,file_path,original_name,mime_type,size_bytes,status,created_at,video_url")
      .order("created_at", { ascending: false }).limit(150);
    if (error) throw new Error("La file des preuves ne peut pas être chargée.");
    const userIds = [...new Set((data ?? []).map((proof) => proof.user_id))];
    const users = await Promise.all(userIds.map(async (userId) => {
      const { data: result } = await supabaseAdmin.auth.admin.getUserById(userId);
      return [userId, result.user?.email ?? "E-mail indisponible"] as const;
    }));
    const emails = new Map(users);
    const proofs = await Promise.all((data ?? []).map(async (proof) => {
      if (proof.video_url) return { ...proof, user_email: emails.get(proof.user_id) ?? "E-mail indisponible", preview_url: null };
      const { data: signed } = await supabaseAdmin.storage.from("proofs").createSignedUrl(proof.file_path, 300);
      return { ...proof, user_email: emails.get(proof.user_id) ?? "E-mail indisponible", preview_url: signed?.signedUrl ?? null };
    }));
    return { proofs };
  });

export const reviewProof = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ proofId: z.string().uuid(), status: z.enum(["approved", "rejected"]) }))
  .handler(async ({ data, context }) => {
    assertAdmin(context.claims as unknown as Record<string, unknown>);
    const { supabaseAdmin } = await import("@/integrations/supabase/direct-admin.server");
    const { error } = await supabaseAdmin.from("proofs").update({ status: data.status }).eq("id", data.proofId);
    if (error) throw new Error("La décision n’a pas été enregistrée.");
    return { updated: true, status: data.status };
  });


export const getAdminUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    assertAdmin(context.claims as unknown as Record<string, unknown>);
    const { supabaseAdmin } = await import("@/integrations/supabase/direct-admin.server");
    const db = supabaseAdmin as any;
    const [listed, bans] = await Promise.all([
      supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 100 }),
      db.from("predictorwin_account_bans").select("user_id,reason,created_at"),
    ]);
    if (listed.error) throw new Error("La liste des comptes ne peut pas être chargée.");
    if (bans.error) throw new Error("Les statuts de compte ne peuvent pas être chargés. Exécutez la migration 05.");
    const banned = new Map<string, { reason?: string }>((bans.data ?? []).map((item: any) => [String(item.user_id), { reason: String(item.reason ?? "") }]));
    return {
      users: listed.data.users.map((user) => ({
        id: user.id,
        email: user.email ?? "E-mail indisponible",
        created_at: user.created_at,
        confirmed: Boolean(user.email_confirmed_at),
        banned: banned.has(user.id),
        ban_reason: banned.get(user.id)?.reason ?? "",
      })),
    };
  });

export const setAccountBan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({
    userId: z.string().uuid(),
    banned: z.boolean(),
    reason: z.string().trim().max(500).default(""),
  }))
  .handler(async ({ data, context }) => {
    const adminEmail = assertAdmin(context.claims as unknown as Record<string, unknown>);
    if (data.userId === context.userId) throw new Error("Vous ne pouvez pas bannir votre propre compte.");
    const { supabaseAdmin } = await import("@/integrations/supabase/direct-admin.server");
    const db = supabaseAdmin as any;
    const updated = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      ban_duration: data.banned ? "876000h" : "none",
    });
    if (updated.error) throw new Error("Le statut du compte n’a pas pu être modifié.");
    if (data.banned) {
      const saved = await db.from("predictorwin_account_bans").upsert({
        user_id: data.userId, reason: data.reason, banned_by: adminEmail,
      }, { onConflict: "user_id" });
      if (saved.error) throw new Error("Le compte est bloqué, mais le motif n’a pas été enregistré. Vérifiez la migration 05.");
    } else {
      const removed = await db.from("predictorwin_account_bans").delete().eq("user_id", data.userId);
      if (removed.error) throw new Error("Le compte est réactivé, mais son historique de bannissement n’a pas été nettoyé.");
    }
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
    const adminEmail = assertAdmin(context.claims as unknown as Record<string, unknown>);
    const { supabaseAdmin } = await import("@/integrations/supabase/direct-admin.server");
    const db = supabaseAdmin as any;
    const { error } = await db.from("predictorwin_notifications").insert({
      title: data.title, body: data.body, image_url: data.imageUrl || null, created_by: adminEmail, active: true,
    });
    if (error) throw new Error("La notification n’a pas pu être publiée. Vérifiez la migration 05.");
    return { published: true };
  });

export const getActiveNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = context.supabase as any;
    const { data, error } = await db.from("predictorwin_notifications")
      .select("id,title,body,image_url,created_at").eq("active", true)
      .order("created_at", { ascending: false }).limit(8);
    if (error) throw new Error("Les notifications ne peuvent pas être chargées.");
    return { notifications: data ?? [] };
  });
