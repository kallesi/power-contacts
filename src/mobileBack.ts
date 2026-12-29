import { useEffect, useRef, type TouchEvent } from "react";

const mobile =
  "(max-width:740px), (pointer:coarse) and (max-height:500px) and (max-width:960px)";

export const isMobile = () => matchMedia(mobile).matches;

function reserved(target: EventTarget) {
  if (!(target instanceof Element)) return true;
  if (
    target.closest(
      'input, textarea, select, .hubNav, .bar, [contenteditable], [role="slider"], [data-zoom="true"]',
    )
  )
    return true;
  for (let el: Element | null = target; el; el = el.parentElement) {
    if (
      el.scrollWidth > el.clientWidth + 1 &&
      /auto|scroll/.test(getComputedStyle(el).overflowX)
    )
      return true;
  }
  return false;
}

export function useMobileBack(
  active: boolean,
  back: () => void,
  allowSwipe: boolean,
) {
  const start = useRef<{ x: number; y: number } | null>(null);
  // One same-document entry catches native edge Back. In-app gestures never
  // traverse browser history, even if Safari has already consumed the entry.
  useEffect(() => {
    const screen = matchMedia(mobile);
    function guard() {
      if (active && screen.matches && !history.state?.pcBack)
        history.pushState({ pcBack: true }, "");
    }
    function pop(e: PopStateEvent) {
      start.current = null;
      if (!e.state?.pcBack && active && screen.matches) {
        back();
        guard();
      }
    }
    guard();
    screen.addEventListener("change", guard);
    window.addEventListener("popstate", pop);
    return () => {
      screen.removeEventListener("change", guard);
      window.removeEventListener("popstate", pop);
    };
  }, [active, back]);

  return {
    onTouchStart(e: TouchEvent) {
      const t = e.touches[0];
      start.current =
        active &&
        allowSwipe &&
        isMobile() &&
        e.touches.length === 1 &&
        !reserved(e.target)
          ? { x: t.clientX, y: t.clientY }
          : null;
    },
    onTouchCancel() {
      start.current = null;
    },
    onTouchEnd(e: TouchEvent) {
      const s = start.current;
      start.current = null;
      if (!s || !active || !allowSwipe || e.touches.length) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s.x;
      if (
        (dx < -75 || (s.x < 55 && dx > 85)) &&
        Math.abs(t.clientY - s.y) <= 45 &&
        Math.abs(dx) > 2 * Math.abs(t.clientY - s.y)
      )
        back();
    },
  };
}
