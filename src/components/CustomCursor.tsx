import { useEffect, useRef } from "react";

const TRAIL_MAX = 16;
const VOLT = "198, 242, 78"; // #C6F24E as rgb — wind colour
const HOVER_TARGETS = "a, button, [role='button'], .cursor-hover";

interface TrailPoint {
  x: number;
  y: number;
  vx: number; // velocity snapshot for drift
  vy: number;
  life: number; // 0→1, starts at 1 and decays
}

/**
 * One cursor for the whole site: dot + trailing ring + volt wind trail.
 * Kept cheap: transforms instead of left/top, a single delegated hover listener,
 * and the animation loop sleeps whenever the pointer is still.
 */
const CustomCursor = () => {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const dot = dotRef.current;
    const ring = ringRef.current;
    const canvas = canvasRef.current;
    if (!dot || !ring || !canvas) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const ctx = canvas.getContext("2d")!;

    let mouseX = 0,
      mouseY = 0;
    let ringX = 0,
      ringY = 0;
    let rafId = 0;
    let running = false;
    const trail: TrailPoint[] = [];

    const place = (el: HTMLElement, x: number, y: number) => {
      el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    };

    const animate = () => {
      ringX += (mouseX - ringX) * 0.12;
      ringY += (mouseY - ringY) * 0.12;
      place(ring, ringX, ringY);

      for (const p of trail) {
        p.life = Math.max(0, p.life - 0.055);
        p.x -= p.vx * 0.04;
        p.y -= p.vy * 0.04;
      }
      while (trail.length && trail[0].life === 0) trail.shift();

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < trail.length; i++) {
        const p = trail[i];
        const t = i / TRAIL_MAX;
        const radius = t * 5.5 * p.life;
        if (radius < 0.3) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${VOLT}, ${p.life * t * 0.65})`;
        ctx.fill();
      }

      // Sleep once the ring has caught up and the trail has faded
      const settled = Math.abs(mouseX - ringX) < 0.3 && Math.abs(mouseY - ringY) < 0.3 && trail.length === 0;
      if (settled) {
        running = false;
        return;
      }
      rafId = requestAnimationFrame(animate);
    };

    const wake = () => {
      if (running) return;
      running = true;
      rafId = requestAnimationFrame(animate);
    };

    const onMouseMove = (e: MouseEvent) => {
      const vx = e.clientX - mouseX;
      const vy = e.clientY - mouseY;
      mouseX = e.clientX;
      mouseY = e.clientY;
      place(dot, mouseX, mouseY);
      trail.push({ x: mouseX, y: mouseY, vx, vy, life: 1 });
      if (trail.length > TRAIL_MAX) trail.shift();
      wake();
    };

    // One delegated listener instead of binding every link/button (and re-binding on every DOM change)
    const onOver = (e: MouseEvent) => {
      const hit = (e.target as Element | null)?.closest?.(HOVER_TARGETS);
      ring.classList.toggle("hovered", !!hit);
    };

    document.addEventListener("mousemove", onMouseMove, { passive: true });
    document.addEventListener("mouseover", onOver, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseover", onOver);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <>
      {/* Wind trail canvas — sits above everything, pointer-events off */}
      <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-[9998]" />
      <div ref={dotRef} className="cursor-dot" />
      <div ref={ringRef} className="cursor-ring" />
    </>
  );
};

export default CustomCursor;
