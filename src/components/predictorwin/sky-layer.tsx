import { Plane as PlaneIcon } from "lucide-react";
import { useEffect, useRef } from "react";

function Plane({ className }: { className: string }) {
  return (
    <div className={`sky-plane ${className}`}>
      <span className="sky-trail" />
      <PlaneIcon size={30} strokeWidth={1.6} fill="currentColor" />
    </div>
  );
}

/** Décor animé : aurores, particules et avions qui traversent le haut de l'écran. */
export function SkyLayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const small = window.innerWidth < 760;
    const count = small ? 22 : 44;
    const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2);
    let w = 0;
    let h = 0;
    let color = "255,255,255";
    const readColor = () => {
      color = document.documentElement.classList.contains("dark") ? "255,214,170" : "190,84,20";
    };
    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    readColor();
    resize();
    const dots = Array.from({ length: count }, (_, i) => ({
      x: ((i * 9973) % 1000) / 1000,
      y: ((i * 7919) % 1000) / 1000,
      r: 0.6 + ((i * 31) % 10) / 7,
      v: 0.004 + ((i * 17) % 10) / 1400,
      drift: (((i * 13) % 10) - 5) / 9000,
      phase: i * 1.7,
    }));
    let raf = 0;
    let last = performance.now();
    let running = true;
    const frame = (t: number) => {
      if (!running) return;
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      ctx.clearRect(0, 0, w, h);
      for (const d of dots) {
        d.y -= d.v * dt;
        d.x += d.drift * dt * 60;
        if (d.y < -0.02) d.y = 1.02;
        if (d.x < -0.02) d.x = 1.02;
        if (d.x > 1.02) d.x = -0.02;
        const a = 0.18 + 0.32 * (0.5 + 0.5 * Math.sin(t / 900 + d.phase));
        ctx.beginPath();
        ctx.fillStyle = `rgba(${color},${a.toFixed(3)})`;
        ctx.arc(d.x * w, d.y * h, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const onVisibility = () => {
      running = !document.hidden;
      if (running) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      } else cancelAnimationFrame(raf);
    };
    const observer = new MutationObserver(readColor);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);
  return (
    <div className="sky-layer" aria-hidden="true">
      <span className="sky-aurora aurora-a" />
      <span className="sky-aurora aurora-b" />
      <span className="sky-grid" />
      <canvas ref={canvasRef} className="sky-particles" />
      <Plane className="plane-a" />
      <Plane className="plane-b" />
    </div>
  );
}
