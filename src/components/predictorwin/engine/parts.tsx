import { Link } from "@tanstack/react-router";
import { Check, Clock3, Database, FlaskConical, History, Loader2, Plus, RefreshCw, ShieldAlert, Trash2, X, Play } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ENGINE_VERSION, GAMES, type GameDef } from "@/lib/engine/games";
import { parseImportedRounds } from "@/lib/engine/import";
import type { StoredRound, StoredRun } from "@/lib/rounds.functions";
import { GameVisual } from "../game-visuals";
import { catalogueMedia } from "@/lib/catalogue-media";
import { SignInControl } from "../auth-controls";
import { CountUp, formatClock, formatDateTime, useNow } from "../motion";
import { useTimezone } from "@/components/predictorwin/timezone-provider";
import { formatTimeInZone, formatDateTimeInZone } from "@/lib/timezone";

export type DataSource = "vos-tours" | "simulation" | "modele";

const sourceLabel: Record<DataSource, string> = {
  "vos-tours": "Vos tours observés",
  simulation: "Données d’entraînement",
  modele: "Modèle de référence seul",
};

export function ModuleHero({ game, children }: { game: GameDef; children?: ReactNode }) {
  return (
    <header className={`module-hero tone-${game.tone}`}>
      <div className="module-hero-art">
        <GameVisual id={game.id} name={game.name} eager />
      </div>
      <div className="module-hero-text">
        <div className="breadcrumb">
          <Link to="/jeux">Jeux</Link>
          <span>/</span>
          {game.name}
        </div>
        <span className="eyebrow">
          <span className="live-dot" />
          MODULE D’ANALYSE · {game.kicker}
        </span>
        <h1>{game.name}</h1>
        <p>{game.tagline}</p>
        <div className="module-tags">
          <span>Éditeur : {game.editor}</span>
          <span>Taux de retour : {game.rtpNote}</span>
          <span>{ENGINE_VERSION}</span>
        </div>
        {catalogueMedia[game.id]?.videoUrl && (
          <a className="module-media-link" href={catalogueMedia[game.id]!.videoUrl} target="_blank" rel="noopener noreferrer">
            <span className="video-icon"><Play size={16} /></span>
            {catalogueMedia[game.id]!.title}
          </a>
        )}
        {children}
      </div>
    </header>
  );
}

/** Bandeau technique : horloge, source des données, dernière donnée, dernière et prochaine actualisation. */
export function StatusBar({
  source,
  sampleSize,
  lastDataAt,
  computedAt,
  nextRefreshAt,
  onRefresh,
}: {
  source: DataSource;
  sampleSize: number;
  lastDataAt: number | null;
  computedAt: number | null;
  nextRefreshAt: number | null;
  onRefresh: () => void;
}) {
  const now = useNow();
  const { timeZone } = useTimezone();
  const left = now != null && nextRefreshAt != null ? Math.max(0, Math.ceil((nextRefreshAt - now) / 1000)) : null;
  return (
    <div className="status-bar" role="status" aria-live="off">
      <div className="status-clock">
        <span className="status-label">
          <Clock3 size={13} /> Heure locale
        </span>
        <span className="clock-digits">{formatTimeInZone(now, timeZone)}</span>
        <small>{timeZone}</small>
      </div>
      <div className={`status-cell source-${source}`}>
        <span className="status-label">
          {source === "simulation" ? <FlaskConical size={13} /> : <Database size={13} />} Source
        </span>
        <strong>{sourceLabel[source]}</strong>
        <small>
          <CountUp value={sampleSize} /> tour{sampleSize > 1 ? "s" : ""} analysé{sampleSize > 1 ? "s" : ""}
        </small>
      </div>
      <div className="status-cell">
        <span className="status-label">Dernière donnée reçue</span>
        <strong className="mono">{lastDataAt ? formatTimeInZone(lastDataAt, timeZone) : "—"}</strong>
        <small>{lastDataAt ? formatDateTimeInZone(lastDataAt, timeZone).slice(0, 10) : ""}</small>
      </div>
      <div className="status-cell">
        <span className="status-label">Dernier calcul</span>
        <strong className="mono">{formatTimeInZone(computedAt, timeZone)}</strong>
        <small>{left != null ? `Actualisation dans ${left} s` : "En attente"}</small>
      </div>
      <button type="button" className="status-refresh" onClick={onRefresh} aria-label="Actualiser l’analyse maintenant">
        <RefreshCw size={16} />
        Actualiser
      </button>
    </div>
  );
}

const steps = ["Lecture des paramètres", "Calcul des probabilités", "Comparaison des scénarios", "Préparation des résultats"];

/** Chargement du moteur : radar et étapes réelles du calcul. */
export function AnalysisLoader({ active }: { active: boolean }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!active) return;
    setStep(0);
    const id = window.setInterval(() => setStep((s) => Math.min(steps.length - 1, s + 1)), 260);
    return () => window.clearInterval(id);
  }, [active]);
  if (!active) return null;
  return (
    <div className="analysis-loader" role="status">
      <div className="radar">
        <span className="radar-sweep" />
        <span className="radar-ring" />
        <span className="radar-ring ring-2" />
        <span className="radar-dot dot-1" />
        <span className="radar-dot dot-2" />
        <span className="radar-dot dot-3" />
      </div>
      <ul>
        {steps.map((s, i) => (
          <li key={s} className={i < step ? "is-done" : i === step ? "is-current" : ""}>
            {i < step ? <Check size={14} /> : <Loader2 size={14} className={i === step ? "spinner" : ""} />}
            {s}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Card({
  title,
  icon,
  hint,
  className = "",
  children,
}: {
  title: string;
  icon?: ReactNode;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`engine-card ${className}`}>
      <header>
        <h2>
          {icon}
          {title}
        </h2>
        {hint && <small>{hint}</small>}
      </header>
      {children}
    </section>
  );
}

export function Metric({ label, children, hint, tone = "" }: { label: string; children: ReactNode; hint?: string; tone?: string }) {
  return (
    <div className={`metric ${tone}`}>
      <span className="metric-label">{label}</span>
      <strong className="metric-value">{children}</strong>
      {hint && <small>{hint}</small>}
    </div>
  );
}

export function parseValues(text: string): number[] {
  return text
    .split(/[\s;|]+/)
    .map((t) => t.replace(/[x×]$/i, ""))
    .flatMap((t) => (/^\d+,\d{1,2}$/.test(t) ? [t.replace(",", ".")] : t.split(",")))
    .filter((t) => t !== "")
    .map(Number)
    .filter((v) => Number.isFinite(v));
}

/** Saisie et gestion des tours observés. */
export function RoundsPanel({
  rounds,
  persisted,
  busy,
  simulation,
  minValue,
  unit,
  placeholder,
  onAdd,
  onRemove,
  onClear,
  onToggleSimulation,
  quick,
  showHistory = true,
}: {
  rounds: StoredRound[];
  persisted: boolean;
  busy: boolean;
  simulation: boolean;
  minValue: number;
  unit: string;
  placeholder: string;
  onAdd: (rounds: { value: number; at: number | null }[], source: "manual" | "import") => Promise<void>;
  onRemove: (id: number) => Promise<void>;
  onClear: () => Promise<void>;
  onToggleSimulation?: () => void;
  quick?: { label: string; value: number }[];
  showHistory?: boolean;
}) {
  const { timeZone } = useTimezone();
  const [value, setValue] = useState("");
  const [bulk, setBulk] = useState("");
  const [open, setOpen] = useState(false);
  const run = async (fn: () => Promise<void>, ok: string) => {
    try {
      await fn();
      toast.success(ok);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "L’opération a échoué.");
    }
  };
  const valid = (v: number) => Number.isFinite(v) && v >= minValue && v <= 1_000_000;
  const addOne = (v: number) => {
    if (!valid(v)) {
      toast.error(`Saisissez une valeur d’au moins ${minValue.toFixed(2).replace(".", ",")}.`);
      return;
    }
    setValue("");
    void run(() => onAdd([{ value: v, at: Date.now() }], "manual"), "Tour ajouté et horodaté");
  };
  return (
    <div className="rounds-panel">
      <form
        className="rounds-form"
        onSubmit={(e) => {
          e.preventDefault();
          addOne(Number(value.replace(",", ".")));
        }}
      >
        <label htmlFor="round-value">Dernier résultat observé ({unit})</label>
        <div className="rounds-input">
          <input
            id="round-value"
            inputMode="decimal"
            autoComplete="off"
            placeholder={placeholder}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            disabled={busy || simulation}
          />
          <button type="submit" className="primary-button" disabled={busy || simulation || value.trim() === ""}>
            <Plus size={16} /> Ajouter
          </button>
        </div>
        {quick && (
          <div className="quick-values">
            {quick.map((q) => (
              <button key={q.label} type="button" disabled={busy || simulation} onClick={() => addOne(q.value)}>
                {q.label}
              </button>
            ))}
          </div>
        )}
        <small>Chaque ajout est horodaté à la seconde : c’est ce qui permet de mesurer la cadence des tours.</small>
      </form>
      <div className="rounds-tools">
        <button type="button" className="chip-button" onClick={() => setOpen(!open)} aria-expanded={open} disabled={simulation}>
          Coller une série
        </button>
        {onToggleSimulation && (
          <button type="button" className={`chip-button ${simulation ? "is-on" : ""}`} onClick={onToggleSimulation} aria-pressed={simulation}>
            <FlaskConical size={14} /> {simulation ? "Quitter le mode entraînement" : "Mode entraînement"}
          </button>
        )}
        <button
          type="button"
          className="chip-button is-danger"
          disabled={busy || simulation || rounds.length === 0}
          onClick={() => void run(onClear, "Données effacées")}
        >
          <Trash2 size={14} /> Vider mes tours
        </button>
      </div>
      {open && !simulation && (
        <div className="bulk-box">
          <label htmlFor="bulk-values">Série du plus ancien au plus récent, séparée par des espaces</label>
          <textarea id="bulk-values" rows={3} placeholder="Texte : 1.24 3.80 1.02 | CSV : 2.35;2026-12-29T08:00:00Z | JSON : [{value, at}]" value={bulk} onChange={(e) => setBulk(e.target.value)} />
          <button
            type="button"
            className="secondary-button"
            disabled={busy}
            onClick={() => {
              const parsed = parseImportedRounds(bulk, minValue, 1_000_000);
              const items = parsed.rounds.slice(0, 500);
              if (items.length === 0) {
                toast.error("Aucune valeur lisible dans cette série.");
                return;
              }
              setBulk("");
              setOpen(false);
              const withTs = items.filter((r) => r.at != null).length;
              const rejNote = parsed.rejected > 0 ? `, ${parsed.rejected} rejeté(s)` : "";
              void run(
                () => onAdd(items, "import"),
                `${items.length} tours importés (${parsed.format.toUpperCase()}, ${withTs} horodaté(s)${rejNote})`,
              );
            }}
          >
            Importer la série
          </button>
        </div>
      )}
      {simulation ? (
        <p className="sim-warning">
          <ShieldAlert size={15} /> Mode entraînement : les valeurs affichées sont générées par le modèle statistique. Elles servent à découvrir les outils et ne représentent pas des résultats de jeu. Elles ne sont pas enregistrées.
        </p>
      ) : showHistory ? (
        <>
          <div className="rounds-list" aria-label="Vos derniers tours">
            
            {rounds
              .slice(-40)
              .reverse()
              .map((r) => (
                <span key={r.id} className="round-chip" title={r.at ? formatDateTimeInZone(r.at, timeZone) : "Importé sans horodatage"}>
                  <b>{r.value.toFixed(2).replace(".", ",")}</b>
                  <small>{r.at ? formatTimeInZone(r.at, timeZone) : "import"}</small>
                  <button type="button" aria-label={`Supprimer le tour ${r.value.toFixed(2)}`} disabled={busy} onClick={() => void run(() => onRemove(r.id), "Tour supprimé")}>
                    <X size={12} />
                  </button>
                </span>
              ))}
          </div>
          {!persisted && (
            <div className="guest-note">
              <span>Sans compte, vos tours restent le temps de cette visite.</span>
              <SignInControl className="text-link" callbackURL="/jeux">
                Me connecter pour les conserver
              </SignInControl>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}

export function RunsHistory({ runs, emptyText }: { runs: StoredRun[]; emptyText: string }) {
  const { timeZone } = useTimezone();
  if (runs.length === 0) return <p className="chart-empty">{emptyText}</p>;
  return (
    <div className="runs-table-wrap">
      <table className="runs-table">
        <thead>
          <tr>
            <th>Date et heure</th>
            <th>Jeu</th>
            <th>Tours</th>
            <th>Résumé</th>
            <th>Fiabilité</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((r) => (
            <tr key={r.id}>
              <td className="mono">{formatDateTimeInZone(r.computedAt, timeZone)}</td>
              <td>{GAMES.find((g) => g.id === r.game)?.name ?? r.game}</td>
              <td className="mono">{r.sampleSize}</td>
              <td>
                {String(r.summary["resume"] ?? "—")}
                {r.summary["simulation"] === true && <span className="sim-tag">Entraînement</span>}
              </td>
              <td className="mono">{r.summary["fiabilite"] != null ? `${String(r.summary["fiabilite"])}/100` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Disclaimer() {
  return (
    <p className="engine-disclaimer">
      <ShieldAlert size={16} />
      <span>
        Les analyses utilisent les données disponibles et les règles de chaque jeu. Fixez une limite de dépense et jouez uniquement si vous avez 18 ans ou plus.
      </span>
    </p>
  );
}

export function HistoryTitle() {
  return <History size={18} />;
}
