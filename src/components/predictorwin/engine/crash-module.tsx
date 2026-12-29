import {
  BarChart3,
  CloudDownload,
  Play,
  ShieldAlert,
  ShieldCheck,
  Target,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import {
  analyzeCrash,
  autoCotes,
  MIN_RELIABLE_ROUNDS,
  simulateCrash,
  type AutoCotes,
  type CrashReport,
} from "@/lib/engine/crash";
import type { GameDef } from "@/lib/engine/games";
import { assessCrashTemporal, type TemporalAssessment } from "@/lib/engine/timing";
import { fetchExternalCrashRounds, fetchJetxPublicStats } from "@/lib/external-data.functions";
import { useGameData } from "@/hooks/use-game-data";
import {
  AnalysisPipeline,
  GameIdentityStrip,
  TemporalResultCard,
  gameProfile,
  type PipelineStage,
} from "./analysis-shell";
import { Card, RoundsPanel } from "./parts";
import { AdvancedPanel } from "./advanced-panel";
import { OptimizerPanel } from "./optimizer-panel";

const fmt = (value: number, digits = 2) =>
  Number.isFinite(value) ? value.toFixed(digits).replace(".", ",") : "—";
const pct = (value: number) => `${(value * 100).toFixed(1).replace(".", ",")} %`;

interface CrashAnalysisOutput {
  report: CrashReport;
  temporal: TemporalAssessment;
  processingMs: number;
  simulation: boolean;
  cotes: AutoCotes;
}

export function CrashModule({ game }: { game: GameDef }) {
  const data = useGameData(game.id);
  const fetchLive = useServerFn(fetchExternalCrashRounds);
  const fetchJetx = useServerFn(fetchJetxPublicStats);
  const profile = gameProfile(game.id);

  // Aucune saisie : le moteur choisit les cotes depuis l'historique.
  const roundSeconds = game.defaultRoundSeconds;
  const split = 0.5;
  const [stage, setStage] = useState<PipelineStage>("idle");
  const [simulation, setSimulation] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [publicStatsNote, setPublicStatsNote] = useState<string | null>(null);
  const [output, setOutput] = useState<CrashAnalysisOutput | null>(null);

  const simulatedRounds = useMemo(
    () =>
      simulation ? simulateCrash(120, game.rtp ?? 0.97, 20261229, Date.now(), roundSeconds) : [],
    [simulation, game.rtp, roundSeconds],
  );
  const rounds = useMemo(
    () =>
      simulation
        ? simulatedRounds
        : data.rounds.map((round) => ({ value: round.value, at: round.at })),
    [simulation, simulatedRounds, data.rounds],
  );

  const liveCotes = useMemo(
    () => autoCotes(rounds.map((r) => r.value), game.rtp ?? 0.97),
    [rounds, game.rtp],
  );
  const target = output?.cotes.target ?? liveCotes.target;
  const safeSafety = output?.cotes.safety ?? liveCotes.safety;
  const busy = stage !== "idle" && stage !== "done";

  const previewReport = useMemo(
    () =>
      analyzeCrash(rounds, {
        rtp: game.rtp ?? 0.97,
        target,
        safety: safeSafety,
        split,
        roundSeconds,
        now: Date.now(),
      }),
    [rounds, game.rtp, target, safeSafety, split, roundSeconds],
  );

  const syncExternal = async () => {
    setSyncing(true);
    try {
      const res = await fetchLive({ data: { game: game.id, limit: 100 } });
      if (res.ok && res.rounds.length > 0) {
        await data.addRounds(
          res.rounds.map((r) => ({ value: r.value, at: r.at })),
          "import",
        );
        toast.success(`${res.rounds.length} tours importés depuis GameData365.`);
        setOutput(null);
        setStage("idle");
        return;
      }
      if (game.id === "jetx") {
        const pub = await fetchJetx();
        if (pub.ok && pub.data) {
          setPublicStatsNote(
            `JetX Open Dataset (${pub.data.period}, fin ${pub.data.periodEnd}) : ${pub.data.totalRounds} tours agrégés, moyenne ${fmt(pub.data.avgMultiplier)}×, max ${fmt(pub.data.maxMultiplier)}×, ≥10× : ${fmt(pub.data.bigRoundRatePct, 1)} %.`,
          );
          toast.info(
            "Agrégats publics JetX chargés (pas de tours individuels sans clé GameData365).",
          );
          return;
        }
      }
      toast.error(res.error ?? "Aucune donnée externe disponible.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Échec de la récupération externe.");
    } finally {
      setSyncing(false);
    }
  };

  const runAnalysis = async () => {
    if (busy || data.loading) return;
    setOutput(null);
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    const launchedAt = Date.now();

    setStage("data");
    await new Promise((r) => window.requestAnimationFrame(() => r(undefined)));

    setStage("history");
    const activeRounds = simulation
      ? simulateCrash(120, game.rtp ?? 0.97, 20261229, launchedAt, roundSeconds)
      : data.rounds.map((round) => ({ value: round.value, at: round.at }));

    setStage("compute");
    await new Promise((r) => window.setTimeout(r, 60));
    const cotes = autoCotes(
      activeRounds.map((r) => r.value),
      game.rtp ?? 0.97,
    );
    const fresh = analyzeCrash(activeRounds, {
      rtp: game.rtp ?? 0.97,
      target: cotes.target,
      safety: cotes.safety,
      split,
      roundSeconds,
      now: launchedAt,
    });

    setStage("timing");
    const temporal = assessCrashTemporal(
      game,
      launchedAt,
      fresh.window,
      fresh.n,
      simulation,
    );

    const t1 = typeof performance !== "undefined" ? performance.now() : Date.now();
    const processingMs = Math.max(fresh.processingMs, t1 - t0);

    setOutput({ report: fresh, temporal, processingMs, simulation, cotes });
    setStage("done");

    void data
      .recordRun(
        fresh.n,
        {
          resume: `Cible ${fmt(cotes.target)}× · sécurité ${fmt(cotes.safety)}× · ${temporal.slotLabel}`,
          cible: cotes.target,
          assurance: cotes.safety,
          coteAuto: true,
          chanceCible: Math.round(fresh.target.estimate * 1000) / 10,
          fiabilite: fresh.confidence.score,
          cadenceMesuree: fresh.window.cadenceMeasured,
          simulation,
        },
        simulation,
      )
      .then(
        () =>
          toast.success(
            simulation ? "Analyse d’entraînement terminée (non enregistrée)" : "Analyse enregistrée",
          ),
        () => toast.error("Analyse terminée, mais elle n’a pas pu être enregistrée."),
      );
  };

  const first = output?.report.scenarios.find((s) => s.id === "principal");
  const second = output?.report.scenarios.find((s) => s.id === "securite");

  return (
    <main className={`engine-page pw-v4-page ${profile.accentClass}`}>
      <GameIdentityStrip
        game={game}
        dataCount={previewReport.n}
        sourceLabel={simulation ? "Données d’entraînement" : "Tours observés"}
      />

      <section className="pw-v4-panel">
        <div className="pw-v4-panel-head">
          <span className="pw-v4-kicker">HISTORIQUE · {game.name.toUpperCase()}</span>
          <h2>Importer ou saisir les tours observés</h2>
          <p>
            Le moteur exploite vos tours réels (horodatés pour mesurer la cadence exacte). En
            dessous de {MIN_RELIABLE_ROUNDS} tours, la précision statistique reste limitée.
          </p>
        </div>

        <Card
          title={`Tours ${game.name}`}
          icon={<BarChart3 size={18} />}
          hint={`${previewReport.n} tour${previewReport.n > 1 ? "s" : ""} valide${previewReport.n > 1 ? "s" : ""} · ${previewReport.timestamped} horodaté${previewReport.timestamped > 1 ? "s" : ""}`}
        >
          <RoundsPanel
            rounds={data.rounds}
            persisted={data.persisted}
            busy={data.busy || busy || syncing}
            simulation={simulation}
            minValue={1}
            unit="multiplicateur crash (×)"
            placeholder="ex. 2,35"
            quick={[
              { label: "1,00×", value: 1 },
              { label: "1,50×", value: 1.5 },
              { label: "2,00×", value: 2 },
              { label: "5,00×", value: 5 },
              { label: "10,00×", value: 10 },
            ]}
            onAdd={data.addRounds}
            onRemove={data.removeRound}
            onClear={data.clearAll}
            onToggleSimulation={() => {
              setSimulation((s) => !s);
              setOutput(null);
              setStage("idle");
            }}
          />
          <div className="rounds-tools" style={{ marginTop: "0.75rem" }}>
            <button
              type="button"
              className="chip-button"
              disabled={syncing || busy || simulation}
              onClick={() => void syncExternal()}
            >
              <CloudDownload size={14} />{" "}
              {syncing
                ? "Synchronisation…"
                : game.id === "jetx"
                  ? "Importer API / Dataset JetX"
                  : "Importer via API externe"}
            </button>
          </div>
          {publicStatsNote && <p className="prediction-disclaimer">{publicStatsNote}</p>}
          {previewReport.dataQuality.warnings.length > 0 && (
            <div className="sim-warning" role="status">
              <ShieldAlert size={15} />
              <span>{previewReport.dataQuality.warnings.join(" ")}</span>
            </div>
          )}
        </Card>
      </section>

      <section className="pw-v4-panel">
        <div className="pw-v4-panel-head">
          <span className="pw-v4-kicker">MOTEUR AUTOMATIQUE</span>
          <h2>Cotes calculées · {game.name}</h2>
        </div>

        <div className="pw-v4-config-grid">
          <div className="pw-v4-input-box">
            <span>
              <Target size={13} /> Cote cible (auto)
            </span>
            <div className="pw-v4-input-wrap">
              <strong>{fmt(target)}</strong>
              <b>×</b>
            </div>
          </div>
          <div className="pw-v4-input-box">
            <span>
              <ShieldCheck size={13} /> Cote sécurité (auto)
            </span>
            <div className="pw-v4-input-wrap">
              <strong>{fmt(safeSafety)}</strong>
              <b>×</b>
            </div>
          </div>
          <div className="pw-v4-input-box">
            <span>
              <BarChart3 size={13} /> Source
            </span>
            <div className="pw-v4-input-wrap">
              <strong>
                {liveCotes.source === "historique"
                  ? `${rounds.length} tours`
                  : "Modèle RTP"}
              </strong>
            </div>
          </div>
        </div>
        <p className="prediction-disclaimer">
          Le moteur calcule seul les cotes : sécurité = plus haute cote atteinte au moins 70 % du
          temps, cible = au moins 40 %, d’après l’historique lissé par le modèle RTP.
        </p>

        <button
          type="button"
          className="launch-button"
          onClick={() => void runAnalysis()}
          disabled={busy || data.loading}
        >
          <span className="launch-glow" />
          <Play size={17} />
          {busy ? "ANALYSE EN COURS…" : "LANCER L’ANALYSE"}
        </button>
        <AnalysisPipeline stage={stage} processingMs={output?.processingMs} />

        {data.error && (
          <p className="form-error" role="alert">
            Les données n’ont pas pu être chargées.{" "}
            <button type="button" className="text-link" onClick={data.retry}>
              Réessayer
            </button>
          </p>
        )}
      </section>

      {output && (
        <TemporalResultCard
          game={game}
          temporal={output.temporal}
          resultHeadline={
            first
              ? `Probabilité ${pct(output.report.target.estimate)}`
              : `Cote ${fmt(target)}×`
          }
          resultDetail={
            output.report.n > 0
              ? `${output.report.target.count}/${output.report.n} observés (réf. ${pct(output.report.target.theoretical)})`
              : `Modèle théorique RTP (${pct(output.report.target.theoretical)})`
          }
          multiplierValue={`${fmt(target)}×`}
          multiplierLabel="Cote cible (indépendante)"
          dataUsed={
            output.simulation
              ? `${output.report.n} données d’entraînement`
              : `${output.report.n} tour(s) réel(s) · ${output.report.timestamped} horodaté(s)`
          }
          qualityScore={output.report.confidence.score}
          qualityLabel={output.report.dataQuality.status}
          processingMs={output.processingMs}
          simulation={output.simulation}
          onRelaunch={() => void runAnalysis()}
          relaunchDisabled={busy}
        >
          <div className="prediction-options pw-v4-sub-options">
            {first && (
              <article className="prediction-option">
                <div className="prediction-option-icon">
                  <Target size={18} />
                </div>
                <div className="prediction-option-copy">
                  <span>SCÉNARIO PRINCIPAL</span>
                  <h3>Cote {fmt(target)}×</h3>
                  <p>
                    Estimée : {pct(output.report.target.estimate)} · Réf.{" "}
                    {pct(output.report.target.theoretical)}
                  </p>
                </div>
                <strong>
                  {fmt(first.pNoLoss * 100, 1)}
                  <small>%</small>
                </strong>
              </article>
            )}
            {second && (
              <article className="prediction-option is-safety">
                <div className="prediction-option-icon">
                  <ShieldCheck size={18} />
                </div>
                <div className="prediction-option-copy">
                  <span>
                    {game.id === "spaceman" ? "DOUBLE COTE 50/50" : "OPTION SÉCURITÉ"}
                  </span>
                  <h3>Cote {fmt(safeSafety)}×</h3>
                  <p>
                    Estimée : {pct(output.report.safety.estimate)} · Réf.{" "}
                    {pct(output.report.safety.theoretical)}
                  </p>
                </div>
                <strong>
                  {fmt(second.pNoLoss * 100, 1)}
                  <small>%</small>
                </strong>
              </article>
            )}
          </div>

          <div className="pw-v4-streak-grid">
            <div className="pw-v4-streak-card">
              <span>Distribution observée</span>
              <strong>
                Méd. {output.report.descriptive ? `${fmt(output.report.descriptive.median)}×` : "—"} ·
                Max {output.report.descriptive ? `${fmt(output.report.descriptive.max)}×` : "—"}
              </strong>
            </div>
            <div className="pw-v4-streak-card">
              <span>Série &lt; {fmt(target)}×</span>
              <strong>
                Actuelle : {output.report.streak.current} · Record : {output.report.streak.longest}
              </strong>
            </div>
            <div className="pw-v4-streak-card">
              <span>Validation hors échantillon</span>
              <strong>
                {output.report.evaluation.usable
                  ? `Brier ${fmt(output.report.evaluation.brierModel, 4)}`
                  : "Échantillon court"}
              </strong>
            </div>
          </div>

          <p className="prediction-disclaimer">
            {output.simulation
              ? "Mode entraînement : cette analyse utilise des données générées à partir du modèle RTP, et non des résultats observés sur le jeu. "
              : output.report.n > 0
                ? `${output.report.n} tour(s) observé(s) analysé(s). `
                : "Aucun historique réel saisi : le résultat repose uniquement sur le modèle de référence. "}
            Les tours d’un jeu aléatoire restent indépendants : aucune heure ni cote ne garantit un résultat futur.
          </p>
        </TemporalResultCard>
      )}

      <AdvancedPanel
        values={rounds.map((r) => r.value)}
        rtp={game.rtp ?? 0.97}
        target={target}
        safety={safeSafety}
      />
      <OptimizerPanel values={rounds.map((r) => r.value)} rtp={game.rtp ?? 0.97} />
    </main>
  );
}
