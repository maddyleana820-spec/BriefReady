import { useEffect } from "react";

const fine =
  "(any-pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)";
const paper = ["#cf8047", "#f0b48a", "#323b49", "#ffffff"];

/**
 * Three small answers to the mouse, each in its own place: main buttons lean
 * towards it, card edges catch its light, and a click throws a few sheets of
 * paper.
 */
export function Mouse() {
  useEffect(() => {
    const motion = matchMedia(fine);
    const allowed = () =>
      motion.matches && !document.documentElement.hasAttribute("data-still");
    // Everything that is away from its resting place, and where it should go.
    const buttons = new Map<HTMLElement, { x: number; y: number }>();
    let button: HTMLElement | null = null,
      card: HTMLElement | null = null,
      mouse = false,
      x = 0,
      y = 0,
      frame = 0,
      before = 0;

    function tick(now: number) {
      const step = 1 - Math.exp(-Math.min(50, now - before) / 85);
      before = now;
      let moving = false;
      if (button?.isConnected && !buttons.has(button))
        buttons.set(button, { x: 0, y: 0 });
      for (const [el, at] of buttons) {
        let tx = 0,
          ty = 0;
        if (el === button) {
          const r = el.getBoundingClientRect();
          const pull = (d: number, half: number) =>
            Math.max(-1, Math.min(1, d / half)) * 7;
          tx = pull(x - (r.left - at.x + r.width / 2), r.width / 2);
          ty = pull(y - (r.top - at.y + r.height / 2), r.height / 2) * 0.7;
        }
        at.x += (tx - at.x) * step;
        at.y += (ty - at.y) * step;
        const settled = Math.hypot(tx - at.x, ty - at.y) < 0.05;
        if (!settled) moving = true;
        if (!el.isConnected || (settled && el !== button)) {
          el.style.translate = "";
          buttons.delete(el);
        } else el.style.translate = `${at.x.toFixed(2)}px ${at.y.toFixed(2)}px`;
      }
      frame = moving ? requestAnimationFrame(tick) : 0;
    }
    function wake() {
      if (frame || (!button && !buttons.size)) return;
      before = performance.now();
      frame = requestAnimationFrame(tick);
    }
    function rest() {
      button = null;
      card?.removeAttribute("data-lit");
      card = null;
      wake();
    }
    function move(e: PointerEvent) {
      mouse = e.pointerType === "mouse";
      if (!mouse || !allowed() || !(e.target instanceof Element)) return rest();
      x = e.clientX;
      y = e.clientY;
      button = e.target.closest<HTMLElement>(
        ".btn.blue:enabled, .pill:enabled, .round:enabled",
      );
      const next = e.target.closest<HTMLElement>(".card:not(.panel)");
      if (next !== card) {
        card?.removeAttribute("data-lit");
        next?.setAttribute("data-lit", "");
        card = next;
      }
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", x - r.left + "px");
        card.style.setProperty("--my", y - r.top + "px");
      }
      wake();
    }
    function click(e: MouseEvent) {
      if (
        !mouse ||
        !e.detail || // Pressed with the keyboard.
        !allowed() ||
        !(e.target instanceof Element) ||
        e.target.closest(
          "input,textarea,select,label,dialog,[contenteditable]",
        ) ||
        document.querySelectorAll(".sheet-bit").length > 24
      )
        return;
      for (let i = 0; i < 7; i++) {
        const bit = document.createElement("i");
        bit.className = "sheet-bit";
        bit.setAttribute("aria-hidden", "true");
        bit.style.left = e.clientX + "px";
        bit.style.top = e.clientY + "px";
        bit.style.background = paper[i % paper.length];
        document.body.append(bit);
        const way = (i / 7) * Math.PI * 2 + Math.random() * 0.7,
          far = 42 + Math.random() * 38,
          dx = Math.cos(way) * far,
          dy = Math.sin(way) * far - 14,
          turn = (Math.random() - 0.5) * 420;
        bit
          .animate(
            [
              {
                transform: "translate(-50%, -50%) scale(.3)",
                opacity: 1,
                easing: "cubic-bezier(.1,.8,.4,1)",
              },
              {
                transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${turn * 0.7}deg) rotateX(${turn * 0.2}deg)`,
                opacity: 1,
                offset: 0.5,
                easing: "ease-in",
              },
              {
                transform: `translate(calc(-50% + ${dx * 1.15}px), calc(-50% + ${dy + 46}px)) rotate(${turn}deg) rotateX(${turn * 0.5}deg)`,
                opacity: 0,
              },
            ],
            { duration: 900 },
          )
          .finished.catch(() => {})
          .finally(() => bit.remove());
      }
    }
    addEventListener("pointermove", move, { passive: true });
    addEventListener("click", click, true);
    addEventListener("blur", rest);
    document.documentElement.addEventListener("pointerleave", rest);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", move);
      removeEventListener("click", click, true);
      removeEventListener("blur", rest);
      document.documentElement.removeEventListener("pointerleave", rest);
      card?.removeAttribute("data-lit");
      for (const el of buttons.keys()) el.style.translate = "";
      document.querySelectorAll(".sheet-bit").forEach((e) => e.remove());
    };
  }, []);
  return null;
}
