/** Lokale Einstellungen mit Benachrichtigung bei Änderungen. */
import { BTN } from '@afterverse/shared';

export type Lang = 'de' | 'en';
export type Quality = 'low' | 'medium' | 'high';
export const ACTIONS = ['left', 'right', 'down', 'jump', 'punch', 'kick', 'heavy', 'block', 'dash', 'grab', 'special', 'ult'] as const;
export type Action = (typeof ACTIONS)[number];
export const ACTION_BIT: Record<Action, number> = {
  left: BTN.LEFT, right: BTN.RIGHT, down: BTN.DOWN, jump: BTN.JUMP, punch: BTN.PUNCH, kick: BTN.KICK, heavy: BTN.HEAVY, block: BTN.BLOCK, dash: BTN.DASH, grab: BTN.GRAB, special: BTN.SPECIAL, ult: BTN.ULT,
};
export type KeyMap = Record<Action, string>;
export type PadMap = Record<Exclude<Action, 'left' | 'right' | 'down'>, number>;

export const DEFAULT_KEYS: [KeyMap, KeyMap] = [
  { left: 'KeyA', right: 'KeyD', down: 'KeyS', jump: 'KeyW', punch: 'KeyJ', kick: 'KeyK', heavy: 'KeyL', block: 'Space', dash: 'ShiftLeft', grab: 'KeyU', special: 'KeyI', ult: 'KeyO' },
  { left: 'ArrowLeft', right: 'ArrowRight', down: 'ArrowDown', jump: 'ArrowUp', punch: 'Numpad1', kick: 'Numpad2', heavy: 'Numpad3', block: 'Numpad0', dash: 'NumpadDecimal', grab: 'Numpad4', special: 'Numpad5', ult: 'Numpad6' },
];
/** Standard-Mapping: 0=A 1=B 2=X 3=Y 4=LB 5=RB 6=LT 7=RT */
export const DEFAULT_PAD: PadMap = { jump: 0, punch: 2, kick: 1, heavy: 3, block: 6, dash: 5, grab: 4, special: 7, ult: 11 };

export interface Settings {
  quality: Quality;
  fps: 0 | 30 | 60 | 120;
  /** Renderauflösung in Prozent der Gerätepixel. */
  resolution: 50 | 75 | 100;
  showFps: boolean;
  master: number;
  music: number;
  sfx: number;
  voice: number;
  micDevice: string;
  micGain: number;
  keys: [KeyMap, KeyMap];
  pad: PadMap;
  touchScale: number;
  touchOpacity: number;
  touchSwap: boolean;
  vibration: boolean;
  lang: Lang;
  reducedMotion: boolean;
  shake: number;
  flashes: boolean;
  colorblind: boolean;
  contrast: boolean;
  textScale: number;
  captions: boolean;
  server: string;
}
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const DEFAULTS: Settings = {
  quality: 'high', fps: 60, resolution: 100, showFps: false, master: 0.8, music: 0.5, sfx: 0.9, voice: 1, micDevice: '', micGain: 1, keys: structuredClone(DEFAULT_KEYS), pad: { ...DEFAULT_PAD },
  touchScale: 1, touchOpacity: 0.75, touchSwap: false, vibration: true, lang: navigator.language.startsWith('de') ? 'de' : 'en', reducedMotion: calm, shake: calm ? 0.3 : 1, flashes: !calm,
  colorblind: false, contrast: false, textScale: 1, captions: false, server: '',
};
const KEY = 'afterverse.settings';
function load(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    const merged = { ...structuredClone(DEFAULTS), ...s };
    merged.keys = [0, 1].map((i) => ({ ...DEFAULT_KEYS[i as 0], ...s.keys?.[i as 0] })) as Settings['keys'];
    merged.pad = { ...DEFAULT_PAD, ...s.pad };
    return merged;
  } catch {
    return structuredClone(DEFAULTS);
  }
}
export const settings: Settings = load();
const subs = new Set<(k: keyof Settings) => void>();
export function setSetting<K extends keyof Settings>(k: K, v: Settings[K]) {
  settings[k] = v;
  localStorage.setItem(KEY, JSON.stringify(settings));
  subs.forEach((f) => f(k));
}
export const onSetting = (f: (k: keyof Settings) => void) => (subs.add(f), () => void subs.delete(f));

/** Text in der gewählten Sprache. */
export const t = (de: string, en: string) => (settings.lang === 'de' ? de : en);
export const tt = (p: readonly [string, string]) => p[settings.lang === 'de' ? 0 : 1];
export const num = (n: number) => n.toLocaleString(settings.lang === 'de' ? 'de-DE' : 'en-US');
