import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/direct-middleware";

export const getReferralStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as any).rpc("predictorwin_referral_status");
    if (error || !data) throw new Error("Votre progression de parrainage ne peut pas être chargée.");
    return {
      code: String(data.referral_code ?? ""),
      count: Number(data.referral_count ?? 0),
      required: 5,
      unlocked: Number(data.referral_count ?? 0) >= 5,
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
