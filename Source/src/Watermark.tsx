import { useEffect, useRef } from "react";

const REACH = 95,
  /** Room around the word, so scattered dots are not cut off. */
  EDGE = 50;
type Dot = {
  x: number;
  y: number;
  ox: number;
  oy: number;
  vx: number;
  vy: number;
};

/** Giant background word made of dots. They scatter from the mouse and spring back. */
export function Watermark({ word }: { word: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      box = canvas.parentElement!,
      area = box.closest<HTMLElement>(".hero, footer") ?? box,
      ctx = canvas.getContext("2d");
    if (!ctx) return;
    const motion = matchMedia(
      "(any-pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)",
    );
    const dpr = Math.min(devicePixelRatio, 2);
    let dots: Dot[] = [],
      wide = 0,
      high = 0,
      size = 2,
      frame = 0,
      before = 0,
      inside = false,
      x = 0,
      y = 0,
      alive = true;

    /** Draws the word once, out of sight, and puts a dot wherever there is ink. */
    function lay() {
      const w = box.clientWidth,
        h = box.clientHeight;
      if (!alive || !w || !h) return;
      wide = w;
      high = h + EDGE * 2;
      canvas.width = Math.round(wide * dpr);
      canvas.height = Math.round(high * dpr);
      const look = getComputedStyle(box),
        font = parseFloat(look.fontSize),
        gap = Math.max(4, Math.round(font / 38));
      size = gap * 0.34;
      const plan = document.createElement("canvas");
      plan.width = wide;
      plan.height = high;
      const p = plan.getContext("2d", { willReadFrequently: true });
      if (!p) return;
      p.font = `${look.fontWeight} ${look.fontSize} ${look.fontFamily}`;
      if ("letterSpacing" in p) p.letterSpacing = look.letterSpacing;
      p.textAlign = "center";
      const m = p.measureText(word);
      p.fillText(
        word,
        wide / 2,
        EDGE + (h + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2,
      );
      const ink = p.getImageData(0, 0, wide, high).data;
      dots = [];
      for (let oy = gap / 2; oy < high; oy += gap)
        for (let ox = gap / 2; ox < wide; ox += gap)
          if (ink[((oy | 0) * wide + (ox | 0)) * 4 + 3] > 120)
            dots.push({ x: ox, y: oy, ox, oy, vx: 0, vy: 0 });
      paint();
    }
    function paint() {
      const look = getComputedStyle(box);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.clearRect(0, 0, wide, high);
      const still = new Path2D(),
        moved = new Path2D();
      for (const d of dots) {
        const path =
          Math.abs(d.x - d.ox) + Math.abs(d.y - d.oy) > 4 ? moved : still;
        path.moveTo(d.x + size, d.y);
        path.arc(d.x, d.y, size, 0, 7);
      }
      ctx!.fillStyle = look.getPropertyValue("--dot");
      ctx!.fill(still);
      ctx!.fillStyle = look.getPropertyValue("--dot-moved");
      ctx!.fill(moved);
    }
    function tick(now: number) {
      // Same speed on every screen, whatever its refresh rate.
      const dt = Math.min(2.5, (now - before) / 16.7);
      before = now;
      const drag = Math.pow(0.83, dt);
      let moving = false;
      for (const d of dots) {
        const dx = d.x - x,
          dy = d.y - y;
        if (inside && Math.abs(dx) < REACH && Math.abs(dy) < REACH) {
          const far = Math.hypot(dx, dy) || 1;
          if (far < REACH) {
            const push = ((REACH - far) / REACH) * 3.4 * dt;
            d.vx += (dx / far) * push;
            d.vy += (dy / far) * push;
          }
        }
        d.vx = (d.vx + (d.ox - d.x) * 0.05 * dt) * drag;
        d.vy = (d.vy + (d.oy - d.y) * 0.05 * dt) * drag;
        if (Math.abs(d.vx) + Math.abs(d.vy) > 0.02) {
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          moving = true;
        }
      }
      paint();
      // Nothing left to move: stop drawing until the mouse does.
      frame = moving ? requestAnimationFrame(tick) : 0;
    }
    function wake() {
      if (frame) return;
      before = performance.now();
      frame = requestAnimationFrame(tick);
    }
    function leave() {
      if (!inside) return;
      inside = false;
      wake();
    }
    function move(e: PointerEvent) {
      if (
        e.pointerType !== "mouse" ||
        !motion.matches ||
        document.documentElement.hasAttribute("data-still")
      )
        return leave();
      const r = canvas.getBoundingClientRect();
      x = e.clientX - r.left;
      y = e.clientY - r.top;
      if (y < -REACH || y > high + REACH) return leave();
      inside = true;
      wake();
    }
    const watch = new ResizeObserver(lay);
    watch.observe(box);
    document.fonts?.load("700 66px Onest").then(lay, () => {});
    const theme = new MutationObserver(paint);
    theme.observe(document.documentElement, { attributeFilter: ["class"] });
    area.addEventListener("pointermove", move, { passive: true });
    area.addEventListener("pointerleave", leave);
    addEventListener("blur", leave);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      watch.disconnect();
      theme.disconnect();
      area.removeEventListener("pointermove", move);
      area.removeEventListener("pointerleave", leave);
      removeEventListener("blur", leave);
    };
  }, [word]);
  return (
    <div className="watermark" aria-hidden="true">
      <span>{word}</span>
      <canvas ref={ref} />
    </div>
  );
}
