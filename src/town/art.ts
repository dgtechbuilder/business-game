/* The town's look: cel shading in three tones with an ink outline (the same toon style as TemoLima's 3D farm),
   blue and yellow paint, and signboards painted on a canvas like the hand-painted shop signs of an African street. */

import * as THREE from 'three';

export const PAL = {
  navy: '#0a2557',
  blue: '#1552b8',
  blue2: '#2f74e0',
  sky: '#8fd0ff',
  yellow: '#ffc61a',
  yellowDeep: '#e8a800',
  white: '#f7f4ec',
  murram: '#d8955c',
  murramDark: '#b8733f',
  tarmac: '#474c55',
  pavement: '#cdbb9c',
  grass: '#86b84a',
  grassDark: '#5f9437',
  wood: '#8a5a32',
  iron: '#9aa6b2',
  ink: '#1b1d2b',
};

let gradient: THREE.DataTexture | null = null;
function toonGradient() {
  if (gradient) return gradient;
  gradient = new THREE.DataTexture(new Uint8Array([110, 185, 255]), 3, 1, THREE.RedFormat);
  gradient.minFilter = THREE.NearestFilter;
  gradient.magFilter = THREE.NearestFilter;
  gradient.generateMipmaps = false;
  gradient.needsUpdate = true;
  return gradient;
}

const mats = new Map<string, THREE.MeshToonMaterial>();
/** A toon material in one colour (shared between meshes of the same colour). */
export function toon(color: string) {
  let m = mats.get(color);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: toonGradient() });
    mats.set(color, m);
  }
  return m;
}
export const toonMap = (map: THREE.Texture, color = '#ffffff') => new THREE.MeshToonMaterial({ color, map, gradientMap: toonGradient() });

const outlineMat = new THREE.MeshBasicMaterial({ color: PAL.ink, side: THREE.BackSide });

/** An ink outline for every mesh under `root`: a slightly larger copy drawn inside out (userData.noOutline skips one). */
export function addOutlines(root: THREE.Object3D, t = 0.05) {
  const meshes: THREE.Mesh[] = [];
  root.traverse(o => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !m.userData.noOutline && !m.userData.outline) meshes.push(m);
  });
  const size = new THREE.Vector3();
  for (const m of meshes) {
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    m.geometry.boundingBox!.getSize(size);
    const o = new THREE.Mesh(m.geometry, outlineMat);
    o.userData.outline = true;
    o.raycast = () => undefined;
    const axis = (len: number) => 1 + (2 * t) / Math.max(0.05, len);
    o.scale.set(axis(size.x), axis(size.y), axis(size.z));
    m.add(o);
  }
}

/* ---------------- painted canvases ---------------- */

export function canvasTexture(w: number, h: number, paint: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  paint(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const FONT = '"Poppins", "Biashara Icons", system-ui, sans-serif';

function fitText(g: CanvasRenderingContext2D, text: string, max: number, size: number, weight = 700) {
  let s = size;
  do {
    g.font = `${weight} ${s}px ${FONT}`;
    if (g.measureText(text).width <= max) break;
    s -= 2;
  } while (s > 10);
  return s;
}

/** A shop sign: a painted board with a border, an emoji and the name (and a second line). */
export function signTexture(opts: { title: string; sub?: string; emoji?: string; bg: string; fg: string; border?: string }) {
  return canvasTexture(1024, 256, (g, w, h) => {
    g.fillStyle = opts.border ?? PAL.yellow;
    g.fillRect(0, 0, w, h);
    g.fillStyle = opts.bg;
    g.fillRect(14, 14, w - 28, h - 28);
    let x = 40;
    if (opts.emoji) {
      g.font = `150px ${FONT}`;
      g.textBaseline = 'middle';
      g.fillText(opts.emoji, 36, h / 2 + 8);
      x = 220;
    }
    g.fillStyle = opts.fg;
    g.textBaseline = 'middle';
    const max = w - x - 40;
    if (opts.sub) {
      fitText(g, opts.title, max, 96);
      g.fillText(opts.title, x, h * 0.4);
      fitText(g, opts.sub, max, 50, 600);
      g.globalAlpha = 0.9;
      g.fillText(opts.sub, x, h * 0.76);
      g.globalAlpha = 1;
    } else {
      fitText(g, opts.title, max, 110);
      g.fillText(opts.title, x, h / 2 + 4);
    }
  });
}

/** Awning stripes in two colours. */
export const stripes = (a: string, b: string, n = 8) =>
  canvasTexture(256, 64, (g, w, h) => {
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 2 ? b : a;
      g.fillRect((i * w) / n, 0, w / n + 1, h);
    }
    // scalloped edge
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(0, h - 8, w, 8);
  });

/** A wax-print (kitenge / Ankara) pattern: circles and diamonds in bold colours. */
export function kitengeTexture(seed: number) {
  const schemes = [
    ['#e8562a', '#ffc61a', '#1552b8', '#0a2557'],
    ['#1a8a5a', '#ffc61a', '#c2185b', '#2b1a0a'],
    ['#7b2fbf', '#ff9f1c', '#2ec4b6', '#1b1d2b'],
    ['#d62828', '#fcbf49', '#003049', '#f7f4ec'],
  ];
  const [a, b, c, d] = schemes[seed % schemes.length];
  return canvasTexture(128, 128, (g, w) => {
    g.fillStyle = a;
    g.fillRect(0, 0, w, w);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        const cx = x * 32 + 16 + (y % 2) * 16;
        const cy = y * 32 + 16;
        g.fillStyle = b;
        g.beginPath();
        g.arc(cx, cy, 11, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = c;
        g.beginPath();
        g.arc(cx, cy, 6, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = d;
        g.beginPath();
        g.moveTo(cx, cy - 4);
        g.lineTo(cx + 4, cy);
        g.lineTo(cx, cy + 4);
        g.lineTo(cx - 4, cy);
        g.fill();
      }
  });
}

/** The kinyozi's painted board of hairstyles: faces with different cuts. */
export const hairBoard = () =>
  canvasTexture(512, 256, (g, w, h) => {
    g.fillStyle = '#f7f4ec';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = PAL.blue;
    g.lineWidth = 10;
    g.strokeRect(5, 5, w - 10, h - 10);
    const styles = ['fade', 'afro', 'braids', 'bald', 'flat', 'mohawk'];
    styles.forEach((st, i) => {
      const cx = 50 + (i % 3) * 150 + 30;
      const cy = i < 3 ? 80 : 190;
      g.fillStyle = '#7a4a2a';
      g.beginPath();
      g.arc(cx, cy, 30, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1b1d2b';
      if (st === 'fade') g.fillRect(cx - 30, cy - 34, 60, 14);
      if (st === 'afro') {
        g.beginPath();
        g.arc(cx, cy - 14, 40, Math.PI, 0);
        g.fill();
      }
      if (st === 'braids') for (let k = -3; k <= 3; k++) g.fillRect(cx + k * 9 - 2, cy - 36, 5, 60);
      if (st === 'flat') g.fillRect(cx - 30, cy - 50, 60, 26);
      if (st === 'mohawk') g.fillRect(cx - 7, cy - 52, 14, 30);
      g.fillStyle = '#fff';
      g.fillRect(cx - 14, cy - 4, 8, 6);
      g.fillRect(cx + 6, cy - 4, 8, 6);
    });
  });

/** Painted wall text, the way shops advertise on their walls. */
export const wallText = (text: string, fg: string, bg: string) =>
  canvasTexture(512, 128, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    fitText(g, text, w - 30, 64);
    g.fillText(text, w / 2, h / 2 + 3);
  });

/** Matatu livery: bold stripes and windows. */
export const matatuTexture = (a: string, b: string) =>
  canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = a;
    g.fillRect(0, 0, w, h);
    g.fillStyle = b;
    g.fillRect(0, h * 0.62, w, h * 0.14);
    g.fillStyle = '#2b3550';
    for (let i = 0; i < 5; i++) g.fillRect(14 + i * 48, 14, 38, 40);
    g.fillStyle = '#fff';
    g.font = `700 22px ${FONT}`;
    g.fillText('BIASHARA ⇄ MJINI', 20, h - 14);
  });
