import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/direct-middleware";

// Le parrainage n'est plus une condition d'accès à la formation.
export const getReferralStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => ({ code: "", count: 0, required: 0, unlocked: true }));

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
