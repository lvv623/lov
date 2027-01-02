// Kleine Bausteine. Inhalte gehen immer als Text in die Seite, nie als HTML.
export function h(art, eig, ...kinder) {
  const [tag, ...kl] = art.split("."), e = document.createElement(tag || "div");
  if (kl.length) e.className = kl.join(" ");
  if (eig && (typeof eig !== "object" || eig instanceof Node || Array.isArray(eig))) { kinder.unshift(eig); eig = null; }
  for (const [k, v] of Object.entries(eig ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k === "value" || k === "checked" || k === "disabled" || k === "selected") e[k] = v; else e.setAttribute(k, v === true ? "" : v);
  }
  return rein(e, ...kinder);
}
// Hängt an und lässt null, undefined und false weg.
export function rein(e, ...kinder) { e.append(...kinder.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false).map((x) => (x instanceof Node ? x : String(x)))); return e; }
export const s = (tag, eig = {}, ...kinder) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(eig)) e.setAttribute(k, v); e.append(...kinder); return e; };
export const de = (x, n = 0) => (Number.isFinite(x) ? x.toLocaleString("de", { minimumFractionDigits: n, maximumFractionDigits: n }) : "–");
export const zeit = (t) => new Date(t).toLocaleString("de", { dateStyle: "medium", timeStyle: "short" });
export const status = (x) => h(`span.status.${{ belegt: "gut", sekundär: "warn", unverifiziert: "schlecht" }[x] ?? "x"}`, x);
export const punkt = (ok, text) => h(`span.status.${ok === true ? "gut" : ok === false ? "schlecht" : "warn"}`, text);
export const hinweis = (art, ...k) => h(`div.hinweis.${art}`, ...k.map((x) => (typeof x === "string" ? h("p", x) : x)));
export const knopf = (text, onclick, kl = "", eig = {}) => h(`button${kl ? "." + kl : ""}`, { type: "button", onclick, ...eig }, text);
export const feld = (name, kind) => h("label.feld", h("span", name), kind);
export const wahl = (werte, jetzt, f) => h("select", { onchange: (e) => f(e.target.value) }, werte.map(([w, t]) => h("option", { value: w, selected: String(w) === String(jetzt) }, t)));
export function tabs(liste, jetzt, f) { const t = h("div.tabs", { role: "tablist" }, liste.map(([id, t]) => h("button", { type: "button", role: "tab", "aria-selected": String(id === jetzt), onclick: () => f(id) }, t))); requestAnimationFrame(() => { const a = t.querySelector("[aria-selected=true]"); if (a) t.scrollLeft = a.offsetLeft - t.offsetLeft - (t.clientWidth - a.offsetWidth) / 2; }); return t; }
export const tabelle = (kopf, zeilen) => h("div.rollt", h("table", h("thead", h("tr", kopf.map((k) => h("th", k)))), h("tbody", zeilen.map((z) => h("tr", z.map((c) => h("td", c)))))));

let weg;
export function melde(text, fehler = false) {
  const m = document.getElementById("meldung");
  m.textContent = text; m.className = fehler ? "fehler" : ""; m.hidden = false;
  clearTimeout(weg); weg = setTimeout(() => (m.hidden = true), fehler ? 8000 : 4000);
}
export function blatt(titel, ...k) {
  const d = document.getElementById("blatt");
  d.oncancel = null;
  d.replaceChildren(h("h2", { style: "margin-top:0" }, titel), ...k.flat());
  if (!d.open) d.showModal();
  return { zu: () => d.close(), d };
}
export function frage(titel, text, ja) {
  return new Promise((ok) => { const b = blatt(titel, h("p", text), h("div.reihe", knopf("Abbrechen", () => { b.zu(); ok(false); }), knopf(ja, () => { b.zu(); ok(true); }, "gefahr"))); b.d.oncancel = () => ok(false); });
}
const gerahmt = () => { try { return self !== top; } catch { return true; } };
// Eingebettet sind Downloads gesperrt, dann gibt es den Text zum Kopieren.
export function gib(name, text) {
  if (!gerahmt()) {
    const u = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    h("a", { href: u, download: name }).click(); setTimeout(() => URL.revokeObjectURL(u), 10000); return;
  }
  const t = h("textarea", { rows: 10, readonly: true, "aria-label": name }); t.value = text;
  const b = blatt(name, t, h("div.reihe", { style: "margin-top:12px" }, knopf("Kopieren", async () => { t.select(); try { await navigator.clipboard.writeText(text); } catch { document.execCommand("copy"); } melde("Kopiert"); }, "haupt"), knopf("Schließen", () => b.zu())));
}
export const eingebettet = gerahmt;
