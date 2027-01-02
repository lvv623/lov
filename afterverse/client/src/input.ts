/** Tastatur, Gamepad und Touch → Bitmaske pro Tick. */
import { BTN } from '@afterverse/shared';
import { ACTIONS, ACTION_BIT, settings, type Action, type PadMap } from './settings';

const down = new Set<string>();
/** Kurz angetippte Tasten zwischen zwei Ticks nicht verlieren. */
const tapped = new Set<string>();
let capture: ((code: string) => void) | null = null;
let padCapture: ((button: number) => void) | null = null;
export type Device = 'keyboard' | 'gamepad' | 'touch';
let device: Device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard';
const deviceSubs = new Set<(d: Device) => void>();
export const currentDevice = () => device;
export const onDevice = (f: (d: Device) => void) => (deviceSubs.add(f), () => void deviceSubs.delete(f));
function use(d: Device) {
  if (d === device) return;
  device = d;
  deviceSubs.forEach((f) => f(d));
}
const typing = () => {
  const e = document.activeElement;
  return e instanceof HTMLInputElement && e.type !== 'range' && e.type !== 'checkbox' || e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement;
};
/** Solange ein Kampf läuft, gehören die Tasten dem Spiel. */
let inGame = false;
export function setInGame(v: boolean) {
  inGame = v;
  down.clear();
  tapped.clear();
  touch.mask = 0;
  touch.taps = 0;
}

addEventListener('keydown', (e) => {
  if (capture) {
    e.preventDefault();
    e.stopPropagation();
    const c = capture;
    capture = null;
    c(e.code);
    return;
  }
  if (typing()) return;
  if (inGame && (settings.keys.some((m) => Object.values(m).includes(e.code)) || e.code === 'Tab')) e.preventDefault();
  if (!e.repeat) {
    down.add(e.code);
    tapped.add(e.code);
  }
  use('keyboard');
}, true);
addEventListener('keyup', (e) => down.delete(e.code));
addEventListener('blur', () => down.clear());
addEventListener('pointerdown', (e) => e.pointerType === 'touch' && use('touch'), true);

export const captureKey = (f: ((code: string) => void) | null) => void (capture = f);
export const capturePad = (f: ((b: number) => void) | null) => void (padCapture = f);

/** Zustand der Bildschirmtasten; gesetzt von ui/touch.ts. */
export const touch = { mask: 0, taps: 0 };

function keyMask(player: 0 | 1): number {
  const k = settings.keys[player];
  let m = 0;
  for (const a of ACTIONS) if (down.has(k[a]) || tapped.has(k[a])) m |= ACTION_BIT[a];
  return m;
}
const pads = () => [...(navigator.getGamepads?.() ?? [])].filter((p): p is Gamepad => Boolean(p?.connected));
function padMask(p: Gamepad | undefined): number {
  if (!p) return 0;
  const b = (i: number) => p.buttons[i]?.pressed || (p.buttons[i]?.value ?? 0) > 0.5;
  const [x = 0, y = 0] = p.axes;
  let m = 0;
  if (x < -0.4 || b(14)) m |= BTN.LEFT;
  if (x > 0.4 || b(15)) m |= BTN.RIGHT;
  if (y > 0.55 || b(13)) m |= BTN.DOWN;
  if (b(12)) m |= BTN.JUMP;
  for (const a of Object.keys(settings.pad) as (keyof PadMap)[]) if (b(settings.pad[a])) m |= ACTION_BIT[a as Action];
  if (m) use('gamepad');
  return m;
}
/** Eingabe für Spieler 1 oder 2. Im lokalen Duell bekommt ein einzelnes Gamepad Spieler 2. */
export function sample(player: 0 | 1, versus = false): number {
  if (!inGame || typing()) return 0;
  const list = pads();
  const pad = !versus ? list[0] : list.length > 1 ? list[player] : player === 1 ? list[0] : undefined;
  let m = keyMask(player) | padMask(pad);
  if (player === 0) {
    m |= touch.mask | touch.taps;
    touch.taps = 0;
  }
  // Im Einzelspiel funktionieren auch die Pfeiltasten.
  if (player === 0 && !versus) for (const [code, bit] of ARROWS) if (down.has(code)) m |= bit;
  for (const a of ACTIONS) tapped.delete(settings.keys[player][a]);
  return m;
}
const ARROWS = [['ArrowLeft', BTN.LEFT], ['ArrowRight', BTN.RIGHT], ['ArrowUp', BTN.JUMP], ['ArrowDown', BTN.DOWN]] as const;

// ---------- Menübedienung per Gamepad und Pfeiltasten ----------
let backHandler: () => void = () => {};
export const onBack = (f: () => void) => void (backHandler = f);
let menuHandler: () => void = () => {};
/** Start-Taste im Spiel. */
export const onMenu = (f: () => void) => void (menuHandler = f);

const visible = (e: HTMLElement) => {
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden';
};
export function moveFocus(dx: number, dy: number) {
  const scope = [...document.querySelectorAll<HTMLElement>('.modal')].at(-1) ?? document.querySelector<HTMLElement>('.screen:not(.leave)') ?? document.querySelector<HTMLElement>('#ui')!;
  const all = [...scope.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input, select, [tabindex="0"]')].filter(visible);
  const cur = document.activeElement instanceof HTMLElement && all.includes(document.activeElement) ? document.activeElement : null;
  // Erster Fokus: die Hauptaktion, nicht der Zurück-Knopf in der Kopfzeile.
  if (!cur) return (all.find((e) => e.matches('.main')) ?? all.find((e) => e.matches('.primary')) ?? all[0])?.focus();
  const a = cur.getBoundingClientRect();
  const [ax, ay] = [a.x + a.width / 2, a.y + a.height / 2];
  let best: HTMLElement | null = null;
  let bd = Infinity;
  for (const e of all) {
    if (e === cur) continue;
    const r = e.getBoundingClientRect();
    const x = r.x + r.width / 2 - ax;
    const y = r.y + r.height / 2 - ay;
    const along = x * dx + y * dy;
    if (along < 6) continue;
    const d = along + Math.abs(x * dy) * 2.2 + Math.abs(y * dx) * 2.2;
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  best?.focus();
  best?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
addEventListener('keydown', (e) => {
  if (e.defaultPrevented || e.isComposing) return;
  if (e.code === 'Escape') {
    if (inGame) menuHandler();
    else backHandler();
    return;
  }
  if (inGame || typing() || (document.activeElement as HTMLInputElement)?.type === 'range') return;
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
  if (d) {
    e.preventDefault();
    moveFocus(d[0]!, d[1]!);
  }
});
let padPrev = 0;
let padRepeat = 0;
function pollMenuPad() {
  const p = pads()[0];
  if (p) {
    let bits = 0;
    p.buttons.forEach((b, i) => b.pressed && (bits |= 1 << i));
    const [x = 0, y = 0] = p.axes;
    if (x < -0.5) bits |= 1 << 14;
    if (x > 0.5) bits |= 1 << 15;
    if (y < -0.5) bits |= 1 << 12;
    if (y > 0.5) bits |= 1 << 13;
    const fresh = bits & ~padPrev;
    if (fresh && padCapture) {
      const c = padCapture;
      padCapture = null;
      c(31 - Math.clz32(fresh & -fresh));
    } else if (inGame) {
      if (fresh & (1 << 9)) menuHandler();
    } else if (!padCapture) {
      const dirs = bits & 0xf000;
      const now = performance.now();
      if (dirs && (fresh & dirs || now > padRepeat)) {
        padRepeat = now + (fresh & dirs ? 380 : 120);
        moveFocus(dirs & (1 << 14) ? -1 : dirs & (1 << 15) ? 1 : 0, dirs & (1 << 12) ? -1 : dirs & (1 << 13) ? 1 : 0);
        use('gamepad');
      }
      if (fresh & 1) (document.activeElement as HTMLElement | null)?.click();
      if (fresh & 2) backHandler();
    }
    padPrev = bits;
  }
  requestAnimationFrame(pollMenuPad);
}
requestAnimationFrame(pollMenuPad);

const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'L3', 'R3', '↑', '↓', '←', '→', 'Home'];
export const padName = (i: number) => PAD_NAMES[i] ?? `#${i}`;
export function keyName(code: string): string {
  const fixed: Record<string, string> = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ShiftLeft: 'Shift', ShiftRight: 'Shift R', ControlLeft: 'Ctrl', ControlRight: 'Ctrl R', NumpadDecimal: 'Num ,', NumpadEnter: 'Num ↵', Space: settings.lang === 'de' ? 'Leertaste' : 'Space' };
  return fixed[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
}
