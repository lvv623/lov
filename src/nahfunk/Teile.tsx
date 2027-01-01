// Gezeichnete Bauteile. Alle Maße in Videopixeln, Ursprung oben links.
import type { ReactNode } from "react";

export const PETROL = "#10292e";
export const MINT = "#e9f2ee";
export const GELB = "#ffc421";
export const ROT = "#c8102e";
export const BLAU = "#1676d2";
const SCHWARZ = "#15191b";
const GRAU = "#aeb6b9";
const GOLD = "#d9a520";
export const BARLOW = "'Barlow Condensed'";
export const INTER = "Inter";
export const MONO = "'Share Tech Mono'";

type Text = {
  x: number;
  y: number;
  children: ReactNode;
  g?: number;
  f?: string;
  a?: "start" | "middle" | "end";
  s?: string;
  w?: number;
};
export const T = ({ x, y, children, g = 40, f = PETROL, a = "middle", s = INTER, w = 600 }: Text) => (
  <text x={x} y={y} fontSize={g} fill={f} textAnchor={a} fontFamily={s} fontWeight={w}>
    {children}
  </text>
);

/** Raspberry Pi 5, 560 x 370. Die USB-Anschlüsse schauen rechts heraus. */
export const Pi = ({ an = false, blau = 0 }: { an?: boolean; blau?: number }) => (
  <g>
    <rect x={10} y={14} width={530} height={360} rx={22} fill="#0003" />
    <rect width={530} height={360} rx={22} fill="#23794a" />
    <path d="M0 240h530v98a22 22 0 0 1-22 22H22a22 22 0 0 1-22-22z" fill="#1d6a40" />
    {[[22, 22], [352, 22], [22, 338], [352, 338]].map(([x, y]) => (
      <circle key={`${x}${y}`} cx={x} cy={y} r={11} fill="#e9f2ee" stroke={GOLD} strokeWidth={5} />
    ))}
    <rect x={44} y={10} width={296} height={34} fill={SCHWARZ} />
    <path d="M52 20h280M52 34h280" stroke={GOLD} strokeWidth={7} strokeDasharray="7 7" />
    <rect x={150} y={118} width={112} height={112} rx={6} fill="#c3c9cb" />
    <rect x={164} y={132} width={84} height={84} rx={4} fill={GRAU} />
    <rect x={296} y={126} width={72} height={92} rx={4} fill={SCHWARZ} />
    <rect x={44} y={120} width={64} height={52} rx={4} fill="#c3c9cb" />
    <path d="M60 268h60M60 282h40M180 276h90M300 262h50M300 276h36" stroke="#2f9560" strokeWidth={6} />
    {[0, 1, 2].map((i) => (
      <g key={i} transform={`translate(412 ${20 + i * 112})`}>
        <rect width={148} height={94} rx={4} fill={i === 2 ? "#dfe3e4" : "#c3c9cb"} />
        <path d="M0 76h148v14a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4z" fill="#0002" />
        <rect x={118} y={16} width={30} height={60} fill={i === 1 ? BLAU : SCHWARZ} />
        {i === 1 && blau > 0 && (
          <rect x={-10} y={-10} width={176} height={114} rx={12} fill="none" stroke={GELB} strokeWidth={10} opacity={blau} />
        )}
      </g>
    ))}
    <rect x={50} y={322} width={72} height={46} rx={10} fill="#c3c9cb" />
    <rect x={60} y={346} width={52} height={18} rx={9} fill={SCHWARZ} />
    {[160, 246].map((x) => (
      <rect key={x} x={x} y={330} width={56} height={38} rx={5} fill="#c3c9cb" />
    ))}
    <circle cx={22} cy={200} r={9} fill={an ? "#7dff9b" : "#0d3a20"} />
    {an && <circle cx={22} cy={200} r={20} fill="#7dff9b" opacity={0.35} />}
  </g>
);

/** microSD-Karte, 120 x 160 */
export const Karte = () => (
  <g>
    <path d="M12 0h72l36 34v114a12 12 0 0 1-12 12H12a12 12 0 0 1-12-12V12A12 12 0 0 1 12 0z" fill={SCHWARZ} />
    <path d="M20 14v30M38 14v30M56 14v30M74 14v30" stroke={GOLD} strokeWidth={11} />
    <rect x={14} y={66} width={92} height={74} rx={5} fill={ROT} />
    <T x={60} y={113} g={30} f="#fff">SD</T>
  </g>
);

/** Airspy Mini: USB links, Antennenbuchse rechts, 400 x 120 */
export const Airspy = () => (
  <g>
    <rect x={0} y={33} width={74} height={54} fill="#c3c9cb" />
    <path d="M14 46h22M14 74h22" stroke="#6d7578" strokeWidth={9} />
    <rect x={68} width={276} height={120} rx={14} fill="#2c3336" />
    <path d="M68 84h276v22a14 14 0 0 1-14 14H82a14 14 0 0 1-14-14z" fill="#1d2326" />
    <rect x={344} y={40} width={44} height={40} fill={GOLD} />
    <path d="M354 40v40M364 40v40M374 40v40" stroke="#a97c10" strokeWidth={4} />
    <T x={206} y={73} g={42} f="#fff">Airspy</T>
  </g>
);

/** Stabantenne mit Magnetfuß. Ursprung: Mitte der Unterkante. */
export const Antenne = ({ h = 330 }: { h?: number }) => (
  <g>
    <path d={`M0 -40V${-h}`} stroke={SCHWARZ} strokeWidth={11} strokeLinecap="round" />
    <path d="M-16 -66h32l8 32h-48z" fill="#2c3336" />
    <path d="M-50 0v-18q0-18 18-18h64q18 0 18 18V0z" fill={SCHWARZ} />
  </g>
);

export const Netzteil = () => (
  <g>
    <path d="M150 74c90 0 60 76 150 70" fill="none" stroke={SCHWARZ} strokeWidth={13} />
    <rect width={156} height={150} rx={24} fill={SCHWARZ} />
    <path d="M48 0v-40M108 0v-40" stroke={GRAU} strokeWidth={15} strokeLinecap="round" />
    <path d="M90 34l-36 48h28l-10 36l38-50H82z" fill={GELB} />
    <rect x={292} y={126} width={54} height={36} rx={8} fill="#2c3336" />
    <rect x={344} y={134} width={28} height={20} rx={9} fill={GRAU} />
  </g>
);

/** Laptop, Bildschirm 820 x 540 mit eigenem Koordinatensystem */
export const Laptop = ({ children, dunkel }: { children: ReactNode; dunkel?: boolean }) => (
  <g>
    <rect width={868} height={592} rx={30} fill="#2c3336" />
    <rect x={24} y={24} width={820} height={540} fill={dunkel ? SCHWARZ : "#fff"} />
    <path d="M-66 592h1000l-22 34q-6 10-20 10H-26q-14 0-20-10z" fill={GRAU} />
    <path d="M334 592h200l-10 16H344z" fill="#8a9396" />
    <g transform="translate(24 24)">{children}</g>
  </g>
);

/** Handy 460 x 920, Bildschirm 424 x 884 */
export const Handy = ({ children, farbe = PETROL, id }: { children?: ReactNode; farbe?: string; id: string }) => (
  <g>
    <clipPath id={id}>
      <rect width={424} height={884} rx={50} />
    </clipPath>
    <rect x={8} y={12} width={460} height={920} rx={68} fill="#0003" />
    <rect width={460} height={920} rx={68} fill="#0a0c0d" />
    <rect x={3} y={3} width={454} height={914} rx={65} fill="none" stroke="#5a6468" strokeWidth={3} />
    <g transform="translate(18 18)" clipPath={`url(#${id})`}>
      <rect width={424} height={884} fill={farbe} />
      {children}
      <rect x={152} y={18} width={120} height={32} rx={16} fill="#0a0c0d" />
    </g>
  </g>
);

export type Lage = "ruhe" | "signal" | "stark";
export const LAGE = {
  ruhe: { bg: PETROL, ink: MINT, wort: "Ruhe", satz: "Gerade sendet niemand." },
  signal: { bg: GELB, ink: "#1c1500", wort: "Signal", satz: "Ein Kanal aktiv" },
  stark: { bg: ROT, ink: "#ffffff", wort: "Stark", satz: "2 Kanäle aktiv" },
};

/** Live-Ansicht der App, 424 x 884. db: Pegel zweier Kanäle */
export const AppBild = ({ lage, db, ton }: { lage: Lage; db: [number, number]; ton?: boolean }) => {
  const { ink, wort, satz } = LAGE[lage];
  return (
    <g>
      <T x={28} y={100} g={32} f={ink} a="start" s={BARLOW}>Nahfunk</T>
      <T x={396} y={100} g={21} f={ink} a="end" w={400}>Empfang läuft</T>
      <T x={26} y={228} g={124} f={ink} a="start" s={BARLOW} w={700}>{wort}</T>
      <T x={28} y={278} g={27} f={ink} a="start" w={400}>{satz}</T>
      <path d="M28 430h368" stroke={ink} strokeWidth={3} strokeDasharray="10 8" opacity={0.6} />
      <path d="M28 590h368" stroke={ink} strokeWidth={6} />
      <path d="M28 602h368" stroke={ink} strokeWidth={14} strokeDasharray="2 10" opacity={0.6} />
      {["380", "381", "382", "383", "384", "385"].map((t, i) => (
        <T key={t} x={46 + i * 66.5} y={636} g={20} f={ink} w={400}>{t}</T>
      ))}
      {db.map((d, i) =>
        d > 0 ? <path key={i} d={`M${i ? 122 : 266} 588v${-Math.min(270, d * 4.9)}`} stroke={ink} strokeWidth={15} /> : null,
      )}
      <rect x={28} y={690} width={368} height={80} rx={16} fill={ton ? "#0003" : ink} />
      <T x={212} y={741} g={30} f={ton ? ink : LAGE[lage].bg}>{ton ? "Ton ist an" : "Ton einschalten"}</T>
      <rect y={806} width={424} height={78} fill="#0002" />
      {["Live", "Verlauf", "Aufbau"].map((t, i) => (
        <T key={t} x={80 + i * 132} y={848} g={24} f={ink} w={i ? 400 : 700}>{t}</T>
      ))}
    </g>
  );
};

/** Wellen, die sich nach rechts ausbreiten. t in Sekunden. */
export const Wellen = ({ t, farbe = ROT, n = 3 }: { t: number; farbe?: string; n?: number }) => (
  <g fill="none" stroke={farbe} strokeWidth={15} strokeLinecap="round">
    {Array.from({ length: n }, (_, i) => {
      const p = (t * 0.7 + i / n) % 1;
      const r = 50 + p * 190;
      return (
        <path key={i} opacity={Math.sin(Math.PI * p)} d={`M${r * 0.72} ${-r * 0.69}A${r} ${r} 0 0 1 ${r * 0.72} ${r * 0.69}`} />
      );
    })}
  </g>
);

export const Funkgeraet = () => (
  <g>
    <path d="M34 20v-130" stroke={SCHWARZ} strokeWidth={22} strokeLinecap="round" />
    <rect x={92} y={-22} width={34} height={40} rx={6} fill="#2c3336" />
    <rect width={160} height={350} rx={24} fill={SCHWARZ} />
    <rect x={10} y={10} width={140} height={330} rx={18} fill="#2c3336" />
    <rect x={26} y={30} width={108} height={78} rx={6} fill="#9fc7bd" />
    <path d="M40 54h60M40 76h40" stroke={PETROL} strokeWidth={8} />
    {Array.from({ length: 12 }, (_, i) => (
      <rect key={i} x={28 + (i % 3) * 37} y={130 + Math.floor(i / 3) * 34} width={30} height={22} rx={6} fill="#5a6468" />
    ))}
    <path d="M44 288h72M44 304h72M44 320h72" stroke={SCHWARZ} strokeWidth={7} />
  </g>
);

/** Auto von der Seite, aufgeschnitten, 980 x 400. Fährt nach rechts. */
export const Auto = ({ farbe = "#2e6f8e", dreh = 0, innen = true }: { farbe?: string; dreh?: number; innen?: boolean }) => (
  <g>
    <ellipse cx={490} cy={404} rx={480} ry={18} fill="#0002" />
    <path
      d="M30 330q-20-6-18-60l10-70q6-34 50-42l90-16L268 44q22-34 70-36h250q44 0 78 30l130 112l110 22q56 12 62 62l6 62q0 32-34 34z"
      fill={farbe}
    />
    <path d="M14 262h956l4 34q0 32-34 34H30q-18-6-16-68z" fill="#0002" />
    <path d="M196 148L294 62q16-16 44-16h242q32 0 54 20l96 82z" fill={innen ? "#f4f8f6" : "#bfe0e6"} />
    {innen && <path d="M196 148h534l44 60v92H240q-44-40-44-152z" fill="#dce7e3" />}
    {innen && (
      <g>
        <path d="M262 292l-26-168q0-16 16-16t22 14l36 116h86q20 0 20 22v32z" fill="#4a5559" />
        <path d="M500 292l-26-168q0-16 16-16t22 14l36 116h86q20 0 20 22v32z" fill="#4a5559" />
        <path d="M694 170h66q14 30 14 130h-50q0-70-30-130z" fill="#2c3336" />
        <path d="M662 176l26 60" stroke={SCHWARZ} strokeWidth={13} strokeLinecap="round" />
        <path d="M230 300h548" stroke="#4a5559" strokeWidth={12} />
      </g>
    )}
    <path d="M442 46v102" stroke={farbe} strokeWidth={18} />
    <path d="M934 200l34 8v34l-40-6z" fill="#fff6d0" />
    <path d="M20 210l26-6v38l-32 4z" fill={ROT} />
    {[210, 782].map((x) => (
      <g key={x} transform={`translate(${x} 326)`}>
        <circle r={82} fill={SCHWARZ} />
        <g transform={`rotate(${dreh})`}>
          <circle r={48} fill={GRAU} />
          <path d="M0-48V48M-48 0H48" stroke="#6d7578" strokeWidth={10} />
        </g>
        <circle r={12} fill={SCHWARZ} />
      </g>
    ))}
  </g>
);

/** Rettungswagen, 620 x 360 */
export const Rettungswagen = ({ blink = false }: { blink?: boolean }) => (
  <g>
    <path d="M0 300V50q0-24 24-24h390v60h74q24 0 38 20l58 92q16 10 16 34v68z" fill="#fff" />
    <path d="M0 190h600v46H0z" fill={ROT} />
    <path d="M436 110h46q12 0 20 12l38 64H436z" fill="#9cc6cf" />
    <rect x={330} y={-4} width={80} height={32} rx={10} fill={blink ? "#37b4ff" : BLAU} />
    {blink && <circle cx={370} cy={10} r={56} fill="#37b4ff" opacity={0.35} />}
    <path d="M150 64h40v36h36v40h-36v36h-40v-36h-36v-40h36z" fill={ROT} />
    {[130, 480].map((x) => (
      <g key={x}>
        <circle cx={x} cy={300} r={58} fill={SCHWARZ} />
        <circle cx={x} cy={300} r={28} fill={GRAU} />
      </g>
    ))}
  </g>
);

export const Feld = ({ y, name, wert, da = 1 }: { y: number; name: string; wert: string; da?: number }) => (
  <g transform={`translate(0 ${y})`}>
    <T x={50} y={46} g={36} a="start" w={500}>{name}</T>
    <rect x={300} width={470} height={68} rx={12} fill="#e3ecf0" />
    <g opacity={da}>
      <T x={535} y={47} g={38}>{wert}</T>
    </g>
  </g>
);
