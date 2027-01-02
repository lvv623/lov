import { fetchInfo, rpc, setState, state, watch } from '../../net';
import { guest, resetPassword, signIn, signUp } from '../../auth';
import { portrait } from '../../game/rig';
import { t } from '../../settings';
import { button, field, h, modal, tabs, toast } from '../dom';
import { current, go, register } from '../router';

register('login', () => {
  let mode: 'in' | 'up' = 'up';
  const box = h('div.loginbox.glass');
  const draw = () => {
    const sb = state.info?.auth === 'supabase';
    const mail = h<HTMLInputElement>('input', { type: 'email', autocomplete: 'email', required: true });
    const pass = h<HTMLInputElement>('input', { type: 'password', autocomplete: mode === 'in' ? 'current-password' : 'new-password', minLength: 8, required: true });
    const submit = async (e: Event) => {
      e.preventDefault();
      try {
        if (mode === 'in') await signIn(mail.value, pass.value);
        else if (await signUp(mail.value, pass.value)) toast(t('Bestätige deine E-Mail und melde dich dann an.', 'Confirm your email, then sign in.'), 'info', undefined, 9000);
      } catch (x) {
        toast((x as Error).message, 'bad');
      }
    };
    box.replaceChildren(
      h('h2', t('Betritt die Afterverse', 'Enter the Afterverse')),
      h('p.dim', sb ? t('Als Gast spielst du sofort. Mit E-Mail behältst du deinen Fortschritt auf jedem Gerät.', 'Play right away as a guest, or use an email to keep your progress on every device.') : t('Dein Konto liegt auf diesem Gerät. Es braucht keine E-Mail.', 'Your account lives on this device. No email needed.')),
      button('primary wide', t('Als Gast spielen', 'Play as guest'), async () => {
        if (!state.info && !(await fetchInfo())) throw new Error(t('Der Server ist nicht erreichbar.', 'The server cannot be reached.'));
        await guest();
      }),
      ...(sb ? [
        h('div.or', t('oder', 'or')),
        tabs([['up', t('Registrieren', 'Sign up')], ['in', t('Anmelden', 'Sign in')]], mode, (k) => {
          mode = k;
          draw();
        }),
        h('form', { onsubmit: submit }, field('E-Mail', mail), field(t('Passwort', 'Password'), pass, mode === 'up' ? t('Mindestens 8 Zeichen', 'At least 8 characters') : undefined), h('button.wide', { type: 'submit' }, mode === 'up' ? t('Konto erstellen', 'Create account') : t('Anmelden', 'Sign in')),
          mode === 'in' && button('link', t('Passwort vergessen', 'Forgot password'), async () => {
            if (!mail.reportValidity()) return;
            await resetPassword(mail.value);
            toast(t('E-Mail zum Zurücksetzen ist unterwegs.', 'The reset email is on its way.'), 'good');
          })),
      ] : []),
      button('link', t('Ohne Konto lokal spielen', 'Play locally without an account'), () => go('home')),
    );
  };
  draw();
  const off = watch((k) => {
    if (k === 'info') draw();
    if (k === 'me' && state.me && current() === 'login') go('home');
  });
  return { el: h('section.login', h('div.logo.huge', h('small', 'STICKMAN'), h('strong', { 'data-t': 'AFTERVERSE' }, 'AFTERVERSE')), box, h('div.crowd', [5, 1, 3, 0, 2, 7, 6, 4].map((c, i) => h('img', { src: portrait(c, 0, false), alt: '', style: `--i:${i}` })))), dispose: off };
});

/** Neue Konten wählen zuerst einen Namen. */
export function nameDialog(first = false) {
  const input = h<HTMLInputElement>('input', { maxLength: 16, value: first ? '' : (state.me?.name ?? ''), placeholder: state.me?.name ?? '', autocomplete: 'off', spellcheck: false });
  const save = async () => {
    if (first && !input.value.trim()) return m.close();
    setState('me', await rpc('me.rename', { name: input.value }));
    m.close();
  };
  input.addEventListener('keydown', (e) => e.key === 'Enter' && (m.el.querySelector('footer .primary') as HTMLElement).click());
  const m = modal(first ? t('Wie heißt du?', 'What should we call you?') : t('Namen ändern', 'Change name'), field(t('Spielername', 'Player name'), input, t('3–16 Zeichen. Andere sehen diesen Namen.', '3–16 characters. Others will see this name.')), [button('primary', t('Speichern', 'Save'), save)]);
}
