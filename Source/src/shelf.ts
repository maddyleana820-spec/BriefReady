// Every project as a stack on a curved shelf. The one in front is in focus.
import {
  CanvasTexture,
  DirectionalLight,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Status } from "./analyze";

export type Item = {
  id: string;
  kind: "project" | "sample" | "new";
  name: string;
  /** Shown at the right of the name plate, for example "38%". */
  mark: string;
  files: Status[];
};
type Look = { dark: boolean; still: boolean };

const FOV = 26,
  RADIUS = 9.5,
  TURN = 0.43,
  BASE = 0.66,
  FILE = 0.2,
  REACH = 3.4;
const rank: Record<Status, number> = { Confirmed: 0, Unclear: 1, Missing: 2 };

function plate(item: Item, ink: string) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 208;
  const g = c.getContext("2d")!;
  g.fillStyle = ink;
  g.textBaseline = "middle";
  g.font = "600 84px Onest, system-ui, sans-serif";
  const room = 900 - (item.mark ? g.measureText(item.mark).width + 40 : 0);
  let t = item.name;
  while (g.measureText(t).width > room && t.length > 3) t = t.slice(0, -2);
  g.fillText(t === item.name ? t : t.trimEnd() + "…", 58, 108);
  g.textAlign = "right";
  g.font = "500 74px Onest, system-ui, sans-serif";
  g.globalAlpha = 0.72;
  g.fillText(item.mark, 968, 108);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

type Leaf = { group: Group; y: number; r: number; fall: number };
type Stack = {
  item: Item;
  group: Group;
  leaves: Leaf[];
  face: Mesh<PlaneGeometry, MeshBasicMaterial>;
  lift: number;
};

export function createShelf(
  host: HTMLElement,
  on: {
    focus: (i: number) => void;
    open: (i: number) => void;
    lost: () => void;
  },
) {
  const renderer = new WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "low-power",
  });
  const canvas = renderer.domElement;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.toneMapping = NeutralToneMapping;
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.03);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.5;
  room.dispose();
  pmrem.dispose();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 90);
  const sun = new DirectionalLight("#fff6ea", 2.1);
  sun.position.set(-5, 11, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.radius = 7;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, {
    left: -12,
    right: 12,
    top: 9,
    bottom: -12,
    near: 1,
    far: 40,
  });
  const floor = new Mesh(
    new PlaneGeometry(60, 60),
    new ShadowMaterial({ opacity: 0.26 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(sun, floor);

  // Shapes and materials are shared, so a long shelf stays cheap to draw.
  const baseBox = new RoundedBoxGeometry(3.1, BASE, 2, 4, 0.09),
    fileBox = new RoundedBoxGeometry(2.6, FILE, 1.6, 3, 0.045),
    baseLine = new EdgesGeometry(new RoundedBoxGeometry(3.1, BASE, 2, 1, 0.01)),
    fileLine = new EdgesGeometry(
      new RoundedBoxGeometry(2.6, FILE, 1.6, 1, 0.01),
    ),
    front = new PlaneGeometry(3.0, (3.0 * 208) / 1024);
  const solid = () =>
    new MeshPhysicalMaterial({
      roughness: 0.34,
      metalness: 0.08,
      clearcoat: 0.8,
      clearcoatRoughness: 0.22,
    });
  const glass = () => {
    const m = solid();
    m.transparent = true;
    m.opacity = 0.42;
    m.polygonOffset = true;
    m.polygonOffsetFactor = m.polygonOffsetUnits = 1;
    return m;
  };
  const paint = {
    project: solid(),
    sample: solid(),
    new: glass(),
    Confirmed: solid(),
    Unclear: solid(),
    Missing: glass(),
  };
  const line = new LineBasicMaterial();

  let stacks: Stack[] = [],
    look: Look = { dark: false, still: true },
    key = "",
    want = 0,
    at = 0,
    sent = 0,
    leanX = 0,
    leanY = 0,
    seenX = 0,
    seenY = 0,
    hot = -1,
    dive = 0,
    diving = false,
    frame = 0,
    last = 0,
    clock = 0,
    busyUntil = 0,
    visible = true,
    dead = false,
    dist = 14;

  function wake(busy = true) {
    // The front stack sways for a while after the last movement, then rests.
    if (busy) busyUntil = performance.now() + 9000;
    if (!frame && visible && !dead) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function colour() {
    const d = look.dark;
    paint.project.color.set(d ? "#f1f0ee" : "#141414");
    paint.sample.color.set(d ? "#4a4743" : "#ffffff");
    paint.new.color.set(d ? "#33312e" : "#ffffff");
    paint.Confirmed.color.set(d ? "#666a75" : "#323b49");
    paint.Unclear.color.set("#df8f55");
    paint.Missing.color.set(d ? "#33312e" : "#ffffff");
    line.color.set(d ? "#b9b3ab" : "#55524d");
  }
  function clear() {
    for (const s of stacks) {
      scene.remove(s.group);
      s.face.material.map?.dispose();
      s.face.material.dispose();
    }
    stacks = [];
  }
  function part(
    box: RoundedBoxGeometry,
    edges: EdgesGeometry,
    name: keyof typeof paint,
  ) {
    const g = new Group();
    const ghost = name === "Missing" || name === "new";
    const body = new Mesh(box, paint[name]);
    body.castShadow = body.receiveShadow = !ghost;
    g.add(body);
    if (ghost) {
      const e = new LineSegments(edges, line);
      e.renderOrder = 1;
      g.add(e);
    }
    return g;
  }
  function build(items: Item[]) {
    const known = new Set(stacks.map((s) => s.item.id));
    clear();
    stacks = items.map((item, n) => {
      const group = new Group();
      const base = part(baseBox, baseLine, item.kind);
      base.position.y = BASE / 2;
      const dark = item.kind === "project" ? look.dark : !look.dark;
      const face = new Mesh(
        front,
        new MeshBasicMaterial({
          map: plate(item, dark ? "#111111" : "#ffffff"),
          transparent: true,
          toneMapped: false,
          depthWrite: false,
        }),
      );
      face.position.set(0, BASE / 2, 1.006);
      face.renderOrder = 2;
      group.add(base, face);
      const files = [...item.files].sort((a, b) => rank[a] - rank[b]);
      const step = Math.min(FILE + 0.035, 3.4 / Math.max(1, files.length));
      const leaves = files.map((status, i) => {
        const g = part(fileBox, fileLine, status);
        g.scale.y = Math.min(1, step / (FILE + 0.035));
        const leaf: Leaf = {
          group: g,
          y: BASE + 0.06 + FILE / 2 + i * step,
          r:
            status === "Unclear"
              ? i % 2
                ? 0.22
                : -0.17
              : (((i + n) * 7) % 5) * 0.014 - 0.028,
          // New stacks assemble from above, one file after another.
          fall: look.still || known.has(item.id) ? 0 : 1 + i * 0.09 + n * 0.16,
        };
        group.add(g);
        return leaf;
      });
      scene.add(group);
      return { item, group, leaves, face, lift: 0 };
    });
  }
  function tick(now: number) {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const still = look.still;
    const k = still ? 1 : 1 - Math.exp(-dt * 6.5);
    let moving = false;
    const near = (a: number, b: number) => {
      const v = a + (b - a) * k;
      if (Math.abs(b - v) < 0.0008) return b;
      moving = true;
      return v;
    };
    at = near(at, want);
    seenX = near(seenX, leanX);
    seenY = near(seenY, leanY);
    if (diving) {
      dive = Math.min(1, dive + dt / 0.62);
      moving = true;
    }
    const sway = !still && now < busyUntil && !drag;
    if (sway) {
      clock += dt;
      moving = true;
    }
    const plunge = dive * dive * (3 - 2 * dive);
    stacks.forEach((s, i) => {
      const d = i - at,
        a = d * TURN,
        middle = Math.max(0, 1 - Math.abs(d));
      s.group.visible = Math.abs(d) < REACH;
      if (!s.group.visible) return;
      const size = Math.min(1, (REACH - Math.abs(d)) * 1.6);
      s.group.scale.setScalar(size);
      s.group.position.set(
        Math.sin(a) * RADIUS,
        Math.abs(d) > 0.5 ? -plunge * 6 : 0,
        Math.cos(a) * RADIUS - RADIUS,
      );
      s.group.rotation.y =
        a * 0.75 -
        0.34 * middle +
        middle * (seenX * 0.35 + Math.sin(clock * 0.55) * 0.12);
      s.lift = near(s.lift, hot === i ? 1 : 0);
      s.leaves.forEach((f, j) => {
        if (f.fall > 0) {
          f.fall = Math.max(0, f.fall - dt * 1.9);
          moving = true;
        }
        const t = Math.min(1, f.fall);
        f.group.visible = f.fall < 1;
        // Lifting a stack opens it slightly, so each file can be seen.
        const air = s.lift * 0.035 + (i === Math.round(at) ? plunge * 0.3 : 0);
        f.group.position.y = f.y + j * air + t * t * 3.4;
        f.group.rotation.y =
          f.r + t * 0.9 + s.lift * (j - s.leaves.length / 2) * 0.018;
      });
    });
    const up = 0.2 + seenY * 0.08;
    const away = dist * (1 - plunge * 0.45);
    const mid = 1.95 + plunge * 0.5;
    camera.position.set(
      seenX * 0.5,
      mid + Math.sin(up) * away,
      Math.cos(up) * away,
    );
    camera.lookAt(0, mid, 0);
    renderer.render(scene, camera);
    if (moving) wake(false);
  }

  const ray = new Raycaster(),
    point = new Vector2();
  function under(e: PointerEvent) {
    const b = canvas.getBoundingClientRect();
    point.set(
      ((e.clientX - b.left) / b.width) * 2 - 1,
      1 - ((e.clientY - b.top) / b.height) * 2,
    );
    ray.setFromCamera(point, camera);
    let best = -1,
      far = Infinity;
    stacks.forEach((s, i) => {
      if (!s.group.visible) return;
      const hit = ray.intersectObject(s.group, true)[0];
      if (hit && hit.distance < far) {
        far = hit.distance;
        best = i;
      }
    });
    return best;
  }
  const clamp = (n: number) => Math.max(0, Math.min(stacks.length - 1, n));
  function tell() {
    const n = Math.round(want);
    if (n !== sent) {
      sent = n;
      on.focus(n);
    }
  }
  let drag: { x: number; from: number; moved: boolean } | null = null;
  const down = (e: PointerEvent) => {
    if (e.button || diving) return;
    drag = { x: e.clientX, from: want, moved: false };
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (diving) return;
    if (drag) {
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 6) drag.moved = true;
      if (drag.moved) {
        want = clamp(
          drag.from - dx / Math.max(140, Math.min(330, host.clientWidth * 0.5)),
        );
        hot = -1;
        canvas.style.cursor = "grabbing";
        tell();
        wake();
      }
      return;
    }
    if (e.pointerType === "touch") return;
    hot = under(e);
    canvas.style.cursor = hot >= 0 ? "pointer" : "grab";
    if (!look.still) {
      leanX = point.x;
      leanY = -point.y;
    }
    wake();
  };
  const settle = () => {
    want = Math.round(want);
    tell();
    wake();
  };
  const up = (e: PointerEvent) => {
    const was = drag;
    drag = null;
    if (was && !was.moved) {
      const i = under(e);
      if (i >= 0 && i === Math.round(at)) on.open(i);
      else if (i >= 0) want = i;
    }
    settle();
  };
  const leave = () => {
    if (drag) {
      drag = null;
      settle();
    }
    leanX = leanY = 0;
    hot = -1;
    wake();
  };
  const lost = (e: Event) => {
    e.preventDefault();
    on.lost();
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", leave);
  canvas.addEventListener("pointerleave", leave);
  canvas.addEventListener("webglcontextlost", lost);
  const size = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const tan = Math.tan((FOV * Math.PI) / 360);
    dist = Math.max(2.75 / tan, 2.3 / (tan * camera.aspect)) + 1;
    wake();
  });
  size.observe(host);
  const seen = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    wake();
  });
  seen.observe(host);

  let leaving = 0;
  return {
    update(items: Item[], next: Look, focus: number) {
      const k = next.dark + JSON.stringify(items);
      look = next;
      if (k !== key) {
        key = k;
        colour();
        build(items);
      }
      want = sent = clamp(focus);
      wake();
    },
    /** Dives into the front stack, then hands over to the project page. */
    enter(done: () => void) {
      if (look.still) return done();
      if (diving) return;
      diving = true;
      hot = -1;
      wake();
      leaving = window.setTimeout(done, 600);
    },
    dispose() {
      dead = true;
      clearTimeout(leaving);
      cancelAnimationFrame(frame);
      size.disconnect();
      seen.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      clear();
      for (const g of [baseBox, fileBox, baseLine, fileLine, front])
        g.dispose();
      for (const m of [...Object.values(paint), line]) m.dispose();
      env.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
