/* Turns a lighting look (src/lighting/looks.ts) into the 3D town's lights. The town builds its rig once
   (createRig) and calls applyLighting whenever the look, the weather or the buildings change; nothing here runs per
   frame. Switching looks only changes lights, uniforms and a few flags, so nothing is allocated or leaked: a shadow
   map that is no longer needed is disposed. */

import * as THREE from 'three';
import { RIM } from '../town/art';
import { isLowEnd, lightingLook, type LightingId } from './looks';

export interface LightingRig {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  hemi: THREE.HemisphereLight;
  ambient: THREE.AmbientLight;
  sun: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  fog: THREE.Fog;
  /** the weather's sky colour, which the haze follows */
  sky: THREE.Color;
  /** the weather dims the lights: the sun (and fill) by `sun`, the sky light by `sky` */
  dim: { sun: number; sky: number };
  /** materials that can glow (each has userData.glow, its share of the glow) and the halos round bright things */
  glowing: THREE.Material[];
  halos: THREE.Object3D[];
  /** things seen only in Glow + fog (the street lamps) */
  nightOnly: THREE.Object3D[];
  lowEnd: boolean;
}

export function createRig(renderer: THREE.WebGLRenderer, scene: THREE.Scene, sky: THREE.Color): LightingRig {
  const hemi = new THREE.HemisphereLight('#d8ecff', '#c48a5a', 1.25);
  const ambient = new THREE.AmbientLight('#ffffff', 0);
  ambient.visible = false;
  const sun = new THREE.DirectionalLight('#fff3dc', 2.1);
  sun.position.set(25, 50, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -60;
  sc.right = 60;
  sc.top = 40;
  sc.bottom = -40;
  sc.near = 1;
  sc.far = 140;
  sun.shadow.bias = -0.0008;
  const fill = new THREE.DirectionalLight('#cfe4ff', 0);
  fill.visible = false;
  scene.add(hemi, ambient, sun, fill);
  const fog = new THREE.Fog(sky.clone(), 70, 150);
  scene.fog = fog;
  return { renderer, scene, hemi, ambient, sun, fill, fog, sky, dim: { sun: 1, sky: 1 }, glowing: [], halos: [], nightOnly: [], lowEnd: isLowEnd() };
}

const tint = new THREE.Color();

function dropShadowMap(sun: THREE.DirectionalLight) {
  sun.shadow.map?.dispose();
  sun.shadow.map = null;
}

export function applyLighting(rig: LightingRig, id: LightingId) {
  const look = lightingLook(id);
  const { hemi, ambient, sun, fill, scene, fog } = rig;

  // light from everywhere: the sky/ground light, or one even light for Flat
  const a = look.ambient;
  if (a.ground) {
    hemi.visible = true;
    hemi.color.set(a.color);
    hemi.groundColor.set(a.ground);
    hemi.intensity = a.intensity * rig.dim.sky;
    ambient.visible = false;
  } else {
    hemi.visible = false;
    ambient.visible = true;
    ambient.color.set(a.color);
    ambient.intensity = a.intensity * (0.75 + 0.25 * rig.dim.sky);
  }

  // the sun, with its shadows
  if (look.key) {
    sun.visible = true;
    sun.color.set(look.key.color);
    sun.intensity = look.key.intensity * rig.dim.sun;
    sun.position.set(...look.key.dir);
    const size = (look.id === 'rim' ? 1024 : 2048) / (rig.lowEnd ? 2 : 1);
    if (sun.shadow.mapSize.x !== size) {
      dropShadowMap(sun);
      sun.shadow.mapSize.set(size, size);
    }
    sun.castShadow = look.key.shadows;
    if (!look.key.shadows) dropShadowMap(sun);
  } else {
    sun.visible = false;
    sun.castShadow = false;
    dropShadowMap(sun);
  }

  // the soft fill from the other side
  if (look.fill) {
    fill.visible = true;
    fill.color.set(look.fill.color);
    fill.intensity = look.fill.intensity * rig.dim.sun;
    fill.position.set(...look.fill.dir);
  } else fill.visible = false;

  // the rim: a term in every toon material's shader, shared uniforms, so no shader is rebuilt
  RIM.rimStrength.value = look.rim ? look.rim.intensity : 0;
  if (look.rim) {
    RIM.rimColor.value.set(look.rim.color);
    RIM.rimWidth.value = look.rim.width;
  }

  // glow: emissive signs, windows, grills and lamps, and soft halos round the brightest (not on low-end phones)
  const g = look.glow.strength;
  for (const m of rig.glowing) (m as THREE.MeshToonMaterial).emissiveIntensity = g * ((m.userData.glow as number) ?? 0);
  for (const h of rig.halos) h.visible = g > 0 && !rig.lowEnd;
  for (const o of rig.nightOnly) o.visible = g > 0;

  // the haze over the far end of the town, tinted towards the look's colour
  if (look.fog) {
    fog.color.copy(rig.sky);
    if (look.fog.mix > 0) fog.color.lerp(tint.set(look.fog.color), look.fog.mix);
    fog.near = look.fog.near;
    fog.far = look.fog.far;
    scene.fog = fog;
  } else scene.fog = null;
}
