import { expect, test } from '@playwright/test';
import * as THREE from 'three';
import { DEFAULT_LIGHTING, LIGHTING_IDS, LIGHTING_KEY, LIGHTING_LOOKS, getLighting, isLighting, lightingLook, nextLighting, setLighting } from '../src/lighting/looks';
import { applyLighting, createRig } from '../src/lighting/apply';
import { glowable, RIM, toon } from '../src/town/art';
import { initialState, reducer } from '../src/state';

/* The town's lighting looks (src/lighting): the same four looks in every Kunta Content game, saved on the phone, and
   what each does to the lights of the 3D town. The first tests need no browser; the last switches the looks in the
   game and checks the town draws each one without an error. */

/** A localStorage for tests without a browser. */
function fakeStorage() {
  const m = new Map<string, string>();
  const s = {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: s, configurable: true, writable: true });
  return s;
}

test('four looks, with the same ids, labels and order as every other game', () => {
  expect(LIGHTING_IDS).toEqual(['flat', 'key', 'rim', 'glow']);
  expect(LIGHTING_LOOKS.map(l => l.label)).toEqual(['Flat', 'Key light', 'Fill + rim', 'Glow + fog']);
  expect(DEFAULT_LIGHTING).toBe('key');
  expect(LIGHTING_KEY).toBe('biz-lighting');
  expect(nextLighting('flat')).toBe('key');
  expect(nextLighting('glow')).toBe('flat');
  // what each look promises
  const flat = lightingLook('flat');
  expect(flat.key).toBeNull();
  expect(flat.rim).toBeNull();
  expect(flat.fog).toBeNull();
  expect(flat.glow.strength).toBe(0);
  expect(lightingLook('key').key?.shadows).toBe(true);
  expect(lightingLook('rim').fill).not.toBeNull();
  expect(lightingLook('rim').rim!.intensity).toBeGreaterThan(0);
  expect(lightingLook('glow').glow.strength).toBeGreaterThan(0);
  expect(lightingLook('glow').fog!.near).toBeLessThan(lightingLook('key').fog!.near);
});

test('the chosen look is saved on the phone and read back; anything else falls back to Key light', () => {
  const store = fakeStorage();
  expect(getLighting()).toBe('key');
  expect(setLighting('glow')).toBe('glow');
  expect(store.getItem('biz-lighting')).toBe('glow');
  expect(getLighting()).toBe('glow');
  setLighting('flat');
  expect(getLighting()).toBe('flat');
  store.setItem('biz-lighting', 'disco');
  expect(getLighting()).toBe('key');
  store.setItem('biz-lighting', '');
  expect(getLighting()).toBe('key');
  expect(setLighting('neon' as never)).toBe('key');
  expect(store.getItem('biz-lighting')).toBe('key');
  expect(isLighting('rim')).toBe(true);
  expect(isLighting('Rim')).toBe(false);
  // the Settings action saves it too, and refuses a look that does not exist
  const s = reducer(initialState(), { type: 'lighting', look: 'rim' });
  expect(s.settings.lighting).toBe('rim');
  expect(store.getItem('biz-lighting')).toBe('rim');
  expect(reducer(s, { type: 'lighting', look: 'neon' as never })).toBe(s);
  // a new game keeps the look
  expect(reducer(s, { type: 'reset' }).settings.lighting).toBe('rim');
  store.clear();
});

test('each look sets the town’s lights; Key light is the town exactly as it was', () => {
  const scene = new THREE.Scene();
  const rig = createRig(null as never, scene, new THREE.Color('#8fd0ff'));
  rig.lowEnd = false;
  const sign = glowable(new THREE.MeshToonMaterial({ map: new THREE.Texture() }), 0.5);
  const glass = toon('#9fd8ff');
  rig.glowing.push(sign, glass);
  const h = new THREE.Sprite();
  h.visible = false;
  rig.halos.push(h);
  const lamp = new THREE.Group();
  lamp.visible = false;
  rig.nightOnly.push(lamp);

  applyLighting(rig, 'key');
  expect(rig.hemi.visible).toBe(true);
  expect(rig.hemi.intensity).toBeCloseTo(1.25);
  expect(rig.ambient.visible).toBe(false);
  expect(rig.sun.visible && rig.sun.castShadow).toBe(true);
  expect(rig.sun.intensity).toBeCloseTo(2.1);
  expect(rig.sun.position.toArray()).toEqual([25, 50, 30]);
  expect(rig.sun.shadow.mapSize.x).toBe(2048);
  expect(rig.fill.visible).toBe(false);
  expect(RIM.rimStrength.value).toBe(0);
  expect(sign.emissiveIntensity).toBe(0);
  expect(h.visible || lamp.visible).toBe(false);
  expect(scene.fog).toBe(rig.fog);
  expect([rig.fog.near, rig.fog.far]).toEqual([70, 150]);
  expect(rig.fog.color.getHexString()).toBe('8fd0ff');
  // a rainy day dims it as before: the sun to 0.9, the sky light to 1.05
  rig.dim.sun = 0.9 / 2.1;
  rig.dim.sky = 1.05 / 1.25;
  applyLighting(rig, 'key');
  expect(rig.sun.intensity).toBeCloseTo(0.9);
  expect(rig.hemi.intensity).toBeCloseTo(1.05);
  rig.dim.sun = 1;
  rig.dim.sky = 1;

  applyLighting(rig, 'flat');
  expect(rig.hemi.visible).toBe(false);
  expect(rig.ambient.visible).toBe(true);
  expect(rig.sun.visible || rig.sun.castShadow).toBe(false);
  expect(rig.fill.visible).toBe(false);
  expect(RIM.rimStrength.value).toBe(0);
  expect(scene.fog).toBeNull();

  applyLighting(rig, 'rim');
  expect(rig.fill.visible).toBe(true);
  expect(rig.fill.intensity).toBeGreaterThan(0);
  expect(RIM.rimStrength.value).toBeGreaterThan(0);
  expect(rig.hemi.intensity).toBeGreaterThan(1.25);
  expect(rig.sun.intensity).toBeLessThan(2.1);
  expect(rig.sun.shadow.mapSize.x).toBe(1024);

  applyLighting(rig, 'glow');
  expect(sign.emissiveIntensity).toBeGreaterThan(0);
  expect(glass.emissiveIntensity).toBeGreaterThan(0);
  expect(h.visible && lamp.visible).toBe(true);
  expect(RIM.rimStrength.value).toBe(0);
  expect(rig.fog.near).toBeLessThan(70);
  expect(rig.fog.color.getHexString()).not.toBe('8fd0ff');

  // a low-end phone: no halos, smaller shadow maps
  rig.lowEnd = true;
  applyLighting(rig, 'glow');
  expect(h.visible).toBe(false);
  expect(rig.sun.shadow.mapSize.x).toBe(1024);

  // back to Key light: every glow off again
  rig.lowEnd = false;
  applyLighting(rig, 'key');
  expect(sign.emissiveIntensity).toBe(0);
  expect(glass.emissiveIntensity).toBe(0);
  expect(h.visible || lamp.visible).toBe(false);
  expect(rig.sun.shadow.mapSize.x).toBe(2048);
});

test('in the game: each look is picked in Settings, the town draws it without an error, and it stays after a reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => m.type() === 'error' && /THREE|WebGL|shader/i.test(m.text()) && errors.push(m.text()));
  await page.goto('/?dev');
  await page.evaluate(() => window.localStorage.clear());
  await page.goto('/?dev');
  await page.waitForFunction(() => !!window.__biz);
  await page.evaluate(() => window.__biz!.skipIntro());
  await page.evaluate(() => window.__biz!.openAll());
  // the town opens in Key light
  await expect(page.locator('.town canvas')).toHaveAttribute('data-lighting', 'key');
  const frames = () => page.evaluate(() => new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => r())))));
  for (const [id, label] of [['flat', 'Flat'], ['rim', 'Fill + rim'], ['glow', 'Glow + fog'], ['key', 'Key light'], ['glow', 'Glow + fog']] as const) {
    await page.evaluate(() => window.__biz!.dispatch({ type: 'open', modal: { kind: 'settings' } }));
    await page.getByRole('radio', { name: label, exact: true }).click();
    await expect(page.getByRole('radio', { name: label, exact: true })).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('Escape');
    await expect(page.locator('.town canvas')).toHaveAttribute('data-lighting', id);
    await expect(page.locator('.town')).toHaveAttribute('data-lighting', id);
    await frames();
    await page.waitForTimeout(300);
  }
  expect(await page.evaluate(() => window.localStorage.getItem('biz-lighting'))).toBe('glow');
  await page.reload();
  await page.waitForFunction(() => !!window.__biz);
  await expect(page.locator('.town canvas')).toHaveAttribute('data-lighting', 'glow');
  await page.evaluate(() => window.__biz!.dispatch({ type: 'open', modal: { kind: 'settings' } }));
  await expect(page.getByRole('radio', { name: 'Glow + fog' })).toHaveAttribute('aria-checked', 'true');
  // a saved value that is not a look opens in Key light
  await page.evaluate(() => window.localStorage.setItem('biz-lighting', 'disco'));
  await page.reload();
  await page.waitForFunction(() => !!window.__biz);
  await expect(page.locator('.town canvas')).toHaveAttribute('data-lighting', 'key');
  expect(errors).toEqual([]);
});
