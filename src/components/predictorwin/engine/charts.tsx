import type { CSSProperties } from "react";

const pct = (x: number) => `${(x * 100).toFixed(1).replace(".", ",")} %`;

function tier(v: number, safety: number, target: number) {
  return v >= target ? "hi" : v >= safety ? "mid" : "lo";
}

/** Derniers multiplicateurs observés, en échelle logarithmique. */
export function HistoryBars({ values, target, safety }: { values: number[]; target: number; safety: number }) {
  const shown = values.slice(-56);
  const top = Math.log(Math.max(target * 1.6, 12));
  const y = (v: number) => Math.min(1, Math.log(Math.max(1.0001, v)) / top);
  if (shown.length === 0) return <p className="chart-empty">Ajoutez des tours pour tracer l’historique.</p>;
  return (
    <div className="chart history-bars" role="img" aria-label={`Historique des ${shown.length} derniers multiplicateurs`}>
      <span className="chart-line line-target" style={{ bottom: `${y(target) * 100}%` }}>
        <i>{target.toFixed(2)}×</i>
      </span>
      <span className="chart-line line-safety" style={{ bottom: `${y(safety) * 100}%` }}>
        <i>{safety.toFixed(2)}×</i>
      </span>
      <div className="bars">
        {shown.map((v, i) => (
          <span
            key={`${i}-${v}`}
            className={`bar bar-${tier(v, safety, target)}`}
            title={`${v.toFixed(2)}×`}
            style={{ "--h": `${Math.max(3, y(v) * 100)}%`, "--d": `${Math.min(i * 12, 500)}ms` } as CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}

function path(points: [number, number][]) {
  return points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
}

/** Probabilité d'atteindre chaque cote : observée contre modèle de référence. */
export function SurvivalChart({
  curve,
  target,
  safety,
}: {
  curve: { x: number; observed: number | null; theoretical: number }[];
  target: number;
  safety: number;
}) {
  const W = 520;
  const H = 220;
  const pad = { l: 38, r: 12, t: 12, b: 26 };
  const lx = (x: number) => pad.l + ((Math.log(x) - Math.log(1.2)) / (Math.log(20) - Math.log(1.2))) * (W - pad.l - pad.r);
  const ly = (p: number) => pad.t + (1 - p) * (H - pad.t - pad.b);
  const theo = curve.map((c): [number, number] => [lx(c.x), ly(c.theoretical)]);
  const obs = curve.filter((c) => c.observed != null).map((c): [number, number] => [lx(c.x), ly(c.observed ?? 0)]);
  return (
    <svg className="chart survival-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Probabilité d'atteindre chaque cote">
      {[0, 0.25, 0.5, 0.75, 1].map((p) => (
        <g key={p}>
          <line className="grid-line" x1={pad.l} x2={W - pad.r} y1={ly(p)} y2={ly(p)} />
          <text className="axis" x={pad.l - 6} y={ly(p) + 3} textAnchor="end">
            {Math.round(p * 100)}%
          </text>
        </g>
      ))}
      {[1.5, 2, 3, 5, 10, 20].map((x) => (
        <text key={x} className="axis" x={lx(x)} y={H - 8} textAnchor="middle">
          {x}×
        </text>
      ))}
      {[
        { x: safety, cls: "mark-safety" },
        { x: target, cls: "mark-target" },
      ].map((m) =>
        m.x >= 1.2 && m.x <= 20 ? <line key={m.cls} className={m.cls} x1={lx(m.x)} x2={lx(m.x)} y1={pad.t} y2={H - pad.b} /> : null,
      )}
      <path className="curve-theo" d={path(theo)} pathLength={1} />
      {obs.length > 1 && <path className="curve-obs" d={path(obs)} pathLength={1} />}
      {obs.map(([x, y], i) => (
        <circle key={i} className="dot-obs" cx={x} cy={y} r={3.2} style={{ "--d": `${300 + i * 60}ms` } as CSSProperties} />
      ))}
    </svg>
  );
}

/** Courbes de gains nets cumulés (rejeu de l'historique). */
export function LineSeries({ series, label }: { series: { name: string; cls: string; values: number[] }[]; label: string }) {
  const W = 520;
  const H = 200;
  const pad = { l: 38, r: 10, t: 12, b: 18 };
  const all = series.flatMap((s) => s.values);
  if (all.length < 2) return <p className="chart-empty">Au moins deux tours sont nécessaires pour rejouer l’historique.</p>;
  const min = Math.min(0, ...all);
  const max = Math.max(0, ...all);
  const span = max - min || 1;
  const n = Math.max(...series.map((s) => s.values.length));
  const sx = (i: number) => pad.l + (i / Math.max(1, n - 1)) * (W - pad.l - pad.r);
  const sy = (v: number) => pad.t + (1 - (v - min) / span) * (H - pad.t - pad.b);
  const sample = (values: number[]) => {
    const stepSize = Math.max(1, Math.ceil(values.length / 140));
    const pts: [number, number][] = [];
    values.forEach((v, i) => {
      if (i % stepSize === 0 || i === values.length - 1) pts.push([sx(i), sy(v)]);
    });
    return pts;
  };
  return (
    <svg className="chart line-series" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <line className="zero-line" x1={pad.l} x2={W - pad.r} y1={sy(0)} y2={sy(0)} />
      {[min, 0, max].map((v, i) => (
        <text key={i} className="axis" x={pad.l - 6} y={sy(v) + 3} textAnchor="end">
          {v.toFixed(v === 0 ? 0 : 1)}
        </text>
      ))}
      {series.map((s) => (
        <path key={s.name} className={`series ${s.cls}`} d={path(sample(s.values))} pathLength={1} />
      ))}
    </svg>
  );
}

/** Jauge en demi-cercle pour l'indice de fiabilité. */
export function Gauge({ score, level }: { score: number; level: string }) {
  const r = 78;
  const len = Math.PI * r;
  return (
    <svg className={`gauge gauge-${level}`} viewBox="0 0 200 120" role="img" aria-label={`Indice de fiabilité ${score} sur 100, ${level}`}>
      <path className="gauge-track" d="M22 104 A78 78 0 0 1 178 104" />
      <path
        className="gauge-fill"
        d="M22 104 A78 78 0 0 1 178 104"
        strokeDasharray={len}
        strokeDashoffset={len * (1 - Math.min(100, Math.max(0, score)) / 100)}
      />
      {Array.from({ length: 11 }, (_, i) => {
        const a = Math.PI - (i / 10) * Math.PI;
        return (
          <line
            key={i}
            className="gauge-tick"
            x1={100 + Math.cos(a) * 92}
            y1={104 - Math.sin(a) * 92}
            x2={100 + Math.cos(a) * 97}
            y2={104 - Math.sin(a) * 97}
          />
        );
      })}
      <text className="gauge-value" x="100" y="92" textAnchor="middle">
        {score}
      </text>
      <text className="gauge-label" x="100" y="112" textAnchor="middle">
        / 100 · {level}
      </text>
    </svg>
  );
}

export function AutocorrBars({ items, band }: { items: { lag: number; value: number }[]; band: number }) {
  return (
    <div className="autocorr" role="img" aria-label="Autocorrélation des tours aux décalages 1 à 5">
      {items.map((a) => {
        const out = band > 0 && Math.abs(a.value) > band;
        return (
          <div key={a.lag} className="autocorr-col">
            <span className="autocorr-track">
              <span
                className={`autocorr-bar ${out ? "is-out" : ""} ${a.value < 0 ? "is-neg" : ""}`}
                style={{ height: `${Math.min(50, Math.abs(a.value) * 100)}%` }}
              />
            </span>
            <small>+{a.lag}</small>
            <small className="mono">{a.value.toFixed(2)}</small>
          </div>
        );
      })}
    </div>
  );
}

/** Barre empilée des issues d'un scénario. */
export function OutcomeRail({ outcomes }: { outcomes: { label: string; probability: number; net: number }[] }) {
  return (
    <div className="outcome-rail">
      <div className="outcome-bar">
        {outcomes.map((o) => (
          <span
            key={o.label}
            className={o.net > 1e-9 ? "seg seg-win" : o.net < -1e-9 ? "seg seg-loss" : "seg seg-even"}
            style={{ flexGrow: Math.max(0.001, o.probability) }}
            title={`${o.label} : ${pct(o.probability)}`}
          />
        ))}
      </div>
      <ul>
        {outcomes.map((o) => (
          <li key={o.label}>
            <span className={o.net > 1e-9 ? "key key-win" : o.net < -1e-9 ? "key key-loss" : "key key-even"} />
            <span className="outcome-label">{o.label}</span>
            <span className="mono">{pct(o.probability)}</span>
            <span className={`mono outcome-net ${o.net > 1e-9 ? "is-pos" : o.net < -1e-9 ? "is-neg" : ""}`}>
              {o.net > 0 ? "+" : ""}
              {o.net.toFixed(2).replace(".", ",")}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export { pct };
