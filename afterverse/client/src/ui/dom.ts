import { sfx } from '../audio';
import { NetError, state, watch, type State } from '../net';
import { t } from '../settings';

type Child = Node | string | number | false | null | undefined | Child[];
type Props = Record<string, unknown>;
/** h('button.primary', { onclick }, 'Text') */
export function h<E extends HTMLElement = HTMLElement>(sel: string, ...args: (Props | Child)[]): E {
  const [tag, ...cls] = sel.split('.');
  const e = document.createElement(tag || 'div') as unknown as E;
  if (cls.length) e.className = cls.join(' ');
  const first = args[0];
  const props = first && typeof first === 'object' && !(first instanceof Node) && !Array.isArray(first) ? (args.shift() as Props) : {};
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'style') e.style.cssText = v as string;
    else if (k === 'class') e.className += ` ${v as string}`;
    else if (k in e && !k.includes('-') && k !== 'list') (e as unknown as Props)[k] = v;
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  append(e, args as Child[]);
  return e;
}
function append(e: HTMLElement, c: Child[]) {
  for (const x of c) {
    if (x === false || x === null || x === undefined) continue;
    if (Array.isArray(x)) append(e, x);
    else e.append(x instanceof Node ? x : String(x));
  }
}

const I: Record<string, string> = {
  back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6L6 18', play: 'M7 4.5v15l12-7.5z', gear: 'M12 8.5a3.5 3.5 0 100 7 3.5 3.5 0 000-7zM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1',
  users: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c.4-4 3-6 6.500-6s6.100 2 6.500 6M16 4.500a3.300 3.300 0 010 6.300M18 14.500c2 .8 3.200 2.600 3.500 5.500', chat: 'M4 5h16v11H10l-5 4v-4H4z', gift: 'M4 10h16v10H4zM3 6.500h18V10H3zM12 6.500V20M12 6.500C9 6.500 7.500 5.500 7.500 4S9.500 2 12 6.500zM12 6.500c3 0 4.500-1 4.500-2.500S14.500 2 12 6.500z',
  shard: 'M12 2.500l6 7-6 12-6-12zM6 9.500h12M12 2.500v19', mic: 'M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3zM5.500 11a6.500 6.500 0 0013 0M12 17.500V21', micoff: 'M9 6a3 3 0 016 0v5M9 9v2a3 3 0 004.500 2.600M5.500 11a6.500 6.500 0 0010 5.400M18.500 11c0 1-.2 1.900-.6 2.700M12 17.500V21M4 3l16 18',
  sound: 'M4 9.500h3.500L12 5.500v13l-4.500-4H4zM15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11', mute: 'M4 9.500h3.500L12 5.500v13l-4.500-4H4zM16 9.500l5 5M21 9.500l-5 5', check: 'M5 12.500l4.500 4.500L19 7', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', lock: 'M6.500 11h11v9h-11zM8.500 11V8a3.500 3.500 0 017 0v3', eye: 'M2.500 12s3.500-6.500 9.500-6.500S21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.200a2.800 2.800 0 100 5.600 2.800 2.800 0 000-5.600z',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1', trash: 'M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13M10.500 11v5.500M13.500 11v5.500', undo: 'M8 5L4 9l4 4M4 9h10a5.500 5.500 0 010 11h-3', redo: 'M16 5l4 4-4 4M20 9H10a5.500 5.500 0 000 11h3', pause: 'M8 5v14M16 5v14', film: 'M4 5h16v14H4zM8 5v14M16 5v14M4 9.500h4M4 14.500h4M16 9.500h4M16 14.500h4', crown: 'M4 18h16M4.500 15L3 7l5 3.500L12 5l4 5.500L21 7l-1.500 8z', send: 'M4 12l16-8-6 16-3-6.500z', block: 'M12 3a9 9 0 100 18 9 9 0 000-18zM5.800 5.800l12.400 12.400', flag: 'M6 21V4h11l-2.500 4L17 12H6', search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5', fist: 'M6 10V8a1.700 1.700 0 013.400 0M9.400 9V6.500a1.700 1.700 0 013.400 0V9M12.800 9V7a1.700 1.700 0 013.400 0v3M16.200 9.500a1.600 1.600 0 013 .8V14c0 4-2.700 6.500-6.500 6.500S6 18 6 14.500V10l4 .5c1.500.2 1.500 2.500 0 2.500H8.500',
  spark: 'M12 3v6M12 15v6M3 12h6M15 12h6M6 6l3.500 3.500M14.500 14.500L18 18M18 6l-3.500 3.500M9.500 14.500L6 18', skull: 'M12 3a8 8 0 00-8 8c0 3 1.500 5 3.500 6v3.500h9V17c2-1 3.500-3 3.500-6a8 8 0 00-8-8zM9 10.500v2M15 10.500v2M12 15v1.500', shield: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z', chain: 'M9.500 14.500l5-5M8 11l-2.500 2.500a3.500 3.500 0 005 5L13 16M11 8l2.500-2.500a3.500 3.500 0 015 5L16 13', grip: 'M7 4v9a5 5 0 0010 0V4M4 20h16M12 18v2', flame: 'M12 3c1 4 5 5.500 5 10.500A5 5 0 0112 21a5 5 0 01-5-5c0-3 2-4 2-6.500 1.500.5 2.500 1.500 3 3 .5-3-1-6 0-9.500z', globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18', zone: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 100 8 4 4 0 000-8z', cup: 'M7 4h10v6a5 5 0 01-10 0zM7 6H4c0 3 1 5 3.500 5M17 6h3c0 3-1 5-3.500 5M12 15v3M8 20.500h8', medal: 'M12 10a5.500 5.500 0 100 11 5.500 5.500 0 000-11zM8.500 11L5 3h5l2 5 2-5h5l-3.500 8', gem: 'M7 4h10l4 5.500L12 21 3 9.500zM3 9.500h18M9 9.500L12 21l3-11.500L12 4z', star: 'M12 3l2.700 6 6.300.700-4.700 4.300 1.300 6.500-5.600-3.300-5.600 3.300 1.300-6.500L3 9.700 9.300 9z', link: 'M8.500 12a3 3 0 100-.1M15.500 12a3 3 0 100-.1M9 20c-3.500-1-5.500-3.500-6-7M15 20c3.500-1 5.500-3.500 6-7', compass: 'M12 3a9 9 0 100 18 9 9 0 000-18zM15.500 8.500l-2 5-5 2 2-5z', chest: 'M4 10c0-3 2-5 4-5h8c2 0 4 2 4 5v9H4zM4 11.500h16M10.500 10.500h3v4h-3z', bolt: 'M13 3L5 13.500h6L10 21l8-10.500h-6z', hand: 'M6 12l3 3 9-9', dice: 'M5 5h14v14H5zM9 9v.1M15 15v.1M12 12v.1', move: 'M12 3v18M3 12h18M12 3l-2.500 2.500M12 3l2.500 2.500M12 21l-2.500-2.500M12 21l2.500-2.500M3 12l2.500-2.500M3 12l2.500 2.500M21 12l-2.500-2.500M21 12l-2.500 2.500', share: 'M12 15V4M8 7.500L12 3.500l4 4M5 12v8h14v-8', bot: 'M5 9h14v10H5zM12 9V5M12 5a1 1 0 100-.1M9 13v1.500M15 13v1.500M2.500 13v3M21.500 13v3', up: 'M12 20V5M5.500 11.500L12 5l6.500 6.500', dash: 'M4 7l5 5-5 5M10 7l5 5-5 5M16 7l5 5-5 5', more: 'M5 12h.1M12 12h.1M19 12h.1', next: 'M9 5l7 7-7 7', door: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9', restart: 'M5 12a7 7 0 107-7c-2.500 0-4.500 1.200-6 3M6 3.500V8h4.500', edit: 'M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z', select: 'M6 3l13 8-6 1.500L10 19z', frame: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  wifi: 'M3 9.500a13 13 0 0118 0M6 13a8.500 8.500 0 0112 0M9 16.300a4.300 4.300 0 016 0M12 19.500v.1',
};
export function icon(name: string, cls = ''): SVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', `ic ${cls}`);
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', I[name] ?? I.spark!);
  s.append(p);
  return s;
}

/** Schaltfläche mit Ton. Läuft eine Anfrage, ist sie gesperrt; Fehler erscheinen als Hinweis. */
export function button(cls: string, content: Child | Child[], run: (e: Event) => unknown, props: Props = {}): HTMLButtonElement {
  const b = h<HTMLButtonElement>(`button${cls ? `.${cls.split(' ').join('.')}` : ''}`, { type: 'button', ...props }, content);
  b.addEventListener('click', async (e) => {
    sfx.click();
    const r = attempt(() => run(e));
    if (r instanceof Promise) {
      b.disabled = true;
      await r;
      b.disabled = Boolean(props.disabled);
    }
  });
  return b;
}
/** Führt etwas aus und zeigt Fehler als Hinweis an. */
export function attempt<T>(f: () => T): T | Promise<unknown> | undefined {
  const bad = (e: unknown) => {
    if (!(e instanceof NetError)) console.error(e);
    toast(e instanceof Error ? e.message : String(e), 'bad');
  };
  try {
    const r = f();
    return r instanceof Promise ? r.catch(bad) : r;
  } catch (e) {
    bad(e);
  }
}

let toasts: HTMLElement | null = null;
export function toast(text: string, kind: 'info' | 'good' | 'bad' = 'info', action?: { label: string; run: () => unknown }, ms = 4200) {
  toasts ??= document.body.appendChild(h('div.toasts', { role: 'status', 'aria-live': 'polite' }));
  const close = () => {
    e.classList.add('out');
    setTimeout(() => e.remove(), 250);
  };
  const e = h(`div.toast.${kind}`, h('span', text), action && button('small primary', action.label, () => (close(), action.run())));
  toasts.append(e);
  while (toasts.children.length > 3) toasts.firstElementChild!.remove();
  (kind === 'bad' ? sfx.error : sfx.notify)();
  setTimeout(close, action ? 15_000 : ms);
}

export function modal(title: string, body: Child, actions: Child[] = [], cls = ''): { el: HTMLElement; close: () => void } {
  const before = document.activeElement as HTMLElement | null;
  const close = () => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 180);
    modals.splice(modals.indexOf(close), 1);
    before?.focus?.();
  };
  const el = h(`div.modal${cls ? `.${cls}` : ''}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, onclick: (e: Event) => e.target === el && close() },
    h('div.sheet.glass', h('header', h('h2', title), button('icon', icon('close'), close, { 'aria-label': t('Schließen', 'Close') })), h('div.body', body), actions.length > 0 && h('footer', actions)));
  document.body.append(el);
  modals.push(close);
  (el.querySelector<HTMLElement>('input, footer .primary, footer button') ?? el.querySelector<HTMLElement>('button'))?.focus();
  return { el, close };
}
const modals: (() => void)[] = [];
export const closeTopModal = () => {
  const c = modals.at(-1);
  c?.();
  return Boolean(c);
};
export function confirmBox(title: string, text: string, yes: string, run: () => unknown, danger = false) {
  const m = modal(title, h('p', text), [button('', t('Abbrechen', 'Cancel'), () => m.close()), button(danger ? 'danger' : 'primary', yes, async () => {
    await run();
    m.close();
  })]);
}

/** Container, der sich bei Änderungen am gemeinsamen Zustand neu aufbaut und den Fokus behält. */
export function live(sel: string, keys: (keyof State)[], render: () => Child | Child[]): HTMLElement {
  const e = h(sel);
  const draw = () => {
    const a = document.activeElement as HTMLElement | null;
    const k = a && e.contains(a) ? a.dataset.k : undefined;
    const top = [...e.querySelectorAll<HTMLElement>('[data-scroll]')].map((x) => x.scrollTop);
    e.replaceChildren();
    append(e, [render()]);
    if (k) e.querySelector<HTMLElement>(`[data-k="${CSS.escape(k)}"]`)?.focus();
    e.querySelectorAll<HTMLElement>('[data-scroll]').forEach((x, i) => (x.scrollTop = top[i] ?? 0));
  };
  draw();
  let seen = false;
  const stop = watch((k) => {
    if (e.isConnected) seen = true;
    else if (seen) return stop();
    if (keys.includes(k)) draw();
  });
  (e as unknown as { redraw: () => void }).redraw = draw;
  return e;
}
export const redraw = (e: HTMLElement) => (e as unknown as { redraw: () => void }).redraw();

export function tabs<T extends string>(items: [T, string][], cur: T, pick: (k: T) => void): HTMLElement {
  return h('div.tabs', { role: 'tablist' }, items.map(([k, label]) => button(k === cur ? 'tab on' : 'tab', label, () => pick(k), { role: 'tab', 'aria-selected': String(k === cur), 'data-k': `tab-${k}` })));
}
/** Lädt Daten und zeigt währenddessen bzw. bei Fehlern einen passenden Zustand. */
export function load<T>(sel: string, get: () => Promise<T>, render: (d: T) => Child | Child[]): HTMLElement {
  const e = h(sel);
  const run = () => {
    e.replaceChildren(h('div.loading', h('i'), h('i'), h('i')));
    get().then(
      (d) => {
        e.replaceChildren();
        append(e, [render(d)]);
      },
      (x: Error) => e.replaceChildren(empty(x.message, button('small', t('Erneut versuchen', 'Try again'), run))),
    );
  };
  run();
  (e as unknown as { redraw: () => void }).redraw = run;
  return e;
}
export const empty = (text: string, ...more: Child[]) => h('div.empty', h('p', text), more);
/** Für Ansichten, die einen Server brauchen. */
export const online = () => state.status === 'online' && state.me !== null;
export function field(label: string, control: Child, hint?: string) {
  return h('label.field', h('span', label), control, hint && h('small', hint));
}
