/** Bausteine für „Wechselhaft“: Federn, Symbole, Statusleiste, Liedzeilen, Bildfolgen, Tastatur */
import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { akku, stoss } from "./takt";
import { ZEICHEN } from "./zeichen";

export const W = 1080, H = 1920;
export const klemm = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const weich = (x: number) => { const k = klemm(x); return k * k * k * (k * (6 * k - 15) + 10); };
export const raus = (x: number, n = 4) => 1 - Math.pow(1 - klemm(x), n);
export const misch = (a: number, b: number, k: number) => a + (b - a) * k;
/** gedämpfte Feder von 0 nach 1 */
export const feder = (t: number, w = 15, d = 0.72) => { if (t <= 0) return 0; const q = w * Math.sqrt(1 - d * d); return 1 - Math.exp(-w * d * t) * (Math.cos(q * t) + ((w * d) / q) * Math.sin(q * t)); };
export const FONT = "'Inter Variable', Inter, sans-serif";
export type Wort = [string, number, number?];
export type Zeile = Wort[];

/** Bildschirmorte der beiden Punkte in der 3D-Karte, je Bild (aus orte.json) */
export const DATEN: { orte: [number, number][][] } = { orte: [] };

/* ---------- Symbole ---------- */
const PFADE: Record<string, React.ReactNode> = {
  lampe: <path d="M8 3h8v3l-2 4v11h-4V10L8 6z" fill="currentColor" stroke="none" />, uhr: <><circle cx="12" cy="12" r="9" /><path d="M12 6.500V12l3.500 2" /></>,
  gabel: <><path d="M12 21V14C12 10.500 6 11 6 6M12 14c0-3.500 6-3 6-8" /><path d="M2.800 8.500L6 4.500l3.200 4M14.800 8.500L18 4.500l3.200 4" /></>,
};
export const Sym: React.FC<{ n: string; g?: number; f?: string; s?: number; voll?: boolean; style?: React.CSSProperties }> = ({ n, g = 48, f = "#fff", s = 2, voll, style }) => { const z = ZEICHEN[voll && ZEICHEN[n + "voll"] ? n + "voll" : n], q = z ? g * 1.18 : g; return <svg width={q} height={q} viewBox={z ? "0 0 56 56" : "0 0 24 24"} fill={z ? "currentColor" : "none"} stroke={z ? "none" : "currentColor"} strokeWidth={s} strokeLinecap="round" strokeLinejoin="round" style={{ color: f, display: "block", flexShrink: 0, margin: (g - q) / 2, ...style }}>{z ? z.map((d, i) => <path key={i} d={d} />) : PFADE[n]}</svg>; };
export const Kasten: React.FC<{ x: number; y: number; w: number; h: number; r?: number; f?: string; style?: React.CSSProperties; children?: React.ReactNode }> = ({ x, y, w, h, r = 0, f, style, children }) => <div style={{ position: "absolute", left: x, top: y, width: w, height: h, borderRadius: r, background: f, ...style }}>{children}</div>;
export const Text: React.FC<{ x: number; y: number; g: number; d?: number; f?: string; an?: "l" | "m" | "r"; style?: React.CSSProperties; children?: React.ReactNode }> = ({ x, y, g, d = 500, f = "#fff", an = "l", style, children }) => <div style={{ position: "absolute", left: x, top: y, fontSize: g, fontWeight: d, color: f, letterSpacing: "-0.022em", lineHeight: 1.15, whiteSpace: "nowrap", transform: an === "m" ? "translateX(-50%)" : an === "r" ? "translateX(-100%)" : undefined, ...style }}>{children}</div>;
export const Rund: React.FC<{ x: number; y: number; g: number; n: string; f?: string; b?: string; s?: number; style?: React.CSSProperties }> = ({ x, y, g, n, f = "#fff", b = "rgba(255,255,255,.12)", s, style }) => <Kasten x={x - g / 2} y={y - g / 2} w={g} h={g} r={g} f={b} style={{ display: "flex", alignItems: "center", justifyContent: "center", ...style }}><Sym n={n} g={g * 0.5} f={f} s={s} /></Kasten>;

/** Akku wie auf dem iPhone: Füllung und Zahl fallen mit dem Lied, rot ab 20 % */
const Akku: React.FC<{ f: string; t: number }> = ({ f, t }) => { const a = akku(t), rot = a <= 20.5, hell = f === "#fff", b = stoss(t); return <div style={{ position: "absolute", left: 926, top: 62, width: 82, height: 40, transform: `scale(${1 + 0.13 * b})` }}><div style={{ position: "absolute", inset: 0, borderRadius: 13, overflow: "hidden", background: hell ? "rgba(255,255,255,.4)" : "rgba(0,0,0,.36)" }}><div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${Math.max(7, a)}%`, background: rot ? "#ff3b30" : f }} /><div style={{ position: "absolute", inset: 0, textAlign: "center", fontSize: 32, lineHeight: "40px", fontWeight: 750, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums", color: rot ? "#fff" : hell ? "#000" : "#fff" }}>{Math.round(a)}</div></div><div style={{ position: "absolute", left: 85, top: 13, width: 5, height: 14, borderRadius: "0 5px 5px 0", background: f, opacity: 0.5 }} /></div>; };
export const Status: React.FC<{ f: string; zeit?: string; schloss?: boolean; insel?: number; kind?: React.ReactNode }> = ({ f, zeit = "03:14", schloss, insel = 0, kind }) => { const t = useCurrentFrame() / 60, aus = 1 - klemm(insel * 3); return <>
  <Text x={172} y={52} g={48} d={620} f={f} an="m" style={{ letterSpacing: "-0.03em", opacity: aus }}>{schloss ? "" : zeit}</Text>
  <Kasten x={540 - 166 - insel * 170} y={36} w={332 + insel * 340} h={98} r={60} f={`rgb(${28 * klemm(insel)},${28 * klemm(insel)},${32 * klemm(insel)})`} style={{ overflow: "hidden" }}>{insel < 0.1 ? <Kasten x={262} y={31} w={36} h={36} r={20} f="radial-gradient(circle at 40% 38%,#26305a 0%,#0b0d18 48%,#050507 100%)" /> : null}{kind}</Kasten>{schloss ? <div style={{ position: "absolute", left: 520, top: 65 }}><Sym n="schloss" g={40} f="#fff" /></div> : null}
  <div style={{ position: "absolute", inset: 0, opacity: aus, color: f, pointerEvents: "none" }}><svg width={62} height={42} style={{ position: "absolute", left: 786, top: 60 }} fill="currentColor">{[0, 1, 2, 3].map((i) => <rect key={i} x={i * 15} y={27 - i * 8} width={11} height={13 + i * 8} rx={3.500} opacity={i > (t > 13.1 && t < 14.1 ? 0 : 2) ? 0.32 : 1} />)}</svg><div style={{ position: "absolute", left: 858, top: 55 }}><Sym n="wlan" g={50} f={f} /></div><Akku f={f} t={t} /></div>
</>; };
export const Balken: React.FC<{ f: string }> = ({ f }) => <Kasten x={350} y={1884} w={380} h={13} r={8} f={f} />;

/** Bildfolge aus public/wechselhaft/<name>, ab Zeit `ab` mit 60 Bildern je Sekunde */
export const Folge: React.FC<{ n: string; i: number; max: number; x: number; y: number; w: number; h?: number; end?: string; style?: React.CSSProperties }> = ({ n, i, max, x, y, w, h = w, end = "webp", style }) => <Img src={staticFile(`wechselhaft/${n}/${String(klemm(Math.round(i), 0, max - 1)).padStart(3, "0")}.${end}`)} style={{ position: "absolute", left: x, top: y, width: w, height: h, ...style }} />;

/** Liedzeilen: Wörter federn von unten herein, ältere Zeilen werden blass und wandern nach oben weg */
export const Zeilen: React.FC<{ z: Zeile[]; t: number; x?: number; y: number; f: string; farbe: string; bis: number; max?: number; g?: number; schatten?: string; vor?: number }> = ({ vor = 0.17, z, t, x = 176, y, f, farbe, bis, max = 2, g = 108, schatten }) => {
  const lh = g * 1.07; let weg = 0; z.forEach((l, i) => { if (i >= max) weg += feder(t - l[0][1] + vor, 24, 0.95); }); const aus = weich((t - bis + 0.16) / 0.2);
  return <div style={{ position: "absolute", left: x, top: y - weg * lh - aus * 46, opacity: 1 - aus, filter: aus > 0.01 ? `blur(${aus * 12}px)` : undefined }}>{z.map((l, i) => {
    const oben = klemm(i - weg + 1), n = z[i + 1], alt = n && z.length > i + 1 ? weich((t - n[0][1] - 0.12) / 0.3) : 0, hell = misch(1, 0.42, alt * (max > 1 ? 1 : 0)) * Math.pow(oben, 1.6); if (t < l[0][1] - 0.05) return null;
    return <div key={i} style={{ position: "absolute", left: 0, top: i * lh, whiteSpace: "nowrap", fontSize: g, lineHeight: `${lh}px`, fontWeight: 740, letterSpacing: "-0.052em", opacity: hell, filter: oben < 0.98 ? `blur(${(1 - oben) * 9}px)` : undefined }}>{l.map(([w, ab, k], j) => { const p = feder(t - ab + 0.05, 19, 0.68), a = klemm((t - ab + 0.05) / 0.09); return <span key={j} style={{ display: "inline-block", marginRight: "0.235em", color: k ? farbe : f, opacity: a, transform: `translateY(${(1 - p) * 62}px) scale(${misch(0.86, 1, p)})`, transformOrigin: "0% 100%", textShadow: schatten, filter: a < 1 ? `blur(${(1 - a) * 8}px)` : undefined }}>{w}</span>; })}</div>; })}</div>;
};

/* ---------- Tastatur ---------- */
const REIHEN = ["QWERTZUIOPÜ", "ASDFGHJKLÖÄ", "YXCVBNM"];
export const Tasten: React.FC<{ y: number; t: number; druck: [string, number][] }> = ({ y, t, druck }) => {
  const an = druck.filter(([, a]) => t >= a && t < a + 0.11).map(([b]) => b.toUpperCase()), taste = (b: string, x: number, yy: number, w: number, f = "#fff", kind?: React.ReactNode) => { const d = an.includes(b); return <Kasten key={b + x} x={x} y={yy} w={w} h={112} r={14} f={f} style={{ display: "flex", alignItems: "center", justifyContent: "center", fontSize: 58, fontWeight: 400, color: "#000", ...(d && b !== " " ? { transform: "translateY(-104px) scale(1.42)", boxShadow: "0 10px 34px rgba(0,0,0,.35)", zIndex: 5 } : { boxShadow: "0 3px 0 rgba(0,0,0,.28)", ...(d ? { background: "#b9bfc9" } : {}) }) }}>{kind ?? b}</Kasten>; };
  return <Kasten x={0} y={y} w={1080} h={760} f="#cfd3da" r={48} style={{ overflow: "visible" }}>{["Es", "Sorry", "Ich"].map((b, i) => <React.Fragment key={b}><Text x={180 + i * 360} y={30} g={42} f="#111" an="m">{b}</Text>{i ? <Kasten x={i * 360} y={28} w={3} h={50} f="#a9aeb8" /> : null}</React.Fragment>)}
    {[...REIHEN[0]].map((b, i) => taste(b, 10 + i * 97, 108, 85))}{[...REIHEN[1]].map((b, i) => taste(b, 10 + i * 97, 252, 85))}{[...REIHEN[2]].map((b, i) => taste(b, 180 + i * 104, 396, 92))}{taste("auf", 10, 396, 136, "#abb1bc", <Sym n="umschalt" g={54} f="#111" />)}{taste("ab", 934, 396, 136, "#abb1bc", <Sym n="loesch" g={56} f="#111" />)}{taste("123", 10, 540, 250, "#abb1bc", <span style={{ fontSize: 42 }}>123</span>)}{taste(" ", 272, 540, 536, "#fff", " ")}{taste("ein", 820, 540, 250, "#abb1bc", <Sym n="eingabe" g={54} f="#111" />)}</Kasten>;
};
