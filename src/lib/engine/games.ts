/** Registre des jeux : chaque jeu a son propre module d'analyse. */
export const ENGINE_VERSION = "PW-Engine 2.0";

export type GameFamily = "crash" | "mines" | "towers" | "journal";

export interface GameDef {
  id: GameId;
  name: string;
  family: GameFamily;
  kicker: string;
  tagline: string;
  /** Taux de retour annoncé par l'éditeur, entre 0 et 1, ou null s'il varie selon la table. */
  rtp: number | null;
  rtpNote: string;
  editor: string;
  defaultTarget: number;
  defaultSafety: number;
  /** Durée moyenne d'un tour utilisée tant qu'aucune cadence n'est mesurée (hypothèse modifiable). */
  defaultRoundSeconds: number;
  tone: string;
}

export const GAME_IDS = [
  "lucky-jet",
  "aviator",
  "jetx",
  "spaceman",
  "mines",
  "towers",
  "instant-double",
  "gates-of-olympus",
] as const;
export type GameId = (typeof GAME_IDS)[number];

export const GAMES: readonly GameDef[] = [
  {
    id: "lucky-jet",
    name: "Lucky Jet",
    family: "crash",
    kicker: "CRASH",
    tagline: "Fenêtres horaires, cote cible et assurance calculées sur vos tours.",
    rtp: 0.97,
    rtpNote: "97 % annoncé par l'éditeur",
    editor: "1win Games",
    defaultTarget: 4,
    defaultSafety: 2,
    defaultRoundSeconds: 22,
    tone: "lucky",
  },
  {
    id: "aviator",
    name: "Aviator",
    family: "crash",
    kicker: "CRASH",
    tagline: "Distribution des multiplicateurs, séries et cotes calculées automatiquement.",
    rtp: 0.97,
    rtpNote: "97 % annoncé par l'éditeur",
    editor: "Spribe",
    defaultTarget: 3,
    defaultSafety: 1.5,
    defaultRoundSeconds: 24,
    tone: "aviator",
  },
  {
    id: "jetx",
    name: "JetX",
    family: "crash",
    kicker: "CRASH",
    tagline: "Analyse des paliers et comparaison au modèle de référence.",
    rtp: 0.97,
    rtpNote: "97 % annoncé par l'éditeur",
    editor: "SmartSoft",
    defaultTarget: 3,
    defaultSafety: 1.8,
    defaultRoundSeconds: 26,
    tone: "jetx",
  },
  {
    id: "spaceman",
    name: "Spaceman",
    family: "crash",
    kicker: "CRASH",
    tagline: "Double cote 50/50 : cote de sécurité et cote cible calculées automatiquement.",
    rtp: 0.965,
    rtpNote: "96,5 % annoncé par l'éditeur",
    editor: "Pragmatic Play",
    defaultTarget: 5,
    defaultSafety: 2,
    defaultRoundSeconds: 28,
    tone: "spaceman",
  },
  {
    id: "mines",
    name: "Mines",
    family: "mines",
    kicker: "GRILLE 5 × 5",
    tagline: "Plateau 5 × 5 et réglages Mines Classic : 1, 3, 5 ou 7 pièges.",
    rtp: null,
    rtpNote: "Non confirmé sur la fiche 1win consultée",
    editor: "1win Games",
    defaultTarget: 4,
    defaultSafety: 2,
    defaultRoundSeconds: 30,
    tone: "mines",
  },
  {
    id: "towers",
    name: "Towers",
    family: "towers",
    kicker: "ÉTAGES",
    tagline: "Risque cumulé étage après étage et point de sortie conseillé.",
    rtp: 0.97,
    rtpNote: "Varie selon la table : réglable",
    editor: "Selon l'opérateur",
    defaultTarget: 4,
    defaultSafety: 2,
    defaultRoundSeconds: 30,
    tone: "towers",
  },
  {
    id: "instant-double",
    name: "Instant Double",
    family: "journal",
    kicker: "INSTANTANÉ",
    tagline: "Journal de session : fréquence de gain réelle et retour mesuré.",
    rtp: null,
    rtpNote: "Non publié : mesuré sur votre journal",
    editor: "Selon l'opérateur",
    defaultTarget: 2,
    defaultSafety: 2,
    defaultRoundSeconds: 15,
    tone: "double",
  },
  {
    id: "gates-of-olympus",
    name: "Gates of Olympus",
    family: "journal",
    kicker: "SLOTS",
    tagline: "Retour mesuré, volatilité et séries sans gain de vos sessions.",
    rtp: 0.945,
    rtpNote: "94,50 % indiqué par la fiche 1win de la version standard ; confirmer la variante active",
    editor: "Pragmatic Play",
    defaultTarget: 2,
    defaultSafety: 2,
    defaultRoundSeconds: 6,
    tone: "olympus",
  },
];

export function getGame(id: string): GameDef | undefined {
  return GAMES.find((g) => g.id === id);
}

export function isGameId(id: string): id is GameId {
  return (GAME_IDS as readonly string[]).includes(id);
}
