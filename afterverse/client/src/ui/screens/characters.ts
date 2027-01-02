import { CHARACTERS, MOVES } from '@afterverse/shared';
import { sfx } from '../../audio';
import { portrait } from '../../game/rig';
import { rpc, setState, state } from '../../net';
import type { Preview } from '../../preview3d';
import { num, t, tt } from '../../settings';
import { bar, bars, hex, moveList, moveName, moveText, owns, ownsSkin } from '../common';
import { button, confirmBox, h, icon, modal, toast } from '../dom';
import { register } from '../router';

export const RARITY = [() => t('Standard', 'Default'), () => t('Selten', 'Rare'), () => t('Episch', 'Epic'), () => t('Legendär', 'Legendary')];
export const RCOLOR = ['#a49db8', '#56b8ff', '#b88bff', '#ffc35a'];
export function buy(id: string, name: string, price: number, after?: () => void) {
  const have = state.me?.shards ?? 0;
  if (have < price) return toast(t(`Dir fehlen ${num(price - have)} Shards. Du bekommst sie durch Matches, Missionen und die tägliche Belohnung.`, `You need ${num(price - have)} more shards. Earn them from matches, missions and the daily reward.`), 'bad', undefined, 6000);
  confirmBox(t(`${name} kaufen?`, `Buy ${name}?`), t(`Kostet ${num(price)} Shards. Danach hast du noch ${num(have - price)}.`, `Costs ${num(price)} shards. You will have ${num(have - price)} left.`), t('Kaufen', 'Buy'), async () => {
    setState('me', await rpc('shop.buy', { item: id }));
    sfx.coin();
    toast(t(`${name} gehört jetzt dir`, `${name} is yours`), 'good');
    after?.();
  });
}

register('characters', (p?: { ch?: number; skin?: number }) => {
  let ch = p?.ch ?? state.me?.ch ?? 0;
  const worn = (c: number) => state.me?.skins[CHARACTERS[c]!.id] ?? (c === state.me?.ch ? state.me.skin : 0);
  let skin = p?.skin ?? worn(ch);
  let preview: Preview | null = null;
  let gone = false;
  const stage = h('div.stage');
  void import('../../preview3d').then((m) => {
    if (gone) return;
    preview = m.createPreview(ch, skin);
    stage.prepend(preview.el);
  });
  const grid = h('div.roster');
  const info = h('aside.chinfo');
  const skins = h('div.skins');
  const draw = () => {
    const c = CHARACTERS[ch]!;
    const s = c.skins[skin]!;
    const have = owns(ch);
    const haveSkin = ownsSkin(ch, skin);
    const on = state.me?.ch === ch && state.me.skin === skin;
    const k = (document.activeElement as HTMLElement | null)?.dataset?.k;
    grid.replaceChildren(...CHARACTERS.map((x, i) => button(`face${i === ch ? ' on' : ''}${owns(i) ? '' : ' locked'}`, [h('img', { src: portrait(i, worn(i)), alt: '' }), h('span', x.name), !owns(i) && icon('lock')], () => {
      ch = i;
      skin = worn(i);
      preview?.show(ch, skin);
      draw();
    }, { 'data-k': `c${i}`, style: `--glow:${hex(x.skins[0]!.glow)}` })));
    skins.replaceChildren(...c.skins.map((x, i) => button(`skin${i === skin ? ' on' : ''}`, [h('img', { src: portrait(ch, i), alt: '' }), h('span', tt(x.name)), !ownsSkin(ch, i) && icon('lock')], () => {
      skin = i;
      preview?.show(ch, skin);
      draw();
    }, { 'data-k': `s${i}`, style: `--rc:${RCOLOR[x.rarity]}` })));
    info.replaceChildren(
      h('div', h('h2.chname', c.name), h('p.role', tt(c.role)), h('p', tt(c.bio))), bars(ch),
      h('div.moves2', [[c.special, c.specialText, 'spark'], [c.ult, c.ultText, 'star']].map(([id, text, ic]) => button('movebtn', [icon(ic as string), h('div', h('b', moveName(id as number)), h('small', moveText(text as [string, string])))], () => preview?.play(MOVES[id as number]!.id), { title: t('Vorführen', 'Show') }))),
      button('small', t('Alle Angriffe', 'All moves'), () => modal(c.name, moveList(ch), [], 'wide')),
      h('div.actions',
        !state.me ? h('p.dim', have ? t('Wähle diesen Kämpfer im lokalen Modus.', 'Pick this fighter in local mode.') : t('Zum Freischalten brauchst du eine Verbindung zum Server.', 'Unlocking needs a server connection.'))
          : !have ? [button('primary big', [icon('shard'), num(c.price)], () => buy(c.id, c.name, c.price, draw), { 'data-k': 'buy' }), h('small.dim', t(`oder kostenlos ab Level ${c.level}`, `or free at level ${c.level}`))]
          : !haveSkin ? button('primary big', [icon('shard'), num(s.price)], () => buy(s.id, `${c.name} ${tt(s.name)}`, s.price, draw), { 'data-k': 'buy' })
          : button('primary big', on ? [icon('check'), t('Ausgerüstet', 'Equipped')] : t('Auswählen', 'Select'), async () => {
              setState('me', await rpc('me.equip', { ch: c.id, skin }));
              preview?.play('p3');
              draw();
            }, { disabled: on, 'data-k': 'equip' })));
    if (k) document.querySelector<HTMLElement>(`.screen:not(.leave) [data-k="${k}"]`)?.focus();
  };
  draw();
  stage.append(skins);
  return { el: h('section', bar(t('Kämpfer', 'Fighters')), h('main.chgrid', grid, stage, info)), dispose: () => ((gone = true), preview?.dispose()) };
});
