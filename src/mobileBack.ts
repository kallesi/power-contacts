import { flushSync } from "react-dom";
import { useEffect, useRef, useLayoutEffect } from "react";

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
  screenKey: string,
) {
  const navigate = useRef(back);
  useLayoutEffect(() => {
    navigate.current = back;
  });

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
      if (!e.state?.pcBack && active && screen.matches) {
        navigate.current();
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
  }, [active]);

  // Use native non-passive listeners so WebKit can yield the gesture before
  // navigation starts. Only move the foreground layer, without React renders.
  useLayoutEffect(() => {
    if (!active || !allowSwipe) return;
    const installed = installedOnApple();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let start: {
      x: number;
      y: number;
      app: HTMLElement;
      layer: HTMLElement;
    } | null = null;
    let direction = 0;
    let offset = 0;
    let animation: Animation | undefined;
    let underlay: Animation | undefined;

    function clear() {
      if (animation) {
        animation.onfinish = null;
        animation.cancel();
        animation = undefined;
      }
      underlay?.cancel();
      underlay = undefined;
      if (start) {
        start.layer.style.removeProperty("translate");
        start.layer.classList.remove("backDrag");
        delete start.app.dataset.backDrag;
      }
      start = null;
      offset = direction = 0;
    }
    function begin(e: TouchEvent) {
      if (animation) return;
      clear();
      if (
        !isMobile() ||
        e.touches.length !== 1 ||
        !(e.target instanceof Element) ||
        reserved(e.target)
      )
        return;
      const app = e.target.closest<HTMLElement>(".app");
      if (!app) return;
      const layer =
        app.querySelector<HTMLElement>(".shade form.preferences") ??
        app.querySelector<HTMLElement>(
          app.classList.contains("opened") ? "main" : ".directory",
        );
      if (!layer) return;
      const { clientX: x, clientY: y } = e.touches[0];
      start = { x, y, app, layer };
      if (
        installed &&
        e.cancelable &&
        (x <= 20 || x >= innerWidth - 20) &&
        !e.target.closest('button, a, label, [role="button"], [role="option"]')
      )
        e.preventDefault();
    }
    function move(e: TouchEvent) {
      if (!start || animation) return;
      if (e.touches.length !== 1) return clear();
      const dx = e.touches[0].clientX - start.x,
        dy = e.touches[0].clientY - start.y;
      if (!direction) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
        if (Math.abs(dx) <= 2 * Math.abs(dy) || (dx > 0 && start.x >= 55))
          return clear();
        direction = Math.sign(dx);
        if (!reduced.matches) {
          start.app.dataset.backDrag = direction < 0 ? "left" : "right";
          start.layer.classList.add("backDrag");
          // Scrub a paused animation to reveal the previous screen more slowly.
          if (start.layer.matches("main")) {
            const previous = start.app.querySelector<HTMLElement>(".directory");
            underlay = previous?.animate?.(
              [
                { translate: -direction * 22 + "% 0", opacity: 0.64 },
                { translate: "0px 0", opacity: 1 },
              ],
              { duration: 1000, fill: "both" },
            );
            underlay?.pause();
          }
        }
      }
      if (e.cancelable) e.preventDefault();
      offset = direction * Math.max(0, dx * direction);
      if (!reduced.matches) start.layer.style.translate = offset + "px 0";
      if (underlay)
        underlay.currentTime = (Math.abs(offset) / innerWidth) * 1000;
    }
    function finish(e: TouchEvent) {
      if (!start || animation) return;
      if (!direction || e.touches.length) return clear();
      if (e.cancelable) e.preventDefault();
      const { layer } = start;
      const distance = (e.changedTouches[0].clientX - start.x) * direction;
      const commit = distance > (direction < 0 ? 75 : 85);
      function done() {
        clear();
        if (commit) flushSync(navigate.current);
      }
      if (reduced.matches || !layer.animate) return done();
      const target = commit ? direction * innerWidth : 0;
      const timing = {
        duration: Math.min(240, 110 + Math.abs(target - offset) * 0.45),
        easing: "cubic-bezier(.2,.8,.25,1)",
        fill: "forwards" as const,
      };
      if (underlay) {
        const previous =
          layer.parentElement?.querySelector<HTMLElement>(".directory");
        const progress = Math.abs(offset) / innerWidth;
        const frame = (fraction: number) => ({
          translate: -direction * 22 * (1 - fraction) + "% 0",
          opacity: 0.64 + 0.36 * fraction,
        });
        underlay.cancel();
        underlay = previous?.animate(
          [frame(progress), frame(commit ? 1 : 0)],
          timing,
        );
      }
      animation = layer.animate(
        [{ translate: offset + "px 0" }, { translate: target + "px 0" }],
        timing,
      );
      animation.onfinish = done;
    }
    document.addEventListener("touchstart", begin, {
      capture: true,
      passive: !installed,
    });
    document.addEventListener("touchmove", move, {
      capture: true,
      passive: false,
    });
    document.addEventListener("touchend", finish, {
      capture: true,
      passive: false,
    });
    document.addEventListener("touchcancel", clear, true);
    window.addEventListener("resize", clear);
    window.addEventListener("popstate", clear);
    return () => {
      clear();
      document.removeEventListener("touchstart", begin, true);
      document.removeEventListener("touchmove", move, true);
      document.removeEventListener("touchend", finish, true);
      document.removeEventListener("touchcancel", clear, true);
      window.removeEventListener("resize", clear);
      window.removeEventListener("popstate", clear);
    };
  }, [active, allowSwipe, screenKey]);
}
