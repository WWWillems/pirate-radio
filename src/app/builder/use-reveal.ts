import { type RefObject, useEffect } from "react";

/** Scroll the selected element into view within its own panel only. */
export function useReveal(
  containerRef: RefObject<HTMLElement | null>,
  selector: string | null,
  /** Changes whenever the element may have moved. */
  revision: unknown,
) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: revision re-runs the scroll
  useEffect(() => {
    const container = containerRef.current;
    const element = selector && container?.querySelector(selector);
    if (!container || !element) return;
    // Never move the page under someone who is typing in it.
    const active = document.activeElement;
    if (active?.matches("input, textarea") && element.contains(active)) return;

    const outer = container.getBoundingClientRect();
    const inner = element.getBoundingClientRect();
    if (inner.top >= outer.top && inner.bottom <= outer.bottom) return;
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    container.scrollTo({
      top: container.scrollTop + inner.top - outer.top - 40,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, [containerRef, selector, revision]);
}
