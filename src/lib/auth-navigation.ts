export function safeReturnTo(value: unknown): string {
  if (typeof value !== "string") return "/plateformes";
  if (["/plateformes", "/inscription", "/espace"].includes(value) || /^\/jeux\/[a-z0-9-]+$/.test(value)) return value;
  return "/plateformes";
}
