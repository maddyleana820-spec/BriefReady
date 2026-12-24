import { useLayoutEffect, useRef, useState } from "react";

export function canPlayIntro() {
  return (
    !document.documentElement.hasAttribute("data-still") &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

// Use the same header font and folded-paper mark at both ends of the flight.
export function Intro({ done }: { done: () => void }) {
  const [landing, land] = useState(false);
  const shell = useRef<HTMLDivElement>(null);
  const mark = useRef<SVGSVGElement>(null);

  useLayoutEffect(() => {
    const root = shell.current!;
    const logo = mark.current!;
    const target = document.querySelector<HTMLElement>(".screen .brand");
    if (!target) return;
    const screen = target.closest<HTMLElement>(".screen")!;
    screen.inert = true;
    document.getElementById("screen-scroll")?.scrollTo({ top: 0 });
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const stop = () => done();
    const skip = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" ||
        e.key === "Enter" ||
        e.key === " " ||
        e.key === "Tab"
      ) {
        if (e.key !== "Tab") e.preventDefault();
        stop();
      }
    };
    const start = window.setTimeout(() => {
      // Read layout before starting the perspective animation on the glass.
      const dest = target.getBoundingClientRect();
      const src = logo.getBoundingClientRect();
      root.style.setProperty(
        "--dx",
        dest.left + dest.width / 2 - src.left - src.width / 2 + "px",
      );
      root.style.setProperty(
        "--dy",
        dest.top + dest.height / 2 - src.top - src.height / 2 + "px",
      );
      root.style.setProperty("--shrink", String(dest.width / src.width));
      land(true);
    }, 1550);
    const end = window.setTimeout(stop, 2540);
    media.addEventListener("change", stop);
    window.addEventListener("resize", stop);
    window.addEventListener("keydown", skip);
    return () => {
      screen.inert = false;
      clearTimeout(start);
      clearTimeout(end);
      media.removeEventListener("change", stop);
      window.removeEventListener("resize", stop);
      window.removeEventListener("keydown", skip);
    };
  }, [done]);

  return (
    <div
      className="intro"
      ref={shell}
      data-phase={landing ? "land" : "draw"}
      onClick={done}
    >
      <div className="intro-wash" aria-hidden="true" />
      <svg
        ref={mark}
        className="intro-logo"
        viewBox="0 0 640 144"
        fill="currentColor"
        role="img"
        aria-label="BriefReady"
      >
        <g
          transform="translate(1,4) scale(3.4)"
          strokeWidth=".53"
          strokeLinejoin="round"
        >
          <path pathLength="1" d="M2 11 19 3l18 8-17 8z" />
          <path pathLength="1" d="M2 11v9l18 8 17-8v-9l-17 8z" />
          <path pathLength="1" d="M2 23v6l18 8 17-8v-6l-17 8z" />
          <path className="cut" d="M11 7l18 8" fill="none" strokeWidth="2.4" />
        </g>
        <text
          x="165"
          y="105"
          textLength="470"
          lengthAdjust="spacingAndGlyphs"
          fontFamily="Geist, sans-serif"
          fontWeight="570"
          fontSize="94"
          letterSpacing="-3.9"
          strokeLinejoin="round"
          strokeWidth="1.45"
        >
          BriefReady
        </text>
      </svg>
      <button type="button" className="skip-intro">
        Skip intro <span aria-hidden="true">↗</span>
      </button>
    </div>
  );
}
