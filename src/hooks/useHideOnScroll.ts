import { useEffect, useState } from "react";

/**
 * On phones, hide floating widgets while the user scrolls down,
 * and show them again when the user scrolls up or is near the top.
 * Desktop always keeps them visible.
 */
export function useHideOnScroll(threshold = 120) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;

    const update = () => {
      ticking = false;
      if (window.innerWidth >= 768) {
        setHidden(false);
        lastY = window.scrollY;
        return;
      }
      const y = window.scrollY;
      const diff = y - lastY;
      if (Math.abs(diff) < 8) return;
      if (y < threshold) setHidden(false);
      else if (diff > 0) setHidden(true);
      else setHidden(false);
      lastY = y;
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };
    const onResize = () => {
      if (window.innerWidth >= 768) setHidden(false);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [threshold]);

  return hidden;
}

export const floatingTransition = (hidden: boolean) =>
  `transition-all duration-300 ease-out ${hidden ? "translate-y-24 opacity-0 pointer-events-none" : "translate-y-0 opacity-100"}`;
