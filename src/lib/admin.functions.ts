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
