import { useEffect, useRef } from "react";

/**
 * Moving the pointer wipes the surface away and shows the client's own words
 * underneath. The brush follows the GetLayers "Lumora" liquid reveal recipe.
 */
export function Reveal({ text }: { text: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      area = canvas.parentElement!,
      ctx = canvas.getContext("2d");
    const motion = matchMedia(
      "(any-pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)",
    );
    if (!ctx || !text) return;
    const dpr = Math.min(devicePixelRatio, 1.5),
      radius = 143 * dpr,
      size = Math.ceil(radius * 2);
    const under = document.createElement("canvas"),
      brush = document.createElement("canvas");
    brush.width = brush.height = size;
    const b = brush.getContext("2d")!,
      u = under.getContext("2d")!;
    const soft = b.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      radius,
    );
    soft.addColorStop(0, "#fff");
    soft.addColorStop(0.55, "rgba(255,255,255,.82)");
    soft.addColorStop(1, "rgba(255,255,255,0)");
    let points: number[][] = [],
      last: number[] | null = null,
      idle = 0,
      frame = 0,
      stale = true;
    /** The layer below: the message, set large and repeated to fill the area. */
    function lay() {
      stale = false;
      const w = (under.width = canvas.width),
        h = (under.height = canvas.height);
      const dark = document.documentElement.classList.contains("dark");
      const fill = u.createLinearGradient(0, 0, w, h);
      fill.addColorStop(0, dark ? "#97501f" : "#dd9560");
      fill.addColorStop(1, dark ? "#6f3913" : "#cf8047");
      u.fillStyle = fill;
      u.fillRect(0, 0, w, h);
      const line = 46 * dpr;
      u.font = `600 ${32 * dpr}px Onest, sans-serif`;
      u.fillStyle = dark ? "#ffffff70" : "#ffffffd0";
      const words = text.replace(/\s+/g, " ").trim().split(" ");
      let i = 0;
      for (let y = line; y < h + line; y += line) {
        let row = "";
        while (u.measureText(row).width < w)
          row += words[i++ % words.length] + " ";
        u.fillText(row, 14 * dpr, y);
      }
    }
    function fit() {
      canvas.width = Math.round(area.clientWidth * dpr);
      canvas.height = Math.round(area.clientHeight * dpr);
      stale = true;
      points = [];
    }
    function stamp(x: number, y: number) {
      const l = x - size / 2,
        t = y - size / 2;
      b.globalCompositeOperation = "source-over";
      b.clearRect(0, 0, size, size);
      b.fillStyle = soft;
      b.fillRect(0, 0, size, size);
      b.globalCompositeOperation = "source-in";
      b.drawImage(under, -l, -t);
      ctx!.drawImage(brush, l, t);
    }
    function tick() {
      idle = points.length ? 0 : idle + 1;
      if (idle > 120) {
        ctx!.clearRect(0, 0, canvas.width, canvas.height);
        frame = 0;
        return;
      }
      ctx!.globalCompositeOperation = "destination-out";
      ctx!.fillStyle = `rgba(0,0,0,${Math.min(0.016 + idle * 0.004, 0.5)})`;
      ctx!.fillRect(0, 0, canvas.width, canvas.height);
      ctx!.globalCompositeOperation = "source-over";
      for (const [x, y] of points) stamp(x, y);
      points = [];
      frame = requestAnimationFrame(tick);
    }
    function move(e: PointerEvent) {
      if (
        e.pointerType !== "mouse" ||
        !motion.matches ||
        document.documentElement.hasAttribute("data-still")
      )
        return;
      const box = canvas.getBoundingClientRect();
      const x = (e.clientX - box.left) * dpr,
        y = (e.clientY - box.top) * dpr;
      if (x < 0 || y < 0 || x > canvas.width || y > canvas.height) {
        last = null;
        return;
      }
      if (stale) lay();
      const from = last || [x, y],
        far = Math.hypot(x - from[0], y - from[1]),
        n = Math.max(1, Math.min(Math.ceil(far / (radius * 0.3)), 60));
      for (let i = 1; i <= n; i++)
        points.push([
          from[0] + ((x - from[0]) * i) / n,
          from[1] + ((y - from[1]) * i) / n,
        ]);
      last = [x, y];
      if (!frame) frame = requestAnimationFrame(tick);
    }
    const watch = new ResizeObserver(fit);
    watch.observe(area);
    const theme = new MutationObserver(() => (stale = true));
    theme.observe(document.documentElement, { attributeFilter: ["class"] });
    area.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      theme.disconnect();
      area.removeEventListener("pointermove", move);
    };
  }, [text]);
  return <canvas ref={ref} className="reveal" aria-hidden="true" />;
}
