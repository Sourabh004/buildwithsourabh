import { useEffect, useRef } from "react";

const HOVER_TARGETS = "a, button, [role='button'], .cursor-hover";

/**
 * One cursor for the whole site: dot + trailing ring.
 * Kept cheap: transforms only, a single delegated hover listener, and the
 * ring's catch-up loop sleeps as soon as the pointer is still.
 */
const CustomCursor = () => {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return;

    let mouseX = 0,
      mouseY = 0;
    let ringX = 0,
      ringY = 0;
    let rafId = 0;
    let running = false;

    const place = (el: HTMLElement, x: number, y: number) => {
      el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    };

    const animate = () => {
      ringX += (mouseX - ringX) * 0.2;
      ringY += (mouseY - ringY) * 0.2;
      place(ring, ringX, ringY);
      if (Math.abs(mouseX - ringX) < 0.3 && Math.abs(mouseY - ringY) < 0.3) {
        running = false;
        return;
      }
      rafId = requestAnimationFrame(animate);
    };

    const onMouseMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      place(dot, mouseX, mouseY);
      if (!running) {
        running = true;
        rafId = requestAnimationFrame(animate);
      }
    };

    // One delegated listener instead of binding every link/button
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
    };
  }, []);

  return (
    <>
      <div ref={dotRef} className="cursor-dot" />
      <div ref={ringRef} className="cursor-ring" />
    </>
  );
};

export default CustomCursor;
