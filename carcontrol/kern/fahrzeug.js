import { STEUERGERAETE, DIENST, BLOCK_KANDIDATEN } from "./katalog.js";
import { Abgelehnt, KeineAntwort } from "./elm.js";
import { hex, adr } from "./hex.js";

// Antwort auf 1A 80. Sicher gedeutet werden nur Teilenummer und Datum (BCD). Der Rest bleibt Kennung.
export function deuteIdent(a) {
  if (a[0] !== 0x5a || a[1] !== 0x80 || a.length < 20) throw new Error("Identifikation unvollständig");
  const nr = hex(a.slice(4, 8)).replace(/^0/, "");
  const d = hex(a.slice(14, 18));
  return { teilenummer: nr, datum: /^20\d{6}$/.test(d) ? `${d.slice(6)}.${d.slice(4, 6)}.${d.slice(0, 4)}` : null, kennung: hex(a) };
}
export function deuteFehler(a) {
  if (a[0] !== 0x58) throw new Error("Fehlerspeicher unlesbar");
  const l = [];
  for (let i = 2; i + 2 < a.length && l.length < a[1]; i += 3) l.push({ code: hex(a.slice(i, i + 2)), status: a[i + 2] });
  return l;
}
export async function identifiziere(elm, adresse, ms) { return deuteIdent(await elm.anfrage(adresse, DIENST.IDENT, ms)); }

export async function scanne(elm, { alle = true, beiSchritt = () => {}, abbruch = () => false } = {}) {
  const liste = STEUERGERAETE.filter((s) => alle || s.aufzeichnung), fund = [];
  for (const [i, s] of liste.entries()) {
    if (abbruch()) break;
    beiSchritt(i, liste.length, s);
    let e = { ...s, gefunden: false };
    try { e = { ...s, gefunden: true, ident: await identifiziere(elm, s.adresse, elm.simulation ? 250 : undefined) }; }
    catch (f) {
      if (f instanceof Abgelehnt) e = { ...s, gefunden: true, ident: null, hinweis: f.message };
      else if (!(f instanceof KeineAntwort)) throw f;
    }
    if (e.gefunden) try { e.fehler = deuteFehler(await elm.anfrage(s.adresse, DIENST.FEHLER)); } catch (f) { if (elm.tot) throw f; e.fehler = null; }
    if (e.gefunden) fund.push(e);
  }
  beiSchritt(liste.length, liste.length, null);
  return fund;
}
export async function leseBlock(elm, adresse, did) {
  const a = await elm.anfrage(adresse, [0x22, did >> 8, did & 255]);
  if (a[1] !== did >> 8 || a[2] !== (did & 255)) throw new Error("Falscher Datenblock in der Antwort");
  return a.slice(3);
}
export async function leseKandidaten(elm, adresse, dids = BLOCK_KANDIDATEN) {
  const r = [];
  for (const did of dids) {
    try { r.push({ did, daten: await leseBlock(elm, adresse, did) }); }
    catch (f) { if (elm.tot) throw f; r.push({ did, fehler: f.message }); }
  }
  return r;
}
export const fahrzeugKennung = async (elm) => {
  try { const a = await elm.anfrage(0x40, DIENST.FG_KURZ); const t = String.fromCharCode(...a.slice(2)); return /^[A-Z0-9]{7}$/.test(t) ? t : null; } catch { return null; }
};
export const name = (s) => `${s.kurz} ${adr(s.adresse)}`;
