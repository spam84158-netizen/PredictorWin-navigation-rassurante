import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/direct-middleware";

// Contrôle serveur du déblocage de la formation : 15 inscriptions confirmées, avec exemption admin.
export const getReferralStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as any).rpc("predictorwin_training_access");
    if (error) throw new Error("Le lien de parrainage ne peut pas être chargé.");
    const row = (data ?? {}) as { referral_code?: string | null; referral_count?: number | string | null; required?: number | null; unlocked?: boolean | null };
    return {
      code: row.referral_code ?? "",
      count: Number(row.referral_count ?? 0),
      required: Number(row.required ?? 15),
      unlocked: Boolean(row.unlocked),
    };
  });

export const claimReferralCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ code: z.string().trim().min(5).max(32) }))
  .handler(async ({ data, context }) => {
    const { data: claimed, error } = await (context.supabase as any)
      .rpc("predictorwin_claim_referral_code", { p_code: data.code.toUpperCase() });
    if (error) throw new Error("Ce code de parrainage n’a pas pu être vérifié.");
    if (!claimed) throw new Error("Code invalide ou déjà associé à votre compte.");
    return { claimed: true };
  });
