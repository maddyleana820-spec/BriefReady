// Build a travel-time map once per switch. The liquid runs quickly along
// the spines, then fans out sideways until neighboring streams coalesce.
export function liquid(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  dark: boolean,
) {
  const w = canvas.width,
    h = canvas.height,
    n = w * h;
  const x = (ox * w) / innerWidth,
    y = (oy * h) / innerHeight;
  const span = Math.hypot(Math.max(w - x, x), Math.max(h - y, y));
  const size = Math.min(w, h);
  const time = new Float32Array(n),
    ridge = new Float32Array(n);
  const image = ctx.createImageData(w, h),
    pixels = image.data;
  const { sin, cos, min, max, sqrt } = Math;
  let seed = (Math.random() * 4294967296) >>> 0;
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  // An asymmetric group of long reaching strands with several short offshoots.
  // Stamping their cross-sections into the same surface blends all junctions.
  function grow(
    px: number,
    py: number,
    heading: number,
    len: number,
    girth: number,
    speed: number,
    depth: number,
  ) {
    let a = heading;
    const wave = rand() * 6.28,
      turn = (rand() - 0.5) * 1.65,
      bend = 0.19 + rand() * 0.51;
    const count =
      depth === 0
        ? 4 + Math.floor(rand() * 5)
        : depth === 1
          ? Math.floor(rand() * 3)
          : 0;
    let next = 0.1 + rand() * 0.12,
      forked = 0;
    const step = max(0.75, girth * 0.063);
    for (let d = 0; d < len; d += step) {
      const u = d / len;
      const target =
        heading +
        turn * u * u +
        bend * sin(d / (size * 0.072) + wave) +
        0.26 * cos(d / (size * 0.033) + wave * 3) +
        0.14 * sin(d / (size * 0.014) + wave);
      a += (target - a) * min(1, step / (size * 0.016));
      px += cos(a) * step;
      py += sin(a) * step;
      if (
        px < -size * 0.1 ||
        px > w + size * 0.1 ||
        py < -size * 0.1 ||
        py > h + size * 0.1
      )
        break;
      if (forked < count && u >= next) {
        const side = rand() > 0.5 ? 1 : -1;
        grow(
          px,
          py,
          a + side * (0.23 + rand() * 0.84),
          min(len * 0.54, size * (0.1 + rand() * 0.39)),
          girth * (0.16 + rand() * 0.33),
          speed,
          depth + 1,
        );
        next += 0.045 + rand() * 0.17;
        forked++;
      }
      const taper = min(1, (1 - u) * 4);
      const width = max(
        1.15,
        girth *
          (0.92 +
            0.18 * sin(d / (size * 0.049) + wave) +
            0.085 * cos(d / (size * 0.018))) *
          (0.32 + 0.68 * taper),
      );
      const r = width * 1.6;
      const strength = speed * (0.6 + 0.4 * taper);
      const l = max(0, Math.floor(px - r)),
        right = min(w - 1, Math.ceil(px + r));
      const bottom = min(h - 1, Math.ceil(py + r));
      for (let j = max(0, Math.floor(py - r)); j <= bottom; j++) {
        const dy = (j - py) * (j - py);
        for (let i = l; i <= right; i++) {
          const q = ((i - px) * (i - px) + dy) / (r * r);
          if (q >= 1) continue;
          const v = (strength * (1 - q) * (1 - q)) / (1 + 6 * q);
          const k = j * w + i;
          if (v > ridge[k]) ridge[k] = v;
        }
      }
    }
  }
  const angles = [
    -0.3, 0.37, 1.04, 1.39, 1.68, 1.82, 2.16, 2.39, 2.51, 2.83, 3.03, 3.29,
  ];
  for (const angle of angles) {
    const a = angle + (rand() - 0.5) * 0.11;
    grow(
      x,
      y,
      a,
      span * (0.83 + rand() * 0.54),
      size * (0.018 + rand() * 0.048),
      0.75 + rand() * 0.34,
      0,
    );
  }
  // Smooth the joins before computing surface normals. Reuse the travel map as scratch.
  for (const offset of [1, w]) {
    for (let k = 2 * offset; k < n - 2 * offset; k++) {
      time[k] =
        (ridge[k - 2 * offset] +
          4 * ridge[k - offset] +
          6 * ridge[k] +
          4 * ridge[k + offset] +
          ridge[k + 2 * offset]) /
        16;
    }
    ridge.set(time.subarray(2 * offset, n - 2 * offset), 2 * offset);
  }
  // Warp the broad advancing sheet with smooth noise at three spatial scales.
  const grid = Float32Array.from({ length: 65536 }, () => rand() - 0.5);
  function noise(a: number, b: number) {
    const i = a | 0,
      j = b | 0;
    let f = a - i,
      g = b - j;
    f = f * f * (3 - 2 * f);
    g = g * g * (3 - 2 * g);
    const k = (j * 256 + i) & 65535;
    return (
      (grid[k] * (1 - f) + grid[(k + 1) & 65535] * f) * (1 - g) +
      (grid[(k + 256) & 65535] * (1 - f) + grid[(k + 257) & 65535] * f) * g
    );
  }
  let latest = 0;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = j * w + i,
        dx = i - x,
        dy = j - y,
        d = sqrt(dx * dx + dy * dy);
      const a = i / size,
        b = j / size;
      const texture =
        noise(a * 5, b * 5) * 0.21 +
        noise(13 * a, 13 * b) * 0.076 +
        noise(37 * a, 37 * b) * 0.018;
      const travel =
        d +
        texture * min(d, size) * (0.83 - 0.68 * ridge[k]) -
        min(d * 0.61, size * 0.51) * ridge[k];
      time[k] = travel;
      latest = max(latest, travel);
    }
  // Fixed oblique lighting on each raised strand. The glints break up on
  // bends and fade as the liquid behind them thickens.
  const light = new Uint8Array(n),
    edge = new Uint8Array(n);
  for (let j = 1; j < h - 1; j++)
    for (let i = 1; i < w - 1; i++) {
      const k = j * w + i;
      const nx = (ridge[k - 1] - ridge[k + 1]) * size * 0.022,
        ny = (ridge[k - w] - ridge[k + w]) * size * 0.022;
      edge[k] = min(
        36,
        1 +
          (Math.abs(time[k + 1] - time[k - 1]) +
            Math.abs(time[k + w] - time[k - w])) *
            0.22,
      );
      const spec = max(
        0,
        (0.79 - 0.32 * nx - 0.51 * ny) / sqrt(1 + nx * nx + ny * ny),
      );
      const s = spec * spec * spec * spec;
      light[k] = min(170, 8 * ridge[k] + 145 * s * s * s * s);
    }
  // Only shade pixels close to the moving boundary.
  return (progress: number, reveal: boolean) => {
    const head = progress * (latest + 12) + 3;
    const band = size * 0.175;
    for (let k = 0, idx = 0; k < n; k++, idx += 4) {
      const z = (head - time[k]) * (reveal ? -1 : 1);
      const aa = edge[k] || 1;
      if (z < -aa) {
        pixels[idx + 3] = 0;
        continue;
      }
      let v = 0;
      if (z < band) {
        const wet = 1 - max(0, z) / band;
        v = light[k] * wet + wet * wet * 9;
        if (z < 5)
          v += max(0, 1 - Math.abs(z - 1.4) / 2.2) * (14 + light[k] * 0.46);
      }
      if (dark) {
        pixels[idx] = 4 + v * 0.78;
        pixels[idx + 1] = 6 + v * 0.9;
        pixels[idx + 2] = 12 + v;
      } else {
        pixels[idx] = 246 - v * 0.67;
        pixels[idx + 1] = 249 - v * 0.49;
        pixels[idx + 2] = 255 - v * 0.24;
      }
      pixels[idx + 3] = z >= aa ? 255 : (z / aa + 1) * 127;
    }
    ctx.putImageData(image, 0, 0);
  };
}
