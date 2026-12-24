import { liquid } from "./liquid";
import { useState, useRef } from "react";
import { Moon, Sun } from "lucide-react";
import "./theme.css";

const key = "briefready.theme";
function read() {
  try {
    const choice = localStorage.getItem(key);
    if (choice) return choice === "dark";
  } catch {}
  return matchMedia("(prefers-color-scheme: dark)").matches;
}
const initial = read();
document.documentElement.classList.toggle("dark", initial);

function pour(
  button: HTMLButtonElement,
  dark: boolean,
  apply: () => void,
  done: () => void,
) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (
    !ctx ||
    reduced.matches ||
    document.documentElement.hasAttribute("data-still")
  ) {
    apply();
    done();
    return;
  }
  const { left, top, width, height } = button.getBoundingClientRect();
  const x = left + width / 2,
    y = top + height / 2,
    w = innerWidth,
    h = innerHeight;
  const ratio = Math.min(devicePixelRatio, 1.65, Math.sqrt(1100000 / (w * h)));
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  canvas.className = "ink";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const render = liquid(canvas, ctx, x, y, dark);
  let changed = false;
  const start = performance.now();
  const draw = (now: number) => {
    const t = (now - start) / 2540;
    if (!changed && t >= 0.59) {
      changed = true;
      apply();
    }
    if (t >= 1 || reduced.matches || innerWidth !== w || innerHeight !== h) {
      if (!changed) apply();
      canvas.remove();
      done();
      return;
    }
    const reveal = t > 0.62;
    const f = Math.max(0, Math.min(1, reveal ? (t - 0.62) / 0.38 : t / 0.59));
    render(f * (0.57 + 0.43 * f), reveal);
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}
export function Theme() {
  const [dark, setDark] = useState(initial);
  const busy = useRef(false);
  const title = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button
      className="theme"
      title={title}
      aria-label={title}
      onClick={(e) => {
        if (busy.current) return;
        busy.current = true;
        pour(
          e.currentTarget,
          !dark,
          () => {
            document.documentElement.classList.toggle("dark", !dark);
            setDark(!dark);
            try {
              localStorage.setItem(key, dark ? "light" : "dark");
            } catch {}
          },
          () => {
            busy.current = false;
          },
        );
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}
