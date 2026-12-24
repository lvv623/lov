// Schwarze Silhouette mit leuchtendem Rand, danach das Originalbild in Farbe
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import {
  AbsoluteFill,
  continueRender,
  delayRender,
  Img,
  random,
  staticFile,
} from "remotion";
import * as THREE from "three";
import { Card, ease } from "./graphics";

type R = { t: number; b: number };
const src = (n: string) => staticFile(`russland/bild-${n}`);

/** Drehende Lichtstrahlen und Funken hinter dem Motiv */
const Glory: React.FC<R & { on: number; color: string; y: number }> = ({
  t,
  b,
  on,
  color,
  y,
}) => (
  <svg viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
    <g
      transform={`translate(540 ${y}) rotate(${t * 14})`}
      opacity={on * (0.32 + b * 0.25)}
    >
      {Array.from({ length: 14 }, (_, i) => (
        <path
          key={i}
          d="M0 0L-105 -1500H105Z"
          fill={color}
          transform={`rotate(${(i * 360) / 14})`}
        />
      ))}
    </g>
    {Array.from({ length: 46 }, (_, i) => {
      const a = random(`g${i}`) * 6.28,
        x = (t * 0.5 + random(`h${i}`)) % 1,
        d = 190 + x * 640;
      return (
        <path
          key={i}
          d="M0 -13L3 -3L13 0L3 3L0 13L-3 3L-13 0L-3 -3Z"
          fill="#fff3c0"
          opacity={on * Math.sin(x * Math.PI)}
          transform={`translate(${540 + Math.cos(a) * d} ${y + Math.sin(a) * d}) scale(${0.7 + random(`k${i}`) * 1.7})`}
        />
      );
    })}
  </svg>
);

/** Freigestelltes Motiv: Form schwarz mit Lichtkante, ab `at` von unten nach oben in Farbe */
export const Cutout: React.FC<
  R & {
    pic: string;
    shape: string;
    ratio: number;
    w: number;
    top: number;
    at: number;
    gold?: boolean;
  }
> = ({ t, b, pic, shape, ratio, w, top, at, gold }) => {
  const k = ease(t, at, at + 0.55),
    h = w * ratio,
    on = ease(t, 0, 0.18),
    rim = gold ? "#ffd24a" : "#fff";
  const sheen = ((t - at - 0.5) % 1.5) / 0.8;
  const box = {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
  } as const;
  const mask = `url(${src(pic)})`;
  return (
    <AbsoluteFill>
      <Card t={t} b={b} lines="rings" />
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 38%,transparent 20%,rgba(20,0,2,${0.75 - k * 0.15}) 85%)`,
        }}
      />
      <Glory
        t={t}
        b={b}
        on={0.25 + k * 0.75}
        color={gold ? "#ffc93a" : "#ff7a6a"}
        y={top + h / 2}
      />
      <div
        style={{
          position: "absolute",
          left: 540 - w / 2,
          top,
          width: w,
          height: h,
          perspective: 1600,
          opacity: on,
          transform: `scale(${1.14 - ease(t, 0, 0.5) * 0.14 + b * 0.02 + t * 0.008})`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            transform: gold
              ? `rotateY(${Math.sin(t * 1.5) * 20}deg)`
              : undefined,
          }}
        >
          <Img
            src={src(shape)}
            style={{
              ...box,
              filter: `brightness(0) drop-shadow(0 0 3px ${rim}) drop-shadow(0 0 4px ${rim}) drop-shadow(0 0 ${16 + b * 26}px ${gold ? "#ff9d1c" : "#ff3b30"})`,
            }}
          />
          <Img
            src={src(pic)}
            style={{
              ...box,
              clipPath: `inset(${(1 - k) * 100}% 0 0 0)`,
              filter: gold
                ? `brightness(${1.05 + b * 0.35}) drop-shadow(0 0 ${8 + b * 18}px rgba(255,190,50,.8))`
                : undefined,
            }}
          />
          {k > 0 && k < 1 ? (
            <div
              style={{
                position: "absolute",
                left: -60,
                right: -60,
                top: (1 - k) * h - 5,
                height: 10,
                borderRadius: 9,
                background: "#fff",
                boxShadow: `0 0 34px 12px ${gold ? "#ffc93a" : "#ff5a4a"}`,
              }}
            />
          ) : null}
          {k === 1 && sheen < 1 ? (
            <div
              style={{
                ...box,
                WebkitMaskImage: mask,
                maskImage: mask,
                WebkitMaskSize: "100% 100%",
                maskSize: "100% 100%",
                background: `linear-gradient(112deg,transparent ${sheen * 150 - 34}%,rgba(255,255,255,${gold ? 0.95 : 0.3}) ${sheen * 150 - 18}%,transparent ${sheen * 150 - 2}%)`,
              }}
            />
          ) : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const vertexShader =
  "varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy*2.,0.,1.); }";
const fragmentShader = `
uniform sampler2D pic, mask; uniform float t, k, b, on; varying vec2 v;
void main(){
  // Quadratisches Foto auf 1080x1920, oben angesetzt
  vec2 p=vec2(v.x*.94+.03,((1.-v.y)*1920.-150.)/1080.*.94);
  float x=clamp((p.x-.14)/.76,0.,1.), a=smoothstep(0.,.9,x)*(1.-smoothstep(.93,1.,p.x))*smoothstep(.03,.2,p.y)*(1.-smoothstep(.82,1.,p.y));
  float w=x*10.-t*7.;
  p.y+=a*.026*sin(w)+a*.010*sin(w*1.9+p.y*6.); p.x+=a*.012*cos(w*.8);
  vec2 q=vec2(p.x,1.-clamp(abs(p.y),.0,.999));
  vec3 m=texture2D(mask,q).rgb; if(p.y<0.) m=vec3(0.);
  vec3 c=texture2D(pic,q).rgb;
  c*=1.+m.r*smoothstep(0.,.3,x)*(.30*cos(w+.5)+.10*cos(w*1.9));
  c+=m.r*pow(max(0.,cos(x*5.+p.y*2.-t*2.6)),26.)*.28;
  float d=length(v-vec2(.5,.64));
  vec3 card=mix(vec3(.93,.09,.1),vec3(.22,.0,.02),smoothstep(.05,.62,d))*(.86+b*.3);
  vec3 dark=mix(card,vec3(1.),max(0.,m.b-m.g)*(.85+b*.3)*on); dark=mix(dark,vec3(.012,0.,.004),m.g*on);
  float edge=p.x*.8+p.y*.12, r=step(edge,k*1.15);
  gl_FragColor=vec4(mix(dark,c,r)+(1.-step(1.,k))*step(.001,k)*exp(-abs(edge-k*1.15)*48.)*vec3(1.,.85,.8),1.);
}`;
const setUniforms = (m: THREE.ShaderMaterial, v: Record<string, number>) => {
  for (const [key, value] of Object.entries(v)) m.uniforms[key].value = value;
};
const FlagQuad: React.FC<R & { at: number; tex: THREE.Texture[] }> = ({
  t,
  b,
  at,
  tex,
}) => {
  const invalidate = useThree((s) => s.invalidate);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        depthTest: false,
        uniforms: {
          pic: { value: tex[0] },
          mask: { value: tex[1] },
          t: { value: 0 },
          k: { value: 0 },
          b: { value: 0 },
          on: { value: 0 },
        },
      }),
    [tex],
  );
  setUniforms(material, {
    t,
    b,
    k: ease(t, at, at + 0.6),
    on: ease(t, 0, 0.18),
  });
  useLayoutEffect(() => invalidate());
  return (
    <mesh frustumCulled={false} material={material}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  );
};
export const Flag: React.FC<R & { at: number }> = (p) => {
  const [tex, set] = useState<THREE.Texture[] | null>(null);
  const [handle] = useState(() => delayRender("Flagge laden"));
  useEffect(() => {
    const l = new THREE.TextureLoader();
    Promise.all(
      ["flagge.jpg", "flagge-maske.png"].map((n) => l.loadAsync(src(n))),
    ).then(set);
  }, []);
  useEffect(() => {
    if (tex)
      requestAnimationFrame(() =>
        requestAnimationFrame(() => continueRender(handle)),
      );
  }, [tex, handle]);
  return (
    <AbsoluteFill>
      <ThreeCanvas width={1080} height={1920} flat dpr={1}>
        {tex ? <FlagQuad {...p} tex={tex} /> : null}
      </ThreeCanvas>
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(transparent 50%,rgba(10,0,2,.75) 66%,rgba(10,0,2,.95))",
        }}
      />
    </AbsoluteFill>
  );
};
