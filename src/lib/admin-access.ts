export const PREDICTORWIN_ADMIN_EMAILS = [
  "spam84158@gmail.com",
  "mael91420@gmail.com",
  "halowedyuiiirei@gmail.com",
] as const;

export function isPredictorWinAdmin(email: string | null | undefined): boolean {
  return Boolean(email && PREDICTORWIN_ADMIN_EMAILS.includes(email.trim().toLowerCase() as (typeof PREDICTORWIN_ADMIN_EMAILS)[number]));
}
