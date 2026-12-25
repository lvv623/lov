/**
 * Universelle Komponente: ein Bild mit Alphakanal einblenden, bewegen, ausblenden.
 *
 *   <AnimatedObject src="atemweg/auto.png" variante="seitlich" x={540} y={1200} breite={900} ein={1.2} aus={4} />
 *
 * Silhouette, Kontur, Relief und Bruchstücke entstehen aus dem Alphakanal. Die Bewegung rechnet
 * objekt.ts mit Feder, Masse, Dämpfung und Schwerkraft; dieselbe Klasse steckt im Atemweg-Video.
 * Für echte 3D-Modelle: siehe Herz in dinge.ts (Silhouette, Puls, Bruch über Uniforms).
 */
import { Audio } from "@remotion/media";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, cancelRender, continueRender, delayRender, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { AnimiertesObjekt, Einflug, tafelbild, type Abgang, type Variante } from "./objekt";
import { stoss, wackel, zuf } from "./physik";

export interface AnimatedObjectProps {
  /** Bilddatei in public/, mit Alphakanal */
  src: string;
  variante: Variante;
  abgang?: Abgang;
  /** Mitte und Breite in Pixeln */
  x: number;
  y: number;
  breite: number;
  masse?: number;
  schwerkraft?: number;
  tempo?: number;
  drehung?: number;
  feder?: number;
  daempfung?: number;
  unschaerfe?: number;
  kontur?: string;
  leuchten?: number;
  /** 0 = kein Aufprall */
  aufprall?: number;
  /** Klangdatei in public/, startet beim Einrasten */
  klang?: string;
  klangLaut?: number;
  /** Einrasten und Abgang in Sekunden */
  ein: number;
  aus?: number;
  vorlauf?: number;
  beat?: number;
  /** Bassstärke 0–1 je Bild, z. B. aus takt.json */
  bass?: number[];
}
interface Buehne {
  r: THREE.WebGLRenderer;
  s: THREE.Scene;
  k: THREE.PerspectiveCamera;
  o: AnimiertesObjekt;
  e: Einflug;
}

export const AnimatedObject: React.FC<AnimatedObjectProps> = (p) => {
  const { fps, width, height } = useVideoConfig(),
    frame = useCurrentFrame(),
    t = frame / fps,
    ref = useRef<HTMLCanvasElement>(null),
    b = useRef<Buehne | null>(null),
    [da, setDa] = useState(false),
    [warte] = useState(() => delayRender(`Bild ${p.src} laden`)),
    werte = JSON.stringify({ ...p, bass: undefined });
  useEffect(() => {
    let weg = false;
    const q = JSON.parse(werte) as AnimatedObjectProps,
      i = new Image();
    i.src = staticFile(q.src);
    i.decode()
      .then(() => {
        if (weg || !ref.current) return;
        const r = new THREE.WebGLRenderer({ canvas: ref.current, alpha: true, antialias: true, preserveDrawingBuffer: true }),
          s = new THREE.Scene(),
          // 1000 Pixel Bildbreite entsprechen einer Einheit
          k = new THREE.PerspectiveCamera((2 * Math.atan(height / 1000 / 2 / 3) * 180) / Math.PI, width / height, 0.1, 30),
          bild = tafelbild(i, i.width, i.height),
          w = { ...q, ort: new THREE.Vector3((q.x - width / 2) / 1000, (height / 2 - q.y) / 1000, 0), breite: q.breite / 1000, kontur: new THREE.Color(q.kontur ?? "#ff1a10") };
        r.setPixelRatio(1);
        r.setSize(width, height, false);
        k.position.z = 3;
        const o = new AnimiertesObjekt(bild, w, { hell: true }),
          e = new Einflug(bild, w, { hell: true });
        s.add(o.gruppe, e.gruppe);
        b.current = { r, s, k, o, e };
        setDa(true);
      })
      .catch(cancelRender);
    return () => {
      weg = true;
      b.current?.r.dispose();
    };
  }, [werte, width, height]);
  useLayoutEffect(() => {
    if (!da || !b.current) return;
    const { r, s, k, o, e } = b.current,
      st = o.stoss(t);
    o.setze(t, p.bass?.[frame] ?? 0);
    e.setze(t);
    k.position.set(wackel(t * 24, 1) * st * 0.02, wackel(t * 24, 2) * st * 0.025, 3);
    r.render(s, k);
    continueRender(warte);
  });
  const st = (p.aufprall ?? 1) * stoss(t - p.ein, 0.5);
  return (
    <AbsoluteFill>
      <canvas ref={ref} width={width} height={height} style={{ width: "100%", height: "100%" }} />
      {st > 0.02
        ? Array.from({ length: 26 }, (_, i) => {
            // Funken des Aufpralls mit Schwerkraft
            const a = t - p.ein,
              w = zuf(i) * Math.PI * 2,
              v = p.breite * (0.8 + zuf(i + 9) * 1.6),
              g = 3 + zuf(i + 4) * 5;
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  left: p.x + Math.cos(w) * (p.breite * 0.3 + v * a),
                  top: p.y + Math.sin(w) * (p.breite * 0.15 + v * a) + 1400 * a * a,
                  width: g,
                  height: g,
                  borderRadius: "50%",
                  background: p.kontur ?? "#ff1a10",
                  boxShadow: `0 0 ${g * 3}px ${p.kontur ?? "#ff1a10"}`,
                  opacity: st,
                }}
              />
            );
          })
        : null}
      {p.klang ? (
        <Sequence from={Math.round(p.ein * fps)} layout="none">
          <Audio src={staticFile(p.klang)} volume={p.klangLaut ?? 0.8} />
        </Sequence>
      ) : null}
    </AbsoluteFill>
  );
};

const VARIANTEN: Variante[] = ["silhouetteFall", "kontur", "scanlinie", "rauch", "glitch", "magnet", "seitlich", "teilchen", "schattenZuFarbe", "klappe", "blitz", "gummi", "splitter", "umgekehrt"],
  ABGAENGE: Abgang[] = ["schleudern", "teilchen", "glitch", "zoom", "fallen", "splitter"];
export const DEMO_FRAMES = VARIANTEN.length * 120;
/** zeigt alle Einblendungen nacheinander */
export const AnimatedObjectDemo: React.FC = () => (
  <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 45%, #4a4a50, #131315)" }}>
    {VARIANTEN.map((v, i) => (
      <Sequence key={v} from={i * 120} durationInFrames={120}>
        <AnimatedObject src={i % 2 ? "atemweg/auto.png" : "atemweg/pistole.png"} variante={v} abgang={ABGAENGE[i % ABGAENGE.length]} x={540} y={900} breite={i % 2 ? 940 : 760} masse={i % 2 ? 2.4 : 1.2} ein={0.7} aus={1.6} />
        <div style={{ position: "absolute", bottom: 420, width: "100%", textAlign: "center", color: "#fff", font: "900 90px 'Sofia Sans Extra Condensed'" }}>{v}</div>
      </Sequence>
    ))}
  </AbsoluteFill>
);
