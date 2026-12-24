// Projiziert Russland (Natural Earth, ohne die Krim) flächentreu für das Video
import { readFileSync, writeFileSync } from "node:fs";
import { feature } from "topojson-client";
const w = JSON.parse(
  readFileSync("node_modules/world-atlas/countries-50m.json", "utf8"),
);
const f = feature(w, w.objects.countries).features;
const R = Math.PI / 180,
  la0 = 62 * R,
  lo0 = 98 * R;
const proj = ([lo, la]) => {
  const p = la * R,
    l = lo * R - lo0;
  const k = Math.sqrt(
    2 /
      (1 +
        Math.sin(la0) * Math.sin(p) +
        Math.cos(la0) * Math.cos(p) * Math.cos(l)),
  );
  return [
    k * Math.cos(p) * Math.sin(l),
    -k *
      (Math.cos(la0) * Math.sin(p) - Math.sin(la0) * Math.cos(p) * Math.cos(l)),
  ];
};
const polys = (g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);
const inside = ([x, y], ring) =>
  ring.reduce((c, [a, b], i) => {
    const [d, e] = ring.at(i - 1);
    return b > y !== e > y && x < ((d - a) * (y - b)) / (e - b) + a ? !c : c;
  }, false);
const path = (ring) =>
  "M" +
  ring
    .map(proj)
    .map(([x, y]) => `${(x * 1000).toFixed(1)} ${(y * 1000).toFixed(1)}`)
    .join("L") +
  "Z";
const russia = [],
  others = [];
for (const c of f)
  for (const p of polys(c.geometry)) {
    const crimea = inside([34.2, 45.3], p[0]);
    if (crimea && c.id === "643") others.push(path(p[0]));
    else if (c.id === "643") {
      if (p[0].length > 8) russia.push(path(p[0]));
    } else if (
      p[0].length > 10 &&
      p[0].some(([lo, la]) => la > 25 && lo > 5 && lo < 180)
    )
      others.push(path(p[0]));
  }
const at = Object.fromEntries(
  Object.entries({
    Moskau: [37.6, 55.75],
    Kamtschatka: [159, 56],
    Oimjakon: [142.8, 63.5],
    Baikalsee: [108, 53.5],
    Wrangelinsel: [180, 71.2],
    Jamal: [70, 70],
    Amur: [135, 45.5],
    Tschukotka: [-174, 66.5],
  }).map(([k, v]) => [k, proj(v).map((x) => Math.round(x * 1000))]),
);
// Baikalsee, vereinfachter Umriss
const lake = path([
  [103.7, 51.6],
  [104.8, 51.8],
  [106, 52.4],
  [107.5, 52.9],
  [108.7, 53.8],
  [109.6, 54.8],
  [109.9, 55.7],
  [109.2, 55.75],
  [108.6, 55],
  [107.5, 54.2],
  [106.5, 53.5],
  [105.5, 52.8],
  [104.4, 51.95],
]);
writeFileSync(
  "src/russland/map.json",
  JSON.stringify({
    russia: russia.join(""),
    others: others.join(""),
    lake,
    at,
  }),
);
console.log(
  russia.length,
  others.length,
  at,
  JSON.stringify({ russia, others }).length,
);
