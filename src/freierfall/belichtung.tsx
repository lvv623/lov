/** WebGL-Fläche mit echter Bewegungsunschärfe: jedes Bild wird aus mehreren Zeitpunkten innerhalb der Verschlusszeit belichtet (linear gemischt) */
import React, { useLayoutEffect, useRef } from "react";
import { cancelRender, continueRender, delayRender, useCurrentFrame } from "remotion";
import { hol, Maler } from "./glas";

export type Werte = Record<string, number | number[]>;
const VERT = "#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=vec2(p.x,1.-p.y);gl_Position=vec4(p*2.-1.,0.,1.);}";
const FERTIG = `#version 300 es
precision highp float;in vec2 uv;out vec4 aus;uniform sampler2D S;uniform float t;uniform vec2 gr;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec3 c=pow(max(textureLod(S,vec2(uv.x,1.-uv.y),0.).rgb,0.),vec3(1./2.2));vec2 q=uv*gr+fract(t*7.13)*91.7;aus=vec4(c+(h(q)+h(q+17.)-1.)*.012,1.);}`;
type Prog = { p: WebGLProgram; o: Map<string, WebGLUniformLocation | null> };
type Kern = { gl: WebGL2RenderingContext; a: Prog; z: Prog; fb: WebGLFramebuffer; ft: WebGLTexture; tex: Map<string, { t: WebGLTexture; k: string }>; fl: Map<string, HTMLCanvasElement> };
const prog = (gl: WebGL2RenderingContext, f: string): Prog => {
  const p = gl.createProgram()!; for (const [a, q] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(a)!; gl.shaderSource(s, q); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "Shader"); gl.attachShader(p, s); }
  gl.bindAttribLocation(p, 0, "p"); gl.linkProgram(p); return { p, o: new Map() };
};
const setze = (gl: WebGL2RenderingContext, g: Prog, w: Werte): void => {
  for (const [k, v] of Object.entries(w)) {
    let o = g.o.get(k); if (o === undefined) { o = gl.getUniformLocation(g.p, k); g.o.set(k, o); } if (!o) continue;
    const a = Array.isArray(v) ? v : [v]; if (a.length === 1) gl.uniform1f(o, a[0]); else if (a.length === 2) gl.uniform2fv(o, a); else if (a.length === 3) gl.uniform3fv(o, a); else gl.uniform4fv(o, a);
  }
};
const bau = (c: HTMLCanvasElement, frag: string, b: number, h: number): Kern => {
  const gl = c.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false, alpha: false })!; if (!gl.getExtension("EXT_color_buffer_float")) throw new Error("keine Gleitkomma-Fläche"); gl.getExtension("EXT_float_blend");
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const ft = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, ft); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, b, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const fb = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ft, 0);
  return { gl, a: prog(gl, frag), z: prog(gl, FERTIG), fb, ft, tex: new Map(), fl: new Map() };
};
/** texte: Uniformname -> [Schlüssel, Zeichenfunktion]; neu gezeichnet wird nur, wenn sich der Schlüssel ändert. teile: Uniformwerte je Zeitpunkt */
export const Belichtung: React.FC<{ b: number; h: number; frag: string; bilder: Record<string, string>; texte: Record<string, [string, Maler]>; teile: Werte[] }> = ({ b, h, frag, bilder, texte, teile }) => {
  const ref = useRef<HTMLCanvasElement>(null), kern = useRef<Kern | null>(null), n = useCurrentFrame();
  useLayoutEffect(() => {
    const w = delayRender("Belichtung " + n); let weg = false;
    Promise.all(Object.entries(bilder).map(async ([k, p]) => [k, p, await hol(p)] as const)).then((L) => {
      if (weg) return;
      const { gl, a, z, fb, ft, tex, fl } = (kern.current ??= bau(ref.current!, frag, b, h)); gl.useProgram(a.p); let e = 0;
      const lege = (name: string, k: string, q: () => TexImageSource): void => {
        let x = tex.get(name); gl.activeTexture(gl.TEXTURE0 + e); if (!x) { x = { t: gl.createTexture()!, k: "" }; tex.set(name, x); } gl.bindTexture(gl.TEXTURE_2D, x.t);
        if (x.k !== k) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, q()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT); x.k = k; }
        gl.uniform1i(gl.getUniformLocation(a.p, name), e++);
      };
      for (const [k, p, q] of L) lege(k, p, () => q);
      for (const [k, [s, m]] of Object.entries(texte)) lege(k, "t" + s, () => { let f = fl.get(k); if (!f) { f = document.createElement("canvas"); f.width = b; f.height = h; fl.set(k, f); } const c = f.getContext("2d")!; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.clearRect(0, 0, b, h); m(c); return f; });
      gl.viewport(0, 0, b, h); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (const t of teile) { setze(gl, a, { ...t, anteil: 1 / teile.length }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(z.p); gl.activeTexture(gl.TEXTURE0 + e); gl.bindTexture(gl.TEXTURE_2D, ft); gl.uniform1i(gl.getUniformLocation(z.p, "S"), e); setze(gl, z, { t: n / 60, gr: [b, h] }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.finish();
    }).then(() => continueRender(w)).catch((x) => cancelRender(x));
    return () => { weg = true; continueRender(w); };
  }, [n, b, h, frag, bilder, texte, teile]);
  return <canvas ref={ref} width={b} height={h} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
};
