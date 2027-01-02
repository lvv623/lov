/** Anmeldung: Supabase, wenn der Server es anbietet, sonst lokale Gastkonten des Servers. */
import type { SupabaseClient } from '@supabase/supabase-js';
import { connect, disconnect, fetchInfo, serverUrl, setState, state } from './net';

const TOKEN = 'afterverse.token';
let sb: SupabaseClient | null = null;
const key = () => `${TOKEN}:${serverUrl()}`;

async function supabase(): Promise<SupabaseClient> {
  if (sb) return sb;
  const { createClient } = await import('@supabase/supabase-js');
  sb = createClient(state.info!.supabaseUrl!, state.info!.supabaseAnonKey!, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'afterverse.session', detectSessionInUrl: true } });
  return sb;
}
async function token(): Promise<string | null> {
  if (state.info?.auth === 'supabase') return (await (await supabase()).auth.getSession()).data.session?.access_token ?? null;
  return localStorage.getItem(key());
}
/** Beim Start: verbindet, falls schon ein Konto auf dem Gerät liegt. */
export async function start(): Promise<'offline' | 'login' | 'ok'> {
  setState('status', 'connecting');
  const info = await fetchInfo();
  if (!info) {
    setState('status', 'offline');
    return 'offline';
  }
  if (!(await token())) {
    setState('status', 'offline');
    setState('needLogin', true);
    return 'login';
  }
  go();
  return 'ok';
}
function go() {
  setState('needLogin', false);
  connect(token);
}
const fail = (e: { message: string } | null) => {
  if (e) throw new Error(e.message);
};
export async function guest() {
  if (!state.info && !(await fetchInfo())) throw new Error('offline');
  if (state.info!.auth === 'supabase') fail((await (await supabase()).auth.signInAnonymously()).error);
  else {
    const r = await fetch(`${serverUrl()}/api/guest`, { method: 'POST' });
    if (!r.ok) throw new Error(r.status === 429 ? 'rate' : 'offline');
    localStorage.setItem(key(), ((await r.json()) as { token: string }).token);
  }
  go();
}
export async function signIn(email: string, password: string) {
  fail((await (await supabase()).auth.signInWithPassword({ email, password })).error);
  go();
}
/** Liefert true, wenn erst noch die E-Mail bestätigt werden muss. */
export async function signUp(email: string, password: string): Promise<boolean> {
  const { data, error } = await (await supabase()).auth.signUp({ email, password });
  fail(error);
  if (!data.session) return true;
  go();
  return false;
}
/** Macht aus einem Gastkonto ein Konto mit E-Mail; Fortschritt bleibt erhalten. */
export async function upgrade(email: string, password: string) {
  fail((await (await supabase()).auth.updateUser({ email, password })).error);
}
export async function resetPassword(email: string) {
  fail((await (await supabase()).auth.resetPasswordForEmail(email, { redirectTo: location.origin })).error);
}
export async function accountInfo(): Promise<{ kind: 'local' | 'guest' | 'email'; email?: string }> {
  if (state.info?.auth !== 'supabase') return { kind: 'local' };
  const u = (await (await supabase()).auth.getSession()).data.session?.user;
  return u?.email ? { kind: 'email', email: u.email } : { kind: 'guest' };
}
export async function signOut() {
  if (state.info?.auth === 'supabase') await (await supabase()).auth.signOut({ scope: 'local' });
  else localStorage.removeItem(key());
  disconnect();
  for (const [k, v] of [['me', null], ['lobby', null], ['queue', null], ['friends', []], ['chats', {}], ['unread', {}]] as const) setState(k, v as never);
  setState('needLogin', true);
}
