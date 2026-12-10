/* Sound, made on the phone with the Web Audio API (nothing is downloaded):
   · action — a bright double "ding" for a completed action;
   · coin   — a cash-register "ka-ching" for money in or stock bought;
   · flow   — a short fanfare for a finished flow (a business opened, an upgrade, a day closed);
   · music  — a soft marimba-and-shaker loop in a pentatonic benga feel, under everything, when Settings allows it. */

export type SfxKind = 'action' | 'coin' | 'flow';

let on = true;
let musicOn = true;
let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export const setSoundOn = (v: boolean) => {
  on = v;
};

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  try {
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

function note(ac: AudioContext, at: number, midi: number, len: number, gain: number, type: OscillatorType = 'triangle', out: AudioNode = master!) {
  const o = ac.createOscillator();
  const v = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(hz(midi), at);
  v.gain.setValueAtTime(0.0001, at);
  v.gain.exponentialRampToValueAtTime(gain, at + 0.008);
  v.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(v).connect(out);
  o.start(at);
  o.stop(at + len + 0.05);
}

function noise(ac: AudioContext, at: number, len: number, gain: number, freq: number, out: AudioNode = master!) {
  const buf = ac.createBuffer(1, Math.max(1, Math.floor(ac.sampleRate * len)), ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = freq;
  const v = ac.createGain();
  v.gain.value = gain;
  src.connect(f).connect(v).connect(out);
  src.start(at);
}

export const sfx: Record<SfxKind, () => void> = {
  action: () => {
    const ac = on ? audio() : null;
    if (!ac) return;
    const t = ac.currentTime + 0.01;
    note(ac, t, 84, 0.35, 0.18);
    note(ac, t + 0.09, 91, 0.45, 0.16);
  },
  coin: () => {
    const ac = on ? audio() : null;
    if (!ac) return;
    const t = ac.currentTime + 0.01;
    noise(ac, t, 0.06, 0.25, 3000);
    note(ac, t + 0.04, 88, 0.25, 0.14, 'square');
    note(ac, t + 0.1, 95, 0.5, 0.12, 'triangle');
  },
  flow: () => {
    const ac = on ? audio() : null;
    if (!ac) return;
    const t = ac.currentTime + 0.01;
    [72, 76, 79].forEach((m, i) => note(ac, t + i * 0.1, m, 0.3, 0.14, 'sawtooth'));
    [84, 88, 91].forEach(m => note(ac, t + 0.32, m, 0.9, 0.08, 'triangle'));
    noise(ac, t + 0.32, 0.25, 0.08, 6000);
  },
};

/* ---------------- the music ---------------- */

let musicTimer = 0;
let musicGain: GainNode | null = null;
// a cheerful pentatonic riff in C, two bars of eighths (-1 = rest), and a bass line under it
const RIFF = [72, 76, 79, -1, 81, 79, 76, -1, 74, 76, 79, 81, 84, -1, 81, 79];
const BASS = [48, -1, 55, -1, 52, -1, 55, -1, 50, -1, 57, -1, 55, -1, 52, -1];

export function setMusic(v: boolean) {
  musicOn = v;
  if (!v) stopMusic();
  else if (ctx) startMusic();
}

/** Starts the loop (browsers allow sound only after the first tap, so App calls this on one). */
export function startMusic() {
  if (!musicOn || musicTimer) return;
  const ac = audio();
  if (!ac || !master) return;
  musicGain = ac.createGain();
  musicGain.gain.value = 0.22;
  musicGain.connect(master);
  const beat = 0.19;
  let next = ac.currentTime + 0.1;
  let step = 0;
  const tick = () => {
    if (!musicGain) return;
    while (next < ac.currentTime + 0.6) {
      const i = step % 16;
      if (RIFF[i] > 0 && step % 64 < 48) note(ac, next, RIFF[i], 0.28, 0.12, 'sine', musicGain);
      if (BASS[i] > 0) note(ac, next, BASS[i], 0.35, 0.16, 'triangle', musicGain);
      noise(ac, next, 0.04, i % 2 ? 0.05 : 0.09, 7000, musicGain);
      next += beat;
      step++;
    }
  };
  tick();
  musicTimer = window.setInterval(tick, 200);
}

export function stopMusic() {
  window.clearInterval(musicTimer);
  musicTimer = 0;
  if (musicGain && ctx) {
    musicGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2);
    const g = musicGain;
    window.setTimeout(() => g.disconnect(), 800);
  }
  musicGain = null;
}
