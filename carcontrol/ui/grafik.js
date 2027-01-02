import { h, s, de, tabelle } from "./bau.js";

// Ein Diagramm hat genau eine Achse je Richtung. serien: [{name, farbe, punkte: [[x, y]]}]
export function linien({ titel, hinweis, serien, xName, yName, stellen = 0, xStellen = 0, null0 = true }) {
  const B = 360, H = 220, L = 46, R = 12, O = 12, U = 28, alle = serien.flatMap((x) => x.punkte);
  if (alle.length < 2) return h("figure", h("h3", titel), h("p.leise", "Noch keine Daten"));
  const xs = alle.map((p) => p[0]), ys = alle.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), yMin = Math.min(...ys);
  const teile = (a, b, n) => { const r = (b - a || 1) / n, e = 10 ** Math.floor(Math.log10(r)), st = [1, 2, 5, 10].find((k) => k * e >= r) * e; const l = []; for (let v = Math.floor(a / st) * st; v < b + st * 0.999; v += st) l.push(+v.toFixed(6)); return l; };
  const yt = teile(null0 && yMin >= 0 ? 0 : yMin, Math.max(...ys), 4), y0 = yt[0], y1 = yt.at(-1), xt = teile(x0, x1, 5).filter((v) => v >= x0 && v <= x1);
  const X = (v) => L + ((v - x0) / (x1 - x0 || 1)) * (B - L - R), Y = (v) => H - U - ((v - y0) / (y1 - y0 || 1)) * (H - O - U);
  const nk = yt.some((v) => v % 1) ? 1 : 0, t = (x, y, a, v) => s("text", { x, y, "text-anchor": a, fill: "#a3aab5", "font-size": 13 }, v);
  const svg = s("svg", { viewBox: `0 0 ${B} ${H}`, role: "img", "aria-label": `${titel}. Werte stehen in der Tabelle.` });
  for (const v of yt) svg.append(s("line", { x1: L, x2: B - R, y1: Y(v), y2: Y(v), stroke: "#2a2e35" }), t(L - 8, Y(v) + 5, "end", de(v, nk)));
  for (const v of xt) svg.append(t(X(v), H - 8, "middle", de(v, x1 - x0 < 5 ? 1 : 0)));
  for (const r of serien) svg.append(s("path", { d: r.punkte.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(""), fill: "none", stroke: r.farbe, "stroke-width": 2, "stroke-linejoin": "round" }));
  const kreuz = s("line", { y1: O, y2: H - U, stroke: "#a3aab5", visibility: "hidden" }), dots = serien.map((r) => s("circle", { r: 5, fill: r.farbe, stroke: "#111317", "stroke-width": 2, visibility: "hidden" }));
  svg.append(kreuz, ...dots);
  const tipp = h("p.tipp.leise", "Diagramm berühren für genaue Werte");
  const zeig = (e) => {
    const k = svg.getBoundingClientRect(), v = x0 + ((((e.clientX - k.left) / k.width) * B - L) / (B - L - R)) * (x1 - x0), nah = serien.map((r) => r.punkte.reduce((a, b) => (Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a)));
    kreuz.setAttribute("x1", X(nah[0][0])); kreuz.setAttribute("x2", X(nah[0][0])); kreuz.setAttribute("visibility", "visible");
    nah.forEach((p, i) => { dots[i].setAttribute("cx", X(p[0])); dots[i].setAttribute("cy", Y(p[1])); dots[i].setAttribute("visibility", "visible"); });
    tipp.textContent = `${de(nah[0][0], xStellen)} ${xName}: ` + nah.map((p, i) => `${serien[i].name} ${de(p[1], stellen)} ${yName}`).join(", ");
  };
  svg.addEventListener("pointermove", zeig); svg.addEventListener("pointerdown", zeig);
  const erste = serien[0].punkte, n = Math.max(1, Math.ceil(erste.length / 40));
  return h("figure", h("h3", titel), h("p.klein.leise", { style: "margin:0" }, `${yName} über ${xName}${hinweis ? ". " + hinweis : ""}`),
    serien.length > 1 && h("div.legende", serien.map((r) => h("span", h("i", { style: `background:${r.farbe}` }), r.name))), svg, tipp,
    h("details", h("summary", "Als Tabelle"), tabelle([xName, ...serien.map((r) => `${r.name} (${yName})`)], erste.filter((_, i) => i % n === 0).map((p) => [de(p[0], xStellen), ...serien.map((r) => de(r.punkte.reduce((a, b) => (Math.abs(b[0] - p[0]) < Math.abs(a[0] - p[0]) ? b : a))[1], stellen))]))));
}

export function instrument(name, einheit, max, { stellen = 0, warn = null, min = 0 } = {}) {
  const W = (v) => -130 + 260 * Math.min(1, Math.max(0, (v - min) / (max - min))), P = (w, r) => [100 + r * Math.sin((w * Math.PI) / 180), 100 - r * Math.cos((w * Math.PI) / 180)];
  const g = s("svg", { viewBox: "0 0 200 176", role: "img", "aria-label": name });
  for (let i = 0; i <= 20; i++) { const w = -130 + 13 * i, gross = i % 5 === 0, [a, b] = P(w, 92), [c, d] = P(w, gross ? 78 : 85); g.append(s("line", { x1: a, y1: b, x2: c, y2: d, stroke: warn !== null && min + ((max - min) * i) / 20 >= warn ? "#ee2737" : gross ? "#f2f4f7" : "#a3aab5", "stroke-width": gross ? 3 : 1.5 })); }
  const nadel = s("g", { class: "nadel" }, s("line", { x1: 100, y1: 100, x2: 100, y2: 28, stroke: "#ee2737", "stroke-width": 4, "stroke-linecap": "round" }), s("circle", { cx: 100, cy: 100, r: 8, fill: "#191c21", stroke: "#a3aab5" }));
  nadel.style.transform = "rotate(-130deg)";
  const zahl = s("text", { x: 100, y: 148, "text-anchor": "middle", fill: "#f2f4f7", "font-size": 30, "font-family": "Anzeige,Arial" }, "–"), eh = s("text", { x: 100, y: 168, "text-anchor": "middle", fill: "#a3aab5", "font-size": 14 }, einheit);
  g.append(nadel, zahl, eh);
  return { knoten: h("div.instrument", g, h("span.klein", name)), setze(v) { const da = Number.isFinite(v); zahl.textContent = da ? de(v, stellen) : "–"; nadel.style.transform = `rotate(${da ? W(v) : -130}deg)`; } };
}

// Ein Farbton von dunkel nach hell. Helligkeit = Größe. Obere Stufe so gewählt, dass weiße Zahlen lesbar bleiben.
export const ton = (t) => { const a = [23, 34, 54], b = [45, 112, 196]; return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * Math.min(1, Math.max(0, t)))).join(",")})`; };

// 3D-Ansicht: einfache Parallelprojektion, hinten liegende Flächen zuerst.
export function karte3d(hole) {
  const c = h("canvas", { id: "karte3d", role: "img", "aria-label": "Kennfeld in 3D. Ziehen zum Drehen. Alle Werte stehen in der Tabelle darunter." });
  let dreh = -0.75, kipp = 0.62, zug = null;
  const male = () => {
    const k = hole(), b = c.clientWidth, ho = c.clientHeight, d = Math.min(3, devicePixelRatio || 1);
    if (!b || !k) return;
    c.width = b * d; c.height = ho * d;
    const g = c.getContext("2d"); g.scale(d, d);
    const ny = k.werte.length, nx = k.werte[0].length, alle = k.werte.flat(), lo = Math.min(...alle), hi = Math.max(...alle), m = Math.min(b * 0.62, ho * 0.7), sp = hi - lo || 1;
    const co = Math.cos(dreh), si = Math.sin(dreh), ck = Math.cos(kipp), sk = Math.sin(kipp);
    const P = (x, y, z) => { const u = x / Math.max(1, nx - 1) - 0.5, v = y / Math.max(1, ny - 1) - 0.5, p = u * co - v * si, q = u * si + v * co, w = (z - lo) / sp - 0.5; return [b / 2 + p * m, ho / 2 + (q * sk - w * ck * 0.62) * m, q]; };
    const boden = [[0, 0], [nx - 1, 0], [nx - 1, ny - 1], [0, ny - 1]].map(([x, y]) => P(x, y, lo));
    g.strokeStyle = "#3a404a"; g.beginPath(); boden.forEach((p, i) => g[i ? "lineTo" : "moveTo"](p[0], p[1])); g.closePath(); g.stroke();
    const fl = [];
    for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) { const e = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], p = e.map(([i, j]) => P(i, j, k.werte[j][i])); fl.push({ p, q: p.reduce((a, r) => a + r[2], 0), t: (e.reduce((a, [i, j]) => a + k.werte[j][i], 0) / 4 - lo) / sp }); }
    fl.sort((a, r) => a.q - r.q);
    for (const f of fl) { g.beginPath(); f.p.forEach((p, i) => g[i ? "lineTo" : "moveTo"](p[0], p[1])); g.closePath(); g.fillStyle = ton(f.t); g.fill(); g.strokeStyle = "rgba(190,215,245,.45)"; g.lineWidth = 0.8; g.stroke(); }
    g.fillStyle = "#fff"; for (const a of k.auswahl ?? []) { const [y, x] = a.split("/").map(Number), p = P(x, y, k.werte[y][x]); g.beginPath(); g.arc(p[0], p[1], 3.5, 0, 7); g.fill(); }
    g.fillStyle = "#a3aab5"; g.font = "13px Helvetica,Arial"; g.textAlign = "center";
    const xa = P((nx - 1) / 2, ny - 1, lo), ya = P(nx - 1, (ny - 1) / 2, lo), xb = P((nx - 1) / 2, 0, lo), yb = P(0, (ny - 1) / 2, lo), v = (p, r) => (p[1] > r[1] ? p : r), a = v(xa, xb), e = v(ya, yb);
    const schub = (p) => Math.min(b - 50, Math.max(50, p[0] + Math.sign(p[0] - b / 2) * 34));
    g.fillText(k.xName || "x", schub(a), Math.min(ho - 6, a[1] + 26)); g.fillText(k.yName || "y", schub(e), Math.min(ho - 6, e[1] + 26));
    g.textAlign = "left"; g.fillText(`${de(lo, hi < 20 ? 1 : 0)} bis ${de(hi, hi < 20 ? 1 : 0)} ${k.zName ?? ""}`, 12, 22);
  };
  c.addEventListener("pointerdown", (e) => { zug = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); });
  c.addEventListener("pointermove", (e) => { if (!zug) return; dreh -= (e.clientX - zug[0]) / 140; kipp = Math.min(1.35, Math.max(0.15, kipp + (e.clientY - zug[1]) / 180)); zug = [e.clientX, e.clientY]; male(); });
  c.addEventListener("pointerup", () => (zug = null)); c.addEventListener("pointercancel", () => (zug = null));
  new ResizeObserver(male).observe(c);
  return { knoten: c, male };
}
