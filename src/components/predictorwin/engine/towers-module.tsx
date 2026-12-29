import { Layers, Play, ShieldCheck, Target } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { GameDef } from "@/lib/engine/games";
import { TOWER_PRESETS, towersLadder, type LadderStep } from "@/lib/engine/ladder";
import { assessNonCrashTemporal, waitForAnalysisDuration, type TemporalAssessment } from "@/lib/engine/timing";
import { useGameData } from "@/hooks/use-game-data";
import {
  DataLoadStatus,
  AnalysisPipeline,
  GameIdentityStrip,
  TemporalResultCard,
  type PipelineStage,
} from "./analysis-shell";

const fmt = (value: number, digits = 2) => (Number.isFinite(value) ? value.toFixed(digits).replace(".", ",") : "—");
const pct = (value: number) => `${(value * 100).toFixed(2).replace(".", ",")} %`;

interface TowersResult {
  ladder: LadderStep[];
  main: LadderStep;
  safe: LadderStep;
  columns: number;
  safePerFloor: number;
  levels: number;
  temporal: TemporalAssessment;
  processingMs: number;
  analysisId: string;
  completedAt: number;
}

export function TowersModule({ game }: { game: GameDef }) {
  const data = useGameData(game.id);
  const [presetId, setPresetId] = useState("moyen");
  const [levels, setLevels] = useState(8);
  const [target, setTarget] = useState(Math.min(8, game.defaultTarget));
  const [safety, setSafety] = useState(Math.min(game.defaultTarget, game.defaultSafety));
  const [roundSeconds, setRoundSeconds] = useState(game.defaultRoundSeconds);
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [scanFloor, setScanFloor] = useState<number>(0);
  const [result, setResult] = useState<TowersResult | null>(null);

  const preset = TOWER_PRESETS.find((item) => item.id === presetId) ?? TOWER_PRESETS[0]!;
  const rtp = game.rtp ?? 0.97;
  const busy = stage !== "idle" && stage !== "done";

  const runAnalysis = async () => {
    if (busy) return;
    setResult(null);
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    const launchedAt = Date.now();
    const analysisId = crypto.randomUUID();

    setStage("data");
    await new Promise((r) => window.requestAnimationFrame(() => r(undefined)));

    setStage("history");
    const ladder = towersLadder(levels, preset.columns, preset.safe, rtp);
    const main = ladder[Math.min(levels, Math.max(1, target)) - 1]!;
    const safe = ladder[Math.min(levels, Math.max(1, Math.min(safety, target))) - 1]!;

    // Balayage réel de la tour étage par étage (de bas en haut)
    setStage("compute");
    const stepDelay = Math.max(40, Math.min(90, Math.round(450 / Math.max(1, levels))));
    for (let fl = 1; fl <= levels; fl++) {
      setScanFloor(fl);
      await new Promise((r) => window.setTimeout(r, stepDelay));
    }
    setScanFloor(0);

    setStage("timing");
    const temporal = assessNonCrashTemporal({
      game,
      launchedAt,
      cadenceSeconds: roundSeconds,
      cadenceMeasured: false,
      eventProbabilityPerRound: main.survival,
    });

    await waitForAnalysisDuration(launchedAt);
    const completedAt = Date.now();

    // Sans état secret du fournisseur, aucune colonne gagnante ne peut être identifiée.
    try {
      await data.recordRun(
        0,
        {
          resume: `${preset.label} · objectif ${main.step} étage(s) · sécurité ${safe.step} étage(s) · survie ${pct(main.survival)}`,
          analysisId, completedAt, launchedAt, targetAt: null, heureCible: null, heureCibleMode: "aucune_estimation_disponible",
          preset: presetId,
          niveaux: levels,
          objectif: main.step,
          securite: safe.step,
          probabiliteSurvie: Math.round(main.survival * 10000) / 100,
          simulation: false,
        },
        false,
      );
      const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
      const processingMs = Math.max(0.1, t1 - t0);
      setResult({
        ladder,
        main,
        safe,
        columns: preset.columns,
        safePerFloor: preset.safe,
        levels,
        temporal,
        processingMs,
        analysisId,
        completedAt,
      });
      setStage("done");
      toast.success("Analyse Towers enregistrée");
    } catch {
      setStage("idle");
      toast.error("Analyse calculée, mais son enregistrement n’a pas été confirmé. Aucun résultat n’est publié.");
    }
  };

  // Ordre d'affichage de haut en bas (étage N au sommet, étage 1 à la base)
  const previewLadder = towersLadder(levels, preset.columns, preset.safe, rtp);
  const displayFloors = [...previewLadder].reverse();

  return (
    <main className="engine-page pw-v4-page pw-analysis-page pw-accent-towers">
      <GameIdentityStrip game={game} dataCount={levels} sourceLabel="Étages" />
      <DataLoadStatus loading={data.loading} error={data.error} onRetry={data.retry} />

      <section className="pw-v4-panel">
        <div className="pw-v4-panel-head">
          <span className="pw-v4-kicker">STRUCTURE VERTICALE · {preset.label.toUpperCase()}</span>
          <h2>Configurer la tour</h2>
        </div>

        <div className="pw-v4-config-grid">
          <label className="pw-v4-input-box">
            <span>
              <Layers size={13} /> Difficulté
            </span>
            <select
              disabled={busy}
              value={presetId}
              onChange={(e) => {
                setPresetId(e.target.value);
                setResult(null);
                setStage("idle");
              }}
            >
              {TOWER_PRESETS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>

          <label className="pw-v4-input-box">
            <span>Nombre d’étages</span>
            <div className="pw-v4-input-wrap">
              <input
                type="number"
                min={2}
                max={15}
                disabled={busy}
                value={levels}
                onChange={(e) => {
                  const next = Math.min(15, Math.max(2, Number(e.target.value) || 2));
                  setLevels(next);
                  setTarget((c) => Math.min(c, next));
                  setSafety((c) => Math.min(c, next));
                  setResult(null);
                  setStage("idle");
                }}
              />
              <b>ét.</b>
            </div>
          </label>

          <label className="pw-v4-input-box">
            <span>
              <Target size={13} /> Objectif principal
            </span>
            <div className="pw-v4-input-wrap">
              <input
                type="number"
                min={1}
                max={levels}
                disabled={busy}
                value={target}
                onChange={(e) => {
                  const next = Math.min(levels, Math.max(1, Number(e.target.value) || 1));
                  setTarget(next);
                  setSafety((c) => Math.min(c, next));
                  setResult(null);
                  setStage("idle");
                }}
              />
              <b>/ {levels}</b>
            </div>
          </label>

          <label className="pw-v4-input-box">
            <span>
              <ShieldCheck size={13} /> Palier sécurité
            </span>
            <div className="pw-v4-input-wrap">
              <input
                type="number"
                min={1}
                max={target}
                disabled={busy}
                value={safety}
                onChange={(e) => {
                  setSafety(Math.min(target, Math.max(1, Number(e.target.value) || 1)));
                  setResult(null);
                  setStage("idle");
                }}
              />
              <b>/ {target}</b>
            </div>
          </label>

          <label className="pw-v4-input-box">
            <span>Durée moyenne partie</span>
            <div className="pw-v4-input-wrap">
              <input
                type="number"
                min={5}
                max={180}
                disabled={busy}
                value={roundSeconds}
                onChange={(e) =>
                  setRoundSeconds(Math.min(180, Math.max(5, Number(e.target.value) || 15)))
                }
              />
              <b>s</b>
            </div>
          </label>
        </div>

        <div className="pw-v4-towers-layout">
          <div className="pw-v4-tower-shell" aria-label="Tour verticale étage par étage">
            {displayFloors.map((floor) => {
              const isTarget = floor.step === target;
              const isSafety = floor.step === Math.min(safety, target);
              const isScanning = scanFloor === floor.step;
              const isScanned = scanFloor >= floor.step || result != null;
              return (
                <div
                  key={floor.step}
                  className={`pw-v4-tower-row ${isTarget ? "is-target" : ""} ${
                    isSafety ? "is-safety" : ""
                  } ${isScanning ? "is-scanning" : ""} ${isScanned ? "is-scanned" : ""}`}
                >
                  <div className="pw-v4-tower-floor-num">
                    <strong>E{floor.step}</strong>
                    {isTarget && <span className="pw-v4-floor-tag">Cible</span>}
                    {!isTarget && isSafety && <span className="pw-v4-floor-tag is-safe">Séc.</span>}
                  </div>
                  <div
                    className="pw-v4-tower-cells"
                    style={{ gridTemplateColumns: `repeat(${preset.columns}, minmax(0, 1fr))` }}
                  >
                    {Array.from({ length: preset.columns }, (_, col) => (
                      <div key={col} className="pw-v4-tower-cell">
                        <span aria-hidden="true" />
                      </div>
                    ))}
                  </div>
                  <div className="pw-v4-tower-floor-meta pw-v4-mono">
                    <strong>{fmt(floor.payoutMultiplier)}×</strong>
                    <small>{pct(floor.survival)}</small>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pw-v4-towers-side">
            <div className="pw-v4-live-mini-stats">
              <div>
                <small>Chance / étage</small>
                <strong>{pct(preset.safe / preset.columns)}</strong>
              </div>
              <div>
                <small>Objectif E{target}</small>
                <strong>{pct(previewLadder[target - 1]?.survival ?? 0)}</strong>
              </div>
              <div>
                <small>Sécurité E{Math.min(safety, target)}</small>
                <strong>{pct(previewLadder[Math.min(safety, target) - 1]?.survival ?? 0)}</strong>
              </div>
              <div>
                <small>Multiplicateur cible</small>
                <strong>{fmt(previewLadder[target - 1]?.payoutMultiplier ?? 1)}×</strong>
              </div>
            </div>

            <button
              type="button"
              className="launch-button"
              onClick={() => void runAnalysis()}
              disabled={busy}
            >
              <span className="launch-glow" />
              <Play size={17} />
              {busy ? "ANALYSE EN COURS…" : "LANCER L’ANALYSE"}
            </button>
            <AnalysisPipeline stage={stage} processingMs={result?.processingMs} />
          </div>
        </div>
      </section>

      {result && (
        <TemporalResultCard
          game={game}
          analysisId={result.analysisId}
          temporal={result.temporal}
          resultHeadline={`Objectif étage E${result.main.step}`}
          resultDetail={`Survie théorique : ${pct(result.main.survival)} · ${game.rtpNote}. Les colonnes ne sont pas prédictibles sans résultat secret vérifié.`}
          multiplierValue={`${fmt(result.main.payoutMultiplier)}×`}
          multiplierLabel="Multiplicateur objectif"
          processingMs={result.processingMs}
          completedAt={result.completedAt}
          onRelaunch={() => void runAnalysis()}
          relaunchDisabled={busy}
        >
          <div className="pw-analysis-launch-time">
            <span>Cote par défaut · objectif choisi</span>
            <strong>{fmt(result.main.payoutMultiplier)}×</strong>
          </div>
          <div className="pw-analysis-launch-time">
            <span>Cote pro · palier supérieur</span>
            <strong>{fmt(result.ladder[Math.min(result.levels, result.main.step + 1) - 1]?.payoutMultiplier ?? result.main.payoutMultiplier)}×</strong>
          </div>
          <p className="pw-mines-reference-note">La cote pro correspond au palier immédiatement supérieur lorsqu’il existe ; elle augmente le risque et ne révèle pas la colonne gagnante.</p>
          <div className="pw-analysis-tower-result" aria-label="Représentation des étages et colonnes">
            {result.ladder.slice().reverse().map((floor) => (
              <div className={`pw-analysis-tower-floor ${floor.step === result.main.step ? "is-target" : ""}`} key={floor.step}>
                <strong>E{floor.step}</strong>
                <div style={{ gridTemplateColumns: `repeat(${result.columns}, minmax(0, 1fr))` }}>{Array.from({ length: result.columns }, (_, column) => <i key={column} aria-hidden="true" />)}</div>
                <span>{fmt(floor.payoutMultiplier)}×</span>
              </div>
            ))}
          </div>
        </TemporalResultCard>
      )}
    </main>
  );
}
