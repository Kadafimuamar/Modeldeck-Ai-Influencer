import { useEffect, useRef } from "react";

/**
 * Ambient depth background: a handful of large, dim orbs at different
 * depths drifting almost imperceptibly, each shifting with the pointer and
 * the page scroll in proportion to its depth. Near orbs move more than far
 * ones — that differential is what reads as 3D, without a single sharp
 * dot on screen.
 */
interface Orb {
  x: number;
  y: number;
  r: number;
  depth: number;
  hue: number;
  alpha: number;
  vx: number;
  vy: number;
}

const ORBS: Orb[] = [
  { x: 0.16, y: 0.22, r: 300, depth: 0.35, hue: 320, alpha: 0.1, vx: 0.000008, vy: -0.000006 },
  { x: 0.84, y: 0.14, r: 240, depth: 0.5, hue: 285, alpha: 0.09, vx: -0.000006, vy: 0.000005 },
  { x: 0.72, y: 0.62, r: 340, depth: 0.3, hue: 335, alpha: 0.08, vx: 0.000005, vy: 0.000004 },
  { x: 0.24, y: 0.78, r: 260, depth: 0.65, hue: 300, alpha: 0.1, vx: -0.000007, vy: -0.000005 },
  { x: 0.52, y: 0.46, r: 420, depth: 0.18, hue: 315, alpha: 0.06, vx: 0.000004, vy: -0.000003 },
  { x: 0.92, y: 0.88, r: 220, depth: 0.8, hue: 290, alpha: 0.08, vx: -0.000005, vy: 0.000006 },
  { x: 0.06, y: 0.5, r: 200, depth: 1.0, hue: 330, alpha: 0.07, vx: 0.000006, vy: 0.000007 },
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

    const orbs = ORBS.map((orb) => ({ ...orb }));
    let mx = 0;
    let my = 0;
    let ox = 0;
    let oy = 0;
    const onMove = (event: MouseEvent): void => {
      mx = event.clientX / window.innerWidth - 0.5;
      my = event.clientY / window.innerHeight - 0.5;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("resize", resize);

    let raf = 0;
    const paint = (): void => {
      const { width, height } = canvas;
      context.clearRect(0, 0, width, height);
      context.globalCompositeOperation = "lighter";
      const scroll =
        window.scrollY /
        Math.max(document.body.scrollHeight - window.innerHeight, 1);
      for (const orb of orbs) {
        const x = (orb.x + ox * 0.06 * orb.depth) * width;
        const y = (orb.y + oy * 0.05 * orb.depth - scroll * 0.12 * orb.depth) * height;
        const radius = orb.r * dpr;
        const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
        gradient.addColorStop(0, `hsla(${orb.hue}, 85%, 62%, ${orb.alpha})`);
        gradient.addColorStop(1, `hsla(${orb.hue}, 85%, 60%, 0)`);
        context.fillStyle = gradient;
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();
      }
      context.globalCompositeOperation = "source-over";
    };
    const loop = (): void => {
      for (const orb of orbs) {
        orb.x += orb.vx;
        orb.y += orb.vy;
        if (orb.x < -0.25) orb.x = 1.25;
        else if (orb.x > 1.25) orb.x = -0.25;
        if (orb.y < -0.25) orb.y = 1.25;
        else if (orb.y > 1.25) orb.y = -0.25;
      }
      ox += (mx - ox) * 0.03;
      oy += (my - oy) * 0.03;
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
