/** Gezeichnete Figuren: schwarz mit leuchtend roter Kontur. Ursprung zwischen den Füßen, Höhe etwa 300 */
export type C = CanvasRenderingContext2D;
export type P = [number, number];
export interface Pose { sie?: boolean; lh?: P; rh?: P; blick?: P; zu?: number; wut?: number; brille?: number; mund?: number; neig?: number; fl?: number; fr?: number; t: number; rand?: string }
const ROT = "#ff3626", SCHWARZ = "#060507";

function gelenk(a: P, b: P, l: number, s: number): P {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(2 * l - 0.5, Math.hypot(dx, dy)) || 1, h = Math.sqrt(l * l - (d * d) / 4), n = Math.hypot(dx, dy) || 1;
  return [a[0] + dx / 2 - (dy / n) * h * s, a[1] + dy / 2 + (dx / n) * h * s];
}
export function figur(c: C, x: number, y: number, s: number, p: Pose) {
  const rand = p.rand ?? ROT, atem = Math.sin(p.t * 5.2) * 2.2, n = p.neig ?? 0; c.save(); c.translate(x, y);
  const sch = c.createRadialGradient(0, 0, 0, 0, 0, 90 * Math.abs(s)); sch.addColorStop(0, "rgba(0,0,0,.75)"); sch.addColorStop(1, "rgba(0,0,0,0)"); c.save(); c.scale(1, 0.16); c.fillStyle = sch; c.beginPath(); c.arc(0, 0, 90 * Math.abs(s), 0, 7); c.fill(); c.restore();
  c.scale(s, Math.abs(s)); c.rotate(n * 0.4); c.lineCap = c.lineJoin = "round"; c.shadowColor = rand;
  const linie = (q: P[], b: number) => { c.beginPath(); q.forEach(([X, Y], i) => (i ? c.lineTo(X, Y) : c.moveTo(X, Y))); c.shadowBlur = 16; c.strokeStyle = rand; c.lineWidth = b + 6; c.stroke(); c.shadowBlur = 0; c.strokeStyle = SCHWARZ; c.lineWidth = b; c.stroke(); };
  const form = (f: () => void) => { c.beginPath(); f(); c.closePath(); c.shadowBlur = 16; c.strokeStyle = rand; c.lineWidth = 6; c.stroke(); c.shadowBlur = 0; c.fillStyle = SCHWARZ; c.fill(); };
  // Beine und Schuhe
  for (const [k, w] of [[-1, p.fl ?? 0], [1, p.fr ?? 0]] as const) { const a: P = [k * 17, -98], b: P = [k * 24 + w, -7 - Math.abs(w) * 0.12]; linie([a, gelenk(a, b, 47, -k * 0.35), b, [b[0] + k * 13, b[1]]], p.sie ? 17 : 22); }
  c.translate(0, atem * 0.5); c.rotate(n);
  // hinter dem Körper: Pferdeschwanz
  if (p.sie) { const w = Math.sin(p.t * 3.1) * 7; form(() => { c.moveTo(-26, -276); c.quadraticCurveTo(-78, -282, -76 - w, -218); c.quadraticCurveTo(-74 - w, -178, -52 - w * 1.4, -158); c.quadraticCurveTo(-56, -205, -34, -238); }); }
  if (p.sie) form(() => { c.moveTo(-24, -204); c.quadraticCurveTo(0, -212, 24, -204); c.lineTo(20, -140); c.quadraticCurveTo(34, -104, 46, -78); c.quadraticCurveTo(0, -66, -46, -78); c.quadraticCurveTo(-34, -104, -20, -140); });
  else {
    form(() => { c.moveTo(-30, -206); c.quadraticCurveTo(0, -216, 30, -206); c.quadraticCurveTo(42, -160, 36, -92); c.quadraticCurveTo(0, -84, -36, -92); c.quadraticCurveTo(-42, -160, -30, -206); });
    c.strokeStyle = "rgba(255,70,50,.42)"; c.lineWidth = 2; for (let i = 0; i < 4; i++) { const Y = -186 + i * 24; c.beginPath(); c.moveTo(-36, Y); c.quadraticCurveTo(0, Y + 9, 36, Y); c.stroke(); }
    c.strokeStyle = "#e8b23a"; c.lineWidth = 3; c.beginPath(); c.moveTo(1, -200); c.lineTo(1, -92); c.stroke();
  }
  // Arme
  for (const [k, z, r] of [[-1, p.lh, [-46, -112]], [1, p.rh, [46, -112]]] as [number, P | undefined, P][]) { const h = z ?? [r[0], r[1] + atem], a: P = [k * (p.sie ? 24 : 32), -192], d = Math.hypot(h[0] - a[0], h[1] - a[1]), e: P = d > 94 ? [a[0] + ((h[0] - a[0]) * 94) / d, a[1] + ((h[1] - a[1]) * 94) / d] : h; linie([a, gelenk(a, e, 48, h[1] < -190 ? -k * 1 : k), e], p.sie ? 15 : 19); form(() => c.arc(e[0], e[1], p.sie ? 9 : 11, 0, 7)); }
  // Kopf mit Sturmmaske
  const [bx, by] = p.blick ?? [0, 0]; form(() => c.ellipse(0, -254, 43, 46, 0, 0, 7)); if (p.sie) form(() => { c.moveTo(-41, -262); c.quadraticCurveTo(-34, -304, 6, -301); c.quadraticCurveTo(42, -296, 42, -262); c.quadraticCurveTo(10, -290, -41, -262); });
  c.save(); c.beginPath(); c.ellipse(0, -254, 42, 45, 0, 0, 7); c.clip(); const g = c.createRadialGradient(-14, -284, 0, -14, -284, 70); g.addColorStop(0, "rgba(255,120,90,.3)"); g.addColorStop(1, "rgba(255,80,60,0)"); c.fillStyle = g; c.fillRect(-60, -310, 120, 120); if (!p.sie) { c.strokeStyle = "rgba(255,90,70,.28)"; c.lineWidth = 2; for (const Y of [-278, -238, -226]) { c.beginPath(); c.moveTo(-44, Y); c.quadraticCurveTo(0, Y + 10, 44, Y - 2); c.stroke(); } } c.restore();
  const ex = bx * 11, ey = -258 + by * 8, lid = Math.max(p.zu ?? 0, p.t % 2.7 < 0.11 ? 1 : 0);
  if (p.brille) { c.fillStyle = "#0b0b10"; c.strokeStyle = "#ffd22e"; c.lineWidth = 3.5; c.shadowColor = "#ffd22e"; c.shadowBlur = 10; for (const k of [-1, 1]) { c.beginPath(); c.roundRect(ex + k * 19 - 17, ey - 11, 34, 21, 7); c.fill(); c.stroke(); } c.beginPath(); c.moveTo(ex - 3, ey - 4); c.lineTo(ex + 3, ey - 4); c.stroke(); c.shadowBlur = 0; const l = ((p.t * 0.9) % 1.4) * 70 - 45; c.save(); c.beginPath(); for (const k of [-1, 1]) c.roundRect(ex + k * 19 - 16, ey - 10, 32, 19, 6); c.clip(); c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 6; c.beginPath(); c.moveTo(l - 8, ey + 14); c.lineTo(l + 8, ey - 14); c.stroke(); c.restore(); }
  else for (const k of [-1, 1]) { c.fillStyle = "#fff"; c.shadowColor = "#fff"; c.shadowBlur = 8; c.beginPath(); c.ellipse(ex + k * 14, ey, 6, Math.max(1.2, 9.5 * (1 - lid)), 0, 0, 7); c.fill(); c.shadowBlur = 0; if (p.wut) { c.strokeStyle = SCHWARZ; c.lineWidth = 9; c.beginPath(); c.moveTo(ex + k * 26, ey - 15 * 1); c.lineTo(ex + k * 4, ey - 15 + 11 * p.wut); c.stroke(); c.strokeStyle = rand; c.lineWidth = 3; c.beginPath(); c.moveTo(ex + k * 25, ey - 12); c.lineTo(ex + k * 5, ey - 12 + 9 * p.wut); c.stroke(); } if (p.sie && lid < 0.5) { c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath(); c.moveTo(ex + k * 18, ey - 7); c.lineTo(ex + k * 23, ey - 11); c.stroke(); } }
  if (p.mund) { c.fillStyle = "#ff4a3a"; c.beginPath(); c.ellipse(ex, ey + 24, 7, 2 + 8 * p.mund, 0, 0, 7); c.fill(); }
  if (p.sie) { c.strokeStyle = "#ffc93c"; c.lineWidth = 3.5; c.shadowColor = "#ffc93c"; c.shadowBlur = 8; c.beginPath(); c.arc(-40, -232 + Math.sin(p.t * 4) * 1.5, 8, 0, 7); c.stroke(); c.shadowBlur = 0; }
  c.restore();
}
export function herz(c: C, x: number, y: number, r: number, dreh = 0, a = 1) {
  if (r <= 0) return; c.save(); c.translate(x, y); c.rotate(dreh); c.scale(r, r); c.globalAlpha *= a; const f = () => { c.beginPath(); c.moveTo(0, 0.95); c.bezierCurveTo(-1.5, -0.05, -1.05, -1.05, -0.48, -0.95); c.bezierCurveTo(-0.2, -0.92, -0.05, -0.75, 0, -0.55); c.bezierCurveTo(0.05, -0.75, 0.2, -0.92, 0.48, -0.95); c.bezierCurveTo(1.05, -1.05, 1.5, -0.05, 0, 0.95); c.closePath(); }; f(); const g = c.createLinearGradient(-0.4, -1, 0.4, 1); g.addColorStop(0, "#ff8a78"); g.addColorStop(0.35, "#ff3a30"); g.addColorStop(1, "#b80d16"); c.shadowColor = "#ff2a20"; c.shadowBlur = 30; c.fillStyle = g; c.fill(); c.shadowBlur = 0; c.lineWidth = 0.05; c.strokeStyle = "rgba(255,225,190,.8)"; c.stroke(); c.fillStyle = "rgba(255,255,255,.6)"; c.beginPath(); c.ellipse(-0.55, -0.55, 0.22, 0.12, -0.7, 0, 7); c.fill(); c.restore();
}
