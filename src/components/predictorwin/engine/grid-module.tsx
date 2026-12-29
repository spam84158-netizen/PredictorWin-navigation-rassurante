import { Bomb, CalendarClock, Gem, Grid3X3, Layers, RotateCcw, Shield, Sigma, Target } from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { roundsForProbability } from "@/lib/engine/crash";
import type { GameDef } from "@/lib/engine/games";
import { drawMines, drawTower, ladderScenarios, minesLadder, TOWER_PRESETS, towersLadder } from "@/lib/engine/ladder";
import { wilson } from "@/lib/engine/stats";
import { useGameData } from "@/hooks/use-game-data";
import { CountUp, formatClock, formatSpan, Reveal } from "../motion";
import { pct } from "./charts";
import { Card, Disclaimer, Metric, ModuleHero, StatusBar } from "./parts";
import { JournalPanel } from "./journal-panel";

const REFRESH_MS = 15_000;
const num = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d).replace(".", ",") : "—");

interface SimStats {
  games: number;
  reachedTarget: number;
  reachedSafety: number;
  lastAt: number | null;
}

function newSeed() {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] ?? 1;
}

export function GridModule({ game }: { game: GameDef }) {
  const isMines = game.family === "mines";
  const data = useGameData(game.id);
  const [mines, setMines] = useState(3);
  const [presetId, setPresetId] = useState("moyen");
  const [levels, setLevels] = useState(8);
  const [rtpPct, setRtpPct] = useState((game.rtp ?? 0.97) * 100);
  const [target, setTarget] = useState(game.defaultTarget);
  const [safety, setSafety] = useState(game.defaultSafety);
  const [partySeconds, setPartySeconds] = useState(game.defaultRoundSeconds);
  const [computedAt, setComputedAt] = useState<number | null>(null);

  useEffect(() => {
    setComputedAt(Date.now());
    const id = window.setInterval(() => {
      if (!document.hidden) setComputedAt(Date.now());
    }, REFRESH_MS);
    return () => window.clearInterval(id);
  }, []);

  const preset = TOWER_PRESETS.find((p) => p.id === presetId) ?? TOWER_PRESETS[1];
  const columns = preset?.columns ?? 3;
  const safeCols = preset?.safe ?? 2;
  const rtp = rtpPct / 100;
  const ladder = useMemo(
    () => (isMines ? minesLadder(mines, rtp) : towersLadder(levels, columns, safeCols, rtp)),
    [isMines, mines, rtp, levels, columns, safeCols],
  );
  const maxStep = ladder.length;
  const t = Math.min(target, maxStep);
  const s = Math.min(safety, t);
  const scenarios = ladderScenarios(ladder, t, s, rtp);
  const main = scenarios[0];
  const safe = scenarios[1];
  const stepWord = isMines ? "case" : "étage";

  // Simulation locale
  const [seed, setSeed] = useState<number | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [state, setState] = useState<"idle" | "playing" | "bust" | "cashed">("idle");
  const [stats, setStats] = useState<SimStats>({ games: 0, reachedTarget: 0, reachedSafety: 0, lastAt: null });
  const mineSet = useMemo(() => (seed != null && isMines ? drawMines(25, mines, seed) : new Set<number>()), [seed, isMines, mines]);
  const tower = useMemo(
    () => (seed != null && !isMines ? drawTower(levels, columns, safeCols, seed) : []),
    [seed, isMines, levels, columns, safeCols],
  );
  const start = () => {
    setSeed(newSeed());
    setPicked([]);
    setState("playing");
  };
  const finish = (reached: number, next: "bust" | "cashed") => {
    setState(next);
    setStats((p) => ({
      games: p.games + 1,
      reachedTarget: p.reachedTarget + (reached >= t ? 1 : 0),
      reachedSafety: p.reachedSafety + (reached >= s ? 1 : 0),
      lastAt: Date.now(),
    }));
  };
  const pick = (index: number) => {
    if (state !== "playing") return;
    const ok = isMines ? !mineSet.has(index) : (tower[picked.length]?.has(index) ?? false);
    const next = [...picked, index];
    setPicked(next);
    if (!ok) finish(picked.length, "bust");
    else if (next.length >= maxStep) finish(next.length, "cashed");
  };
  useEffect(() => {
    setState("idle");
    setPicked([]);
    setSeed(null);
  }, [mines, presetId, levels, isMines]);

  const done = state === "bust" ? picked.length - 1 : picked.length;
  const current = done > 0 ? ladder[done - 1] : undefined;
  const upcoming = ladder[done];
  const targetCi = wilson(stats.reachedTarget, stats.games);
  const now = computedAt ?? 0;
  const pT = main?.survival ?? 0;
  const r50 = roundsForProbability(pT, 0.5);
  const r80 = roundsForProbability(pT, 0.8);

  return (
    <main className="engine-page">
      <ModuleHero game={game} />
      <StatusBar
        source="modele"
        sampleSize={stats.games}
        lastDataAt={stats.lastAt}
        computedAt={computedAt}
        nextRefreshAt={computedAt != null ? computedAt + REFRESH_MS : null}
        onRefresh={() => setComputedAt(Date.now())}
      />
      <p className="module-note">
        {isMines
          ? "Les mines sont placées au hasard à chaque partie : le moteur calcule la probabilité exacte de chaque case, il ne révèle jamais leur position."
          : "Les pièges de chaque étage sont tirés au hasard : le moteur calcule le risque cumulé, il ne révèle jamais la bonne colonne."}
      </p>

      <Reveal>
        <section className="control-deck">
          <div className="control-fields">
            {isMines ? (
              <div className="field field-range">
                <label htmlFor="mines">Mines sur la grille : {mines}</label>
                <input id="mines" type="range" min={1} max={24} value={mines} onChange={(e) => setMines(Number(e.target.value))} />
              </div>
            ) : (
              <>
                <div className="field">
                  <label htmlFor="preset">Difficulté de la table</label>
                  <div className="segmented" id="preset" role="group" aria-label="Difficulté de la table">
                    {TOWER_PRESETS.map((p) => (
                      <button key={p.id} type="button" aria-pressed={p.id === presetId} onClick={() => setPresetId(p.id)}>
                        {p.label.split(" · ")[0]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="field field-range">
                  <label htmlFor="levels">Étages : {levels}</label>
                  <input id="levels" type="range" min={4} max={12} value={levels} onChange={(e) => setLevels(Number(e.target.value))} />
                </div>
              </>
            )}
            <div className="field field-range">
              <label htmlFor="g-target">
                Objectif : {t} {stepWord}
                {t > 1 ? "s" : ""}
              </label>
              <input id="g-target" type="range" min={1} max={maxStep} value={t} onChange={(e) => setTarget(Number(e.target.value))} />
            </div>
            <div className="field field-range">
              <label htmlFor="g-safety">
                Sortie de sécurité : {s} {stepWord}
                {s > 1 ? "s" : ""}
              </label>
              <input id="g-safety" type="range" min={1} max={t} value={s} onChange={(e) => setSafety(Number(e.target.value))} />
            </div>
            <div className="field field-range">
              <label htmlFor="g-rtp">Taux de retour de la table : {num(rtpPct, 1)} %</label>
              <input id="g-rtp" type="range" min={90} max={99.5} step={0.5} value={rtpPct} onChange={(e) => setRtpPct(Number(e.target.value))} />
            </div>
            <div className="field field-range">
              <label htmlFor="g-time">Durée d’une partie : {partySeconds} s</label>
              <input id="g-time" type="range" min={5} max={120} step={5} value={partySeconds} onChange={(e) => setPartySeconds(Number(e.target.value))} />
            </div>
          </div>
        </section>
      </Reveal>

      {computedAt != null && (
        <div className="engine-grid">
          <Reveal className="span-7">
            <Card title="Scénarios" icon={<Shield size={19} />} hint="Probabilités exactes · mise de 1">
              <div className="scenario-grid two">
                {main && (
                  <article className="scenario scenario-principal">
                    <header>
                      <span className="scenario-icon">
                        <Target size={17} />
                      </span>
                      <div>
                        <h3>
                          Principal · {main.step} {stepWord}
                          {main.step > 1 ? "s" : ""}
                        </h3>
                        <p>Retrait une fois l’objectif atteint.</p>
                      </div>
                    </header>
                    <div className="scenario-figures">
                      <Metric label="Probabilité de réussite">
                        <CountUp value={main.survival * 100} decimals={2} suffix=" %" />
                      </Metric>
                      <Metric label="Multiplicateur">
                        <CountUp value={main.multiplier} decimals={2} suffix="×" />
                      </Metric>
                      <Metric label="Espérance / mise" tone="is-neg">
                        {num(main.ev * 100, 1)} %
                      </Metric>
                    </div>
                  </article>
                )}
                {safe && (
                  <article className="scenario scenario-securite is-featured">
                    <header>
                      <span className="scenario-icon">
                        <Shield size={17} />
                      </span>
                      <div>
                        <h3>
                          Sécurité · {safe.step} {stepWord}
                          {safe.step > 1 ? "s" : ""}
                        </h3>
                        <p>Retrait anticipé, avant l’objectif.</p>
                      </div>
                    </header>
                    <div className="scenario-figures">
                      <Metric label="Probabilité de réussite">
                        <CountUp value={safe.survival * 100} decimals={2} suffix=" %" />
                      </Metric>
                      <Metric label="Multiplicateur">
                        <CountUp value={safe.multiplier} decimals={2} suffix="×" />
                      </Metric>
                      <Metric label="De la sécurité à l’objectif" hint="Probabilité de continuer sans piège">
                        {main ? pct(main.survival / safe.survival) : "—"}
                      </Metric>
                    </div>
                  </article>
                )}
              </div>
              <small className="card-note">
                Quel que soit le palier choisi, l’espérance reste de {num((rtp - 1) * 100, 1)} % par mise : sortir plus tôt réduit le risque de
                tout perdre, pas l’avantage de la maison.
              </small>
            </Card>
          </Reveal>
          <Reveal className="span-5" delay={80}>
            <Card title="Fenêtre horaire estimée" icon={<CalendarClock size={19} />} hint={`${partySeconds} s par partie (réglable)`}>
              <div className="window-times">
                <div>
                  <span className="metric-label">50 %</span>
                  <strong className="clock-digits">{formatClock(now + r50 * partySeconds * 1000)}</strong>
                </div>
                <span className="window-arrow" aria-hidden="true" />
                <div>
                  <span className="metric-label">80 %</span>
                  <strong className="clock-digits">{formatClock(now + r80 * partySeconds * 1000)}</strong>
                </div>
              </div>
              <p className="window-text">
                En enchaînant les parties, la probabilité d’atteindre l’objectif au moins une fois est de 50 % après {r50} partie
                {r50 > 1 ? "s" : ""} et de 80 % après {r80} parties ({formatSpan(r80 * partySeconds)}).
              </p>
              <small className="card-note">Calculé à {formatClock(computedAt)}. Chaque partie reste indépendante des précédentes.</small>
            </Card>
          </Reveal>

          <Reveal className="span-7">
            <Card title={isMines ? "Risque case par case" : "Risque étage par étage"} icon={<Sigma size={19} />} hint="Probabilité cumulée et multiplicateurs">
              <div className="ladder">
                {ladder.slice(0, 14).map((l) => (
                  <div key={l.step} className={`ladder-row ${l.step === t ? "is-target" : l.step === s ? "is-safety" : ""}`}>
                    <span className="mono ladder-step">{l.step}</span>
                    <span className="ladder-bar">
                      <i style={{ "--w": `${l.survival * 100}%`, "--d": `${l.step * 40}ms` } as CSSProperties} />
                    </span>
                    <span className="mono">{pct(l.survival)}</span>
                    <span className="mono ladder-risk">−{pct(1 - l.stepProbability)}</span>
                    <span className="mono ladder-mult">{num(l.payoutMultiplier)}×</span>
                  </div>
                ))}
              </div>
              <div className="legend">
                survie cumulée · risque de l’étape · multiplicateur au taux de {num(rtpPct, 1)} %
                {ladder.length > 14 ? ` · ${ladder.length - 14} paliers suivants masqués` : ""}
              </div>
            </Card>
          </Reveal>

          <Reveal className="span-5" delay={80}>
            <Card
              title="Mode d’entraînement interactif"
              icon={isMines ? <Grid3X3 size={19} /> : <Layers size={19} />}
              hint="Grille pédagogique · hors partie réelle"
            >
              <div className="sim-head">
                <Metric label={isMines ? "Cases sûres ouvertes" : "Étages franchis"}>{done}</Metric>
                <Metric label="Multiplicateur atteint">{current ? `${num(current.payoutMultiplier)}×` : "1,00×"}</Metric>
                <Metric label="Risque du prochain clic">{upcoming && state === "playing" ? pct(1 - upcoming.stepProbability) : "—"}</Metric>
              </div>
              {isMines ? (
                <div className={`mines-grid state-${state}`}>
                  {Array.from({ length: 25 }, (_, i) => {
                    const opened = picked.includes(i);
                    const reveal = state === "bust" || state === "cashed";
                    const isMine = mineSet.has(i);
                    return (
                      <button
                        key={i}
                        type="button"
                        className={`cell ${opened ? (isMine ? "is-mine" : "is-gem") : reveal && isMine ? "is-revealed" : ""}`}
                        disabled={state !== "playing" || opened}
                        aria-label={`Case ${i + 1}${opened ? (isMine ? ", mine" : ", sûre") : ""}`}
                        onClick={() => pick(i)}
                      >
                        {opened || (reveal && isMine) ? isMine ? <Bomb size={18} /> : <Gem size={18} /> : null}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className={`tower-grid state-${state}`} style={{ "--cols": columns } as CSSProperties}>
                  {Array.from({ length: levels }, (_, row) => levels - 1 - row).map((level) => (
                    <div key={level} className={`tower-row ${level === picked.length && state === "playing" ? "is-active" : ""}`}>
                      <span className="mono tower-label">{level + 1}</span>
                      {Array.from({ length: columns }, (_, c) => {
                        const chosen = picked[level] === c;
                        const okCell = tower[level]?.has(c) ?? false;
                        const reveal = state === "bust" || state === "cashed" || level < picked.length;
                        return (
                          <button
                            key={c}
                            type="button"
                            className={`cell ${chosen ? (okCell ? "is-gem" : "is-mine") : reveal && state !== "playing" && !okCell ? "is-revealed" : ""}`}
                            disabled={state !== "playing" || level !== picked.length}
                            aria-label={`Étage ${level + 1}, colonne ${c + 1}`}
                            onClick={() => pick(c)}
                          >
                            {chosen ? okCell ? <Gem size={16} /> : <Bomb size={16} /> : null}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
              <div className="sim-actions">
                <button type="button" className="primary-button" onClick={start}>
                  <RotateCcw size={16} /> {state === "idle" ? "Démarrer une partie" : "Nouvelle partie"}
                </button>
                <button type="button" className="secondary-button" disabled={state !== "playing" || done === 0} onClick={() => finish(done, "cashed")}>
                  Encaisser
                </button>
              </div>
              <p className="sim-result" role="status">
                {state === "bust" && "Piège rencontré : la manche d’entraînement est terminée."}
                {state === "cashed" && `Encaissé à ${current ? num(current.payoutMultiplier) : "1,00"}×.`}
                {state === "playing" && "Manche d’entraînement en cours."}
                {state === "idle" && "Entraînez-vous sans miser : les pièges sont tirés au hasard sur votre appareil."}
              </p>
              <div className="metric-row">
                <Metric label="Manches d’entraînement">{stats.games}</Metric>
                <Metric label="Objectif atteint" hint={stats.games ? `95 % : ${pct(targetCi.low)} – ${pct(targetCi.high)}` : "Aucune partie"}>
                  {stats.games ? pct(stats.reachedTarget / stats.games) : "—"}
                </Metric>
                <Metric label="Attendu">{pct(pT)}</Metric>
              </div>
            </Card>
          </Reveal>

          <JournalPanel game={game} data={data} computedAt={computedAt} />
        </div>
      )}
      <Disclaimer />
    </main>
  );
}
