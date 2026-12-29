import { useEffect, useRef, type TouchEvent as ReactTouchEvent } from "react";

const mobile =
  "(max-width:740px), (pointer:coarse) and (max-height:500px) and (max-width:960px)";

export const isMobile = () => matchMedia(mobile).matches;

function installedOnApple() {
  const apple = navigator as Navigator & { standalone?: boolean };
  return (
    apple.standalone === true ||
    (matchMedia("(display-mode: standalone)").matches &&
      (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)))
  );
}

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
  // In an iOS Home Screen app even a same-document history entry gives
  // WebKit a page to swipe back to. Leave its history alone.
  useEffect(() => {
    if (installedOnApple()) return;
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

  // React registers passive touch listeners. WebKit decides whether to
  // start page navigation before touchend, so claim edge gestures early.
  useEffect(() => {
    if (!active || !allowSwipe) return;
    const installed = installedOnApple();
    function begin(e: TouchEvent) {
      start.current = null;
      if (
        !isMobile() ||
        e.touches.length !== 1 ||
        !(e.target instanceof Element) ||
        !e.target.closest(".app") ||
        reserved(e.target)
      )
        return;
      const { clientX: x, clientY: y } = e.touches[0];
      start.current = { x, y };
      if (
        installed &&
        e.cancelable &&
        (x <= 20 || x >= innerWidth - 20) &&
        !e.target.closest('button, a, label, [role="button"], [role="option"]')
      )
        e.preventDefault();
    }
    function move(e: TouchEvent) {
      const s = start.current;
      if (!s || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - s.x;
      const dy = e.touches[0].clientY - s.y;
      if (
        e.cancelable &&
        (dx < -6 || (s.x < 55 && dx > 6)) &&
        Math.abs(dx) > 2 * Math.abs(dy)
      )
        e.preventDefault();
    }
    document.addEventListener("touchstart", begin, {
      capture: true,
      passive: !installed,
    });
    if (installed)
      document.addEventListener("touchmove", move, {
        capture: true,
        passive: false,
      });
    return () => {
      start.current = null;
      document.removeEventListener("touchstart", begin, true);
      document.removeEventListener("touchmove", move, true);
    };
  }, [active, allowSwipe]);
  return {
    onTouchCancel() {
      start.current = null;
    },
    onTouchEnd(e: ReactTouchEvent) {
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
