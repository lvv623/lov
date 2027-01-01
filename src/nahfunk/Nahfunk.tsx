// Erklärvideo zum Detektor in nahfunk/. Stimme und Zeiten: scripts/nahfunk/stimme.py
import "@fontsource/barlow-condensed/600.css";
import "@fontsource/barlow-condensed/700.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/share-tech-mono/400.css";
import { Audio } from "@remotion/media";
import type { FC, ReactNode } from "react";
import {
  AbsoluteFill, Easing, interpolate, Sequence, spring, staticFile, useCurrentFrame,
} from "remotion";
import {
  Airspy, Antenne, AppBild, Auto, BARLOW, Feld, Funkgeraet, GELB, Handy, Karte, type Lage,
  LAGE, Laptop, MINT, MONO, Netzteil, PETROL, Pi, Rettungswagen, ROT, T, Wellen,
} from "./Teile";
import zeiten from "./zeiten.json";

const FPS = 30;
const bild = (s: number) => Math.round(s * FPS);
export const NAHFUNK_FRAMES = bild(zeiten[zeiten.length - 1].bis + 0.6);

/** Bild innerhalb der Szene und Startbilder der Sätze */
type P = { f: number; s: number[] };

const rein = (f: number, ab: number, dauer = 16) =>
  spring({ frame: f - ab, fps: FPS, config: { damping: 15, stiffness: 130 }, durationInFrames: dauer * 2 });
const weich = (f: number, a: number, b: number, von = 0, bis = 1) =>
  interpolate(f, [a, b], [von, bis], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic),
  });

/** Ploppt an der Stelle x, y auf */
const Auf = ({ f, ab, x, y, g = 1, children }: {
  f: number; ab: number; x: number; y: number; g?: number; children: ReactNode;
}) => {
  if (f < ab) return null;
  return (
    <g transform={`translate(${x} ${y}) scale(${g * (0.6 + 0.4 * rein(f, ab))})`} opacity={weich(f, ab, ab + 5)}>
      {children}
    </g>
  );
};
const tipp = (text: string, f: number, ab: number, proBild = 0.9) =>
  text.slice(0, Math.max(0, Math.floor((f - ab) * proBild)));
const Pfeil = ({ d, farbe = ROT, t = 1 }: { d: string; farbe?: string; t?: number }) => (
  <path d={d} pathLength={1} strokeDasharray={`${t} 2`} fill="none" stroke={farbe} strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" />
);
const Schild = ({ children, bg = PETROL, ink = "#fff", g = 42 }: {
  children: string; bg?: string; ink?: string; g?: number;
}) => {
  const b = children.length * g * 0.57 + 56;
  return (
  <g>
    <rect x={-b / 2} y={-42} width={b} height={84} rx={16} fill={bg} />
    <T x={0} y={g * 0.36} g={g} f={ink}>{children}</T>
  </g>
  );
};
const pegel = (f: number, hoehe: number) => hoehe + Math.sin(f * 0.5) * 2;

const Start = ({ f, s }: P) => {
  const lage: Lage = f < s[1] + 14 ? "ruhe" : f < s[1] + 40 ? "signal" : "stark";
  const p = weich(f, s[1], s[1] + 46, 0, 50);
  return (
    <>
      <g transform={`translate(540 ${440 + 60 * (1 - rein(f, 0))})`}>
        <Handy id="h1" farbe={LAGE[lage].bg}><AppBild lage={lage} db={[p ? pegel(f, p) : 0, lage === "stark" ? pegel(f + 7, 33) : 0]} /></Handy>
      </g>
      <Auf f={f} ab={10} x={130} y={800}><Funkgeraet /></Auf>
      {f > s[1] && <g transform="translate(250 800)"><Wellen t={(f - s[1]) / FPS} farbe={GELB} /></g>}
    </>
  );
};

const Teile = ({ f, s }: P) => (
  <>
    <Auf f={f} ab={s[0]} x={80} y={440} g={0.86}><Pi /></Auf>
    <Auf f={f} ab={s[0] + 8} x={320} y={820}><T x={0} y={0}>Raspberry Pi 5</T></Auf>
    <Auf f={f} ab={s[0] + 42} x={640} y={560} g={0.95}><Netzteil /></Auf>
    <Auf f={f} ab={s[0] + 46} x={810} y={820}><T x={0} y={0}>Netzteil</T></Auf>
    <Auf f={f} ab={s[1]} x={110} y={1010}><Karte /></Auf>
    <Auf f={f} ab={s[1] + 5} x={170} y={1260}><T x={0} y={0}>microSD</T></Auf>
    <Auf f={f} ab={s[2]} x={320} y={1030}><Airspy /></Auf>
    <Auf f={f} ab={s[2] + 5} x={520} y={1260}><T x={0} y={0}>Airspy Mini</T></Auf>
    <Auf f={f} ab={s[3]} x={860} y={1190}><Antenne h={300} /></Auf>
    <Auf f={f} ab={s[3] + 5} x={860} y={1260}><T x={0} y={0}>Antenne</T></Auf>
  </>
);

const KarteSzene = ({ f, s }: P) => {
  const x = weich(f, s[0] + 4, s[0] + 34, 300, 0);
  const warn = rein(f, s[2]);
  return (
    <>
      <g transform={`translate(${930 - 70 + x * 0.6} 1010) rotate(-90)`}><Karte /></g>
      <g transform="translate(106 470)">
        <Laptop>
          <rect width={820} height={84} fill={ROT} />
          <T x={410} y={56} g={42} f="#fff">Raspberry Pi Imager</T>
          <Feld y={124} name="Gerät" wert="Raspberry Pi 5" da={weich(f, s[1] + 8, s[1] + 16)} />
          <Feld y={220} name="System" wert="OS Lite (64-bit)" da={weich(f, s[1] + 34, s[1] + 42)} />
          <Feld y={316} name="Karte" wert="microSD" da={weich(f, s[1] + 74, s[1] + 82)} />
          <rect x={530} y={430} width={240} height={76} rx={12} fill={f > s[1] + 82 ? ROT : "#c3c9cb"} />
          <T x={650} y={481} g={36} f="#fff">Weiter</T>
        </Laptop>
      </g>
      {f >= s[2] && (
        <g transform={`translate(540 1270) scale(${0.7 + 0.3 * warn})`}>
          <Schild bg={ROT} g={44}>Alles auf der Karte wird gelöscht</Schild>
        </g>
      )}
    </>
  );
};

const Einstellungen = ({ f, s }: P) => {
  const ssh = weich(f, s[2] + 8, s[2] + 16);
  const schreib = weich(f, s[2] + 46, s[2] + 86);
  return (
    <g transform="translate(106 500)">
      <Laptop>
        <Feld y={36} name="Name" wert={tipp("nahfunk", f, s[0] + 48, 0.45)} />
        <Feld y={120} name="Benutzer" wert={tipp("deinname", f, s[1] + 4, 0.6)} />
        <Feld y={204} name="Passwort" wert={tipp("••••••••", f, s[1] + 24, 0.6)} />
        <Feld y={288} name="WLAN" wert={tipp("dein WLAN", f, s[1] + 48, 0.5)} />
        <T x={50} y={424} g={36} a="start" w={500}>SSH</T>
        <rect x={300} y={380} width={112} height={60} rx={30} fill={ssh > 0.5 ? "#23794a" : "#c3c9cb"} />
        <circle cx={330 + 52 * ssh} cy={410} r={24} fill="#fff" />
        <rect x={50} y={460} width={720} height={60} rx={12} fill={schreib > 0 ? "#e3ecf0" : "#c3c9cb"} />
        <rect x={50} y={460} width={720 * schreib} height={60} rx={12} fill={ROT} />
        <T x={410} y={503} g={36} f={schreib > 0.45 || !schreib ? "#fff" : PETROL}>{schreib === 1 ? "Karte ist fertig" : "Schreiben"}</T>
      </Laptop>
    </g>
  );
};

const Einstecken = ({ f, s }: P) => {
  const weg = weich(f, s[0] + 26, s[0] + 56, 0, 150);
  const ein = weich(f, s[1], s[1] + 12);
  return (
    <>
      <g transform={`translate(${46 + weg} 945) rotate(-90)`}><Karte /></g>
      <g transform="translate(290 640) scale(1.26)"><Pi blau={0} /></g>
      <g opacity={ein}>
        <Pfeil d="M250 1180V990M210 1030L250 985L290 1030" t={ein} />
        <g transform="translate(330 1240)"><Schild>Schlitz: Unterseite</Schild></g>
      </g>
      <g opacity={weich(f, s[1] + 44, s[1] + 54)}>
        <Pfeil d="M900 560V640M862 600L900 645L938 600" />
        <g transform="translate(830 500)"><Schild>USB-Anschlüsse</Schild></g>
      </g>
    </>
  );
};

const Anschliessen = ({ f, s }: P) => {
  const schraub = weich(f, s[0] + 6, s[0] + 42);
  const steck = weich(f, s[1] + 8, s[1] + 48);
  const strom = weich(f, s[2] + 10, s[2] + 40);
  const an = f > s[2] + 42;
  const ax = 620 - 92 * steck;
  return (
    <>
      <g transform="translate(40 760) scale(0.88)"><Pi an={an} blau={f > s[1] ? 0.5 + 0.5 * Math.sin(f * 0.35) : 0} /></g>
      <g transform={`translate(${ax} 862)`}>
        <g transform="scale(0.85)"><Airspy /></g>
        <g transform={`translate(${352 + 130 * (1 - schraub)} ${84 - 130 * (1 - schraub)})`}><Antenne h={320} /></g>
      </g>
      <g transform={`translate(117 ${1090 + 190 * (1 - strom)})`}>
        <path d={`M0 50V${1400 - 1090 - 190 * (1 - strom)}`} stroke="#15191b" strokeWidth={14} />
        <rect x={-15} y={-14} width={30} height={30} rx={6} fill="#aeb6b9" />
        <rect x={-26} y={10} width={52} height={74} rx={10} fill="#2c3336" />
      </g>
      <Auf f={f} ab={s[0] + 4} x={650} y={500}><Schild g={40}>1. Antenne anschrauben</Schild></Auf>
      <Auf f={f} ab={s[1] + 4} x={740} y={1135}><Schild g={40}>2. Blauer USB-Anschluss</Schild></Auf>
      <Auf f={f} ab={s[2] + 4} x={370} y={1230}><Schild g={40}>3. Strom zuletzt</Schild></Auf>
      {f >= s[3] && (
        <g transform="translate(900 1284)">
          <circle r={84} fill="#fff" />
          <circle r={70} fill="none" stroke={ROT} strokeWidth={14} pathLength={1} strokeDasharray={`${weich(f, s[3], s[3] + 60)} 2`} transform="rotate(-90)" />
          <T x={0} y={16} g={46} w={700}>3 min</T>
        </g>
      )}
    </>
  );
};

const Software = ({ f, s }: P) => {
  const ZEILEN = ["sudo apt-get install -y git", "git clone … lov.git", "sudo bash nahfunk/install.sh"];
  const klein = weich(f, s[2] - 6, s[2] + 12);
  return (
    <>
      <g transform="translate(106 450)">
        <Laptop dunkel>
          <rect width={820} height={62} fill="#2c3336" />
          <T x={410} y={43} g={32} f={MINT}>{f < s[0] + 50 ? "PowerShell (Windows)" : "Terminal (Mac)"}</T>
          <T x={36} y={126} g={40} f={MINT} a="start" s={MONO} w={400}>{`> ${tipp("ssh deinname@nahfunk.local", f, s[1] + 4, 0.6)}`}</T>
          {f > s[1] + 54 && <T x={36} y={182} g={40} f={MINT} a="start" s={MONO} w={400}>password:</T>}
          {ZEILEN.map((z, i) => f > s[2] + 74 + i * 9 && (
            <T key={z} x={36} y={262 + i * 56} g={40} f={MINT} a="start" s={MONO} w={400}>{`$ ${z}`}</T>
          ))}
          {f > s[3] - 4 && f < s[3] + 34 && <rect x={36} y={440} width={weich(f, s[3] - 4, s[3] + 32, 0, 748)} height={26} rx={6} fill={GELB} />}
          {f >= s[3] + 34 && <T x={36} y={490} g={76} f={GELB} a="start" s={BARLOW} w={700}>Fertig.</T>}
        </Laptop>
      </g>
      <g opacity={klein} transform={`translate(540 ${1190 + 50 * (1 - klein)})`}>
        <rect x={-430} y={-66} width={860} height={200} rx={28} fill={PETROL} />
        <T x={-390} y={4} g={50} f="#fff" a="start" s={BARLOW}>Nahfunk-App</T>
        <T x={-390} y={60} g={34} f={MINT} a="start" w={400}>Aufbau, Schritt 6</T>
        <g transform={`scale(${f > s[2] + 46 && f < s[2] + 54 ? 0.95 : 1})`}>
          <rect x={10} y={-26} width={380} height={110} rx={18} fill={f > s[2] + 50 ? GELB : MINT} />
          <T x={200} y={42} g={38}>{f > s[2] + 50 ? "Kopiert" : "Befehle kopieren"}</T>
        </g>
      </g>
    </>
  );
};

const handyLage = ({ f, s }: P): Lage => (f < s[2] ? "ruhe" : f < s[3] ? "signal" : "stark");
const HandySzene = (p: P) => {
  const { f, s } = p;
  const lage = handyLage(p);
  const ton = f > s[4] + 26;
  const db: [number, number] = lage === "ruhe" ? [0, 0] : lage === "signal" ? [pegel(f, 22), 0] : [pegel(f, 50), pegel(f + 9, 36)];
  const finger = weich(f, s[4], s[4] + 22);
  return (
    <>
      <g transform={`translate(310 ${430 + 60 * (1 - rein(f, 0))})`}>
        <Handy id="h2" farbe={LAGE[lage].bg}>
          {f < s[1] - 4 ? (
            <>
              <rect width={424} height={884} fill="#fff" />
              <rect x={24} y={76} width={376} height={76} rx={22} fill="#e3ecf0" />
              <T x={212} y={126} g={36}>{tipp("nahfunk.local", f, s[0] + 48, 0.4)}</T>
              <T x={212} y={480} g={30} w={400}>Safari oder Chrome</T>
            </>
          ) : <AppBild lage={lage} db={db} ton={ton} />}
        </Handy>
      </g>
      {f > s[4] && (
        <g transform={`translate(${700 - 130 * finger} ${1310 - 130 * finger})`}>
          <circle r={44} fill="#fff" opacity={0.55} stroke={PETROL} strokeWidth={5} />
          {ton && <circle r={44 + (f - s[4] - 26) * 5} fill="none" stroke="#fff" strokeWidth={8} opacity={Math.max(0, 1 - (f - s[4] - 26) / 16)} />}
        </g>
      )}
      {ton && <g transform="translate(790 900)"><Wellen t={f / FPS} farbe="#fff" /></g>}
    </>
  );
};

const Wlan = ({ f, s }: P) => {
  const verbunden = f > s[2] + 30;
  return (
    <>
      <g transform="translate(60 900) scale(0.78)"><Pi an /></g>
      <g transform="translate(470 1030)"><Wellen t={f / FPS} /></g>
      <Auf f={f} ab={s[1]} x={60} y={450}>
        <rect width={560} height={260} rx={24} fill="#15191b" />
        <T x={34} y={58} g={30} f="#aeb6b9" a="start" w={500}>Am Computer, im Terminal</T>
        <T x={34} y={130} g={42} f={MINT} a="start" s={MONO} w={400}>{tipp("sudo nahfunk-wlan an", f, s[1] + 8, 0.6)}</T>
        <T x={34} y={194} g={42} f={GELB} a="start" s={MONO} w={400}>{tipp("DEIN-PASSWORT", f, s[1] + 46, 0.6)}</T>
      </Auf>
      <g transform="translate(680 470) scale(0.8)">
        <Handy id="h3" farbe={f > s[2] + 62 ? PETROL : "#fff"}>
          {f <= s[2] + 62 ? (
            <>
              <T x={36} y={130} g={52} a="start" w={700}>WLAN</T>
              {["Heimnetz", "Nahfunk", "Nachbar"].map((n, i) => (
                <g key={n} transform={`translate(24 ${180 + i * 106})`}>
                  <rect width={376} height={90} rx={18} fill={i === 1 && verbunden ? PETROL : "#e3ecf0"} />
                  <T x={30} y={58} g={38} a="start" f={i === 1 && verbunden ? "#fff" : PETROL}>{n}</T>
                  {i === 1 && verbunden && <path d="M316 46l14 16l26-32" fill="none" stroke={GELB} strokeWidth={9} />}
                </g>
              ))}
            </>
          ) : <AppBild lage="ruhe" db={[0, 0]} />}
        </Handy>
      </g>
      {f > s[2] + 62 && (
        <Auf f={f} ab={s[2] + 62} x={540} y={1290}><Schild bg={ROT} g={50}>http://10.42.0.1</Schild></Auf>
      )}
    </>
  );
};

const App = ({ f, s }: P) => {
  const blatt = weich(f, s[0] + 14, s[0] + 28);
  const gewaehlt = f > s[0] + 62;
  return (
    <>
      <g transform="translate(60 440)">
        <Handy id="h4">
          <AppBild lage="ruhe" db={[0, 0]} />
          <g transform={`translate(0 ${884 - 400 * blatt})`}>
            <rect width={424} height={440} rx={36} fill="#fff" />
            <path d="M212 112V40m-24 24l24-24l24 24M180 80h-18v62h100V80h-18" fill="none" stroke="#1676d2" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
            <rect x={24} y={180} width={376} height={76} rx={16} fill="#e3ecf0" />
            <T x={212} y={230} g={32} w={500}>Kopieren</T>
            <rect x={24} y={270} width={376} height={76} rx={16} fill={gewaehlt ? GELB : "#e3ecf0"} />
            <T x={212} y={320} g={32}>Zum Home-Bildschirm</T>
          </g>
        </Handy>
      </g>
      <g transform="translate(560 440)" opacity={weich(f, s[0] + 70, s[0] + 82, 0.15, 1)}>
        <Handy id="h5" farbe="#2e6f8e">
          {Array.from({ length: 11 }, (_, i) => (
            <rect key={i} x={38 + (i % 4) * 92} y={110 + Math.floor(i / 4) * 112} width={72} height={72} rx={18} fill="#ffffff55" />
          ))}
          <Auf f={f} ab={s[1]} x={212} y={590}>
            <rect x={-82} y={-82} width={164} height={164} rx={38} fill={PETROL} />
            <path d="M-52 52H52" stroke={MINT} strokeWidth={9} />
            <path d="M-32 48V14M32 48V-6" stroke={MINT} strokeWidth={17} />
            <path d="M0 48V-50" stroke={GELB} strokeWidth={17} />
            <T x={0} y={132} g={38} f="#fff">Nahfunk</T>
          </Auf>
        </Handy>
      </g>
      <T x={60} y={1620} g={36} a="start" w={500}>Android: in Chrome auf ⋮, dann „Zum Startbildschirm“</T>
    </>
  );
};

const Recht = ({ f, s }: P) => (
  <>
    <g transform={`translate(${50 + 30 * (1 - rein(f, 0))} 900)`}><Auto innen={false} /></g>
    <g transform={`translate(540 675) scale(${0.86 * rein(f, s[1])})`}>
      <circle r={200} fill="#fff" stroke={ROT} strokeWidth={42} />
      <g transform="translate(-34 -116) scale(0.68)"><rect width={130} height={330} rx={22} fill="#15191b" /><rect x={14} y={20} width={102} height={220} rx={8} fill={GELB} /><path d="M65 60v100M65 190v16" stroke="#15191b" strokeWidth={20} /></g>
      <path d="M-134 -134L134 134" stroke={ROT} strokeWidth={34} />
    </g>
    <Auf f={f} ab={s[1] + 20} x={540} y={470 - 34}><T x={0} y={0} g={46}>§ 23 Abs. 1c StVO</T></Auf>
    <Auf f={f} ab={s[2]} x={860} y={760}><T x={0} y={0} g={260} s={BARLOW} w={700}>?</T></Auf>
    <Auf f={f} ab={s[3]} x={540} y={1345}><Schild g={50}>Vorher klären</Schild></Auf>
  </>
);

const AutoSzene = ({ f, s }: P) => {
  const kabel = weich(f, s[0] + 74, s[0] + 110);
  const strom = weich(f, s[2] + 6, s[2] + 36);
  return (
    <>
      <path d="M0 1262h1080" stroke={PETROL} strokeWidth={8} />
      <g transform={`translate(${50 - 260 * (1 - rein(f, 0, 24))} 860)`}>
        <Auto dreh={weich(f, 0, 30, -180, 0)} />
        <Auf f={f} ab={s[0] + 50} x={350} y={10} g={0.72}><Antenne h={320} /></Auf>
        <Pfeil d="M372 6H440V252H506" farbe="#15191b" t={kabel} />
        <Auf f={f} ab={s[1]} x={594} y={238} g={0.24}><g transform="scale(-1 1)"><Airspy /></g></Auf>
        <Auf f={f} ab={s[1]} x={590} y={222} g={0.2}><Pi an={strom === 1} /></Auf>
        <Pfeil d="M742 228V282H628" farbe={GELB} t={strom} />
        <Auf f={f} ab={s[3]} x={684} y={92} g={0.095}><Handy id="h6" farbe={ROT} /></Auf>
      </g>
      <Auf f={f} ab={s[0] + 56} x={270} y={600}><Schild>Antenne mit Magnet</Schild></Auf>
      <Auf f={f} ab={s[1] + 6} x={270} y={1335}><Schild>Pi: fest und luftig</Schild></Auf>
      <Auf f={f} ab={s[2] + 6} x={800} y={1335}><Schild>USB-C-Ladegerät</Schild></Auf>
      <Auf f={f} ab={s[3] + 4} x={790} y={720}><Schild bg={ROT}>Handy in Halterung</Schild></Auf>
      <g opacity={weich(f, s[1] + 6, s[1] + 16)}><Pfeil d="M430 1290L622 1140" farbe={PETROL} /></g>
      <g opacity={weich(f, s[2] + 6, s[2] + 16)}><Pfeil d="M720 1290V1168" farbe={GELB} /></g>
      <g opacity={weich(f, s[3] + 4, s[3] + 14)}><Pfeil d="M780 772L762 930" /></g>
      <g opacity={weich(f, s[0] + 56, s[0] + 66)}><Pfeil d="M310 652L376 740" farbe={PETROL} /></g>
    </>
  );
};

const Ende = ({ f, s }: P) => {
  const lage: Lage = f < s[1] ? "stark" : "ruhe";
  const aufbau = f >= s[2];
  return (
    <>
      <g transform="translate(560 440)">
        <Handy id="h7" farbe={LAGE[lage].bg}>
          {aufbau ? (
            <>
              <g transform={`translate(0 ${-weich(f, s[2] + 20, s[2] + 90, 0, 330)})`}>
                <T x={28} y={130} g={62} f={MINT} a="start" s={BARLOW} w={700}>So baust du ihn</T>
                {["Teile", "Karte", "Strom", "Software"].map((t, i) => (
                  <g key={t} transform={`translate(28 ${180 + i * 260})`}>
                    <rect width={368} height={170} rx={16} fill={MINT} />
                    <g transform={["translate(100 26) scale(0.31)", "translate(139 24) scale(0.76)", "translate(92 50) scale(0.5)", "translate(70 47) scale(0.6)"][i]}>{[<Pi key="a" />, <Karte key="b" />, <Netzteil key="c" />, <Airspy key="d" />][i]}</g>
                    <T x={0} y={212} g={34} f={MINT} a="start" s={BARLOW}>{`${i + 1}. ${t}`}</T>
                  </g>
                ))}
              </g>
              <rect y={0} width={424} height={64} fill={PETROL} />
              <rect y={806} width={424} height={78} fill="#1a3a40" />
              {["Live", "Verlauf", "Aufbau"].map((t, i) => <T key={t} x={80 + i * 132} y={848} g={24} f={MINT} w={i === 2 ? 700 : 400}>{t}</T>)}
            </>
          ) : <AppBild lage={lage} db={lage === "stark" ? [pegel(f, 48), 0] : [0, 0]} />}
        </Handy>
      </g>
      <g opacity={f >= s[1] && !aufbau ? 0.35 : 1}>
        <g transform={`translate(${30 - 300 * (1 - rein(f, 0))} 860) scale(0.72)`}><Rettungswagen blink={f < s[1] && f % 14 < 7} /></g>
      </g>
      {f < s[1] && <g transform="translate(330 800) rotate(-20)"><Wellen t={f / FPS} farbe={GELB} /></g>}
      {f >= s[1] && !aufbau && <Auf f={f} ab={s[1]} x={270} y={760}><Schild bg={GELB} ink={PETROL} g={40}>funkt gerade nicht</Schild></Auf>}
      <Auf f={f} ab={s[3]} x={280} y={640}><T x={0} y={0} g={104} f={GELB} s={BARLOW} w={700}>Viel Spaß!</T></Auf>
    </>
  );
};

type Szene = { titel: string; bg: string | ((p: P) => string); bild: FC<P>; hell?: boolean };
const SZENEN: Record<string, Szene> = {
  start: { titel: "TETRA-Detektor selbst bauen", bg: PETROL, bild: Start },
  teile: { titel: "Das brauchst du", bg: MINT, bild: Teile, hell: true },
  karte: { titel: "1. Karte vorbereiten", bg: GELB, bild: KarteSzene, hell: true },
  einstellungen: { titel: "2. Einstellungen", bg: GELB, bild: Einstellungen, hell: true },
  einstecken: { titel: "3. Karte in den Pi", bg: MINT, bild: Einstecken, hell: true },
  anschliessen: { titel: "4. Anschließen", bg: MINT, bild: Anschliessen, hell: true },
  software: { titel: "5. Software", bg: GELB, bild: Software, hell: true },
  handy: { titel: "6. Am Handy öffnen", bg: (p) => LAGE[handyLage(p)].bg, bild: HandySzene },
  wlan: { titel: "7. WLAN für unterwegs", bg: MINT, bild: Wlan, hell: true },
  app: { titel: "8. Als App ablegen", bg: GELB, bild: App, hell: true },
  recht: { titel: "Erst klären, dann fahren", bg: GELB, bild: Recht, hell: true },
  auto: { titel: "9. Einbau im Auto", bg: MINT, bild: AutoSzene, hell: true },
  ende: { titel: "Gut zu wissen", bg: PETROL, bild: Ende },
};

const zeilen = (text: string, max = 36) =>
  text.split(" ").reduce<string[]>((z, w) => {
    const l = z[z.length - 1];
    if (l !== undefined && (l + " " + w).length <= max) z[z.length - 1] = `${l} ${w}`;
    else z.push(w);
    return z;
  }, []);

const SzeneBild = ({ i }: { i: number }) => {
  const f = useCurrentFrame();
  const z = zeiten[i];
  const s = z.saetze.map((x) => bild(x.von - z.von));
  const sz = SZENEN[z.id];
  const p = { f, s };
  const Bild = sz.bild;
  const hell = sz.hell || (z.id === "handy" && handyLage(p) === "signal");
  const ink = hell ? PETROL : "#fff";
  const satz = Math.max(0, s.findLastIndex((a) => f >= a - 2));
  return (
    <AbsoluteFill
      style={{
        backgroundColor: typeof sz.bg === "string" ? sz.bg : sz.bg(p),
        transform: i ? `translateY(${(1 - interpolate(f, [0, 13], [0, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) })) * 100}%)` : undefined,
      }}
    >
      <svg viewBox="0 0 1080 1920" width={1080} height={1920}>
        <Bild {...p} />
        <T x={60} y={330} g={sz.titel.length > 24 ? 86 : 112} f={ink} a="start" s={BARLOW} w={700}>{sz.titel}</T>
        {zeilen(z.saetze[satz].text).map((l, n) => (
          <T key={l} x={60} y={1470 + n * 66} g={50} f={ink} a="start" w={600}>{l}</T>
        ))}
      </svg>
    </AbsoluteFill>
  );
};

/** Plopp, wenn etwas erscheint: [Szene, Satz, Versatz in Bildern] */
const PLOPPS: [string, number, number][] = [
  ["teile", 0, 0], ["teile", 0, 42], ["teile", 1, 0], ["teile", 2, 0], ["teile", 3, 0], ["karte", 2, 0],
  ["einstecken", 0, 54], ["anschliessen", 0, 40], ["anschliessen", 1, 46], ["anschliessen", 2, 40],
  ["software", 2, 48], ["software", 3, 34], ["handy", 4, 26], ["wlan", 2, 30], ["wlan", 2, 62], ["app", 0, 62], ["app", 1, 0],
  ["recht", 1, 0], ["recht", 2, 0], ["auto", 0, 50], ["auto", 1, 0], ["auto", 2, 6], ["auto", 3, 0], ["ende", 3, 0],
];
const PIEPER: [string, number, number][] = [
  ["start", 1, 46], ["start", 1, 60], ["handy", 4, 36], ["handy", 4, 48], ["handy", 4, 60],
];
const stelle = ([id, satz, plus]: [string, number, number]) =>
  bild(zeiten.find((z) => z.id === id)!.saetze[satz].von) + plus;

export const Nahfunk = () => (
  <AbsoluteFill style={{ backgroundColor: PETROL }}>
    {zeiten.map((z, i) => (
      <Sequence key={z.id} from={bild(z.von)} durationInFrames={(i + 1 < zeiten.length ? bild(zeiten[i + 1].von) + 14 : NAHFUNK_FRAMES) - bild(z.von)}>
        <SzeneBild i={i} />
      </Sequence>
    ))}
    <Audio src={staticFile("nahfunk/stimme.mp3")} />
    {zeiten.slice(1).map((z) => (
      <Sequence key={z.id} from={bild(z.von)} durationInFrames={15}><Audio src={staticFile("nahfunk/wisch.mp3")} volume={0.16} /></Sequence>
    ))}
    {PLOPPS.map((p) => (
      <Sequence key={p.join()} from={stelle(p)} durationInFrames={6}><Audio src={staticFile("nahfunk/plopp.mp3")} volume={0.3} /></Sequence>
    ))}
    {PIEPER.map((p) => (
      <Sequence key={p.join()} from={stelle(p)} durationInFrames={6}><Audio src={staticFile("nahfunk/piep.mp3")} volume={0.35} /></Sequence>
    ))}
  </AbsoluteFill>
);
