import type { GameId } from "@/lib/engine/games";

/** Vidéos explicatives facultatives par jeu. Voir public/catalogue-media/README.md. */
export const catalogueMedia: Partial<Record<GameId, { videoUrl: string; title: string }>> = {
  "lucky-jet": { videoUrl: "", title: "Démonstration Lucky Jet" },
  aviator: { videoUrl: "", title: "Démonstration Aviator" },
  jetx: { videoUrl: "", title: "Démonstration JetX" },
  spaceman: { videoUrl: "", title: "Démonstration Spaceman" },
  mines: { videoUrl: "", title: "Démonstration Mines" },
  towers: { videoUrl: "", title: "Démonstration Towers" },
  "instant-double": { videoUrl: "", title: "Démonstration Instant Double" },
  "gates-of-olympus": { videoUrl: "", title: "Démonstration Gates of Olympus" },
};
