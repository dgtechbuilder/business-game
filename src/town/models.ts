/* The town's models, built from simple shapes: a building for every business, the plot sign of one not yet open,
   trees, people, bodas, matatus and cars. Every building faces +z (the road); the town turns it into place. */

import * as THREE from 'three';
import { BIZ, bizDef, type BizId } from '../sim/catalog';
import { ksh } from '../money';
import { PAL, canvasTexture, glowable, hairBoard, halo, kitengeTexture, matatuTexture, signTexture, stripes, toon, toonMap, wallText } from './art';

/* ---------------- shapes ---------------- */

export function box(w: number, h: number, d: number, color: string | THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === 'string' ? toon(color) : color);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export function cyl(rt: number, rb: number, h: number, color: string | THREE.Material, x = 0, y = 0, z = 0, seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof color === 'string' ? toon(color) : color);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export function ball(r: number, color: string, x = 0, y = 0, z = 0, seg = 10) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 3)), toon(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
/** A flat panel showing a texture (a sign), facing +z. Signs glow in Glow + fog. */
export function panel(w: number, h: number, tex: THREE.Texture, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glowable(toonMap(tex), 0.5));
  m.position.set(x, y, z);
  m.userData.noOutline = true;
  return m;
}
const noLine = <T extends THREE.Object3D>(o: T) => {
  o.traverse(c => (c.userData.noOutline = true));
  return o;
};

/** A corrugated iron roof: a thin slab, a little sloped, with an overhang. */
function roof(w: number, d: number, color: string, y: number, slope = 0.12) {
  const r = box(w + 0.6, 0.18, d + 0.8, color, 0, y, 0.15);
  r.rotation.x = -slope;
  // the ridges of the iron sheets
  const g = new THREE.Group();
  g.add(r);
  for (let i = 0; i < Math.floor(w / 0.7); i++) {
    const rib = box(0.06, 0.06, d + 0.8, PAL.iron, -w / 2 + 0.3 + i * 0.7, y + 0.16, 0.15);
    rib.rotation.x = -slope;
    rib.userData.noOutline = true;
    g.add(rib);
  }
  return g;
}

/** A shop building: walls, a painted band, a door and windows, a roof, an awning and a sign over the front. */
function shop(def: { name: string; emoji: string; kind: string; look: { wall: string; trim: string; roof: string; sign: string; signText: string } }, w: number, d: number, h: number, opts: { awning?: boolean; door?: 'roll' | 'glass' | 'open'; windows?: boolean } = {}) {
  const g = new THREE.Group();
  const { wall, trim, roof: roofColor, sign, signText } = def.look;
  g.add(box(w, h, d, wall));
  // the painted band along the bottom and the corners
  g.add(noLine(box(w + 0.04, 0.6, d + 0.04, trim)));
  const front = d / 2 + 0.03;
  // door
  const doorW = Math.min(2.2, w * 0.35);
  if (opts.door === 'glass') g.add(noLine(box(doorW * 1.6, h * 0.62, 0.08, '#9fd8ff', 0, 0, front)));
  else if (opts.door === 'open') g.add(noLine(box(doorW * 1.4, h * 0.66, 0.08, '#3a2d26', 0, 0, front)));
  else {
    g.add(noLine(box(doorW, h * 0.66, 0.08, '#3a2d26', 0, 0, front)));
    // the rolled-up steel shutter over it
    g.add(noLine(box(doorW + 0.2, 0.3, 0.2, PAL.iron, 0, h * 0.66, front + 0.05)));
  }
  if (opts.windows !== false) {
    for (const sx of [-1, 1]) {
      const x = sx * (w / 2 - Math.max(0.9, w * 0.18));
      g.add(noLine(box(1.1, 1, 0.06, '#9fd8ff', x, h * 0.35, front)));
      g.add(noLine(box(1.3, 0.12, 0.12, trim, x, h * 0.35 - 0.1, front + 0.04)));
    }
  }
  g.add(roof(w, d, roofColor, h));
  // the sign board over the front
  const sTex = signTexture({ title: def.name, sub: def.kind, emoji: def.emoji, bg: sign, fg: signText, border: trim === sign ? PAL.white : trim });
  const board = box(w * 0.92, 1.1, 0.15, sign, 0, h + 0.15, front + 0.25);
  g.add(board);
  g.add(panel(w * 0.9, 1.0, sTex, 0, h + 0.7, front + 0.34));
  if (opts.awning) {
    const aw = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.08, 1.4), toonMap(stripes(PAL.yellow, PAL.blue)));
    aw.position.set(0, h * 0.74, front + 0.7);
    aw.rotation.x = 0.32;
    aw.castShadow = true;
    g.add(aw);
  }
  return g;
}

/* ---------------- people and vehicles ---------------- */

const SKIN = ['#5a3420', '#7a4a2a', '#8d5a36', '#3e2416', '#a06a40'];
const CLOTH = [PAL.blue, PAL.yellow, '#e8562a', '#1a8a5a', '#c2185b', '#f7f4ec', '#7b2fbf', '#0a2557'];

export function person(i: number, opts: { sit?: boolean } = {}) {
  const g = new THREE.Group();
  const shirt = CLOTH[i % CLOTH.length];
  const legs = i % 3 === 0 ? '#2b2f45' : i % 3 === 1 ? '#5a4632' : CLOTH[(i + 3) % CLOTH.length];
  const skin = SKIN[i % SKIN.length];
  const skirt = i % 2 === 0;
  if (!opts.sit) {
    g.add(cyl(0.16, skirt ? 0.36 : 0.2, 0.75, legs, 0, 0, 0, 8));
  }
  g.add(cyl(0.3, 0.26, 0.75, shirt, 0, opts.sit ? 0.4 : 0.72, 0, 10));
  g.add(ball(0.24, skin, 0, opts.sit ? 1.43 : 1.75, 0, 12));
  // a headwrap (doek), a cap, or hair
  if (i % 4 === 0) g.add(ball(0.26, CLOTH[(i + 2) % CLOTH.length], 0, opts.sit ? 1.58 : 1.9, -0.02, 10));
  else if (i % 4 === 1) g.add(cyl(0.22, 0.25, 0.14, CLOTH[(i + 5) % CLOTH.length], 0, opts.sit ? 1.52 : 1.84, 0, 10));
  else g.add(ball(0.245, '#1b1d2b', 0, opts.sit ? 1.5 : 1.82, -0.04, 10));
  return g;
}

export function bodaBike(color: string, rider = true, i = 0) {
  const g = new THREE.Group();
  for (const z of [-0.65, 0.65]) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.1, 6, 14), toon('#22252e'));
    w.position.set(0, 0.36, z);
    w.rotation.y = Math.PI / 2;
    w.castShadow = true;
    g.add(w);
  }
  g.add(box(0.35, 0.35, 1.2, color, 0, 0.45, 0));
  g.add(box(0.3, 0.15, 0.7, '#1b1d2b', 0, 0.8, -0.2));
  g.add(box(0.7, 0.06, 0.06, '#c9ccd3', 0, 1.05, 0.55));
  if (rider) {
    const p = person(i, { sit: true });
    p.position.set(0, 0.45, -0.15);
    p.scale.setScalar(0.9);
    g.add(p);
  }
  return g;
}

export function car(color: string) {
  const g = new THREE.Group();
  g.add(box(1.8, 0.7, 3.6, color, 0, 0.35, 0));
  g.add(box(1.6, 0.6, 2, color, 0, 1.05, -0.2));
  g.add(noLine(box(1.62, 0.42, 1.6, '#9fd8ff', 0, 1.12, -0.2)));
  for (const x of [-0.85, 0.85])
    for (const z of [-1.15, 1.15]) {
      const w = cyl(0.36, 0.36, 0.25, '#22252e', x, 0.18, z, 12);
      w.rotation.z = Math.PI / 2;
      w.position.y = 0.36;
      g.add(w);
    }
  return g;
}

export function matatu(i: number) {
  const g = new THREE.Group();
  const [a, b] = i % 2 ? [PAL.yellow, PAL.blue] : ['#f7f4ec', '#e8562a'];
  const tex = matatuTexture(a, b);
  const body = new THREE.Mesh(new THREE.BoxGeometry(2, 1.9, 5), [toonMap(tex), toonMap(tex), toon(a), toon(a), toon(a), toon(a)]);
  body.position.y = 1.35;
  body.castShadow = true;
  g.add(body);
  g.add(noLine(box(1.7, 0.7, 0.05, '#9fd8ff', 0, 1.55, 2.51)));
  g.add(box(1.9, 0.3, 1.8, '#9aa6b2', 0, 2.3, -0.8));
  for (const x of [-0.95, 0.95])
    for (const z of [-1.6, 1.6]) {
      const w = cyl(0.42, 0.42, 0.3, '#22252e', x, 0, z, 12);
      w.rotation.z = Math.PI / 2;
      w.position.y = 0.42;
      g.add(w);
    }
  return g;
}

/* ---------------- trees and street things ---------------- */

export function acacia(s = 1) {
  const g = new THREE.Group();
  const trunk = cyl(0.12 * s, 0.22 * s, 3.2 * s, '#6b4a2e', 0, 0, 0, 7);
  trunk.rotation.z = 0.08;
  g.add(trunk);
  for (const [x, z, r] of [[0, 0, 2.2], [0.9, 0.4, 1.5], [-0.8, -0.3, 1.6]] as const) {
    const c = new THREE.Mesh(new THREE.SphereGeometry(r * s, 12, 6), toon(PAL.grassDark));
    c.scale.y = 0.28;
    c.position.set(x * s, 3.3 * s, z * s);
    c.castShadow = true;
    g.add(c);
  }
  return g;
}
export function roundTree(color = '#4f9a3a', s = 1) {
  const g = new THREE.Group();
  g.add(cyl(0.18 * s, 0.26 * s, 1.8 * s, '#6b4a2e', 0, 0, 0, 7));
  g.add(ball(1.3 * s, color, 0, 2.6 * s, 0, 12));
  g.add(ball(0.9 * s, color, 0.7 * s, 2.2 * s, 0.3 * s, 10));
  return g;
}
export function palm(s = 1) {
  const g = new THREE.Group();
  const t = cyl(0.12 * s, 0.2 * s, 4.5 * s, '#8a6a42', 0, 0, 0, 7);
  g.add(t);
  for (let i = 0; i < 7; i++) {
    const leaf = box(0.5 * s, 0.05, 2.4 * s, '#3f8f3a', 0, 4.4 * s, 1.1 * s);
    const holder = new THREE.Group();
    holder.add(leaf);
    holder.rotation.y = (i / 7) * Math.PI * 2;
    leaf.rotation.x = 0.45;
    g.add(holder);
  }
  return g;
}
/** A wooden power pole, as along every small-town road. Its street lamp is lit (and seen) only in Glow + fog. */
export function pole() {
  const g = new THREE.Group();
  g.add(cyl(0.12, 0.16, 7, '#6b4a2e', 0, 0, 0, 6));
  g.add(box(1.6, 0.12, 0.12, '#6b4a2e', 0, 6.4, 0));
  const lamp = new THREE.Group();
  lamp.add(box(0.08, 0.08, 1, '#2a2d36', 0, 5.9, 0.5));
  lamp.add(box(0.36, 0.14, 0.3, '#2a2d36', 0, 5.84, 1));
  lamp.add(ball(0.13, '#fff1c2', 0, 5.78, 1, 8));
  lamp.add(halo('#ffd27a', 2.6, 0, 5.7, 1));
  lamp.visible = false;
  lamp.userData.nightOnly = true;
  g.add(lamp);
  return noLine(g);
}

/* ---------------- the businesses ---------------- */

function produce(g: THREE.Group, x: number, z: number, colors: string[]) {
  colors.forEach((c, i) => {
    for (let k = 0; k < 4; k++) {
      const b = ball(0.18, c, x - 1 + i * 0.55 + (k % 2) * 0.18, 1.05 + Math.floor(k / 2) * 0.16, z + (k % 2 ? 0.12 : -0.12), 7);
      b.userData.noOutline = true;
      g.add(b);
    }
  });
}

function umbrella(a: string, b: string, x: number, z: number, h = 2.6, r = 1.8) {
  const g = new THREE.Group();
  g.add(cyl(0.05, 0.05, h, '#c9ccd3', x, 0, z, 6));
  const top = new THREE.Mesh(new THREE.ConeGeometry(r, 0.7, 10, 1, true), toonMap(stripes(a, b, 10)));
  (top.material as THREE.Material).side = THREE.DoubleSide;
  top.position.set(x, h + 0.2, z);
  top.castShadow = true;
  g.add(top);
  return g;
}

function smoke(g: THREE.Group, x: number, y: number, z: number) {
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#e9e9ef', transparent: true, opacity: 0.6 }));
    p.position.set(x, y, z);
    p.userData.noOutline = true;
    p.userData.smoke = { x, y, z, phase: i / 4 };
    g.add(p);
  }
}

function tyres(g: THREE.Group, x: number, z: number, n: number) {
  for (let i = 0; i < n; i++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.17, 6, 12), toon('#22252e'));
    t.rotation.x = Math.PI / 2;
    t.position.set(x, 0.17 + i * 0.32, z);
    t.castShadow = true;
    g.add(t);
  }
}

function drum(color: string, x: number, z: number) {
  const d = cyl(0.4, 0.4, 1.1, color, x, 0, z, 12);
  return d;
}

/** The building of a business, open. */
export function buildBiz(id: BizId): THREE.Group {
  const def = bizDef(id);
  const g = new THREE.Group();
  const L = def.look;
  switch (id) {
    case 'mboga': {
      // a small iron-sheet kiosk behind, the wooden stall and its umbrella in front
      const k = shop({ ...def, name: 'Mama Mboga' }, 4, 3, 2.6, { windows: false, door: 'open' });
      k.position.z = -2;
      g.add(k);
      g.add(box(3.4, 0.9, 1.4, PAL.wood, 0, 0, 1.6));
      g.add(box(3.6, 0.1, 1.6, '#b27a46', 0, 0.9, 1.6));
      produce(g, 0, 1.6, ['#3f8f3a', '#d62828', '#b0613a', '#f2c230', '#2f6b2a']);
      g.add(umbrella(PAL.yellow, PAL.blue, 1.4, 2.6));
      const p = person(3);
      p.position.set(-0.8, 0, 0.4);
      g.add(p);
      break;
    }
    case 'kibanda': {
      const k = shop(def, 6, 4, 3, { awning: true, door: 'open' });
      k.position.z = -1.5;
      g.add(k);
      // bench and table under the awning, the jiko smoking
      g.add(box(3.4, 0.75, 0.9, PAL.wood, -0.6, 0, 1.9));
      g.add(box(3.4, 0.45, 0.4, '#6b4a2e', -0.6, 0, 2.8));
      g.add(cyl(0.45, 0.35, 0.7, '#3a3f4a', 2.3, 0, 1.6, 10));
      g.add(cyl(0.5, 0.5, 0.08, '#ff7a1a', 2.3, 0.7, 1.6, 10));
      g.add(halo('#ff9a3c', 2.2, 2.3, 0.95, 1.6));
      smoke(g, 2.3, 1, 1.6);
      for (const [i, x] of [[0, -1.6], [2, 0.4]] as const) {
        const p = person(i + 4, { sit: true });
        p.position.set(x, 0, 2.8);
        p.rotation.y = Math.PI;
        g.add(p);
      }
      break;
    }
    case 'kinyozi': {
      const k = shop(def, 6, 4.5, 3.2, { door: 'glass' });
      k.position.z = -1;
      g.add(k);
      const board = panel(2.6, 1.3, hairBoard(), -1.6, 1.5, 1.3);
      g.add(board);
      g.add(box(2.8, 1.5, 0.1, PAL.blue, -1.6, 0.75, 1.22));
      // the striped pole
      const poleTex = stripes(PAL.blue, '#f7f4ec', 6);
      const pole2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.6, 12), toonMap(poleTex));
      pole2.position.set(2.2, 1.8, 1.4);
      pole2.userData.spin = true;
      g.add(pole2);
      g.add(cyl(0.24, 0.24, 0.15, PAL.yellow, 2.2, 0.92, 1.4));
      g.add(cyl(0.24, 0.24, 0.15, PAL.yellow, 2.2, 2.6, 1.4));
      const p = person(5);
      p.position.set(1, 0, 2.2);
      g.add(p);
      break;
    }
    case 'carwash': {
      // an open shed on posts, a car being washed, a water tank on its stand
      for (const x of [-3, 3]) for (const z of [-2.5, 1.5]) g.add(cyl(0.12, 0.12, 3.2, PAL.blue, x, 0, z, 8));
      g.add(roof(6.6, 4.2, L.roof, 3.2));
      const sign = box(6, 1.1, 0.15, L.sign, 0, 3.4, 2.1);
      g.add(sign);
      g.add(panel(5.8, 1, signTexture({ title: def.name, sub: def.kind, emoji: def.emoji, bg: L.sign, fg: L.signText, border: PAL.blue }), 0, 3.95, 2.2));
      const c = car('#e8562a');
      c.rotation.y = Math.PI / 2;
      c.position.set(-0.4, 0, -0.5);
      g.add(c);
      const puddle = new THREE.Mesh(new THREE.CircleGeometry(2.4, 20), new THREE.MeshBasicMaterial({ color: '#6cc3ff', transparent: true, opacity: 0.55 }));
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(-0.4, 0.03, -0.4);
      g.add(puddle);
      g.add(cyl(0.9, 0.9, 1.8, '#1b1d2b', 3.9, 1.6, -2, 14));
      for (const x of [3.4, 4.4]) g.add(cyl(0.08, 0.08, 1.6, '#6b4a2e', x, 0, -2, 6));
      g.add(cyl(0.3, 0.25, 0.4, PAL.yellow, 1.8, 0, 1.4, 10));
      const p = person(6);
      p.position.set(1.6, 0, 0.3);
      g.add(p);
      smoke(g, -0.4, 1.4, -0.5); // spray
      break;
    }
    case 'kitenge': {
      const k = shop(def, 6.5, 4.5, 3.4, { door: 'glass', awning: true });
      k.position.z = -1.2;
      g.add(k);
      // fabrics hanging out front and mannequins in the window
      for (let i = 0; i < 4; i++) {
        const cloth = panel(0.9, 1.8, kitengeTexture(i), -2.4 + i * 1.6, 1.6, 1.25);
        (cloth.material as THREE.Material).side = THREE.DoubleSide;
        (cloth.material as THREE.Material).userData.glow = 0; // cloth is not lit from inside
        g.add(cloth);
      }
      for (const x of [-2.6, 2.6]) {
        g.add(cyl(0.05, 0.05, 2.6, '#c9ccd3', x, 0, 1.5, 6));
      }
      g.add(box(5.6, 0.06, 0.06, '#c9ccd3', 0, 2.55, 1.5));
      break;
    }
    case 'mpesa': {
      const k = shop(def, 3.4, 3, 2.8, { windows: false, door: 'glass' });
      k.position.z = 0;
      g.add(k);
      g.add(panel(3.2, 0.6, wallText('SEND · WITHDRAW · AIRTIME · TOKENS', PAL.navy, PAL.yellow), 0, 2.1, 1.55));
      g.add(umbrella(PAL.blue, PAL.yellow, -2.4, 1.6, 2.4, 1.3));
      g.add(box(0.8, 0.8, 0.8, PAL.wood, -2.4, 0, 1.6));
      const p = person(7);
      p.position.set(1.8, 0, 2.2);
      g.add(p);
      break;
    }
    case 'boda': {
      // a stage shed and the bikes lined up in front
      for (const x of [-3.2, 3.2]) for (const z of [-2, 0.5]) g.add(cyl(0.12, 0.12, 2.8, PAL.yellow, x, 0, z, 8));
      g.add(roof(7, 3, L.roof, 2.8));
      g.add(box(6.6, 1, 0.15, L.sign, 0, 3, 1));
      g.add(panel(6.4, 0.9, signTexture({ title: def.name, sub: 'Rides · Parcels · Market loads', emoji: def.emoji, bg: L.sign, fg: L.signText }), 0, 3.5, 1.1));
      g.add(box(4, 0.45, 0.6, PAL.wood, 0, 0, -1.5));
      ['#d62828', PAL.blue, '#1b1d2b', PAL.yellow].forEach((c, i) => {
        const b = bodaBike(c, i % 2 === 0, i);
        b.position.set(-2.7 + i * 1.8, 0, 2);
        b.rotation.y = 0.2;
        g.add(b);
      });
      break;
    }
    case 'nyama': {
      const k = shop(def, 6, 3.6, 3, { door: 'open', windows: true });
      k.position.z = -2;
      g.add(k);
      // the grill with its glow and smoke, tables under umbrellas
      g.add(box(1.8, 0.9, 0.9, '#3a3f4a', 2.4, 0, 0.6));
      g.add(box(1.7, 0.08, 0.8, '#ff6a1a', 2.4, 0.9, 0.6));
      for (let i = 0; i < 4; i++) g.add(noLine(box(0.3, 0.12, 0.2, '#7a2e1a', 1.8 + i * 0.4, 1, 0.6)));
      g.add(halo('#ff8a2a', 2.8, 2.4, 1.25, 0.6));
      smoke(g, 2.4, 1.2, 0.6);
      for (const [x, z] of [[-1.8, 1.8], [0.6, 2.4]] as const) {
        g.add(cyl(0.7, 0.7, 0.08, '#f7f4ec', x, 0.75, z, 12));
        g.add(cyl(0.08, 0.08, 0.75, '#c9ccd3', x, 0, z, 6));
        g.add(umbrella('#d62828', PAL.yellow, x, z, 2.4, 1.3));
      }
      const p = person(1, { sit: true });
      p.position.set(-1.8, 0, 2.7);
      p.rotation.y = Math.PI;
      g.add(p);
      break;
    }
    case 'posho': {
      const k = shop(def, 5.5, 4.5, 3.4, { door: 'roll' });
      k.position.z = -1;
      g.add(k);
      // the hopper on the side, a chimney, sacks of maize by the door
      g.add(cyl(1, 1, 1.5, '#c9ccd3', 3.6, 0, -0.5, 14));
      const hop = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.6, 14), toon(PAL.yellow));
      hop.rotation.x = Math.PI;
      hop.position.set(3.6, 2.3, -0.5);
      hop.castShadow = true;
      g.add(hop);
      g.add(cyl(0.25, 0.25, 2.2, '#5a5f6a', -2, 3.4, -2, 8));
      smoke(g, -2, 5.8, -2);
      for (let i = 0; i < 5; i++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), toon('#efe6d2'));
        s.scale.set(1, 1.25, 0.8);
        s.position.set(-1.8 + i * 0.75, 0.55 + (i % 2) * 0.05, 1.8);
        s.castShadow = true;
        g.add(s);
      }
      break;
    }
    case 'duka': {
      const k = shop(def, 9, 6, 4.6, { door: 'glass', awning: true });
      k.position.z = -1.5;
      g.add(k);
      g.add(panel(8, 0.8, wallText('UNGA · SUGAR · OIL · BREAD · MILK · SOAP', PAL.navy, PAL.yellow), 0, 3.95, 1.56));
      for (let i = 0; i < 3; i++) {
        const t = box(0.7, 0.8, 1, '#c9ccd3', -3 + i * 0.8, 0, 2.6);
        g.add(t);
      }
      for (const i of [2, 5]) {
        const p = person(i);
        p.position.set(i === 2 ? 2 : 3.2, 0, 2.4);
        g.add(p);
      }
      break;
    }
    case 'garage': {
      for (const x of [-3.6, 3.6]) for (const z of [-2.5, 2]) g.add(cyl(0.14, 0.14, 3.4, PAL.blue, x, 0, z, 8));
      g.add(roof(7.6, 4.8, L.roof, 3.4));
      g.add(box(4, 2.6, 0.3, '#f7f4ec', -1.6, 0, -2.6));
      g.add(box(7, 1.1, 0.15, L.sign, 0, 3.6, 2.4));
      g.add(panel(6.8, 1, signTexture({ title: def.name, sub: 'Puncture · Service · Brakes · Welding', emoji: def.emoji, bg: L.sign, fg: L.signText }), 0, 4.15, 2.5));
      const c = car(PAL.blue2);
      c.position.set(-1, 0.5, 0);
      c.rotation.y = Math.PI / 2;
      c.rotation.z = 0.06;
      g.add(c);
      g.add(box(3.6, 0.5, 1.2, '#5a5f6a', -1, 0, 0));
      tyres(g, 3, 1.4, 4);
      tyres(g, 3.9, 0.6, 3);
      g.add(drum(PAL.blue, 2.8, -1.8));
      g.add(drum(PAL.yellow, 3.7, -1.8));
      const p = person(0);
      p.position.set(1.4, 0, 1);
      g.add(p);
      break;
    }
    case 'petrol': {
      // the canopy over two pump islands, the kiosk behind, the price pole
      for (const x of [-3, 3]) g.add(cyl(0.22, 0.22, 4, '#f7f4ec', x, 0, 0.5, 10));
      g.add(box(9, 0.7, 5, PAL.yellow, 0, 4, 0.5));
      g.add(noLine(box(9.05, 0.25, 5.05, PAL.blue, 0, 4.05, 0.5)));
      g.add(panel(6, 0.6, wallText(def.name.toUpperCase(), PAL.navy, PAL.yellow), 0, 4.35, 3.03));
      for (const x of [-1.6, 1.6]) {
        g.add(box(1.4, 0.25, 0.8, '#c9ccd3', x, 0, 0.5));
        g.add(box(0.6, 1.4, 0.5, PAL.blue, x, 0.25, 0.5));
        g.add(noLine(box(0.4, 0.3, 0.05, '#9fd8ff', x, 1.1, 0.77)));
      }
      const k = shop({ ...def, name: 'Forecourt shop' }, 4.5, 2.6, 2.6, { door: 'glass', windows: false });
      k.position.set(0, 0, -3.6);
      g.add(k);
      g.add(cyl(0.12, 0.12, 5, '#c9ccd3', 4.6, 0, 3, 8));
      g.add(box(1.6, 1.8, 0.2, PAL.blue, 4.6, 5, 3));
      g.add(panel(1.5, 1.7, canvasTexture(128, 160, (c, w, h) => {
        c.fillStyle = PAL.blue;
        c.fillRect(0, 0, w, h);
        c.fillStyle = PAL.yellow;
        c.font = '700 22px Poppins, sans-serif';
        c.fillText('PETROL 185', 8, 40);
        c.fillText('DIESEL 172', 8, 85);
        c.fillText('PARAFFIN 160', 4, 130);
      }), 4.6, 5.9, 3.12));
      g.add(halo('#ffd84a', 3, 4.6, 5.9, 3.3));
      const c = car('#d62828');
      c.position.set(-1.6, 0, 2.2);
      c.rotation.y = Math.PI / 2;
      g.add(c);
      break;
    }
  }
  return g;
}

/** The plot of a business not yet open: a blue iron-sheet fence, building sand and bricks, and a sign. */
export function buildPlot(id: BizId, locked: boolean): THREE.Group {
  const def = bizDef(id);
  const g = new THREE.Group();
  const ironTex = canvasTexture(64, 64, (c, w, h) => {
    c.fillStyle = PAL.blue;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.18)';
    for (let i = 0; i < 8; i++) c.fillRect(i * 8, 0, 3, h);
  });
  ironTex.wrapS = THREE.RepeatWrapping;
  ironTex.repeat.set(4, 1);
  const fence = toonMap(ironTex);
  for (const [w, d, x, z] of [[8, 0.08, 0, -3.5], [0.08, 7, -4, 0], [0.08, 7, 4, 0], [2.8, 0.08, -2.6, 3.5], [2.8, 0.08, 2.6, 3.5]] as const) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, d), fence);
    f.position.set(x, 0.7, z);
    f.castShadow = true;
    g.add(f);
  }
  const sand = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.9, 10), toon('#e2b77a'));
  sand.position.set(-1.8, 0.45, -1.2);
  g.add(sand);
  for (let i = 0; i < 3; i++) g.add(box(1.4, 0.3, 0.7, '#b5523a', 1.6, i * 0.3, -1.2));
  // the sign on two legs
  for (const x of [-1.3, 1.3]) g.add(cyl(0.08, 0.08, 2.6, PAL.wood, x, 0, 3.7, 6));
  const tex = signTexture({ title: locked ? `🔒 ${def.short}` : `For sale · ${def.short}`, sub: locked ? `Town level ${def.level} needed` : `Open for ${ksh(def.open)}`, emoji: def.emoji, bg: PAL.yellow, fg: PAL.navy, border: PAL.navy });
  g.add(box(3.4, 1, 0.12, PAL.yellow, 0, 2.1, 3.7));
  g.add(panel(3.3, 0.85, tex, 0, 2.6, 3.78));
  return g;
}

export const BIZ_ORDER = BIZ.map(b => b.id);
