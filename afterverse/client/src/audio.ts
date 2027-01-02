/** Alle Klänge werden zur Laufzeit erzeugt; es gibt keine Audiodateien. */
import { onSetting, settings } from './settings';

let ctx: AudioContext | null = null;
let master: GainNode;
let musicBus: GainNode;
let sfxBus: GainNode;
let noise: AudioBuffer;

function init(): AudioContext {
  if (ctx) return ctx;
  ctx = new AudioContext({ latencyHint: 'interactive' });
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 5;
  comp.connect(ctx.destination);
  master = ctx.createGain();
  master.connect(comp);
  musicBus = ctx.createGain();
  sfxBus = ctx.createGain();
  musicBus.connect(master);
  sfxBus.connect(master);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  volumes();
  return ctx;
}
function volumes() {
  if (!ctx) return;
  const at = ctx.currentTime;
  master.gain.setTargetAtTime(settings.master, at, 0.03);
  musicBus.gain.setTargetAtTime(settings.music * 0.55, at, 0.05);
  sfxBus.gain.setTargetAtTime(settings.sfx, at, 0.03);
}
onSetting((k) => (k === 'master' || k === 'music' || k === 'sfx') && volumes());
/** Browser erlauben Ton erst nach einer Eingabe. */
for (const e of ['pointerdown', 'keydown', 'touchend'] as const)
  addEventListener(e, () => {
    void init().resume();
    startMusic();
  }, { passive: true });
document.addEventListener('visibilitychange', () => {
  if (ctx) void (document.hidden ? ctx.suspend() : ctx.resume());
});

interface ToneOpts {
  type?: OscillatorType;
  to?: number;
  vol?: number;
  delay?: number;
  pan?: number;
  attack?: number;
  bus?: GainNode;
}
function out(vol: number, t0: number, dur: number, attack: number, pan: number, bus: GainNode) {
  const g = ctx!.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  if (pan) {
    const p = ctx!.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    g.connect(p).connect(bus);
  } else g.connect(bus);
  return g;
}
function tone(freq: number, dur: number, o: ToneOpts = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + (o.delay ?? 0);
  const osc = ctx.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
  osc.connect(out(o.vol ?? 0.2, t0, dur, o.attack ?? 0.003, o.pan ?? 0, o.bus ?? sfxBus));
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}
function hiss(dur: number, freq: number, o: ToneOpts & { q?: number; kind?: BiquadFilterType } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + (o.delay ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = o.kind ?? 'bandpass';
  f.frequency.setValueAtTime(freq, t0);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
  f.Q.value = o.q ?? 1;
  src.connect(f).connect(out(o.vol ?? 0.2, t0, dur, o.attack ?? 0.002, o.pan ?? 0, o.bus ?? sfxBus));
  src.start(t0, Math.random() * 0.5);
  src.stop(t0 + dur + 0.02);
}
const r = (a: number, b: number) => a + Math.random() * (b - a);

export const sfx = {
  hit(power: number, pan = 0) {
    const p = Math.min(1, power / 18);
    hiss(0.06 + p * 0.08, 2600 - p * 1400, { to: 500, vol: 0.35 + p * 0.3, pan, q: 0.7 });
    tone(r(170, 200) - p * 60, 0.1 + p * 0.16, { to: 48, type: 'triangle', vol: 0.45 + p * 0.4, pan });
    if (p > 0.55) tone(62, 0.35, { to: 30, vol: 0.6, pan });
  },
  block: (pan = 0) => (tone(r(520, 580), 0.09, { to: 300, type: 'square', vol: 0.09, pan }), hiss(0.06, 3200, { vol: 0.2, pan, q: 3 })),
  parry(pan = 0) {
    for (const [f, d] of [[1760, 0], [2637, 0.02], [3520, 0.05]] as const) tone(f, 0.5, { vol: 0.14, delay: d, pan });
    hiss(0.25, 6000, { vol: 0.15, pan, to: 2000 });
  },
  guardBreak: () => (hiss(0.4, 1800, { to: 200, vol: 0.5 }), tone(300, 0.4, { to: 60, type: 'sawtooth', vol: 0.2 })),
  swing: (pan = 0, heavy = false) => hiss(heavy ? 0.2 : 0.1, heavy ? 500 : 1100, { to: heavy ? 1600 : 2600, vol: heavy ? 0.16 : 0.09, pan, q: 1.6, attack: 0.02 }),
  jump: (pan = 0) => tone(220, 0.12, { to: 420, type: 'triangle', vol: 0.08, pan }),
  land: (pan = 0) => tone(110, 0.08, { to: 55, type: 'triangle', vol: 0.16, pan }),
  dash: (pan = 0) => hiss(0.16, 900, { to: 3200, vol: 0.14, pan, q: 1.2, attack: 0.02 }),
  grab: (pan = 0) => hiss(0.08, 700, { vol: 0.25, pan }),
  throwIt: (pan = 0) => hiss(0.22, 400, { to: 1800, vol: 0.2, pan, attack: 0.04 }),
  shoot: (pan = 0) => (tone(700, 0.18, { to: 180, type: 'sawtooth', vol: 0.1, pan }), hiss(0.15, 2000, { to: 600, vol: 0.14, pan })),
  special: (pan = 0) => (tone(180, 0.3, { to: 720, type: 'sawtooth', vol: 0.08, pan }), tone(360, 0.3, { to: 1080, vol: 0.09, pan, delay: 0.04 })),
  ult() {
    tone(55, 1, { to: 110, type: 'sawtooth', vol: 0.25, attack: 0.1 });
    for (const [i, f] of [220, 330, 440, 660].entries()) tone(f, 0.7, { type: 'triangle', vol: 0.1, delay: i * 0.05 });
    hiss(0.9, 300, { to: 5000, vol: 0.16, attack: 0.3 });
  },
  explode: (pan = 0) => (hiss(0.6, 900, { to: 80, vol: 0.6, pan, kind: 'lowpass' }), tone(90, 0.5, { to: 28, vol: 0.6, pan })),
  ko() {
    tone(70, 1.1, { to: 26, vol: 0.9 });
    hiss(0.9, 2400, { to: 90, vol: 0.5, kind: 'lowpass' });
    tone(1100, 0.8, { to: 200, type: 'triangle', vol: 0.12 });
  },
  hurt: (pan = 0) => hiss(0.2, 900, { to: 300, vol: 0.28, pan }),
  pickup: () => [660, 880, 1320].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.12, delay: i * 0.05 })),
  teleport: (pan = 0) => tone(1400, 0.2, { to: 200, vol: 0.12, pan }),
  pad: (pan = 0) => tone(200, 0.25, { to: 900, type: 'square', vol: 0.07, pan }),
  count: () => tone(440, 0.12, { type: 'square', vol: 0.08 }),
  go: () => [440, 660, 880].forEach((f) => tone(f, 0.4, { type: 'square', vol: 0.06 })),
  win: () => [392, 494, 587, 784].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.14, delay: i * 0.11 })),
  lose: () => [392, 349, 294, 220].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.12, delay: i * 0.14 })),
  click: () => tone(620, 0.05, { to: 880, type: 'triangle', vol: 0.07 }),
  hover: () => tone(900, 0.025, { vol: 0.018 }),
  back: () => tone(620, 0.06, { to: 380, type: 'triangle', vol: 0.07 }),
  coin: () => [988, 1319].forEach((f, i) => tone(f, 0.22, { type: 'square', vol: 0.05, delay: i * 0.07 })),
  notify: () => [740, 988].forEach((f, i) => tone(f, 0.18, { vol: 0.1, delay: i * 0.08 })),
  error: () => tone(180, 0.18, { type: 'square', vol: 0.07 }),
};

// ---------- Musik: kleiner Schrittsequenzer ----------
type Mood = 'menu' | 'fight' | 'off';
let mood: Mood = 'menu';
let step = 0;
let nextAt = 0;
let timer = 0;
/** Grundtöne je Takt (Halbtöne über A1). */
const CHORDS: Record<'menu' | 'fight', number[][]> = {
  menu: [[0, 7, 12, 15], [-4, 8, 12, 15], [3, 10, 15, 19], [-2, 5, 10, 14]],
  fight: [[0, 12, 15, 19], [0, 12, 14, 17], [-4, 8, 12, 15], [-2, 10, 14, 17]],
};
const hz = (n: number) => 55 * 2 ** (n / 12);
export function setMood(m: Mood) {
  if (m !== mood) step = 0;
  mood = m;
}
function startMusic() {
  if (timer || !ctx) return;
  nextAt = ctx.currentTime + 0.1;
  timer = window.setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    if (nextAt < ctx.currentTime - 0.5) nextAt = ctx.currentTime + 0.05;
    while (nextAt < ctx.currentTime + 0.18) {
      if (mood !== 'off' && settings.music > 0) beat(step, nextAt - ctx.currentTime);
      step++;
      nextAt += 60 / (mood === 'fight' ? 132 : 84) / 4;
    }
  }, 50);
}
function beat(s: number, delay: number) {
  const bus = musicBus;
  const i = s % 16;
  const bar = Math.floor(s / 16);
  const fight = mood === 'fight';
  const c = CHORDS[fight ? 'fight' : 'menu'][bar % 4]!;
  if (fight) {
    if (i % 4 === 0) tone(120, 0.2, { to: 38, vol: 0.5, delay, bus });
    if (i % 8 === 4) hiss(0.14, 1900, { vol: 0.24, delay, bus, q: 0.6 });
    if (i % 2 === 1) hiss(0.03, 8000, { vol: 0.07, delay, bus, q: 1 });
    if ([0, 3, 6, 8, 11, 14].includes(i)) tone(hz(c[0]!), 0.16, { type: 'sawtooth', vol: 0.15, delay, bus });
    if (bar % 8 > 3 && i % 2 === 0) tone(hz(c[1 + ((s >> 1) % 3)]! + 12), 0.12, { type: 'square', vol: 0.03, delay, bus });
  } else {
    if (i === 0) {
      for (const n of c) tone(hz(n + 12), 3, { type: 'triangle', vol: 0.045, attack: 0.8, delay, bus });
      tone(hz(c[0]!), 2.6, { vol: 0.2, attack: 0.05, delay, bus });
    }
    if (i % 4 === 2 || i === 7) tone(hz(c[(s * 5) % 4]! + 36), 0.9, { vol: 0.035, delay, bus });
    if (bar % 4 > 1 && i === 8) tone(90, 0.3, { to: 40, vol: 0.22, delay, bus });
  }
}
/** Gemeinsamer Kontext für den Sprachchat. */
export const audioContext = () => init();
