import { useEffect, useRef, useState } from "react";
import { FoldMark } from "./Desk";

export function canPlayIntro() {
  return (
    !document.documentElement.hasAttribute("data-still") &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** A dark sheet counts up, then lifts off the page. Any key or click skips it. */
export function Intro({ done }: { done: () => void }) {
  const [n, count] = useState(0);
  const shell = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const screen = document.querySelector<HTMLElement>(".screen");
    if (screen) screen.inert = true;
    document.getElementById("screen-scroll")?.scrollTo({ top: 0 });
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const skip = (e: KeyboardEvent) => {
      if (!["Escape", "Enter", " ", "Tab"].includes(e.key)) return;
      if (e.key !== "Tab") e.preventDefault();
      done();
    };
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, now - start) / 1300);
      count(Math.round(ease(t) * 100));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    const end = setTimeout(done, 2100);
    media.addEventListener("change", done);
    addEventListener("keydown", skip);
    return () => {
      if (screen) screen.inert = false;
      cancelAnimationFrame(frame);
      clearTimeout(end);
      media.removeEventListener("change", done);
      removeEventListener("keydown", skip);
    };
  }, [done]);
  return (
    <div
      className="intro"
      ref={shell}
      data-phase={n === 100 ? "lift" : "count"}
      onClick={done}
    >
      <div className="intro-name" role="img" aria-label="BriefReady">
        <FoldMark />
        BriefReady
      </div>
      <div className="intro-count" aria-hidden="true">
        <i>
          <i style={{ transform: `scaleX(${n / 100})` }} />
        </i>
        <span>From message to brief</span>
        <b>{String(n).padStart(3, "0")}</b>
      </div>
      <button type="button" className="skip-intro">
        Skip intro
      </button>
    </div>
  );
}
