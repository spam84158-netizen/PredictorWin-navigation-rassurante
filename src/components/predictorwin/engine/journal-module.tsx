import { useState } from "react";
import type { GameDef } from "@/lib/engine/games";
import { useGameData } from "@/hooks/use-game-data";
import { GameIdentityStrip, gameProfile } from "./analysis-shell";
import { JournalPanel } from "./journal-panel";

export function JournalModule({ game }: { game: GameDef }) {
  const data = useGameData(game.id);
  const [computedAt] = useState(() => Date.now());
  const profile = gameProfile(game.id);
  return (
    <main className={`engine-page pw-v4-page pw-analysis-page ${profile.accentClass}`}>
      <GameIdentityStrip game={game} dataCount={data.rounds.length} sourceLabel="Entrées" />
      <JournalPanel game={game} data={data} computedAt={computedAt} />
    </main>
  );
}
