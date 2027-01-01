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
export const bauePlan = (p, stil) => {
  const von = p.start, D = p.dauer, ton = p.ton, takt = 60 / ton.bpm, rel = (L) => L.filter((x) => x >= von - 0.05 && x < von + D).map((x) => x - von), ph = (((ton.phase - von) % takt) + takt) % takt;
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
  // Schnitte
  const schnitte = [], C = p.clips; if (C.length) {
    if (p.schnitt === "durch") { let a = 0, i = 0, erst = p.clips[0].id === p.tonVon ? von : 0; while (a < D - 0.01 && i < 400) { const c = C[i % C.length], s = Math.min(i ? 0 : erst, Math.max(0, c.dauer - 0.3)), l = Math.max(0.3, c.dauer - s - 0.04); schnitte.push({ ab: a, bis: Math.min(D, a + l), c, s }); a += l; i++; } }
    else {
      const n = { ruhig: 4, normal: 2, schnell: 1 }[p.tempo] ?? 2, marken = szenen.map((s) => s.ab), raster = []; for (let k = 0, q = ph; q < D; k++, q = ph + k * takt) if (k % n === 0) raster.push(q);
      const T = [0]; for (const q of [...marken, ...raster].sort((a, b) => a - b)) { const fest = marken.includes(q); if (q < 0.25) continue; const v = T[T.length - 1]; if (q - v < 0.42) { if (fest && T.length > 1) T[T.length - 1] = q; continue; } T.push(q); }
      const ges = C.reduce((a, c) => a + c.dauer, 0), zahl = new Map(); let schuld = C.map(() => 0), zuletzt = -1;
      T.forEach((ab, i) => { const bis = T[i + 1] ?? D; if (bis - ab < 0.02) return; C.forEach((c, k) => { schuld[k] += c.dauer / ges + 0.15; }); let k = 0; C.forEach((_, j) => { if (j !== zuletzt && (k === zuletzt || schuld[j] > schuld[k])) k = j; }); if (C.length === 1) k = 0; schuld[k] -= 1.15; zuletzt = k;
        const c = C[k], m = zahl.get(c) ?? 0; zahl.set(c, m + 1); const platz = Math.max(0, c.dauer - (bis - ab) - 0.1), g = (0.07 + m * 0.618034) % 1; schnitte.push({ ab, bis, c, s: c.gut?.length ? gut(c, g, bis - ab) : g * platz }); });
    }
  }
  return { szenen, schnitte, takt, ph, bass: rel(ton.bass), hats: rel(ton.hats), D, stoesse: szenen.flatMap((s) => s.W.map((w) => [w.t, w.g ? 0.75 : 0.28])) };
};
/** helle, bewegte Stellen bevorzugen: gut = [Zeit, Güte] */
const gut = (c, g, l) => { const platz = Math.max(0, c.dauer - l - 0.1), x = g * platz; let b = x, w = -1; for (const [t, q] of c.gut) { if (Math.abs(t - x) > 1.6 || t > platz) continue; const v = q - Math.abs(t - x) * 0.12; if (v > w) { w = v; b = t; } } return Math.min(b, platz); };
