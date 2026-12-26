/** Clip-Edit „Nachtblau“: Schnitte auf den Takt, Einschübe als blaue Tontrennung, Wisch-, Zoom-, Dreh- und Lichtstreifen-Übergänge */
import * as THREE from "three";
import { staticFile } from "remotion";
import { klemm, zuf } from "../atemweg/physik";
import PLAN from "./plan.json";

export const NACHTBLAU_FRAMES = PLAN.bilder;
/** starke Bassschläge */
const BASS = [0.88, 2.55, 3.35, 5.01, 6.66, 7.52, 8.32, 9.18, 9.98, 10.83, 11.63, 13.29, 14.15, 14.95, 15.81, 16.6, 18.26, 19.92, 20.78, 21.57, 23.23, 24.09, 24.89, 26.54];
/** Übergang je Schnitt: Zoom, Wisch links/rechts, Streifen, hoch, Drehung, Blitz */
const ART = ["zoom", "links", "streif", "zoom", "hoch", "blitz", "dreh", "rechts", "streif", "zoom", "links", "dreh", "blitz"];
const FRAG = /* glsl */ `precision highp float; in vec2 vUv; out vec4 aus; uniform sampler2D b; uniform vec2 schub,wisch; uniform float zeit,zoom,dreh,radial,kreis,rgb,blitz,blau,um,balken,streif,streifX,bass,an,warm; uniform int proben;
float hsh(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x),mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x),f.y); }
vec2 sp(vec2 u){ u=clamp(u,-1.,2.); return 1.-abs(1.-mod(u,2.)); }
float hell(vec2 u,float l){ return dot(textureLod(b,sp(u),l).rgb,vec3(.3,.59,.11)); }
vec3 blauton(vec2 u){ float o=(hell(u,6.5)+hell(vec2(.3,.4),7.5)+hell(vec2(.7,.6),7.5))/3.,L=hell(u,1.6),d=(L-o)/max(.1,.55*o+.09),x=um>.5?-d:d; x+=(ns(u*vec2(210.,120.))-.5)*.16;
  vec3 c=mix(vec3(.004,.008,.05),vec3(.01,.09,.86),smoothstep(-.62,-.5,x)); c=mix(c,vec3(.02,.42,1.),smoothstep(.05,.17,x)); c=mix(c,vec3(.38,.95,1.),smoothstep(.72,.84,x)); c=mix(c,vec3(.94,1.,1.),smoothstep(1.5,1.65,x));
  float k=abs(hell(u+vec2(.0022,0.),1.)-hell(u-vec2(.0022,0.),1.))+abs(hell(u+vec2(0.,.0035),1.)-hell(u-vec2(0.,.0035),1.)); return c+vec3(.1,.75,1.)*smoothstep(.1,.4,k)*.6; }
vec3 film(vec2 u){ vec3 c=texture(b,sp(u)).rgb; float L=dot(c,vec3(.3,.59,.11)); float o=(hell(vec2(.3,.4),8.)+hell(vec2(.7,.6),8.)+hell(vec2(.5),9.))/3.; c=1.-pow(max(1.-c,0.),vec3(clamp(.17/max(o,.02),1.,2.3))); L=dot(c,vec3(.3,.59,.11)); c=mix(vec3(L),c,.84); c=mix(c,c*c*(3.-2.*c),.75); c*=mix(vec3(.72,.9,1.2),vec3(1.12,.95,.78),mix(warm,smoothstep(.15,.75,L),.6)); c*=.93;
  vec3 g=textureLod(b,sp(u),4.5).rgb; c+=max(g-.55,0.)*vec3(.5,.62,.9)*(.6+bass*.8); return c; }
vec3 bild(vec2 u){ return blau>.5?blauton(u):film(u); }
void main(){ float asp=16./9.; vec2 a=(vUv-.5)*vec2(asp,1.); float w0=hsh(gl_FragCoord.xy+fract(zeit*3.1)*37.),n=float(proben),r2=dot(a,a); vec3 c=vec3(0.);
  for(int i=0;i<proben;i++){ float x=proben>1?(float(i)+w0)/n-.5:0.,w=dreh+kreis*x,s=sin(w),k=cos(w); vec2 q=mat2(k,-s,s,k)*a/zoom; q*=1.-radial*(x+.5); q=q/vec2(asp,1.)+.5+schub+wisch*x; if(rgb>.0005){ vec2 v=(vUv-.5)*rgb*2.+vec2(rgb*.6,0.); c+=vec3(bild(q+v).r,bild(q).g,bild(q-v).b); } else c+=bild(q); }
  c/=n; c*=1.-.62*smoothstep(.28,.95,sqrt(r2));
  // Lichtstreifen jagen quer durchs Bild
  if(streif>.001){ float y=vUv.y*1.+a.x*.12,z=pow(ns(vec2(a.x*.6-streifX*3.,y*34.+7.)),7.)*5.+pow(ns(vec2(a.x*.35-streifX*5.,y*95.)),10.)*9.,h=exp(-pow((a.x-streifX)*1.1,2.)); vec3 f=mix(vec3(.05,.3,1.),vec3(.5,.95,1.),clamp(z*.5,0.,1.)); c+=f*z*h*streif*1.5+vec3(.05,.22,.75)*h*streif*.35; }
  c+=(hsh(gl_FragCoord.xy*.71+fract(zeit*7.3)*91.)-.5)*.075; c=mix(c,vec3(.8,.93,1.),blitz); c*=an; float bk=balken*.125; c*=smoothstep(bk-.0008,bk+.0008,vUv.y)*smoothstep(bk-.0008,bk+.0008,1.-vUv.y); aus=vec4(clamp(c,0.,1.),1.); }`;

export class Regie {
  r: THREE.WebGLRenderer; private s = new THREE.Scene(); private k = new THREE.OrthographicCamera(); private u: Record<string, THREE.IUniform> = {}; private lager = new Map<string, THREE.Texture>();
  constructor(c: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas: c, preserveDrawingBuffer: true, antialias: false }); this.r.setSize(1920, 1080, false); this.r.outputColorSpace = THREE.LinearSRGBColorSpace;
    for (const n of "zeit zoom dreh radial kreis rgb blitz blau um balken streif streifX bass an warm proben".split(" ")) this.u[n] = { value: 0 }; this.u.b = { value: null }; this.u.schub = { value: new THREE.Vector2() }; this.u.wisch = { value: new THREE.Vector2() };
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: "in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: FRAG, uniforms: this.u, depthTest: false, depthWrite: false })); q.frustumCulled = false; this.s.add(q);
  }
  private async hol(k: string) { let t = this.lager.get(k); if (!t) { const i = new Image(); i.src = staticFile(k); await i.decode(); t = new THREE.Texture(i); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; this.lager.set(k, t); if (this.lager.size > 4) { const [a, x] = this.lager.entries().next().value!; x.dispose(); this.lager.delete(a); } } return t; }
  async zeichne(f: number) {
    const t = f / 60, S = PLAN.spuren, i = S.findLastIndex((s) => f >= s.von), sp = S[i], g = f - sp.von, seit = g / 60, rest = (sp.n - g) / 60, b = await this.hol(`nachtblau/b/${sp.id}_${String(g).padStart(4, "0")}.jpg`); let ruck = 0, puls = 0; for (const a of BASS) if (t >= a) { ruck += Math.exp(-(t - a) * 11); puls += Math.exp(-(t - a) * 6); }
    const q = (t - PLAN.t0) / PLAN.takt, schlag = Math.exp(-(q - Math.floor(q)) * PLAN.takt * 9), o: Record<string, number> = { zeit: t, zoom: 1.035 + (i % 2 ? 0.035 * seit : 0.05 - 0.03 * seit) + 0.05 * puls + 0.012 * schlag, dreh: 0.005 * Math.sin(t * 1.1) + ruck * 0.012 * Math.sin(t * 67), radial: 0.05 * ruck, kreis: 0, rgb: 0.0012 + 0.006 * ruck, blitz: 0, blau: 0, um: 0, balken: sp.balken, streif: 0, streifX: 0, bass: puls, an: klemm(t / 0.1) * klemm((NACHTBLAU_FRAMES - 1 - f) / 13), warm: i % 3 === 0 ? 0.75 : 0.35, proben: ruck > 0.08 ? 7 : 1 };
    const sch = this.u.schub.value as THREE.Vector2, wi = this.u.wisch.value as THREE.Vector2; sch.set(0.003 * Math.sin(t * 1.7) + ruck * 0.011 * Math.sin(t * 79), 0.003 * Math.sin(t * 1.3) + ruck * 0.011 * Math.sin(t * 93)); wi.set(0, 0); if (sp.aus[0] === 40) { o.zoom *= 1.1; sch.y += 0.036; } // Einblendung am unteren Rand bleibt draußen
    // Übergang: letzte Bilder der alten und erste der neuen Szene bewegen sich in dieselbe Richtung
    const weg = (art: string, k: number, rein: boolean) => { if (k < 0.02) return; const v = rein ? -1 : 1; o.proben = 13; if (art === "zoom") { o.zoom *= rein ? 1 + 0.5 * k : 1 + 0.35 * k; o.radial += 0.32 * k; } else if (art === "links" || art === "rechts") { const s = art === "links" ? 1 : -1; sch.x += s * v * 0.32 * k; wi.x = 0.34 * k; } else if (art === "hoch") { sch.y += v * 0.34 * k; wi.y = 0.36 * k; } else if (art === "dreh") { o.dreh += v * 0.75 * k; o.kreis = 0.42 * k; o.zoom *= 1 + 0.5 * k; } else if (art === "streif") { sch.x += v * 0.14 * k; wi.x = 0.2 * k; } else { o.radial += 0.12 * k; o.blitz = Math.max(o.blitz, (rein ? 0.75 : 0.3) * k); } };
    const an = ART[(i - 1 + ART.length) % ART.length], ab = ART[i % ART.length]; if (i) weg(an, Math.exp(-seit * 17), true); if (i + 1 < S.length) weg(ab, Math.pow(klemm(1 - rest / 0.1), 2), false);
    const s1 = i && an === "streif" ? seit / 0.42 + 0.35 : 9, s2 = i + 1 < S.length && ab === "streif" ? 0.35 - rest / 0.42 : -9, x = s1 < 1 ? s1 : s2 > 0 ? s2 : -1; if (x >= 0) { o.streif = Math.sin(Math.PI * klemm(x)); o.streifX = -1.6 + 3.2 * x; }
    if (sp.blau) { const [u, v] = sp.blau; if (g >= u && g < v) { o.blau = 1; o.um = g - u < 4 || (zuf(i) > 0.6 && v - g <= 5) ? 1 : 0; o.zoom *= 1 + 0.07 * Math.exp(-(g - u) / 7); o.balken = 0; } if (g >= v && g < v + 6) o.blitz = Math.max(o.blitz, 0.35 * (1 - (g - v) / 6)); }
    for (const [k, v] of Object.entries(o)) this.u[k].value = v; this.u.b.value = b; this.r.render(this.s, this.k);
  }
}
