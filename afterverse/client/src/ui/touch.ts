/** Bildschirmsteuerung: schwebender Stick links, Aktionstasten im Bogen rechts. */
import { BTN, CHARACTERS, type Fighter } from '@afterverse/shared';
import { haptic } from '../game/haptics';
import { touch } from '../input';
import { ACTION_BIT, onSetting, settings, type Action } from '../settings';
import { ACTION_NAME } from './common';
import { h, icon } from './dom';

/** Position (rem ab der rechten unteren Ecke) und Größe. */
export const PADS: [Action, number, number, number, string][] = [
  ['punch', 7.4, 2, 5.2, 'fist'], ['kick', 2, 5.2, 4.8, 'bolt'], ['heavy', 7.7, 7.9, 4.4, 'flame'], ['jump', 2, 10.6, 4.2, 'up'], ['block', 13.2, 1.4, 4.2, 'shield'], ['dash', 12.9, 6.4, 3.8, 'dash'], ['grab', 7.4, 12.8, 3.6, 'grip'], ['special', 12.6, 11, 4, 'spark'], ['ult', 2, 15.4, 4, 'star'],
];
export interface TouchPad {
  el: HTMLElement;
  update(f: Fighter | undefined): void;
  dispose(): void;
}
export function touchControls(): TouchPad {
  const knob = h('i.knob');
  const base = h('div.stick', knob);
  const zone = h('div.stickzone', base);
  const btns = {} as Record<Action, HTMLElement>;
  const el = h('div.touch', zone, PADS.map(([a, x, y, s, ic]) => (btns[a] = h(`div.tbtn.t-${a}`, { style: `--x:${x};--y:${y};--s:${s}`, role: 'button', 'aria-label': ACTION_NAME[a]() }, icon(ic), a === 'special' || a === 'ult' ? h('i.cd') : null))));
  const apply = () => {
    el.style.setProperty('--ts', String(settings.touchScale));
    el.style.setProperty('--to', String(settings.touchOpacity));
    el.classList.toggle('swap', settings.touchSwap);
  };
  apply();
  const off = onSetting(apply);

  // ---- Stick
  let id = -1;
  let ox = 0;
  let oy = 0;
  let dirs = 0;
  const DIRS = BTN.LEFT | BTN.RIGHT | BTN.DOWN | BTN.JUMP;
  const move = (e: PointerEvent) => {
    const r = base.offsetWidth / 2 || 50;
    const dx = (e.clientX - ox) / r;
    const dy = (e.clientY - oy) / r;
    const l = Math.max(1, Math.hypot(dx, dy));
    knob.style.transform = `translate(${(dx / l) * r * 0.62}px, ${(dy / l) * r * 0.62}px)`;
    dirs = (dx < -0.28 ? BTN.LEFT : dx > 0.28 ? BTN.RIGHT : 0) | (dy > 0.55 ? BTN.DOWN : 0) | (dy < -0.68 ? BTN.JUMP : 0);
    touch.mask = (touch.mask & ~DIRS) | dirs | (jumpHeld ? BTN.JUMP : 0);
  };
  let jumpHeld = false;
  zone.addEventListener('pointerdown', (e) => {
    if (id >= 0) return;
    id = e.pointerId;
    zone.setPointerCapture(id);
    const r = zone.getBoundingClientRect();
    const half = base.offsetWidth / 2;
    ox = Math.max(r.left + half, Math.min(r.right - half, e.clientX));
    oy = Math.max(r.top + half, Math.min(r.bottom - half * 0.9, e.clientY));
    base.style.transform = `translate(${ox - r.left - half}px, ${oy - r.top - half}px)`;
    base.classList.add('on');
    move(e);
  });
  zone.addEventListener('pointermove', (e) => e.pointerId === id && move(e));
  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = -1;
    knob.style.transform = base.style.transform = '';
    base.classList.remove('on');
    touch.mask &= ~DIRS | (jumpHeld ? BTN.JUMP : 0);
  };
  zone.addEventListener('pointerup', up);
  zone.addEventListener('pointercancel', up);

  // ---- Tasten: der Finger darf von Taste zu Taste gleiten.
  const held = new Map<number, Action>();
  const sync = () => {
    let m = touch.mask & DIRS & (jumpHeld ? ~BTN.JUMP : ~0);
    const on = new Set(held.values());
    jumpHeld = on.has('jump');
    for (const a of on) m |= ACTION_BIT[a];
    touch.mask = m | (id >= 0 ? dirs : 0);
    for (const [a] of PADS) btns[a].classList.toggle('on', on.has(a));
  };
  const press = (pid: number, a: Action) => {
    held.set(pid, a);
    touch.taps |= ACTION_BIT[a];
    haptic('light');
    sync();
  };
  for (const [a] of PADS) {
    btns[a].addEventListener('pointerdown', (e) => {
      e.preventDefault();
      btns[a].releasePointerCapture?.(e.pointerId);
      press(e.pointerId, a);
    });
  }
  const slide = (e: PointerEvent) => {
    const cur = held.get(e.pointerId);
    if (!cur) return;
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.tbtn');
    const a = PADS.find(([x]) => btns[x] === hit)?.[0];
    if (a && a !== cur) press(e.pointerId, a);
  };
  const end = (e: PointerEvent) => held.delete(e.pointerId) && sync();
  addEventListener('pointermove', slide);
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  el.addEventListener('contextmenu', (e) => e.preventDefault());

  let cd = -1;
  let met = -1;
  return {
    el,
    update(f) {
      if (!f) return;
      const c = Math.round((f.cd / CHARACTERS[f.ch]!.specialCd) * 100);
      if (c !== cd) {
        cd = c;
        btns.special.style.setProperty('--p', `${100 - c}%`);
        btns.special.classList.toggle('ready', c <= 0);
      }
      const m = Math.round(f.met);
      if (m !== met) {
        met = m;
        btns.ult.style.setProperty('--p', `${m}%`);
        btns.ult.classList.toggle('ready', m >= 100);
      }
    },
    dispose() {
      off();
      removeEventListener('pointermove', slide);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      touch.mask = touch.taps = 0;
    },
  };
}
