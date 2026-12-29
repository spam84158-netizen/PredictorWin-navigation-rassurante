import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { GAMES, type GameDef } from "@/lib/engine/games";
import { GameVisual } from "./game-visuals";
import { Tilt } from "./motion";

function familyLabel(g: GameDef) {
  return g.family === "crash" ? "Moteur Crash" : g.family === "mines" ? "Moteur Mines" : g.family === "towers" ? "Moteur Towers" : "Journal de session";
}

export function GameCard({ game, hidden = false, eager = false }: { game: GameDef; hidden?: boolean; eager?: boolean }) {
  return (
    <Tilt className="game-tilt">
      <Link
        to="/jeux/$gameId"
        params={{ gameId: game.id }}
        className={`game-wide tone-${game.tone}`}
        aria-hidden={hidden || undefined}
        tabIndex={hidden ? -1 : undefined}
      >
        <GameVisual id={game.id} name={game.name} eager={eager} />
        <span className="game-wide-body">
          <span className="game-wide-kicker">
            <span className="live-dot" />
            {game.kicker}
          </span>
          <strong>{game.name}</strong>
          <span className="game-wide-text">{game.tagline}</span>
          <span className="game-wide-foot">
            <span>{familyLabel(game)}</span>
            <span className="game-wide-go">
              Analyser <ArrowUpRight size={15} />
            </span>
          </span>
        </span>
        <span className="game-wide-shine" />
      </Link>
    </Tilt>
  );
}

/** Jeux présentés à l'horizontale, qui défilent tout seuls et se balaient au doigt. */
export function GameReel({ paused: controlledPaused, onPausedChange }: { paused?: boolean; onPausedChange?: (paused: boolean) => void } = {}) {
  const ref = useRef<HTMLDivElement>(null);
  const [localPaused, setLocalPaused] = useState(false);
  const paused = controlledPaused ?? localPaused;
  const setPaused = (value: boolean) => { setLocalPaused(value); onPausedChange?.(value); };
  const hold = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let last = performance.now();
    let pos = el.scrollLeft;
    const step = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (!hold.current && !document.hidden) {
        const half = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0;
        pos = Math.abs(pos - el.scrollLeft) > 2 ? el.scrollLeft : pos;
        pos += 38 * dt;
        if (half > 0 && pos >= half) pos -= half;
        el.scrollLeft = pos;
      } else pos = el.scrollLeft;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [paused]);
  const release = useRef(0);
  useEffect(() => () => window.clearTimeout(release.current), []);
  return (
    <div className="game-reel-wrap">
      <div
        ref={ref}
        className="game-reel"
        onFocusCapture={() => { hold.current = true; }}
        onBlurCapture={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) hold.current = false; }}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") hold.current = true;
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") hold.current = false;
        }}
        onTouchStart={() => {
          window.clearTimeout(release.current);
          hold.current = true;
        }}
        onTouchCancel={() => { hold.current = false; }}
        onTouchEnd={() => {
          release.current = window.setTimeout(() => {
            hold.current = false;
          }, 2200);
        }}
      >
        {[0, 1].map((copy) => (
          <div className="game-reel-set" key={copy}>
            {GAMES.map((g, i) => (
              <Link key={g.id} to="/jeux/$gameId" params={{ gameId: g.id }} className="reel-game" aria-hidden={copy === 1 || undefined} tabIndex={copy === 1 ? -1 : undefined}>
                <GameVisual id={g.id} name={g.name} eager={copy === 0 && i < 3} />
                <span>{g.name}<ArrowUpRight size={14} /></span>
              </Link>
            ))}
          </div>
        ))}
      </div>
      <button type="button" className="reel-toggle" onClick={() => setPaused(!paused)} aria-pressed={paused}>
        {paused ? <Play size={13} /> : <Pause size={13} />}
        {paused ? "Reprendre le défilement" : "Mettre en pause"}
      </button>
    </div>
  );
}

/** Tous les jeux, en liste de cartes horizontales. */
export function GameCards() {
  return (
    <div className="game-wide-grid">
      {GAMES.map((g, i) => (
        <GameCard key={g.id} game={g} eager={i < 2} />
      ))}
    </div>
  );
}/** Jeux présentés dans une liste horizontale que l'utilisateur fait défiler au doigt. */
export function GameReel() {
  return (
    <div className="game-reel-wrap">
      <div className="game-reel">
        <div className="game-reel-set">
          {GAMES.map((g, i) => (
            <Link key={g.id} to="/jeux/$gameId" params={{ gameId: g.id }} className="reel-game">
              <GameVisual id={g.id} name={g.name} eager={i < 3} />
              <span>{g.name}<ArrowUpRight size={14} /></span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Tous les jeux, en liste de cartes horizontales. */
export function GameCards() {
  return (
    <div className="game-wide-grid">
      {GAMES.map((g, i) => (
        <GameCard key={g.id} game={g} eager={i < 2} />
      ))}
    </div>
  );
}
