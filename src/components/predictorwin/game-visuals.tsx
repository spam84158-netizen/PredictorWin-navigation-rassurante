import { Orbit, Rocket, Satellite, Zap, Crown, Layers } from "lucide-react";
import lucky from "@/assets/lucky-jet.png.asset.json";
import aviator from "@/assets/aviator.png.asset.json";
import mines from "@/assets/mines.png.asset.json";
import towers from "@/assets/towers.png.asset.json";
import double from "@/assets/instant-double.png.asset.json";
import olympus from "@/assets/gates-of-olympus.png.asset.json";
import type { GameId } from "@/lib/engine/games";

const images: Partial<Record<GameId, string>> = {
  "lucky-jet": lucky.url,
  aviator: aviator.url,
  mines: mines.url,
  towers: towers.url,
  "instant-double": double.url,
  "gates-of-olympus": olympus.url,
};

/** Visuel d'un jeu : capture réelle quand elle existe, sinon une illustration PredictorWin. */
export function GameVisual({ id, name, eager = false }: { id: GameId; name: string; eager?: boolean }) {
  const src = images[id];
  if (src)
    return (
      <span className="game-visual">
        <img className="game-visual-glow" src={src} alt="" aria-hidden="true" loading={eager ? "eager" : "lazy"} />
        <img className="game-visual-img" src={src} alt={`Visuel du jeu ${name}`} loading={eager ? "eager" : "lazy"} />
      </span>
    );
  return (
    <span className={`game-visual game-visual-drawn drawn-${id}`} role="img" aria-label={`Illustration PredictorWin pour ${name}`}>
      {id === "jetx" ? <Rocket size={46} strokeWidth={1.4} /> :
       id === "spaceman" ? <Satellite size={46} strokeWidth={1.4} /> :
       id === "instant-double" ? <Zap size={46} strokeWidth={1.4} /> :
       id === "gates-of-olympus" ? <Crown size={46} strokeWidth={1.4} /> :
       id === "towers" ? <Layers size={46} strokeWidth={1.4} /> :
       <Orbit size={46} strokeWidth={1.4} />}
    </span>
  );
}
