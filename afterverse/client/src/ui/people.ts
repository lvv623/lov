/** Aktionen rund um andere Spieler: Profil, Freundschaft, Einladung, Stummschalten, Blockieren, Melden. */
import { rpc, setState, state } from '../net';
import { t } from '../settings';
import { isMuted, mutePeer, voice } from '../voice';
import { button, confirmBox, field, h, icon, modal, toast } from './dom';
import { go } from './router';

export function playerMenu(id: string, name: string, extra: (Node | false)[] = []) {
  const f = state.friends.find((x) => x.id === id);
  const inVoice = voice.peers.some((p) => p.id === id);
  const act = (ic: string, label: string, run: () => unknown, cls = '') => button(`wide${cls && ` ${cls}`}`, [icon(ic), label], async () => {
    await run();
    m.close();
  });
  const m = modal(name, h('div.menu', extra,
    act('eye', t('Profil ansehen', 'View profile'), () => queueMicrotask(() => go('profile', { id }))),
    !f && act('plus', t('Freundschaftsanfrage senden', 'Send friend request'), async () => {
      setState('friends', await rpc('friends.add', { query: name }));
      toast(t('Anfrage gesendet', 'Request sent'), 'good');
    }),
    f?.status === 'incoming' && act('check', t('Anfrage annehmen', 'Accept request'), async () => setState('friends', await rpc('friends.accept', { id }))),
    f?.status === 'friend' && act('chat', t('Nachricht schreiben', 'Send message'), () => queueMicrotask(() => go('chat', { ch: id }))),
    inVoice && act(isMuted(id) ? 'sound' : 'mute', isMuted(id) ? t('Wieder hören', 'Unmute') : t('Für mich stummschalten', 'Mute for me'), () => mutePeer(id, !isMuted(id))),
    f && f.status !== 'blocked' && f.status !== 'incoming' && act('close', f.status === 'friend' ? t('Freundschaft beenden', 'Remove friend') : t('Anfrage zurückziehen', 'Withdraw request'), () => confirmLater(() => confirmBox(f.status === 'friend' ? t('Freundschaft beenden?', 'Remove friend?') : t('Anfrage zurückziehen?', 'Withdraw request?'), name, t('Ja', 'Yes'), async () => setState('friends', await rpc('friends.remove', { id })), true))),
    act('flag', t('Melden', 'Report'), () => confirmLater(() => report(id, name))),
    f?.status === 'blocked'
      ? act('check', t('Blockierung aufheben', 'Unblock'), async () => setState('friends', await rpc('friends.remove', { id })))
      : act('block', t('Blockieren', 'Block'), () => confirmLater(() => confirmBox(t('Spieler blockieren?', 'Block player?'), t(`${name} kann dir dann weder schreiben noch dich einladen.`, `${name} will no longer be able to message or invite you.`), t('Blockieren', 'Block'), async () => {
          setState('friends', await rpc('friends.block', { id }));
          mutePeer(id, true);
        }, true)), 'danger')), [], 'slim');
}
/** Das Menü schließt zuerst, dann erst öffnet die Rückfrage. */
const confirmLater = (f: () => void) => void setTimeout(f, 0);
function report(id: string, name: string) {
  const reason = h<HTMLSelectElement>('select', ([['cheating', t('Schummeln', 'Cheating')], ['abuse', t('Beleidigung oder Belästigung', 'Abuse or harassment')], ['name', t('Unangemessener Name', 'Inappropriate name')], ['other', t('Etwas anderes', 'Something else')]] as const).map(([v, l]) => h('option', { value: v }, l)));
  const details = h<HTMLTextAreaElement>('textarea', { maxLength: 500, rows: 3 });
  const m = modal(t(`${name} melden`, `Report ${name}`), h('div', field(t('Grund', 'Reason'), reason), field(t('Was ist passiert?', 'What happened?'), details)), [button('primary', t('Meldung senden', 'Send report'), async () => {
    await rpc('user.report', { id, reason: reason.value, details: details.value });
    m.close();
    toast(t('Meldung gespeichert. Danke.', 'Report saved. Thank you.'), 'good');
  })]);
}
