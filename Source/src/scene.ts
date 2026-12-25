// The project as a stack of files, one per finding. Drawn only when something moves.
import {
  NeutralToneMapping,
  CanvasTexture,
  Color,
  DirectionalLight,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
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

export type File3D = { id: number; label: string; status: Status };
export type View = {
  files: File3D[];
  tab: number;
  selected: number;
  filter: string;
  color: string;
  dark: boolean;
  still: boolean;
};
const W = 3.7,
  H = 0.46,
  D = 2.1,
  STEP = 0.53,
  GAP = 4.85;
const order: Record<Status, number> = { Confirmed: 0, Unclear: 1, Missing: 2 };
const FOV = 26;
const GLASS = 0.42;

function spine(text: string, status: Status, dark: boolean) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 128;
  const g = c.getContext("2d")!;
  const ghost = status === "Missing";
  g.fillStyle = ghost ? (dark ? "#ffd9df" : "#8a2f45") : "#ffffff";
  if (status === "Unclear") g.fillStyle = "#2b1a02";
  g.font = "600 70px Geist Variable, Geist, system-ui, sans-serif";
  g.textBaseline = "middle";
  let t = text;
  while (g.measureText(t).width > 860 && t.length > 4) t = t.slice(0, -2);
  g.fillText(t === text ? t : t.trimEnd() + "…", 52, 67);
  // A mark as well as a colour, so status never depends on colour alone.
  g.strokeStyle = g.fillStyle;
  g.lineWidth = 9;
  g.lineCap = g.lineJoin = "round";
  g.beginPath();
  if (status === "Confirmed") {
    g.moveTo(934, 66);
    g.lineTo(951, 83);
    g.lineTo(981, 46);
  } else if (ghost) {
    g.moveTo(938, 65);
    g.lineTo(978, 65);
  }
  g.stroke();
  if (status === "Unclear") g.fillText("?", 940, 67);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

type Slab = {
  file: File3D;
  group: Group;
  body: Mesh<RoundedBoxGeometry, MeshPhysicalMaterial>;
  face: Mesh<PlaneGeometry, MeshBasicMaterial>;
  edge?: LineSegments<EdgesGeometry, LineBasicMaterial>;
  to: { x: number; y: number; z: number; r: number; o: number };
  wait: number;
};

export function createStage(
  host: HTMLElement,
  on: {
    hover: (id: number, x: number, y: number) => void;
    pick: (id: number) => void;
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
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 7;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, {
    left: -10,
    right: 10,
    top: 10,
    bottom: -10,
    near: 1,
    far: 40,
  });
  const world = new Group();
  const floor = new Mesh(
    new PlaneGeometry(40, 40),
    new ShadowMaterial({ opacity: 0.3 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(sun, world, floor);

  const box = new RoundedBoxGeometry(W, H, D, 4, 0.07);
  const outline = new EdgesGeometry(new RoundedBoxGeometry(W, H, D, 1, 0.01));
  const label = new PlaneGeometry(W * 0.985, (W * 0.985) / 8);
  let slabs: Slab[] = [],
    view: View | undefined,
    key = "",
    frame = 0,
    last = 0,
    yaw = -0.48,
    lean = 0,
    tip = 0,
    shown = { yaw: -0.48, tip: 0, dist: 0, mid: 1 },
    aim = { dist: 16, mid: 1 },
    visible = true,
    dead = false;

  function wake() {
    if (!frame && visible && !dead) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function fit() {
    const per = slabs.reduce((a, s) => Math.max(a, s.to.y), 0) + H;
    const cols = columns(slabs.length);
    const tan = Math.tan((FOV * Math.PI) / 360);
    const wide = (cols - 1) * GAP * 0.9 + 4.3 + (view?.tab ? 0.5 : 0);
    aim.dist =
      Math.max((per + 1.5) / 2 / tan, wide / 2 / (tan * camera.aspect)) +
      (cols - 1) * 1.1 +
      (view?.tab === 2 ? 3.2 : 1.4);
    aim.mid = per / 2 + (view?.tab === 2 ? -0.35 : 0.05);
  }
  const columns = (n: number) => Math.max(1, Math.ceil(n / 8));
  function arrange() {
    if (!view) return;
    const cols = columns(slabs.length),
      per = Math.ceil(slabs.length / cols);
    slabs.forEach((s, i) => {
      const c = Math.floor(i / per),
        k = i % per,
        open = s.file.status !== "Confirmed";
      const to = {
        x: (c - (cols - 1) / 2) * GAP,
        y: H / 2 + k * STEP,
        z: 0,
        r:
          s.file.status === "Unclear"
            ? i % 2
              ? 0.24
              : -0.17
            : ((i * 7) % 5) * 0.012 - 0.024,
        o: 1,
      };
      if (view!.tab === 1) to.r = (k - (per - 1) / 2) * 0.13; // fanned pages
      if (view!.tab === 2) to.z = ((per - 1) / 2 - k) * 0.42; // steps to climb
      if (view!.tab === 3) {
        to.z = open ? 0.95 : -0.35; // open questions pulled out
        to.r = 0;
      }
      if (view!.filter !== "All" && view!.filter !== s.file.status) to.o = 0.16;
      if (view!.selected === s.file.id) {
        to.z += 1;
        to.o = 1;
      }
      s.to = to;
    });
    fit();
  }
  function tint(s: Slab) {
    const m = s.body.material;
    m.color = new Color(
      s.file.status === "Confirmed"
        ? view!.color
        : s.file.status === "Unclear"
          ? "#f0a63a"
          : view!.dark
            ? "#3a2f4d"
            : "#ffffff",
    );
    s.edge?.material.color.set(view!.dark ? "#ffc4ce" : "#a8435a");
  }
  function clear() {
    for (const s of slabs) {
      world.remove(s.group);
      s.body.material.dispose();
      s.face.material.map?.dispose();
      s.face.material.dispose();
      s.edge?.material.dispose();
    }
    slabs = [];
  }
  function build() {
    const old = new Map(
      slabs.map((s) => [s.file.label + s.file.status, s.group]),
    );
    clear();
    const files = [...view!.files].sort(
      (a, b) => order[a.status] - order[b.status],
    );
    slabs = files.map((file, i) => {
      const ghost = file.status === "Missing";
      const group = new Group();
      const body = new Mesh(
        box,
        new MeshPhysicalMaterial({
          roughness: 0.34,
          metalness: 0.08,
          clearcoat: 0.8,
          clearcoatRoughness: 0.22,
          transparent: true,
          opacity: ghost ? GLASS : 1,
          // Glass still hides the lines behind it, so labels stay readable.
          depthWrite: true,
          polygonOffset: ghost,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        }),
      );
      body.castShadow = !ghost;
      body.receiveShadow = !ghost;
      body.userData.id = file.id;
      const face = new Mesh(
        label,
        new MeshBasicMaterial({
          map: spine(file.label, file.status, view!.dark),
          transparent: true,
          toneMapped: false,
          depthWrite: false,
        }),
      );
      face.position.z = D / 2 + 0.006;
      face.renderOrder = 2;
      group.add(body, face);
      let edge: Slab["edge"];
      if (ghost) {
        edge = new LineSegments(
          outline,
          new LineBasicMaterial({ transparent: true }),
        );
        edge.renderOrder = 1;
        group.add(edge);
      }
      world.add(group);
      const s: Slab = {
        file,
        group,
        body,
        face,
        edge,
        to: { x: 0, y: 0, z: 0, r: 0, o: 1 },
        wait: 0,
      };
      tint(s);
      const was = old.get(file.label + file.status);
      if (was) {
        group.position.copy(was.position);
        group.rotation.copy(was.rotation);
      } else {
        group.userData.drop = true;
        s.wait = i * 0.055;
      }
      return s;
    });
  }
  function tick(now: number) {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const still = view?.still;
    const k = still ? 1 : 1 - Math.exp(-dt * 7.5);
    let moving = false;
    const near = (a: number, b: number) => {
      const v = a + (b - a) * k;
      if (Math.abs(b - v) < 0.0012) return b;
      moving = true;
      return v;
    };
    for (const s of slabs) {
      if (s.wait > 0 && !still) {
        s.wait -= dt;
        moving = true;
        s.group.visible = false;
        continue;
      }
      s.group.visible = true;
      const p = s.group.position;
      p.set(near(p.x, s.to.x), near(p.y, s.to.y), near(p.z, s.to.z));
      s.group.rotation.y = near(s.group.rotation.y, s.to.r);
      const ghost = s.file.status === "Missing";
      const o = near(s.face.material.opacity, s.to.o);
      s.face.material.opacity = o;
      s.body.material.opacity = ghost ? GLASS * o : o;
      s.body.material.depthWrite = o > 0.9;
      s.body.castShadow = !ghost && o > 0.5;
      if (s.edge) s.edge.material.opacity = o * 0.9;
    }
    shown.yaw = near(shown.yaw, yaw + lean);
    shown.tip = near(shown.tip, tip);
    shown.dist = shown.dist ? near(shown.dist, aim.dist) : aim.dist;
    shown.mid = near(shown.mid, aim.mid);
    world.rotation.y = shown.yaw;
    const up = 0.3 + shown.tip;
    camera.position.set(
      0,
      shown.mid + Math.sin(up) * shown.dist,
      Math.cos(up) * shown.dist,
    );
    camera.lookAt(0, shown.mid, 0);
    renderer.render(scene, camera);
    if (moving) wake();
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
    const hit = ray.intersectObjects(
      slabs.map((s) => s.body),
      false,
    )[0];
    return {
      id: hit ? (hit.object.userData.id as number) : -1,
      x: e.clientX - b.left,
      y: e.clientY - b.top,
      b,
    };
  }
  let drag: { x: number; yaw: number; moved: boolean } | null = null;
  const down = (e: PointerEvent) => {
    if (e.button) return;
    drag = { x: e.clientX, yaw, moved: false };
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (drag) {
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) > 5) drag.moved = true;
      if (drag.moved) {
        yaw = drag.yaw + dx * 0.011;
        on.hover(-1, 0, 0);
        canvas.style.cursor = "grabbing";
        wake();
      }
      return;
    }
    if (e.pointerType === "touch") return;
    const u = under(e);
    canvas.style.cursor = u.id >= 0 ? "pointer" : "grab";
    on.hover(u.id, u.x, u.y);
    if (!view?.still) {
      lean = point.x * 0.1;
      tip = -point.y * 0.07;
      wake();
    }
  };
  const up = (e: PointerEvent) => {
    const was = drag;
    drag = null;
    if (was && !was.moved) {
      const u = under(e);
      if (u.id >= 0) on.pick(u.id);
    }
  };
  const leave = () => {
    drag = null;
    lean = tip = 0;
    on.hover(-1, 0, 0);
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
    fit();
    shown.dist = 0;
    wake();
  });
  size.observe(host);
  const seen = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    wake();
  });
  seen.observe(host);

  return {
    update(next: View) {
      const nextKey =
        next.dark + JSON.stringify(next.files.map((f) => Object.values(f)));
      view = next;
      if (nextKey !== key) {
        key = nextKey;
        build();
      } else slabs.forEach(tint);
      arrange();
      for (const s of slabs)
        if (s.group.userData.drop) {
          s.group.userData.drop = false;
          s.group.position.set(s.to.x, s.to.y + 3.2, s.to.z);
          s.group.rotation.y = s.to.r + 0.5;
          s.face.material.opacity = 0;
        }
      wake();
    },
    turn(by: number) {
      yaw = by ? yaw + by : -0.48;
      wake();
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(frame);
      size.disconnect();
      seen.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      clear();
      box.dispose();
      outline.dispose();
      label.dispose();
      env.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
