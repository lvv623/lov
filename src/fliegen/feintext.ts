/** Feine, ruhige Schrift: Laufweite, Unschärfe, Buchstabe für Buchstabe oder getippt; vor oder hinter der Figur */
import * as THREE from "three";
import { leinwand } from "../atemweg/schrift";
import { klemm, misch, weich, zuf } from "../atemweg/physik";
export interface Zeile {
  w: { w: string; a: number }[];
  bis: number;
  modus: "laufweite" | "unschaerfe" | "buchstaben" | "tippen";
  /** Mitte in Bildpunkten, Schriftgröße, Laufweite in em */
  x?: number;
  y: number;
  gr: number;
  weite?: number;
  schrift?: string;
  staerke?: number;
  farbe?: string;
  hinter?: number;
  /** Wort mit dieser Nummer kräftiger */
  fett?: number;
}
export class Feintext {
  private l;
  constructor(private zeilen: Zeile[], szene: THREE.Scene, tiefe: Record<string, THREE.IUniform>) {
    this.l = [false, true].map((hi) => {
      const c = leinwand(1080, 1920), t = new THREE.CanvasTexture(c.canvas), u = { t: { value: t }, hinter: { value: 0 }, ...tiefe };
      t.colorSpace = THREE.SRGBColorSpace;
      t.premultiplyAlpha = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: "varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }",
        fragmentShader: "uniform sampler2D t,tz; uniform float hinter,nah,fern; varying vec2 v; void main(){ if(hinter>0.){ float z=nah*fern/(fern-texture2D(tz,v).r*(fern-nah)); if(z<hinter) discard; } gl_FragColor=texture2D(t,v)*vec4(vec3(1.15),1.); }",
      }));
      m.frustumCulled = false;
      m.renderOrder = hi ? -30 : 30;
      szene.add(m);
      return { c, t, u, m, hi };
    });
  }
  setze(t: number, bass: number) {
    for (const { c, t: tx, u, m, hi } of this.l) {
      const an = this.zeilen.filter((z) => !!z.hinter === hi && t > z.w[0].a - 0.1 && t < z.bis + 0.25);
      m.visible = an.length > 0;
      if (!m.visible) continue;
      c.clearRect(0, 0, 1080, 1920);
      u.hinter.value = hi ? an[0].hinter! : 0;
      for (const z of an) this.zeile(c, z, t, bass);
      tx.needsUpdate = true;
    }
  }
  private zeile(c: CanvasRenderingContext2D, z: Zeile, t: number, bass: number) {
    const raus = weich(t, z.bis, z.bis + 0.22), a0 = z.w[0].a, lauf = weich(t, a0, z.bis + 0.3), em = z.gr,
      weite = (z.weite ?? 0.12) * em * (z.modus === "laufweite" ? misch(0.55, 1.15, lauf) : 1) * (1 + raus * 1.5),
      f = (k: number) => `${z.fett === k ? 700 : (z.staerke ?? 500)} ${em}px ${z.schrift ?? "'Jost'"}`;
    // dunkler Verlauf unter der Zeile, damit sie auch auf der weißen Jacke lesbar bleibt
    const g = c.createLinearGradient(0, z.y - em * 2.6, 0, z.y + em * 2);
    g.addColorStop(0, "rgba(0,2,5,0)"); g.addColorStop(0.55, `rgba(0,2,5,${(0.62 * weich(t, a0 - 0.1, a0 + 0.15) * (1 - raus)).toFixed(3)})`); g.addColorStop(1, "rgba(0,2,5,0)");
    c.fillStyle = g;
    c.fillRect(0, z.y - em * 2.6, 1080, em * 4.6);
    c.save();
    c.textBaseline = "alphabetic";
    const lu = em * 0.3 + weite * 1.4,
      br = z.w.map((w, k) => { c.font = f(k); return [...w.w].reduce((s, q) => s + c.measureText(q).width + weite, -weite); });
    let x = (z.x ?? 540) - (br.reduce((s, b) => s + b, 0) + lu * (br.length - 1)) / 2;
    c.fillStyle = z.farbe ?? "#fff";
    c.shadowColor = "rgba(0,0,0,.85)";
    z.w.forEach((w, k) => {
      c.font = f(k);
      [...w.w].forEach((q, i) => {
        const v = t - w.a + 0.04 - (z.modus === "tippen" ? i * 0.045 : z.modus === "laufweite" ? 0 : i * 0.022), e = z.modus === "tippen" ? (v > 0 ? 1 : 0) : weich(v, 0, 0.22), b = c.measureText(q).width;
        if (e > 0) {
          const un = (z.modus === "unschaerfe" ? (1 - e) * 26 : z.modus === "buchstaben" ? (1 - e) * 9 : (1 - e) * 5) + raus * 16, y = z.y + (z.modus === "buchstaben" ? (1 - e) * em * 0.55 : 0) - raus * 14;
          c.globalAlpha = klemm(e * (1 - raus));
          c.filter = un > 0.4 ? `blur(${un.toFixed(1)}px)` : "none";
          c.shadowBlur = 22;
          c.fillText(q, x, y);
          c.shadowBlur = 0;
          if (z.modus !== "tippen" && bass > 0.05) { c.globalAlpha *= 0.35 * bass; c.filter = "blur(12px)"; c.fillText(q, x, y); }
          c.filter = "none";
        }
        x += b + weite;
      });
      if (z.modus === "tippen" && t > w.a - 0.04 && (k === z.w.length - 1 || t < z.w[k + 1].a - 0.04) && zuf(Math.floor(t * 8)) > 0.25) { c.globalAlpha = 1 - raus; c.fillRect(x - weite + 8, z.y - em * 0.72, em * 0.08, em * 0.8); }
      x += lu - weite;
    });
    c.restore();
  }
}
