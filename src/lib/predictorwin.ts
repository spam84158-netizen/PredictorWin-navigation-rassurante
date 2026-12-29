export const partnerLinks = [
  { name: "Lien principal", url: "https://1win.ci/?open=register&p=e5pd" },
  { name: "Lien alternatif", url: "https://1win.ci/casino?p=azpi" },
] as const;
export const promoCodes = ["1w_30803", "1w_54677"] as const;
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--:--";
  const s = Math.floor(seconds);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
export function pageHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} | PredictorWin` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} | PredictorWin` },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}
