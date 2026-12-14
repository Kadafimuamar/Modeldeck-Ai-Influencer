import { useEffect, useRef } from "react";

/**
 * Ambient pink-dust particle field with mouse parallax + scroll drift.
 *
 * The same background treatment as the Tejaswini profile app, redrawn as a
 * dependency-free 2D canvas: soft additive dots (globalCompositeOperation =
 * "lighter" is the canvas equivalent of three.js AdditiveBlending) rising
 * slowly, the whole layer easing toward the pointer and drifting with the
 * page scroll. One static frame when reduced motion is preferred.
 */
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

    const count = window.innerWidth < 700 ? 200 : 420;
    interface Mote {
      x: number;
      y: number;
      r: number;
      speed: number;
      drift: number;
      hue: number;
      alpha: number;
    }
    const motes: Mote[] = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.9,
      speed: 0.00012 + Math.random() * 0.0004,
      drift: (Math.random() - 0.5) * 0.0002,
      hue: Math.random() < 0.72 ? 335 : 285,
      alpha: 0.25 + Math.random() * 0.45,
    }));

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
      const scroll = window.scrollY / Math.max(document.body.scrollHeight - window.innerHeight, 1);
      for (const mote of motes) {
        const x = (mote.x + ox * 0.03) * width;
        const y = ((mote.y - scroll * 0.08 + 1) % 1) * height + oy * 20;
        const gradient = context.createRadialGradient(x, y, 0, x, y, mote.r * dpr * 3);
        gradient.addColorStop(0, `hsla(${mote.hue}, 90%, 78%, ${mote.alpha})`);
        gradient.addColorStop(1, "hsla(335, 90%, 70%, 0)");
        context.fillStyle = gradient;
        context.beginPath();
        context.arc(x, y, mote.r * dpr * 3, 0, Math.PI * 2);
        context.fill();
      }
      context.globalCompositeOperation = "source-over";
    };
    const loop = (): void => {
      for (const mote of motes) {
        mote.y -= mote.speed;
        mote.x += mote.drift;
        if (mote.y < -0.02) {
          mote.y = 1.02;
          mote.x = Math.random();
        }
        if (mote.x < -0.02) mote.x = 1.02;
        else if (mote.x > 1.02) mote.x = -0.02;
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

  return (
    <canvas
      ref={canvasRef}
      className="dust-field"
      aria-hidden="true"
    />
  );
};
