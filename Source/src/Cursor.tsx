import { useEffect, useRef } from "react";

// The browser owns the pointer and click hotspot. Only the wake is animated.
export function Cursor() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const motion = matchMedia(
      "(any-pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)",
    );
    const scale = Math.min(2, devicePixelRatio);
    canvas.width = canvas.height = Math.round(320 * scale);
    ctx.scale(scale, scale);
    const points = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));
    let x = 0,
      y = 0,
      last = 0,
      frame = 0,
      prev = 0;
    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      canvas.hidden = true;
    }
    const paint = (t: number) => {
      const age = Math.max(0, t - last);
      if (age >= 210 || !motion.matches) {
        reset();
        return;
      }
      const dark = document.documentElement.classList.contains("dark");
      const k = 1 - Math.exp(-Math.min(33, Math.max(1, t - prev)) / 18);
      prev = t;
      canvas.hidden = false;
      canvas.style.transform =
        "translate3d(" + (x - 160) + "px," + (y - 160) + "px,0)";
      ctx.clearRect(0, 0, 320, 320);
      points[0].x = x;
      points[0].y = y;
      for (let i = 1; i < points.length; i++) {
        const p = points[i],
          q = points[i - 1];
        p.x += (q.x - p.x) * k;
        p.y += (q.y - p.y) * k;
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        if (d > 4) {
          p.x = q.x + ((p.x - q.x) * 4) / d;
          p.y = q.y + ((p.y - q.y) * 4) / d;
        }
      }
      const alpha = Math.min(1, (210 - age) / 155);
      const distance = Math.min(
        1,
        Math.hypot(points[18].x - x, points[18].y - y) / 46,
      );
      const colors = dark
        ? ["#cf8047", "#f0b48a", "#97501f"]
        : ["#cf8047", "#b15f2c", "#0a0a0a"];
      for (let j = 0; j < 3; j++) {
        const path = new Path2D();
        const tail: number[][] = [];
        for (let i = 0; i < points.length; i++) {
          const p = points[i],
            q = points[Math.min(i + 1, 20)],
            b = points[Math.max(i - 1, 0)];
          const f = i / 20,
            dx = q.x - b.x,
            dy = q.y - b.y,
            mag = Math.hypot(dx, dy) || 1;
          const spread =
            (j - 1) *
            Math.sin(f * 4.6 + t * 0.008 + j * 0.76) *
            5 *
            Math.sin(f * Math.PI) *
            distance;
          const width = (j === 1 ? 2.2 : 1.3) * (1 - f) * alpha;
          const px = 160 + p.x - x - (dy / mag) * spread,
            py = 160 + p.y - y + (dx / mag) * spread;
          path.lineTo(px + (dy / mag) * width, py - (dx / mag) * width);
          tail.push([px - (dy / mag) * width, py + (dx / mag) * width]);
        }
        for (const [a, b] of tail.reverse()) path.lineTo(a, b);
        path.closePath();
        ctx.globalAlpha = alpha * distance * (dark ? 0.94 : 0.72);
        ctx.fillStyle = colors[j];
        ctx.strokeStyle = dark ? "#ffe6d3" : "#ffffff";
        ctx.lineWidth = dark ? 0.8 : 0.5;
        ctx.shadowBlur = dark ? 2 : 7;
        ctx.shadowColor = colors[j];
        ctx.fill(path);
        ctx.stroke(path);
      }
      frame = requestAnimationFrame(paint);
    };
    function track(e: PointerEvent) {
      if (
        e.pointerType !== "mouse" ||
        document.documentElement.hasAttribute("data-still") ||
        !motion.matches ||
        !(e.target instanceof Element) ||
        e.target.closest(
          "textarea,input,select,dialog,pre,[contenteditable],.ink,.hero",
        ) ||
        e.buttons
      ) {
        reset();
        return;
      }
      const nx = e.clientX + 11,
        ny = e.clientY + 11;
      if (!frame || Math.hypot(nx - x, ny - y) > 155)
        for (const p of points) {
          p.x = nx;
          p.y = ny;
        }
      x = nx;
      y = ny;
      last = performance.now();
      if (!frame) {
        prev = last - 16;
        frame = requestAnimationFrame(paint);
      }
    }
    window.addEventListener("pointermove", track, { passive: true });
    document.addEventListener("pointerleave", reset);
    window.addEventListener("blur", reset);
    window.addEventListener("pointerdown", reset);
    return () => {
      reset();
      window.removeEventListener("pointermove", track);
      document.removeEventListener("pointerleave", reset);
      window.removeEventListener("blur", reset);
      window.removeEventListener("pointerdown", reset);
    };
  }, []);
  return (
    <canvas ref={ref} hidden aria-hidden="true" className="pointer-trail" />
  );
}
