// Reine Rechenmodelle. Hier entsteht nichts, was in ein Steuergerät gehört.
// Werksangaben: 335i N54 über eine zweite Quelle geprüft, 316d nur aus übereinstimmenden Suchauszügen ("auszug"), der Rest ist ungeprüft und in der App änderbar.
// [Name, Motor, kW, bei 1/min, Nm, von, bis, Abregeldrehzahl der Anzeige, geprüft]
export const MOTOREN = [
  ["316d", "N47", 85, 4000, 260, 1750, 2500, 5000, "auszug"],
  ["318d", "N47", 105, 4000, 300, 1750, 2500, 5000, false], ["320d", "N47", 130, 4000, 350, 1750, 3000, 5000, false],
  ["325d", "M57", 145, 4000, 400, 1300, 3250, 5000, false], ["330d", "N57", 180, 4000, 520, 1750, 3000, 5000, false],
  ["335d", "M57", 210, 4400, 580, 1750, 2250, 5000, false], ["335i", "N54", 225, 5800, 400, 1300, 5000, 7000, true], ["335i LCI", "N55", 225, 5800, 400, 1200, 5000, 7000, false],
].map(([name, motor, kw, nP, nm, n1, n2, max, geprueft]) => ({ id: `${name} ${motor}`, name, motor, kw, nP, nm, n1, n2, max, geprueft }));
export const PS = 1.35962;
const NEUTRAL = { nm: 0, kw: 0, pedal: 50, entfaltung: 50, ansprechen: 50, leerlauf: 0, sparen: 0 };
// Prozentwerte sind Annahmen für die Simulation, keine Zusagen eines Tuners.
export const PROFILE = [
  { id: "s0", name: "Stage 0", kurz: "Serie", text: "Original. Nichts verändert.", werte: { ...NEUTRAL } },
  { id: "eco", name: "Stage 1 Eco", kurz: "Sparsam", text: "Mehr Kraft bei niedriger Drehzahl, sanftes Pedal.", werte: { nm: 8, kw: 4, pedal: 35, entfaltung: 60, ansprechen: 50, leerlauf: 0, sparen: 60 } },
  { id: "s1", name: "Stage 1", kurz: "Nur Software", text: "Serienteile. Rechnet mit 15 % mehr.", werte: { nm: 15, kw: 15, pedal: 58, entfaltung: 60, ansprechen: 65, leerlauf: 0, sparen: 10 } },
  { id: "s2", name: "Stage 2", kurz: "Mit Umbau", text: "Braucht Ladeluftkühler und geprüfte Kühlung. Katalysator und Partikelfilter bleiben drin.", werte: { nm: 22, kw: 22, pedal: 65, entfaltung: 65, ansprechen: 75, leerlauf: 0, sparen: 0 } },
  { id: "custom", name: "Custom Tune", kurz: "Selbst einstellen", text: "Alle Regler frei.", werte: { ...NEUTRAL } },
];
// Grenzen der Regler. Der Leerlauf lässt sich zum Motorschutz nur anheben.
export const REGLER = {
  nm: ["Drehmoment", 0, 25, "%"], kw: ["Leistung", 0, 25, "%"], pedal: ["Gaspedal", 0, 100, ""], entfaltung: ["Kraft von unten", 0, 100, ""],
  ansprechen: ["Turbo-Ansprechen", 0, 100, ""], leerlauf: ["Leerlauf anheben", 0, 150, "1/min"], sparen: ["Sparstrategie", 0, 100, ""],
};
export const begrenze = (w) => Object.fromEntries(Object.entries(REGLER).map(([k, [, min, max]]) => [k, Math.min(max, Math.max(min, Number.isFinite(+w?.[k]) ? +w[k] : NEUTRAL[k]))]));
const LEERLAUF = (m) => (m.max > 6000 ? 700 : 780);

function serie(m, n, tief) {
  const mP = (m.kw * 9549) / m.nP;
  if (n <= m.n1) return m.nm * (0.42 + 0.58 * Math.max(0, (n - 700) / (m.n1 - 700)) ** tief);
  if (n <= m.n2) return m.nm;
  if (n <= m.nP) return m.nm + (mP - m.nm) * ((n - m.n2) / (m.nP - m.n2));
  return ((m.kw * 9549) / n) * (1 - 0.3 * ((n - m.nP) / (m.max - m.nP)) ** 1.5);
}
export function kurve(m, werte, schritt = 100) {
  const w = begrenze(werte), r = [];
  for (let n = 800; n <= m.max; n += schritt) {
    const t = Math.min(1, Math.max(0, (n - m.n2) / (m.nP - m.n2)));
    const nm = serie(m, n, 1.5 - w.entfaltung / 100) * (1 + (w.nm * (1 - t) + w.kw * t) / 100);
    r.push({ n, nm, ps: ((nm * n) / 9549) * PS });
  }
  return r;
}
export const spitze = (k) => ({ nm: Math.max(...k.map((x) => x.nm)), ps: Math.max(...k.map((x) => x.ps)) });
export const pedal = (x, stellung) => x ** (2 ** ((50 - stellung) / 50));
export const ladedruck = (t, ansprechen) => 1 - Math.exp(-t / (1.1 - 0.7 * (ansprechen / 100)));
export const leerlauf = (m, w) => LEERLAUF(m) + begrenze(w).leerlauf;
export function wunschmoment(m, werte) {
  const w = begrenze(werte), x = [], y = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  for (let i = 0; i < 12; i++) x.push(Math.round((1000 + ((m.max - 1000) * i) / 11) / 50) * 50);
  const k = kurve(m, w, 50), bei = (n) => k.reduce((a, b) => (Math.abs(b.n - n) < Math.abs(a.n - n) ? b : a)).nm;
  const spar = (p) => 1 - (w.sparen / 100) * 0.12 * Math.sin(Math.PI * p);
  return { x, y, xName: "1/min", yName: "Pedal %", zName: "Nm", werte: y.map((p) => x.map((n) => +(bei(n) * pedal(p / 100, w.pedal) * spar(p / 100)).toFixed(1))) };
}
// Fahrt für Simulator und Instrumente: beschleunigen, rollen, bremsen.
export function fahrt(m, t) {
  const p = t % 24, gas = p < 2 ? 0 : p < 11 ? 0.85 : p < 16 ? 0.25 : 0, kmh = p < 2 ? 0 : p < 11 ? 130 * (1 - Math.exp(-(p - 2) / 5)) : p < 16 ? 108 : Math.max(0, 108 - (p - 16) * 15);
  const stufen = [0, 28, 50, 78, 112, 170], g = Math.max(1, stufen.findIndex((v) => kmh < v)), ende = m.max * 0.9;
  const rpm = kmh < 3 ? LEERLAUF(m) : Math.max(1100, ende * (kmh / stufen[g]));
  return { rpm, kmh, last: 15 + gas * 80, kuehl: 90, lade: 100 + gas * 90, ansaug: 28 + gas * 10, luft: (rpm / 1000) * (2 + gas * 28), pedal: gas * 100 };
}
