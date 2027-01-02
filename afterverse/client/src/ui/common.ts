/** Bausteine, die mehrere Bildschirme verwenden. */
import { ACHIEVEMENTS, CHARACTERS, MAPS, MAP_NAMES_EN, MODE_INFO, MOVES, MOVE_ID, levelOf, tierOf, type Mode, type OnlineMode, type PublicProfile, type Stats } from '@afterverse/shared';
import { portrait } from '../game/rig';
import { state } from '../net';
import { currentDevice, keyName, padName } from '../input';
import { num, settings, t, tt, type Action } from '../settings';
import { button, h, icon, live, modal, toast } from './dom';
import { back, go } from './router';

export const MODE_NAME: Record<Mode, () => string> = {
  duel: () => t('Duell', 'Duel'), team2: () => '2v2', team3: () => '3v3', ffa: () => t('Jeder gegen jeden', 'Free for all'), royale: () => 'Battle Royale', training: () => t('Training', 'Training'),
};
export const MODE_TEXT: Record<OnlineMode, () => string> = {
  duel: () => t('Ein Gegner, zwei Rundensiege.', 'One opponent, first to two rounds.'),
  team2: () => t('Zwei Teams zu zweit. Wer alle ausschaltet, holt die Runde.', 'Two teams of two. Knock out the other side to take the round.'),
  team3: () => t('Sechs Kämpfer, zwei Teams, volle Arena.', 'Six fighters, two teams, one crowded arena.'),
  ffa: () => t('Bis zu sechs Spieler. Wer zuerst zehn K. o. schafft, gewinnt.', 'Up to six players. First to ten knockouts wins.'),
  royale: () => t('Bis zu zwölf Spieler, ein Leben, und die Zone schließt sich.', 'Up to twelve players, one life, and the zone closes in.'),
};
export const mapLabel = (id: string, name: string) => (id === 'random' ? t('Zufällige Map', 'Random map') : settings.lang === 'en' && MAPS[id] ? MAP_NAMES_EN[id]! : name);
/** Mitgelieferte Maps werden im Verlauf unter ihrem deutschen Namen gespeichert. */
export const mapTitle = (name: string) => {
  const id = Object.keys(MAPS).find((k) => MAPS[k]!.name === name);
  return id ? mapLabel(id, name) : name;
};
export const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
export const avatar = (p: Pick<PublicProfile, 'ch' | 'skin'>, cls = '') => h<HTMLImageElement>(`img.avatar${cls ? `.${cls}` : ''}`, { src: portrait(p.ch, p.skin), alt: '', draggable: false, style: `--glow:${hex(CHARACTERS[p.ch]?.skins[p.skin]?.glow ?? 0x9d7bff)}` });
export const badgeIcon = (id: string | null | undefined) => {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  return a ? h('span.badge', { title: tt(a.name) }, icon(a.icon)) : null;
};
export const tierTag = (rating: number, withNumber = true) => {
  const tier = tierOf(rating);
  return h('span.tier', { style: `--c:${tier.color}` }, h('i'), tt(tier.name), withNumber && h('b', num(rating)));
};
export const shards = (n: number) => h('span.shards', icon('shard'), num(n));

/** Kopfzeile mit Zurück-Taste und Kontostand. */
export function bar(title: string, ...extra: (Node | false | null | undefined)[]): HTMLElement {
  return h('header.bar', button('icon back', icon('back'), back, { 'aria-label': t('Zurück', 'Back') }), h('h1', title), h('div.gap'), extra, statusChip(), live('div.wallet', ['me'], () => state.me && shards(state.me.shards)));
}
export const statusChip = () =>
  live('div.conn', ['status', 'queue'], () =>
    state.queue
      ? button('small queue', [h('i.pulse'), t('Suche läuft', 'Searching')], () => go('play'), { 'data-k': 'queue' })
      : state.status === 'online' ? null : h('span.offline', icon('wifi'), state.status === 'connecting' ? t('Verbinde …', 'Connecting …') : t('Offline', 'Offline')));

/** Hinweis statt einer leeren Seite, wenn der Server fehlt. */
export function needOnline(what: string): HTMLElement {
  return h('div.empty', icon('wifi', 'big'), h('p', what), state.needLogin ? button('primary', t('Anmelden', 'Sign in'), () => go('login')) : button('', t('Einstellungen', 'Settings'), () => go('settings', { tab: 'account' })));
}
/** Zeigt Inhalt nur mit Verbindung und baut ihn bei Änderungen neu auf. */
export const gated = (sel: string, what: () => string, render: () => Node | (Node | null | false)[]) => {
  let on = state.status === 'online' && !!state.me;
  const e = h(sel);
  const draw = () => e.replaceChildren(...(on ? [render()].flat().filter((x): x is Node => Boolean(x)) : [needOnline(what())]));
  draw();
  const w = live('span.hidden', ['status', 'me'], () => {
    const now = state.status === 'online' && !!state.me;
    if (now !== on) {
      on = now;
      queueMicrotask(draw);
    }
    return null;
  });
  return h('div.gate', w, e);
};

export const owns = (ch: number) => {
  const c = CHARACTERS[ch]!;
  return c.price === 0 || Boolean(state.me && (state.me.items.includes(c.id) || state.me.level >= c.level));
};
export const ownsSkin = (ch: number, skin: number) => {
  const s = CHARACTERS[ch]?.skins[skin];
  return Boolean(s && owns(ch) && (s.price === 0 || state.me?.items.includes(s.id)));
};
const MOVE_EN: Record<string, string> = {
  p3: 'Hook', k2: 'Spin Kick', up: 'Uppercut', sweep: 'Sweep', heavy: 'Heavy Strike', dashatk: 'Charging Kick', ap: 'Air Punch', ak: 'Air Kick', dive: 'Dive Kick', ah: 'Smash', grab: 'Grab', emberbolt: 'Ember Bolt', phoenix: 'Phoenix Rise', shadowstep: 'Shadow Step', thousandcuts: 'Thousand Cuts',
  gravequake: 'Gravequake', tombfall: 'Tombfall', boltdash: 'Bolt Dash', thunderstorm: 'Thunderstorm', mirepool: 'Mire Pool', plague: 'Plague Mist', judgement: 'Judgement', frag: 'Frag Charge', barrage: 'Barrage', ringblade: 'Echo Ring', singularity: 'Singularity',
};
export const moveName = (id: number) => (settings.lang === 'en' ? (MOVE_EN[MOVES[id]!.id] ?? MOVES[id]!.name) : MOVES[id]!.name);
/** Beschriftung einer Aktion für das gerade benutzte Eingabegerät. */
export function keyFor(a: Action): string {
  if (currentDevice() === 'gamepad') return a === 'left' ? '←' : a === 'right' ? '→' : a === 'down' ? '↓' : padName(settings.pad[a]);
  if (currentDevice() === 'touch') return ACTION_NAME[a]();
  return keyName(settings.keys[0][a]);
}
export const ACTION_NAME: Record<Action, () => string> = {
  left: () => t('Links', 'Left'), right: () => t('Rechts', 'Right'), down: () => t('Ducken', 'Down'), jump: () => t('Springen', 'Jump'), punch: () => t('Schlag', 'Punch'), kick: () => 'Kick', heavy: () => t('Schwer', 'Heavy'), block: () => 'Block', dash: () => 'Dash', grab: () => t('Griff', 'Grab'), special: () => t('Spezial', 'Special'), ult: () => 'Ultimate',
};
/** Beschreibung ohne den vorangestellten Namen, der steht schon in der Überschrift. */
export const moveText = (p: readonly [string, string]) => {
  const s = tt(p).replace(/^[^:]{3,28}: /, '');
  return s[0]!.toUpperCase() + s.slice(1);
};
const key = (a: Action) => h('kbd', keyFor(a));
/** Angriffsliste einer Figur mit den eingestellten Tasten. */
export function moveList(ch: number) {
  const c = CHARACTERS[ch]!;
  const row = (name: string, text: string | null, ...k: (Node | string)[]) => h('div.move', h('div.keys', k), h('div', h('b', name), text && h('small', text)));
  const hold = t('halten', 'hold');
  return h('div.movelist',
    row(moveName(c.special), moveText(c.specialText), key('special')),
    row(moveName(c.ult), `${moveText(c.ultText)} ${t('Braucht volle Energie.', 'Needs full energy.')}`, key('ult')),
    row(t('Schlagkette', 'Punch chain'), t('Jab, Cross, Haken', 'Jab, cross, hook'), key('punch'), key('punch'), key('punch')),
    row(t('Trittkette', 'Kick chain'), t('Schließt auch eine Schlagkette ab', 'Also finishes a punch chain'), key('kick'), key('kick')),
    row(moveName(MOVE_ID.up!), t('Schleudert hoch, gut gegen Springer', 'Launches, strong against jumpers'), key('down'), '+', key('punch')),
    row(moveName(MOVE_ID.sweep!), t('Reißt den Gegner um', 'Knocks the opponent down'), key('down'), '+', key('kick')),
    row(moveName(MOVE_ID.heavy!), t('Steckt beim Ausholen einen Treffer ein', 'Absorbs a hit while winding up'), key('heavy')),
    row(moveName(MOVE_ID.dashatk!), null, key('dash'), key('kick')),
    row(t('Luftangriffe', 'Air attacks'), t('Mit Ducken + Kick wird daraus der Sturzkick', 'Down + kick turns into a dive kick'), key('jump'), key('punch'), '/', key('kick'), '/', key('heavy')),
    row(moveName(MOVE_ID.grab!), t('Durchbricht Block. Selbst gegriffen: sofort Griff drücken', 'Beats block. When grabbed, press grab at once to escape'), key('grab')),
    row('Parry', t('Block im letzten Moment vor dem Treffer drücken', 'Press block right before the hit lands'), key('block')),
    row('Block', t('Kostet Ausdauer. Ist sie leer, bricht die Deckung', 'Costs stamina. Your guard breaks when it runs out'), key('block'), hold));
}
export function bars(ch: number) {
  const c = CHARACTERS[ch]!;
  const row = (label: string, v: number) => h('div.statbar', h('span', label), h('i', { style: `--v:${Math.round(Math.max(0.08, Math.min(1, v)) * 100)}%` }));
  return h('div.statbars', row(t('Leben', 'Health'), (c.hp - 140) / 110), row(t('Tempo', 'Speed'), (c.speed - 0.7) / 0.5), row(t('Kraft', 'Power'), (c.power - 0.75) / 0.43), row(t('Stand', 'Weight'), (c.weight - 0.7) / 0.6));
}
export const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function ago(iso: string | number): string {
  const s = (new Date(iso).getTime() - Date.now()) / 1000;
  const f = new Intl.RelativeTimeFormat(settings.lang, { numeric: 'auto' });
  for (const [u, n] of [['day', 86400], ['hour', 3600], ['minute', 60]] as const) if (Math.abs(s) >= n) return f.format(Math.round(s / n), u);
  return t('gerade eben', 'just now');
}
export const STAT_ROWS: [keyof Stats, () => string][] = [
  ['dealt', () => t('Schaden', 'Damage')], ['recv', () => t('Erlitten', 'Taken')], ['kills', () => 'K. o.'], ['deaths', () => t('Ausgeschaltet', 'Knocked out')], ['hits', () => t('Treffer', 'Hits')], ['maxCombo', () => t('Beste Combo', 'Best combo')],
  ['parries', () => 'Parries'], ['blocks', () => 'Blocks'], ['throws', () => t('Würfe', 'Throws')], ['specials', () => t('Spezial', 'Specials')], ['ults', () => 'Ultimates'],
];
export async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(t(`${text} kopiert`, `${text} copied`), 'good');
  } catch {
    modal(t('Code', 'Code'), h('p.code', text));
  }
}
export const levelBar = (xp: number) => {
  const l = levelOf(xp);
  return h('div.xp', { title: `${num(l.into)} / ${num(l.need)} XP` }, h('i', { style: `width:${(l.into / l.need) * 100}%` }));
};
export const modeSize = (m: OnlineMode) => (m === 'ffa' || m === 'royale' ? `${MODE_INFO[m].min}–${MODE_INFO[m].size}` : String(MODE_INFO[m].size));
