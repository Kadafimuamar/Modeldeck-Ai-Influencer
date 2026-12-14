import { useEffect, useRef } from "react";

/**
 * Stage lights from below: a handful of wide, dim colour beams rising from
 * the bottom edge of the viewport, swaying almost imperceptibly and leaning
 * with the pointer. No particles, no dots — just light. One static frame
 * when reduced motion is preferred.
 */
interface Beam {
  x: number;
  width: number;
  hue: number;
  tilt: number;
  alpha: number;
  speed: number;
  phase: number;
}

const BEAMS: Beam[] = [
  { x: 0.1, width: 0.16, hue: 335, tilt: -10, alpha: 0.14, speed: 0.00016, phase: 0.0 },
  { x: 0.32, width: 0.12, hue: 305, tilt: 6, alpha: 0.11, speed: 0.00012, phase: 1.7 },
  { x: 0.52, width: 0.18, hue: 285, tilt: -5, alpha: 0.13, speed: 0.0001, phase: 3.1 },
  { x: 0.72, width: 0.12, hue: 195, tilt: 9, alpha: 0.09, speed: 0.00014, phase: 4.4 },
  { x: 0.9, width: 0.15, hue: 265, tilt: -8, alpha: 0.12, speed: 0.00011, phase: 5.6 },
];

export const DustField = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = (): void => {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
    };
    resize();

    let mx = 0;
    let ox = 0;
    const onMove = (event: MouseEvent): void => {
      mx = event.clientX / window.innerWidth - 0.5;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("resize", resize);

    let raf = 0;
    let t = 0;
    const paint = (): void => {
      const { width, height } = canvas;
      context.clearRect(0, 0, width, height);
      context.globalCompositeOperation = "lighter";
      const scroll =
        window.scrollY /
        Math.max(document.body.scrollHeight - window.innerHeight, 1);
      const fade = 1 - scroll * 0.45;
      for (const beam of BEAMS) {
        const sway = Math.sin(t * beam.speed * 1000 + beam.phase) * 26 * dpr;
        const lean = ((beam.tilt + ox * 260) * Math.PI) / 180;
        const baseX = beam.x * width + sway + ox * 30 * dpr;
        const baseY = height + 40 * dpr;
        context.save();
        context.translate(baseX, baseY);
        context.rotate(lean);
        const w = beam.width * width;
        const gradient = context.createLinearGradient(0, 0, 0, -height);
        gradient.addColorStop(0, `hsla(${beam.hue}, 90%, 62%, ${beam.alpha * fade})`);
        gradient.addColorStop(1, `hsla(${beam.hue}, 90%, 60%, 0)`);
        context.fillStyle = gradient;
        context.fillRect(-w / 2, -height, w, height);
        context.restore();
      }
      // floor glow pooled along the bottom edge
      const floor = context.createRadialGradient(
        width / 2, height, 0, width / 2, height, width * 0.55,
      );
      floor.addColorStop(0, `hsla(320, 85%, 55%, ${0.1 * fade})`);
      floor.addColorStop(1, "hsla(320, 85%, 50%, 0)");
      context.fillStyle = floor;
      context.fillRect(0, 0, width, height);
      context.globalCompositeOperation = "source-over";
    };
    const loop = (): void => {
      t += 0.016;
      ox += (mx - ox) * 0.03;
      paint();
      raf = requestAnimationFrame(loop);
    };
    if (reduced) {
      paint();
    } else {
      loop();
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="dust-field" aria-hidden="true" />;
};
