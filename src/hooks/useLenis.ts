import { useEffect } from "react";

/**
 * Native scrolling only (the old Lenis smooth-scroll ran on the main thread and
 * stuttered whenever a 3D scene was busy). This just keeps in-page anchor links
 * gliding to their section, offset for the floating header.
 */
export const useLenis = () => {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement).closest?.('a[href^="#"]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const id = anchor.getAttribute("href");
      e.preventDefault();
      if (!id || id === "#") {
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const el = document.querySelector(id);
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: "smooth" });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
};
