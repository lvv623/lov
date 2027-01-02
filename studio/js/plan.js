// Aus Liedtext, Takt und Clips wird ein Ablauf: Szenen, Wörter mit Zeiten, Schnitte
export const klemm = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const weich = (x) => { const k = klemm(x); return k * k * (3 - 2 * k); };
export const raus = (x, k = 3) => 1 - Math.pow(1 - klemm(x), k);

const FUELL = new Set("ich du er sie es wir ihr der die das den dem des ein eine einen einem einer eines und oder aber doch auch nur noch schon so wie wo was wer wenn weil dass ist sind bin bist war waren hab habe hast hat haben im in am an auf aus bei mit nach von vom zu zum zur für über unter um durch gegen ohne nicht kein keine keinen mein meine meinen meinem mein' dein deine deinen sein seine mich mir dich dir sich uns euch ja nein ey yeah oh ah na da dann denn mal jetzt hier immer wieder will willst kann kannst muss the a an and or but i you he she it we they me my your is are was in on at to of for with that this be do don't im i'm".split(" "));
const DING = [["herz", /^(herz|liebe?|verliebt|love|heart)/], ["rose", /^(rose|blume|blüh|flower)/], ["mikro", /^(mikro|mic$|show|bühne|stage|konzert|sing)/], ["diamant", /^(diamant|diamond|brillant|klunker|juwel|schmuck)/], ["fussball", /^(fu(ß|ss)ball|football|tore?$|stürmer|ronaldo|messi)/], ["krone", /^(krone|könig|king|queen|crown|boss|chef)/], ["sanduhr", /^(zeit|uhr|stunde|minute|sekunde|time|warte)/], ["wuerfel", /^(würfel|glück|casino|zock|risiko|dice|luck)/], ["eiffel", /^(paris|eiffel|frankreich)/], ["flugzeug", /^(flug|flieg|flieh|jet|plane|urlaub|abflug)/], ["parfum", /^(parf|duft|riech|geruch)/], ["blaulicht", /^(blaulicht|polizei|streife|blitzer|cops?$|bullen|sirene|razzia)/], ["stern", /^(stern|star$|stars$)/]];
const POLIZEI = /^(blaulicht|polizei|streife|blitzer|cops?$|bullen|sirene|razzia)/;
const nackt = (w) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
export const dingZu = (w) => DING.find((d) => d[1].test(nackt(w)))?.[0];
export const silben = (w) => Math.max(1, (w.toLowerCase().match(/[aeiouäöüy]+/g) ?? []).length);

/** Text in Zeilen mit Wörtern; betonte Wörter werden vorgeschlagen. Zeiten wie [01:12.5] am Zeilenanfang werden übernommen */
export const liesText = (text, alt = []) => {
  const frei = [...alt], neu = new Set(text.split(/\r?\n/).map((z) => z.trim()));
  return text.split(/\r?\n/).map((z) => z.trim()).filter((z) => z && !/^\[(?!\d)[^\]]*\]$/.test(z) && !/^\d+$/.test(z) && !/-->/.test(z)).map((z) => {
    const m = z.match(/^\[(\d+):(\d+(?:[.,]\d+)?)\]\s*(.*)$/), roh = (m ? m[3] : z).replace(/^["„“]|["“”]$/g, ""), w = roh.split(/\s+/).filter(Boolean); if (!w.length) return null;
    const i = frei.findIndex((x) => x.roh === roh); if (i >= 0) { const x = frei.splice(i, 1)[0]; if (m) { x.t = +m[1] * 60 + parseFloat(m[2].replace(",", ".")); x.fest = true; } return x; }
    if (!m) { const A = new Set(w.map(nackt)), k = frei.findIndex((x) => !neu.has(x.roh) && x.w.filter((q) => A.has(nackt(q.w))).length * 2 >= Math.max(x.w.length, w.length)); if (k >= 0) return aendere(frei.splice(k, 1)[0], roh); }
    return { roh, t: m ? +m[1] * 60 + parseFloat(m[2].replace(",", ".")) : 0, fest: !!m, w: betone(w) };
  }).filter(Boolean);
};
/** Wortlaut einer Zeile ändern, Zeiten und Betonung behalten */
export const aendere = (z, roh) => {
  const w = roh.split(/\s+/).filter(Boolean), alt = z.w, N = betone(w), gleich = w.length === alt.length, letzt = alt[alt.length - 1]?.o;
  z.w = N.map((x, i) => { const a = gleich ? alt[i] : alt.find((q) => nackt(q.w) === nackt(x.w)); return { w: x.w, g: a ? a.g : gleich ? x.g : false, ...(letzt === undefined ? {} : { o: gleich ? alt[i].o : w.length > 1 ? (letzt * i) / (w.length - 1) : 0 }) }; });
  if (!z.w.some((x) => x.g)) z.w = z.w.map((x, i) => ({ ...x, g: N[i].g })); z.roh = roh; return z;
};
/** dauer: wie lange jedes Wort gesungen wird; lang gehaltene Wörter werden eher groß */
export const betone = (w, dauer) => {
  const wert = w.map((x, i) => { const n = nackt(x); return FUELL.has(n) || n.length < 3 ? 0 : n.length + (dingZu(x) ? 4 : 0) + (i === w.length - 1 ? 3 : 0) + (/^\p{Lu}/u.test(x) && i ? 2 : 0) + (x === x.toUpperCase() && n.length > 2 ? 6 : 0) + (dauer ? Math.min(4, dauer[i] * 6) : 0); });
  const g = w.map(() => false), best = (a, b) => { let k = -1; for (let i = a; i < b; i++) if (wert[i] > 0 && (k < 0 || wert[i] >= wert[k])) k = i; if (k >= 0) g[k] = true; };
  if (w.length > 6) { best(0, w.length >> 1); best(w.length >> 1, w.length); } else best(0, w.length);
  if (!g.some(Boolean)) g[w.length - 1] = true;
  return w.map((x, i) => ({ w: x, g: g[i] }));
};
/** Zeilen ohne feste Zeit nach Silben über die Strecke verteilen und auf Schläge ziehen */
export const verteileZeilen = (zeilen, von, bis, ton) => {
  const lage = (i) => (i < 0 ? von : i >= zeilen.length ? bis : zeilen[i].t); let i = 0;
  while (i < zeilen.length) {
    if (zeilen[i].fest) { i++; continue; } let j = i; while (j < zeilen.length && !zeilen[j].fest) j++;
    const g = (z) => z.w.reduce((a, w) => a + silben(w.w), 0) + 2, a = i ? lage(i - 1) + g(zeilen[i - 1]) * 0.16 : von + Math.min(0.4, (bis - von) * 0.03), e = lage(j), sum = zeilen.slice(i, j).reduce((s, z) => s + g(z), 0); let x = a;
    for (let k = i; k < j; k++) { const takt = 60 / ton.bpm, r = ton.phase + Math.round((x - ton.phase) / takt) * takt; zeilen[k].t = e - a > (j - i) * takt * 1.5 ? Math.max(a, r) : x; x += ((e - a) * g(zeilen[k])) / sum; }
    i = j;
  }
};
const naechst = (L, x, d) => { let b = x, m = d; for (const q of L) { const e = Math.abs(q - x); if (e < m) { m = e; b = q; } if (q > x + d) break; } return b; };
/** Wortzeiten innerhalb einer Zeile: nach Silben, auf hörbare Einsätze gezogen */
const wortZeiten = (z, bis, ton) => {
  if (z.w.every((w) => w.o !== undefined)) { let v = -1; return z.w.map((w) => (v = Math.max(z.t + w.o, v + 0.06))); }
  const s = z.w.map((w) => silben(w.w) + 0.35), sum = s.reduce((a, b) => a + b, 0), lang = Math.min((bis - z.t) * 0.9, sum * 0.27); let x = z.t, v = -1;
  return z.w.map((w, i) => { let t = i ? naechst(ton.einsatz, x, 0.07) : z.t; t = Math.max(t, v + 0.07); v = t; x += (lang * s[i]) / sum; return t; });
};
/** Auf welchen Schlägen geschnitten wird. „auto“ folgt der Musik: ruhig selten, im vollen Teil und nach einem Drop oft, direkt davor gar nicht */
const beatRaster = ({ ton, von, D, takt, ph, drops, tempo, sync }) => {
  if (tempo === "genau") { const L = [...ton.kick, ...ton.lang, ...ton.snare].map((t) => t - von).filter((t) => t >= 0 && t < D).sort((a, b) => a - b), R = []; for (const t of L) if (!R.length || t - R[R.length - 1] > Math.max(0.42, takt * 0.9)) R.push(t); return R; }
  const fest = { ruhig: 4, normal: 2, schnell: 1 }[tempo], echt = [...ton.bass, ...(ton.snare ?? [])].map((t) => t - von).filter((t) => t >= 0 && t < D).sort((a, b) => a - b), B = []; for (let k = 0, q = ph; q < D; k++, q = ph + k * takt) B.push(q);
  // die Eins im Takt: wo der Bass am häufigsten liegt, oder der erste Drop
  const punkte = [0, 0, 0, 0]; B.forEach((q, k) => { if (echt.some((e) => Math.abs(e - q) < 0.06) && ton.bass.some((e) => Math.abs(e - von - q) < 0.06)) punkte[k % 4]++; }); if (drops.length) punkte[((Math.round((drops[0] - ph) / takt) % 4) + 4) % 4] += 99; const eins = punkte.indexOf(Math.max(...punkte));
  const E = ton.energie ?? [], energie = (q) => { let v = 0.6; for (const [t, e] of E) { if (t > q + von) break; v = e; } return v; }, lose = Math.max(0, 0.95 - sync) * 0.5, R = [];
  B.forEach((q, k) => { const i = k - eins, seit = Math.min(...drops.map((d) => (q >= d - 0.05 ? q - d : 99)), 99), bis = Math.min(...drops.map((d) => (d > q + 0.05 ? d - q : 99)), 99), e = energie(q), n = fest ?? (seit < 8 * takt ? 1 : e > 0.9 ? 1 : e > 0.5 ? 2 : 4);
    if (((i % n) + n) % n) return; if (!fest && bis < 2.2 * takt) return; const z = Math.sin((k + 1) * 78.233) * 43758.5453; R.push(naechst(echt, q, 0.05) + lose * takt * 2 * (z - Math.floor(z) - 0.5)); });
  return R;
};
export const bauePlan = (p, stil) => {
  const von = p.start, D = p.dauer, ton = p.ton, takt = 60 / ton.bpm, rel = (L) => (L ?? []).filter((x) => x >= von - 0.05 && x < von + D).map((x) => x - von), ph = (((ton.phase - von) % takt) + takt) % takt;
  const Z = p.textAn ? p.zeilen.filter((z) => z.t >= von - 0.05 && z.t < von + D - 0.2).sort((a, b) => a.t - b.t) : [], szenen = [];
  const leer = (a, b) => { const n = Math.max(1, Math.round((b - a) / (4 * takt))); for (let i = 0; i < n; i++) szenen.push({ ab: a + ((b - a) * i) / n, bis: a + ((b - a) * (i + 1)) / n, W: [] }); };
  let x = 0;
  Z.forEach((z, i) => {
    const ende = Math.min(von + D, Z[i + 1]?.t ?? 1e9) - von, T = wortZeiten(z, ende + von, ton).map((q) => q - von), ab = Math.max(x, T[0] - 0.08);
    if (ab - x > 1.3) leer(x, ab); else if (szenen.length) szenen[szenen.length - 1].bis = ab; const a0 = ab - x > 1.3 || szenen.length ? ab : 0, letzt = T[T.length - 1], schluss = z.l ? Math.max(letzt + 0.3, z.t - von + z.l) : 0, bis = schluss && ende - schluss > 1.4 ? schluss + 0.45 : ende - 0.08 - letzt > 2.6 ? letzt + 1.5 : ende - (Z[i + 1] ? 0.08 : 0);
    let hat = false; const W = z.w.map((w, k) => { const d = p.dingeAn && !hat ? dingZu(w.w) : undefined; if (d) hat = true; return { w: w.w, t: Math.max(0, T[k]), g: w.g || !!d, d, k }; });
    szenen.push({ ab: a0, bis: Math.max(bis, a0 + 0.3), W, polizei: z.w.some((w) => POLIZEI.test(nackt(w.w))) }); x = szenen[szenen.length - 1].bis;
  });
  if (D - x > 0.4) leer(x, D); else if (szenen.length) szenen[szenen.length - 1].bis = D; else leer(0, D);
  let frei = 0; szenen.forEach((s, i) => { s.i = i; s.ein = i ? stil.ein[(i - 1) % stil.ein.length] : "hart"; s.pal = stil.pal[i % stil.pal.length]; s.typ = stil.typen ? stil.typen[i % stil.typen.length] : 0; if (stil.freiPal && i % 5 === 4) { s.typ = 1 + (frei % 2); s.freiPal = stil.freiPal[frei % stil.freiPal.length]; frei++; } });
  // Schnitte: auf eigenen Beats, auf Drops und im Takt
  const drops = rel(p.drops ?? ton.drops).filter((t) => t > 0.3 && t < D - 0.4), tapps = rel(p.tapps);
  const schnitte = [], C = p.clips; if (C.length) {
    if (p.schnitt === "durch") { const S = new Set(); let a = 0, n = 0; if (C[0].id === p.tonVon) { // Ton und Bild gehören zusammen: entfernte Stellen werden mit anderen Szenen überdeckt
        const c = C[0]; while (a < D - 0.01 && n++ < 400) { const s = von + a, f = freiVon(c).find(([u, o]) => s >= u - 0.01 && s < o - 0.06), dazu = f ? 0 : freiVon(c).find(([u]) => u > s)?.[0] ?? 1e9, l = f ? f[1] - s : Math.min(2.4, Math.max(0.3, dazu - s)), b = Math.min(D, a + l); if (f) schnitte.push({ ab: a, bis: b, c, s }); else { const q = C[n % C.length]; schnitte.push({ ab: a, bis: b, c: q, s: waehle(q, (n * 0.618) % 1, b - a, p.highlight, S) }); } a = b; } }
      else { const T = C.flatMap((c) => freiVon(c).map(([u, o]) => [c, u, o])); if (p.hook) { const [c, s] = beste(C, 1.8), l = Math.min(1.8, D); schnitte.push({ ab: 0, bis: l, c, s }); a = l; } while (a < D - 0.01 && n < 800) { const [c, u, o] = T[n++ % T.length], l = Math.max(0.3, o - u - 0.04); schnitte.push({ ab: a, bis: Math.min(D, a + l), c, s: u }); a += l; } } }
    else {
      const marken = [...szenen.map((s) => s.ab), ...drops, ...tapps], raster = tapps.length ? [] : beatRaster({ ton, von, D, takt, ph, drops, tempo: p.tempo, sync: p.sync ?? 1 });
      const T = [0], eng = tapps.length ? 0.18 : 0.42; for (const q of [...marken, ...raster].sort((a, b) => a - b)) { const fest = marken.includes(q); if (q < 0.25) continue; const v = T[T.length - 1]; if (q - v < eng) { if (fest && T.length > 1) T[T.length - 1] = q; continue; } T.push(q); }
      const wie = (c) => freiVon(c).reduce((s, [u, o]) => s + o - u, 0), ges = C.reduce((a, c) => a + wie(c), 0), zahl = new Map(), benutzt = new Set(), vorn = p.hook ? beste(C, 1.2)[0] : null; let schuld = C.map(() => 0), zuletzt = -1;
      T.forEach((ab, i) => { const bis = T[i + 1] ?? D; if (bis - ab < 0.02) return; C.forEach((c, k) => { schuld[k] += wie(c) / ges + 0.15; }); let k = 0; C.forEach((_, j) => { if (j !== zuletzt && (k === zuletzt || schuld[j] > schuld[k])) k = j; }); if (C.length === 1) k = 0; if (!i && vorn) k = C.indexOf(vorn); schuld[k] -= 1.15; zuletzt = k;
        const c = C[k], m = zahl.get(c) ?? 0; zahl.set(c, m + 1); const g = (0.07 + m * 0.618034) % 1; let s; if (!i && vorn) { s = beste([c], bis - ab)[1]; benutzt.add(c.id + Math.round(s / 0.7)); } else s = waehle(c, g, bis - ab, p.highlight, benutzt); schnitte.push({ ab, bis, c, s }); });
    }
  }
  const blitze = []; for (const x of [...drops, ...schnitte.slice(1).map((q) => q.ab)].sort((a, b) => a - b)) if (!blitze.length || x - blitze[blitze.length - 1] > 1.5) blitze.push(x); const H = ton.huelle, pegel = (t) => { if (!H) return 0; const x = Math.max(0, (t + von) * 100), i = Math.floor(x); return i + 1 < H.length ? H[i] + (H[i + 1] - H[i]) * (x - i) : 0; };
  return { szenen, schnitte, takt, ph, bass: tapps.length ? [...rel(ton.bass), ...tapps].sort((a, b) => a - b) : rel(ton.bass), kick: rel(ton.kick), lang: rel(ton.lang), snare: rel(ton.snare), hats: rel(ton.hats), drops, tapps, blitze, pegel, D, stoesse: [...szenen.flatMap((s) => s.W.map((w) => [w.t, w.g ? 0.75 : 0.28])), ...tapps.map((t) => [t, 0.6])].sort((a, b) => a[0] - b[0]) };
};
const freiVon = (c) => (c.frei?.length ? c.frei : [[0, c.dauer]]);
const guete = (c) => c.schau?.guete ?? c.gut ?? [];
/** Startstelle im Clip: nur aus freien Szenen, nicht über Schnitte im Clip hinweg, gute Stellen bevorzugt; stark = Auto Highlight */
const waehle = (c, g, l, stark, benutzt) => {
  const F = freiVon(c), ges = F.reduce((s, [u, o]) => s + o - u, 0); let x = g * ges, ziel = F[0][0]; for (const [u, o] of F) { if (x <= o - u) { ziel = u + x; break; } x -= o - u; }
  let b = null, w = -1e9; const S = c.schau?.szenen; for (const [t, q] of guete(c)) { const f = F.find(([u, o]) => t >= u && t + l <= o - 0.05); if (!f) continue; const k = c.id + Math.round(t / 0.7), sz = S?.find((z) => t >= z.a && t < z.b), ueber = sz && t + l > sz.b + 0.05 ? 0.35 : 0, v = q * (stark ? 2.2 : 1) - Math.abs(t - ziel) * (stark ? 0.015 : 0.12) - (benutzt.has(k) ? 0.9 : 0) - ueber; if (v > w) { w = v; b = t; } }
  if (b === null) { const f = F.reduce((a, q) => (q[1] - q[0] > a[1] - a[0] ? q : a)); b = Math.min(Math.max(f[0], ziel), Math.max(f[0], f[1] - l - 0.05)); } benutzt.add(c.id + Math.round(b / 0.7)); return Math.min(b, Math.max(0, c.dauer - l - 0.05));
};
/** stärkste Stelle aller Clips */
const beste = (C, l) => { let b = [C[0], freiVon(C[0])[0][0]], w = -1; for (const c of C) for (const [t, q] of guete(c)) if (q > w && freiVon(c).some(([u, o]) => t >= u && t + l <= o)) { w = q; b = [c, t]; } return b; };
