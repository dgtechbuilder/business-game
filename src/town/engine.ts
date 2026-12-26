/* Biashara Town in 3D: the main road with its roundabout and clock tower, and Soko Road below it, twelve plots (six
   along each road, every shop front facing its road and the viewer), trees,
   power poles, and traffic (matatus, bodas, cars) and people going about the day. The camera looks down at the street;
   a drag pans along it, the wheel or a pinch zooms, and a tap on a building opens that business. */

import * as THREE from 'three';
import { BIZ_IDS, type BizId } from '../sim/catalog';
import type { Weather } from '../sim/calendar';
import { PAL, addOutlines, halo, signTexture, stripes, toon, toonMap } from './art';
import { applyLighting, createRig } from '../lighting/apply';
import { DEFAULT_LIGHTING, type LightingId } from '../lighting/looks';
import { acacia, ball, bodaBike, box, buildBiz, buildPlot, car, matatu, palm, panel, person, pole, roundTree } from './models';

/** Where each business stands: x along the road, and the row (-1: on the main road; 1: on Soko Road, in front). */
export const PLOTS: Record<BizId, { x: number; side: -1 | 1 }> = {
  mboga: { x: -14, side: -1 },
  kibanda: { x: 14, side: -1 },
  kinyozi: { x: -14, side: 1 },
  carwash: { x: 14, side: 1 },
  kitenge: { x: -26, side: -1 },
  mpesa: { x: 26, side: -1 },
  boda: { x: -26, side: 1 },
  nyama: { x: 26, side: 1 },
  posho: { x: -38, side: -1 },
  duka: { x: 38, side: -1 },
  garage: { x: -38, side: 1 },
  petrol: { x: 38, side: 1 },
};
const PLOT_Z = 11;
/** Soko Road runs in front of the second row of plots. */
const SOKO = 21;
const ROADS = [0, SOKO];
export const plotCenter = (id: BizId) => new THREE.Vector3(PLOTS[id].x, 0, PLOTS[id].side * PLOT_Z);

export interface TownView {
  /** for each business: open, and locked by the town level */
  plots: Record<BizId, { open: boolean; locked: boolean; upgrades: number }>;
  weather: Weather;
}

export interface TownApi {
  update(view: TownView): void;
  /** screen position (stage pixels) of the label spot over a plot, or null when off screen */
  labelAt(id: BizId): { x: number; y: number; scale: number } | null;
  focus(id: BizId): void;
  /** the lighting look (src/lighting): Flat, Key light, Fill + rim or Glow + fog */
  setLighting(id: LightingId): void;
  setPaused(p: boolean): void;
  /** the drawing buffer's pixels per stage pixel (the screen's density times the stage's scale) */
  setPixelRatio(r: number): void;
  dispose(): void;
}

type Mover = { obj: THREE.Object3D; axis: 'x' | 'z'; lane: number; speed: number; min: number; max: number; pos: number; bob?: boolean; dir: 1 | -1 };

export function createTown(canvas: HTMLCanvasElement, onPick: (id: BizId) => void, opts: { width: number; height: number; reduceMotion: boolean; lighting?: LightingId }): TownApi {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(opts.width, opts.height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const skyColor = new THREE.Color(PAL.sky);
  scene.background = skyColor.clone();

  const camera = new THREE.PerspectiveCamera(32, opts.width / opts.height, 0.5, 400);
  const target = new THREE.Vector3(-7, 0, -5);
  let dist = 46;
  const placeCamera = () => {
    camera.position.set(target.x, dist * 0.84, target.z + dist * 0.62);
    camera.lookAt(target.x, 0, target.z);
  };
  placeCamera();

  // the sky light, the sun with its shadows and the far haze (Key light, the default, is the town as it always was);
  // src/lighting/apply.ts sets them for the chosen look
  const rig = createRig(renderer, scene, skyColor.clone());
  let lighting: LightingId = opts.lighting ?? DEFAULT_LIGHTING;
  const relight = () => {
    applyLighting(rig, lighting);
    canvas.dataset.lighting = lighting;
  };

  /* ---------------- the ground, the road and the roundabout ---------------- */

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 260), toon(PAL.murram));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  // grass patches behind the plots
  for (const [x, z, r] of [[-30, -30, 14], [10, -32, 18], [44, -28, 12], [-48, 28, 12], [0, 30, 16], [52, 30, 10], [-62, -10, 10], [64, 4, 12]] as const) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(r, 24), toon(PAL.grass));
    p.rotation.x = -Math.PI / 2;
    p.position.set(x, 0.02, z);
    p.receiveShadow = true;
    scene.add(p);
  }
  const flat = (w: number, d: number, color: string | THREE.Material, x: number, z: number, y = 0.04) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), typeof color === 'string' ? toon(color) : color);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  // the main road and Soko Road (east to west), and the cross road (north to south)
  for (const z of ROADS) flat(220, 8, PAL.tarmac, 0, z, 0.05);
  flat(7, 120, PAL.tarmac, 0, 0, 0.045);
  // pavements
  for (const z of ROADS) for (const dz of [-5.2, 5.2]) flat(220, 2.4, PAL.pavement, 0, z + dz, 0.06);
  // centre lines
  for (const z of ROADS) for (let x = -100; x <= 100; x += 4) if (Math.abs(x) > 8) flat(2, 0.2, PAL.yellow, x, z, 0.07);
  for (let z = -56; z <= 56; z += 4) if (Math.abs(z) > 8) flat(0.2, 2, PAL.yellow, 0, z, 0.07);
  // yellow-and-black kerb stones along the road, as painted in every Kenyan town
  const kerbY = toon(PAL.yellow);
  const kerbB = toon('#1b1d2b');
  const kerbGeo = new THREE.BoxGeometry(1, 0.22, 0.35);
  const kerbs = new THREE.InstancedMesh(kerbGeo, kerbY, 420);
  const kerbsB = new THREE.InstancedMesh(kerbGeo, kerbB, 420);
  let ky = 0;
  let kb = 0;
  const mtx = new THREE.Matrix4();
  for (let x = -100; x < 100; x++) {
    if (Math.abs(x) < 5) continue;
    for (const z of ROADS.flatMap(r => [r - 4.1, r + 4.1])) {
      mtx.makeTranslation(x + 0.5, 0.11, z);
      if ((x + 200) % 2) kerbs.setMatrixAt(ky++, mtx);
      else kerbsB.setMatrixAt(kb++, mtx);
    }
  }
  kerbs.count = ky;
  kerbsB.count = kb;
  scene.add(kerbs, kerbsB);

  // the roundabout: grass, a kerb ring and the clock tower in town colours
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 0.3, 32), toonMap(stripes(PAL.yellow, '#1b1d2b', 32)));
  ring.position.set(0, 0.15, 0);
  scene.add(ring);
  const isle = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.1, 0.34, 32), toon(PAL.grass));
  isle.position.set(0, 0.17, 0);
  scene.add(isle);
  const tower = new THREE.Group();
  tower.add(box(2, 6, 2, PAL.blue, 0, 0.3, 0));
  tower.add(box(2.4, 0.4, 2.4, PAL.yellow, 0, 6.3, 0));
  tower.add(box(1.6, 1.6, 1.6, PAL.white, 0, 6.7, 0));
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.4, 1.6, 4), toon(PAL.yellow));
  cone.position.set(0, 9.1, 0);
  cone.rotation.y = Math.PI / 4;
  tower.add(cone);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24), toon('#fffef6'));
  clock.position.set(0, 7.5, 0.81);
  clock.userData.noOutline = true;
  tower.add(clock);
  tower.add(halo('#fff6d8', 2.4, 0, 7.5, 0.95));
  const hand = box(0.08, 0.5, 0.04, '#1b1d2b', 0, 7.48, 0.84);
  hand.userData.noOutline = true;
  tower.add(hand);
  const townSign = panel(4, 1, signTexture({ title: 'Biashara Town', sub: 'Karibu! Welcome', emoji: '🏙️', bg: PAL.navy, fg: PAL.yellow }), 0, 1.6, 1.05);
  tower.add(box(4.2, 1.2, 0.1, PAL.yellow, 0, 1, 1.0));
  tower.add(townSign);
  for (const [x, z] of [[-3, -2.5], [3, 2.6], [-3, 2.8], [3, -2.6]] as const) {
    for (let i = 0; i < 5; i++) {
      const f = ball(0.25, ['#e8562a', PAL.yellow, '#c2185b', '#f7f4ec'][i % 4], x + (i % 3) * 0.4 - 0.4, 0.5, z + Math.floor(i / 3) * 0.4, 6);
      f.userData.noOutline = true;
      tower.add(f);
    }
  }
  addOutlines(tower);
  scene.add(tower);

  /* ---------------- trees, poles and hills ---------------- */

  const decor = new THREE.Group();
  const tree = (o: THREE.Object3D, x: number, z: number, s = 1) => {
    o.position.set(x, 0, z);
    o.scale.multiplyScalar(s);
    o.rotation.y = (x * 13 + z * 7) % 6;
    decor.add(o);
  };
  for (const [x, z] of [[-8, -20], [-20, -22], [6, -21], [20, -23], [32, -20], [-32, -21], [-44, -22], [46, -20], [-56, -14], [58, -15], [-58, 9], [58, 10], [-8, 31], [8, 30], [-20, 32], [20, 31], [-32, 31], [32, 32], [-46, 30], [47, 31]] as const) {
    const k = Math.abs(x * 3 + z) % 4;
    tree(k === 0 ? acacia(1.1) : k === 1 ? roundTree('#4f9a3a') : k === 2 ? roundTree('#8a5bc9', 0.9) : palm(), x, z);
  }
  for (let x = -96; x <= 96; x += 16) {
    if (Math.abs(x) < 8) continue;
    const p = pole();
    p.position.set(x + 2, 0, -6.8);
    decor.add(p);
  }
  // the wires between the poles
  const wire = new THREE.LineBasicMaterial({ color: '#2a2d36' });
  for (const dz of [-0.7, 0.7]) {
    const pts: THREE.Vector3[] = [];
    for (let x = -94; x <= 98; x += 2) pts.push(new THREE.Vector3(x, 6.45 - 0.35 * Math.sin((((x + 94) % 16) / 16) * Math.PI), -6.8 + dz));
    decor.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wire));
  }
  addOutlines(decor, 0.06);
  scene.add(decor);
  // distant hills
  for (const [x, z, r, c] of [[-80, -110, 40, '#7aa86a'], [-20, -120, 46, '#6c9c63'], [50, -115, 42, '#7aa86a'], [110, -100, 36, '#86b475'], [-130, -90, 30, '#86b475']] as const) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 10), toon(c));
    h.scale.y = 0.35;
    h.position.set(x, -2, z);
    scene.add(h);
  }

  /* ---------------- the plots ---------------- */

  const plotGroups = new Map<BizId, THREE.Group>();
  const plotState = new Map<BizId, string>();
  const pickables: THREE.Object3D[] = [];
  for (const id of BIZ_IDS) {
    const holder = new THREE.Group();
    const c = plotCenter(id);
    holder.position.copy(c);
    // every shop faces its road, and so the viewer
    // the plot's own ground: a paved yard
    const yard = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 9), toon('#e3c9a1'));
    yard.rotation.x = -Math.PI / 2;
    yard.position.y = 0.03;
    yard.receiveShadow = true;
    holder.add(yard);
    // an invisible box to tap
    const hit = new THREE.Mesh(new THREE.BoxGeometry(10.5, 7, 9), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 3.5;
    hit.userData.bizId = id;
    holder.add(hit);
    pickables.push(hit);
    scene.add(holder);
    plotGroups.set(id, holder);
  }

  function setPlot(id: BizId, s: { open: boolean; locked: boolean; upgrades: number }) {
    const key = s.open ? `open` : s.locked ? 'locked' : 'sale';
    if (plotState.get(id) === key) return;
    plotState.set(id, key);
    const holder = plotGroups.get(id)!;
    const old = holder.getObjectByName('building');
    if (old) {
      holder.remove(old);
      old.traverse(o => {
        const m = o as THREE.Mesh;
        if (m.isMesh && !m.userData.outline) m.geometry.dispose();
      });
    }
    const b = s.open ? buildBiz(id) : buildPlot(id, s.locked);
    b.name = 'building';
    // the small stalls and booths stand a little larger, so they read from the street
    if (s.open && (id === 'mboga' || id === 'mpesa')) b.userData.size = 1.35;
    b.scale.setScalar(b.userData.size ?? 1);
    addOutlines(b);
    holder.add(b);
    if (s.open && built.has(id)) pop.set(id, 0);
    built.add(id);
  }
  const built = new Set<BizId>();
  /** a building that just opened springs up */
  const pop = new Map<BizId, number>();

  /* ---------------- traffic and people ---------------- */

  const movers: Mover[] = [];
  const addMover = (obj: THREE.Object3D, m: Omit<Mover, 'obj' | 'pos'>, pos: number) => {
    addOutlines(obj);
    scene.add(obj);
    movers.push({ obj, pos, ...m });
  };
  addMover(matatu(0), { axis: 'x', lane: 2, speed: 7, min: -110, max: 110, dir: 1 }, -60);
  addMover(matatu(1), { axis: 'x', lane: -2, speed: 6, min: -110, max: 110, dir: -1 }, 30);
  addMover(car(PAL.white), { axis: 'x', lane: 2, speed: 9, min: -110, max: 110, dir: 1 }, 40);
  addMover(car('#d62828'), { axis: 'x', lane: -2, speed: 8, min: -110, max: 110, dir: -1 }, -40);
  addMover(car(PAL.blue2), { axis: 'z', lane: -1.8, speed: 6, min: -70, max: 70, dir: 1 }, -30);
  addMover(matatu(2), { axis: 'x', lane: SOKO + 2, speed: 6.5, min: -110, max: 110, dir: 1 }, 10);
  addMover(car(PAL.yellow), { axis: 'x', lane: SOKO - 2, speed: 7.5, min: -110, max: 110, dir: -1 }, 60);
  addMover(bodaBike(PAL.blue2, true, 3), { axis: 'x', lane: SOKO + 1.2, speed: 10, min: -110, max: 110, dir: 1 }, -70);
  addMover(bodaBike(PAL.yellow, true, 2), { axis: 'x', lane: 1.2, speed: 11, min: -110, max: 110, dir: 1 }, 0);
  addMover(bodaBike('#d62828', true, 5), { axis: 'x', lane: -1.2, speed: 10, min: -110, max: 110, dir: -1 }, 70);
  addMover(bodaBike(PAL.blue, true, 1), { axis: 'z', lane: 1.6, speed: 9, min: -70, max: 70, dir: -1 }, 10);
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? -1 : 1;
    addMover(person(i + 1), { axis: 'x', lane: (i % 4 < 2 ? 0 : SOKO) + side * (5 + (i % 3) * 0.35), speed: 1.1 + (i % 4) * 0.25, min: -90, max: 90, dir: i % 3 ? 1 : -1, bob: true }, -80 + i * 12);
  }

  /* ---------------- rain ---------------- */

  const RAIN = 1400;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(RAIN * 6);
  for (let i = 0; i < RAIN; i++) {
    const x = (Math.random() - 0.5) * 120;
    const y = Math.random() * 40;
    const z = (Math.random() - 0.5) * 70;
    rainPos.set([x, y, z, x - 0.1, y - 0.9, z + 0.05], i * 6);
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#cfe3ff', transparent: true, opacity: 0.55 }));
  rain.visible = false;
  scene.add(rain);
  let weather: Weather = 'sunny';
  function setWeather(w: Weather) {
    weather = w;
    rig.sky.set(w === 'rain' ? '#8f9db0' : w === 'cloudy' ? '#b7d3ea' : PAL.sky);
    (scene.background as THREE.Color).copy(rig.sky);
    // as before the looks: the sun at 2.1 / 1.5 / 0.9 and the sky light at 1.25 / 1.05 in Key light
    rig.dim.sun = w === 'rain' ? 0.9 / 2.1 : w === 'cloudy' ? 1.5 / 2.1 : 1;
    rig.dim.sky = w === 'rain' ? 1.05 / 1.25 : 1;
    rain.visible = w === 'rain';
    relight();
  }

  /* ---------------- input: pan, zoom, tap ---------------- */

  const pointers = new Map<number, { x: number; y: number }>();
  let downAt: { x: number; y: number; t: number } | null = null;
  let moved = 0;
  let pinch0 = 0;
  let dist0 = dist;
  const clampTarget = () => {
    target.x = Math.max(-46, Math.min(46, target.x));
    target.z = Math.max(-10, Math.min(16, target.z));
    dist = Math.max(28, Math.min(80, dist));
  };
  const unitsPerPx = () => (2 * dist * Math.tan((camera.fov * Math.PI) / 360)) / canvas.clientHeight;
  const onDown = (e: PointerEvent) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
      moved = 0;
    }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch0 = Math.hypot(a.x - b.x, a.y - b.y);
      dist0 = dist;
    }
  };
  const onMove = (e: PointerEvent) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch0 > 0) dist = dist0 * (pinch0 / d);
      moved += 10;
    } else {
      moved += Math.abs(dx) + Math.abs(dy);
      const k = unitsPerPx() * (canvas.clientHeight / canvas.getBoundingClientRect().height);
      target.x -= dx * k;
      target.z -= dy * k * 1.3;
    }
    clampTarget();
    placeCamera();
  };
  const ray = new THREE.Raycaster();
  const onUp = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    if (pointers.size === 0 && downAt && moved < 8 && performance.now() - downAt.t < 600) {
      const r = canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(pickables, false)[0];
      if (hit) onPick(hit.object.userData.bizId as BizId);
    }
    if (pointers.size === 0) downAt = null;
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    dist *= Math.exp(e.deltaY * 0.0012);
    clampTarget();
    placeCamera();
  };
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  // a game controller's right stick and triggers (public/pads.js)
  const onPad = (e: Event) => {
    const d = (e as CustomEvent<{ x: number; z: number; zoom: number }>).detail;
    target.x += d.x;
    target.z += d.z;
    dist *= d.zoom;
    clampTarget();
    placeCamera();
  };
  window.addEventListener('biz:pan', onPad);

  /* ---------------- the loop ---------------- */

  let paused = false;
  let raf = 0;
  let last = performance.now();
  let t = 0;
  let glide: { from: THREE.Vector3; to: THREE.Vector3; k: number } | null = null;
  const smokes: THREE.Mesh[] = [];
  const spins: THREE.Mesh[] = [];
  const glowSet = new Set<THREE.Material>();
  const collectAnimated = () => {
    smokes.length = 0;
    spins.length = 0;
    rig.halos.length = 0;
    rig.nightOnly.length = 0;
    glowSet.clear();
    scene.traverse(o => {
      if (o.userData.smoke) smokes.push(o as THREE.Mesh);
      if (o.userData.spin) spins.push(o as THREE.Mesh);
      if (o.userData.halo) rig.halos.push(o);
      if (o.userData.nightOnly) rig.nightOnly.push(o);
      const m = o as THREE.Mesh;
      if (m.isMesh && !m.userData.outline) for (const mat of Array.isArray(m.material) ? m.material : [m.material]) if (mat.userData.glow) glowSet.add(mat);
    });
    rig.glowing.length = 0;
    rig.glowing.push(...glowSet);
  };
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (paused) return;
    t += dt;
    const still = opts.reduceMotion;
    if (!still) {
      for (const m of movers) {
        m.pos += m.speed * dt * m.dir;
        if (m.pos > m.max) m.pos = m.min;
        if (m.pos < m.min) m.pos = m.max;
        if (m.axis === 'x') {
          m.obj.position.set(m.pos, 0, m.lane);
          m.obj.rotation.y = m.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
        } else {
          m.obj.position.set(m.lane, 0, m.pos);
          m.obj.rotation.y = m.dir === 1 ? 0 : Math.PI;
        }
        if (m.bob) m.obj.position.y = Math.abs(Math.sin(t * 6 + m.lane * 3)) * 0.08;
      }
      for (const s of smokes) {
        const d = s.userData.smoke as { x: number; y: number; z: number; phase: number };
        const k = (t * 0.45 + d.phase) % 1;
        s.position.set(d.x + Math.sin(k * 6) * 0.2, d.y + k * 2.4, d.z);
        s.scale.setScalar(0.6 + k * 1.4);
        (s.material as THREE.MeshBasicMaterial).opacity = 0.65 * (1 - k);
      }
      for (const s of spins) s.rotation.y += dt * 2;
      hand.rotation.z = -t * 0.2;
      if (rain.visible) {
        rain.position.y = -((t * 30) % 20);
        rain.position.x = target.x;
      }
    }
    for (const [id, k0] of pop) {
      const k = Math.min(1, k0 + dt * 1.6);
      const b = plotGroups.get(id)!.getObjectByName('building');
      if (b) b.scale.setScalar((b.userData.size ?? 1) * (k < 1 ? 0.2 + 0.8 * (1 - Math.pow(1 - k, 3)) + Math.sin(k * Math.PI) * 0.12 : 1));
      if (k >= 1) pop.delete(id);
      else pop.set(id, k);
    }
    if (glide) {
      glide.k = Math.min(1, glide.k + dt * 1.8);
      const e = 1 - Math.pow(1 - glide.k, 3);
      target.lerpVectors(glide.from, glide.to, e);
      placeCamera();
      if (glide.k >= 1) glide = null;
    }
    renderer.render(scene, camera);
  };
  collectAnimated();
  relight();
  raf = requestAnimationFrame(frame);

  const v = new THREE.Vector3();
  return {
    update(view) {
      for (const id of BIZ_IDS) setPlot(id, view.plots[id]);
      collectAnimated();
      if (view.weather !== weather) setWeather(view.weather);
      else relight();
    },
    labelAt(id) {
      const c = plotCenter(id);
      v.set(c.x, 5.2, c.z);
      v.project(camera);
      if (v.z > 1 || v.x < -1.15 || v.x > 1.15 || v.y < -1.2 || v.y > 1.2) return null;
      return { x: ((v.x + 1) / 2) * opts.width, y: ((1 - v.y) / 2) * opts.height, scale: Math.max(0.7, Math.min(1.15, 46 / dist)) };
    },
    focus(id) {
      const c = plotCenter(id);
      glide = { from: target.clone(), to: new THREE.Vector3(c.x, 0, c.z * 0.3 - 2), k: 0 };
    },
    setLighting(id) {
      if (id === lighting) return;
      lighting = id;
      relight();
    },
    setPaused(p) {
      paused = p;
      last = performance.now();
    },
    setPixelRatio(r) {
      if (Math.abs(renderer.getPixelRatio() - r) < 0.05) return;
      renderer.setPixelRatio(r);
      renderer.setSize(opts.width, opts.height, false);
    },
    dispose() {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('biz:pan', onPad);
      rig.sun.shadow.dispose();
      renderer.dispose();
      scene.traverse(o => {
        const m = o as THREE.Mesh;
        if (m.isMesh && !m.userData.outline) m.geometry?.dispose();
      });
    },
  };
}

