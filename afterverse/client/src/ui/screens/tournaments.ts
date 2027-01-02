import type { BracketMatch, TournamentState } from '@afterverse/shared';
import { on, rpc, state } from '../../net';
import { t } from '../../settings';
import { avatar, bar, gated } from '../common';
import { button, confirmBox, empty, field, h, icon, load, modal, toast } from '../dom';
import { register } from '../router';

const STATUS = { open: () => t('Anmeldung offen', 'Open for entry'), running: () => t('Läuft', 'Running'), done: () => t('Beendet', 'Finished'), cancelled: () => t('Abgesagt', 'Cancelled') };
register('tournaments', (p: { id?: string } = {}) => {
  const all = new Map<string, TournamentState>();
  let sel = p.id ?? '';
  let drawAll = () => {};
  const off = on('tour', (x) => {
    all.set(x.id, x);
    drawAll();
  });
  const body = gated('main.tourgrid', () => t('Turniere laufen auf dem Spielserver.', 'Tournaments run on the game server.'), () => {
    const list = h('div.scroll.rows');
    const detail = h('div.tourdetail');
    const put = (x: TournamentState) => (all.set(x.id, x), drawAll());
    const row = (x: TournamentState) => button(`tourrow${x.id === sel ? ' on' : ''}`, [h('div', h('b', x.name), h('small', STATUS[x.status]())), h('span.mono', `${x.players.length}/${x.size}`)], () => {
      sel = p.id = x.id;
      drawAll();
    }, { 'data-k': x.id });
    drawAll = () => {
      const l = [...all.values()].sort((a, b) => rank(a) - rank(b) || b.created.localeCompare(a.created));
      if (!all.has(sel)) sel = l[0]?.id ?? '';
      list.replaceChildren(...(l.length ? l.map(row) : [empty(t('Noch kein Turnier. Richte das erste aus.', 'No tournament yet. Host the first one.'))]));
      const x = all.get(sel);
      detail.replaceChildren(...(x ? show(x) : [h('div.howto', h('h2', t('So läuft ein Turnier', 'How a tournament works')), h('ol', [t('Jemand richtet es aus, für 4, 8 oder 16 Spieler.', 'Someone hosts it for 4, 8 or 16 players.'), t('Ist das Feld voll, wird der Turnierbaum ausgelost.', 'Once the field is full, the bracket is drawn at random.'), t('Deine Duelle starten von selbst. Wer verliert, scheidet aus.', 'Your duels start on their own. Lose once and you are out.'), t('Fehlt jemand länger als eine Minute, kommt der Gegner weiter.', 'If a player is missing for over a minute, the opponent advances.')].map((x) => h('li', x))))]));
    };
    const show = (x: TournamentState): Node[] => {
      const me = state.me!.id;
      const inIt = x.players.some((q) => q.id === me);
      const nameOf = (id: string | null) => x.players.find((q) => q.id === id)?.name ?? '';
      const cell = (m: BracketMatch, r: number) => {
        const line = (id: string | null) => {
          const pl = x.players.find((q) => q.id === id);
          return h(`div${m.winner && m.winner === id ? '.win' : ''}${id === me ? '.me' : ''}${m.winner && m.winner !== id ? '.lost' : ''}`, pl ? [avatar(pl), h('span', pl.name)] : h('span.dim', r === 0 && m.state === 'done' ? t('Freilos', 'Bye') : t('offen', 'open')));
        };
        return h(`div.bmatch.${m.state}`, line(m.a), line(m.b), m.state === 'live' && m.matchId && button('small', [icon('eye'), t('Zuschauen', 'Watch')], () => rpc('match.spectate', { id: m.matchId! })));
      };
      const names = (r: number, n: number) => (n === 1 ? t('Finale', 'Final') : n === 2 ? t('Halbfinale', 'Semi-finals') : n === 4 ? t('Viertelfinale', 'Quarter-finals') : t(`Runde ${r + 1}`, `Round ${r + 1}`));
      return [
        h('div.headline', h('div', h('h2', x.name), h('small.dim', `${STATUS[x.status]()} · ${t(`${x.players.length} von ${x.size} dabei`, `${x.players.length} of ${x.size} entered`)}`)), h('div.gap'),
          x.status === 'open' && !inIt && button('primary', t('Teilnehmen', 'Enter'), async () => put(await rpc('tour.join', { id: x.id }))),
          x.status === 'open' && x.hostId === me && button(inIt ? 'primary' : '', t('Jetzt starten', 'Start now'), async () => put(await rpc('tour.start', { id: x.id }))),
          inIt && (x.status === 'open' || x.status === 'running') && button('', x.status === 'open' && x.hostId === me ? t('Absagen', 'Cancel') : t('Austreten', 'Withdraw'), () => confirmBox(x.hostId === me && x.status === 'open' ? t('Turnier absagen?', 'Cancel tournament?') : t('Aus dem Turnier austreten?', 'Withdraw from the tournament?'), x.name, t('Ja', 'Yes'), async () => put(await rpc('tour.leave', { id: x.id })), true))),
        x.winner ? h('div.champion', icon('cup'), h('b', nameOf(x.winner)), h('span', t('gewinnt das Turnier', 'wins the tournament'))) : null,
        x.bracket.length
          ? h('div.bracket', { tabIndex: 0 }, x.bracket.map((r, i) => h('div.round', h('h3', names(i, r.length)), h('div.matches', r.map((m) => cell(m, i))))))
          : h('div.entrants', x.players.map((q) => h('div', avatar(q), h('span', q.name))), Array.from({ length: x.size - x.players.length }, () => h('div.free', h('span', t('Freier Platz', 'Open slot'))))),
        x.status === 'open' ? h('p.dim', t('Startet, sobald alle Plätze belegt sind. Der Ausrichter kann ab drei Spielern früher starten. Deine Matches beginnen von selbst, bleib also online.', 'Starts once every slot is filled. The host can start early with three or more players. Your matches begin on their own, so stay online.')) : null,
      ].filter((n): n is HTMLElement => n !== null);
    };
    const create = () => {
      const name = h<HTMLInputElement>('input', { maxLength: 30, value: t(`Cup von ${state.me!.name}`, `${state.me!.name}'s Cup`).slice(0, 30) });
      let size = 4;
      const seg = h('div.seg');
      const draw = () => seg.replaceChildren(...[4, 8, 16].map((n) => button(n === size ? 'on' : '', t(`${n} Spieler`, `${n} players`), () => {
        size = n;
        draw();
      })));
      draw();
      const m = modal(t('Turnier ausrichten', 'Host a tournament'), h('div', field('Name', name), h('div.field', h('span', t('Größe', 'Size')), seg)), [button('primary', t('Erstellen', 'Create'), async () => {
        const x = await rpc('tour.create', { name: name.value, size });
        sel = p.id = x.id;
        m.close();
        put(x);
        toast(t('Turnier erstellt', 'Tournament created'), 'good');
      })]);
    };
    return [h('aside.fillcol', button('primary', [icon('plus'), t('Turnier ausrichten', 'Host a tournament')], create), load('div.hidden', () => rpc('tour.list'), (l) => {
      l.forEach((x) => all.set(x.id, x));
      drawAll();
      return null;
    }), list), detail];
  });
  return { el: h('section', bar(t('Turniere', 'Tournaments')), body), dispose: off };
});
const rank = (x: TournamentState) => ({ running: 0, open: 1, done: 2, cancelled: 3 })[x.status];
