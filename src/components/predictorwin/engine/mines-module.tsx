import { useState } from "react";
import { Play } from "lucide-react";
import type { GameDef } from "@/lib/engine/games";
import { minesLadder } from "@/lib/engine/ladder";
import { assessNonCrashTemporal } from "@/lib/engine/timing";
import {
  AnalysisPipeline,
  GameIdentityStrip,
  TemporalResultCard,
  type PipelineStage,
} from "./analysis-shell";

export function MinesModule({ game }: { game: GameDef }) {
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [result, setResult] = useState<ReturnType<typeof assessNonCrashTemporal> | null>(null);
  const [code, setCode] = useState("—");

  const runAnalysis = async () => {
    if (stage !== "idle" && stage !== "done") return;
    setResult(null);
    setStage("compute");
    await new Promise<void>((resolve) => window.setTimeout(resolve, 850));
    const ladder = minesLadder(3, game.rtp ?? 0.97, 25);
    const target = ladder[3] ?? ladder[0];
    if (!target) {
      setStage("idle");
      return;
    }
    const temporal = assessNonCrashTemporal({
      game,
      launchedAt: Date.now(),
      cadenceSeconds: game.defaultRoundSeconds,
      cadenceMeasured: false,
      eventProbabilityPerRound: target.survival,
    });
    setCode(`${target.payoutMultiplier.toFixed(2)}×`);
    setResult(temporal);
    setStage("done");
  };

  const busy = stage !== "idle" && stage !== "done";
  return (
    <main className="engine-page pw-v4-page pw-accent-mines">
      <GameIdentityStrip game={game} />
      <section className="pw-v4-panel pw-mines-simple-panel">
        <button type="button" className="launch-button" onClick={() => void runAnalysis()} disabled={busy}>
          <span className="launch-glow" />
          <Play size={17} />
          {busy ? "ANALYSE EN COURS…" : result ? "RELANCER L’ANALYSE" : "LANCER L’ANALYSE"}
        </button>
        <AnalysisPipeline stage={stage} />
      </section>
      {result && (
        <TemporalResultCard
          game={game}
          temporal={result}
          resultHeadline={code}
          multiplierValue={code}
          multiplierLabel="Code"
          onRelaunch={() => void runAnalysis()}
          relaunchDisabled={busy}
        />
      )}
    </main>
  );
}
