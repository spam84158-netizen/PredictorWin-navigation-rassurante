import { Link } from "@tanstack/react-router";

/** Emblème PredictorWin : une trajectoire qui décolle dans un hexagone. */
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg className="brand-mark" viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id="pw-mark" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="var(--primary)" />
          <stop offset="1" stopColor="var(--orange-light)" />
        </linearGradient>
      </defs>
      <path d="M24 2.5 42.6 13.2v21.6L24 45.5 5.4 34.8V13.2Z" fill="url(#pw-mark)" />
      <path
        d="M12 33c6.5-.6 10.4-3.2 13.6-8.2 2.6-4 4.9-7.6 10.4-9.8"
        fill="none"
        stroke="var(--mark-ink)"
        strokeWidth="3.4"
        strokeLinecap="round"
        className="brand-trace"
      />
      <path d="m30.2 12.6 8.3 1.1-3.6 7.6Z" fill="var(--mark-ink)" />
      <circle cx="12" cy="33" r="2.6" fill="var(--mark-ink)" />
    </svg>
  );
}

export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="PredictorWin, accueil">
      <BrandMark />
      <span>
        Predictor<span className="brand-light">Win</span>
      </span>
    </Link>
  );
}
