/** Eine WebGL-Fläche, die pro Bild aus Aufnahme, Maske, Kacheln und Textflächen in einem Durchgang gezeichnet wird */
import React, { useLayoutEffect, useRef } from "react";
import { cancelRender, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";

const lager = new Map<string, Promise<ImageBitmap>>();
export const hol = (p: string): Promise<ImageBitmap> => {
  let q = lager.get(p);
  if (!q) {
    q = fetch(staticFile(p)).then((r) => { if (!r.ok) throw new Error(p); return r.blob(); }).then((b) => createImageBitmap(b));
    lager.set(p, q);
    if (lager.size > 24) { const k = [...lager.keys()].find((x) => !/fassade|cds|breit|lichter|perlen|tarn|leer/.test(x)); if (k) lager.delete(k); }
  }
  return q;
};
const VERT = "#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}";
type Kern = { gl: WebGL2RenderingContext; pr: WebGLProgram; tex: Map<string, { t: WebGLTexture; von: unknown }>; flaechen: Map<string, HTMLCanvasElement> };
const bau = (c: HTMLCanvasElement, frag: string): Kern => {
  const gl = c.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false, alpha: false })!, pr = gl.createProgram()!;
  for (const [a, q] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
    const s = gl.createShader(a)!; gl.shaderSource(s, q); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "Shader");
    gl.attachShader(pr, s);
  }
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(gl.getAttribLocation(pr, "p"), 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  return { gl, pr, tex: new Map(), flaechen: new Map() };
};
export type Maler = (c: CanvasRenderingContext2D) => void;
/** bilder: Uniformname -> Datei, texte: Uniformname -> Zeichenfunktion, werte: Uniformname -> Zahl(en) */
export const Glas: React.FC<{ b: number; h: number; frag: string; bilder: Record<string, string>; texte: Record<string, Maler>; werte: Record<string, number | number[]> }> = ({ b, h, frag, bilder, texte, werte }) => {
  const ref = useRef<HTMLCanvasElement>(null), kern = useRef<Kern | null>(null), n = useCurrentFrame();
  useLayoutEffect(() => {
    const w = delayRender("Glas " + n); let weg = false;
    Promise.all(Object.entries(bilder).map(async ([k, p]) => [k, p, await hol(p)] as const)).then((L) => {
      if (weg) return;
      const { gl, pr, tex, flaechen } = (kern.current ??= bau(ref.current!, frag)); let e = 0;
      const lege = (name: string, von: unknown, q: TexImageSource): void => {
        let x = tex.get(name); gl.activeTexture(gl.TEXTURE0 + e);
        if (!x) { x = { t: gl.createTexture()!, von: null }; tex.set(name, x); }
        gl.bindTexture(gl.TEXTURE_2D, x.t);
        if (x.von !== von) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, q); gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, /fassade/.test(String(von)) ? gl.REPEAT : gl.MIRRORED_REPEAT); x.von = von;
        }
        gl.uniform1i(gl.getUniformLocation(pr, name), e++);
      };
      for (const [k, p, q] of L) lege(k, p, q);
      for (const [k, m] of Object.entries(texte)) {
        let f = flaechen.get(k); if (!f) { f = document.createElement("canvas"); f.width = b; f.height = h; flaechen.set(k, f); }
        const c = f.getContext("2d", { willReadFrequently: true })!; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.filter = "none"; c.clearRect(0, 0, b, h); m(c); lege(k, n + 0.5, f);
      }
      for (const [k, v] of Object.entries(werte)) {
        const o = gl.getUniformLocation(pr, k), a = Array.isArray(v) ? v : [v]; if (!o) continue;
        if (a.length === 1) gl.uniform1f(o, a[0]); else if (a.length === 2) gl.uniform2fv(o, a); else if (a.length === 3) gl.uniform3fv(o, a); else gl.uniform4fv(o, a);
      }
      gl.viewport(0, 0, b, h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.finish();
    }).then(() => continueRender(w)).catch((x) => cancelRender(x));
    return () => { weg = true; continueRender(w); };
  }, [n, b, h, frag, bilder, texte, werte]);
  return <canvas ref={ref} width={b} height={h} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
};

export const klemm = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));
export const weich = (x: number): number => { const k = klemm(x); return k * k * (3 - 2 * k); };
export const raus = (x: number, k = 3): number => 1 - Math.pow(1 - klemm(x), k);
/** Farbe "#rrggbb" als 0..1 */
export const rgb = (f: string): number[] => [1, 3, 5].map((i) => parseInt(f.slice(i, i + 2), 16) / 255);
const mass = new Map<string, number>();
/** Wort auf eine Versalhöhe ziehen und bei Bedarf in der Breite stauchen; x, y = Mitte der Versalien. Gibt die Breite zurück */
export const setz = (c: CanvasRenderingContext2D, wort: string, schrift: string, x: number, y: number, hoehe: number, breit: number, o: { stauch?: number; farbe?: string; links?: boolean; sperr?: number; nur?: number } = {}): number => {
  const { stauch = 1, farbe = "#fff", links = false, sperr = 0, nur } = o; c.save(); c.font = schrift.replace("$", "400px"); c.textAlign = "left"; c.textBaseline = "alphabetic"; c.letterSpacing = `${sperr}px`;
  let v = mass.get(schrift); if (!v) { v = c.measureText("H").actualBoundingBoxAscent; mass.set(schrift, v); }
  const w = c.measureText(wort).width - sperr, sy = hoehe / v, sx = Math.min(sy * stauch, breit / w), X = links ? x : x - (w * sx) / 2;
  c.translate(X, y + hoehe / 2); c.scale(sx, sy); c.fillStyle = farbe; c.fillText(nur === undefined ? wort : wort.slice(0, nur), 0, 0); c.restore(); return w * sx;
};
/** gemeinsame Shaderteile: Rauschen, Farbverlauf, Tonwerte, Person über den Bildrand hinaus fortsetzen */
export const KOPF = `#version 300 es
precision highp float;precision highp sampler2D;in vec2 uv;out vec4 aus;
uniform sampler2D F,M,K,T,C;uniform vec2 gr;uniform float t;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
vec3 ramp(vec3 a,vec3 b,vec3 c,float l){return l<.5?mix(a,b,l*2.):mix(b,c,l*2.-1.);}
float tonH(float v){return 1.-exp(-v*4.4);}
float tonP(float v){return 1.-exp(-max(0.,v-.012)*8.);}
vec2 weiter(vec2 u){float d=max(u.x-.985,0.)+max(.015-u.x,0.);return vec2(clamp(u.x,.015,.985)-sign(u.x-.5)*d*.7,u.y-(u.x<.5?d*3.+d*d*60.:d*.5+d*d*9.));}
float person(vec2 u,float l){float d=max(u.x-.985,0.)+max(.015-u.x,0.);vec2 q=weiter(u);if(d<=0.)return smoothstep(.25,.75,textureLod(M,q,l).r);
  q.x=clamp(u.x,.015,.985);float m=0.;for(int i=0;i<6;i++){float y=q.y-float(i)*.05;m=max(m,textureLod(M,vec2(q.x,max(y,0.)),l).r*step(u.x<.5?.47:0.,y));}return smoothstep(.25,.75,m)*step(d,.4);}
float stoff(vec2 u,float l){float d=max(u.x-.985,0.)+max(.015-u.x,0.);float v=textureLod(F,weiter(u),l+min(d*60.,3.)).r;return mix(v,.03+.012*vn(u*vec2(9.,5.)),smoothstep(0.,.05,d));}
float korn(){return h1(uv*gr+fract(t*7.13)*91.7)-.5;}
`;
