import { onBack } from '../input';
import { sfx } from '../audio';
import { closeTopModal, h } from './dom';

export interface Screen {
  el: HTMLElement;
  dispose?: () => void;
  /** Eigenes Verhalten der Zurück-Taste; true = erledigt. */
  back?: () => boolean;
}
type Factory = (p?: any) => Screen;
const screens = new Map<string, Factory>();
export const register = (name: string, f: Factory) => void screens.set(name, f);
let cur: { name: string; p: unknown; s: Screen } | null = null;
const stack: { name: string; p: unknown }[] = [];
let root: HTMLElement;
export const mount = (e: HTMLElement) => void (root = e);
export const current = () => cur?.name ?? '';

export function go(name: string, p?: unknown, o: { replace?: boolean; back?: boolean } = {}) {
  const f = screens.get(name);
  if (!f) throw new Error(`Unbekannter Bildschirm: ${name}`);
  while (closeTopModal());
  if (cur && !o.replace && !o.back && cur.name !== name) stack.push({ name: cur.name, p: cur.p });
  if (o.back && stack.at(-1)?.name === name) stack.pop();
  if (name === 'home') stack.length = 0;
  const old = cur;
  old?.s.dispose?.();
  if (old) {
    old.s.el.classList.add('leave');
    old.s.el.inert = true;
    setTimeout(() => old.s.el.remove(), 260);
  }
  const s = f(p);
  s.el.classList.add('screen', o.back ? 'from-left' : 'from-right');
  s.el.dataset.screen = name;
  root.append(s.el);
  cur = { name, p, s };
  document.body.dataset.screen = name;
}
export function back() {
  if (closeTopModal()) return;
  if (cur?.s.back?.()) return;
  sfx.back();
  const p = stack.pop();
  if (p) go(p.name, p.p, { back: true });
  else if (cur?.name !== 'home') go('home', undefined, { back: true });
}
/** Aktuellen Bildschirm neu aufbauen (Sprachwechsel). */
export const refresh = () => cur && go(cur.name, cur.p, { replace: true });
onBack(back);
export const view = (...c: Parameters<typeof h>[1][]) => h('section', ...c);
