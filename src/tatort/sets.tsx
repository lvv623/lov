import { useContext } from "react";
import { random } from "remotion";
import { ease } from "../russland/graphics";
import { depthOf, Lens } from "./effects";
import { BLOOD, CREAM, INK, type Look, Puppet, WHO } from "./puppet";

export type P = {
  t: number;
  b: number;
  dur: number;
  who?: number;
  n?: number;
  v?: number;
  lines?: [string, string][];
};
const FLOOR = 985;
const arr = (n: number) => Array.from({ length: n }, (_, i) => i);
const r = (k: string) => random(`tat${k}`);
/** Pappebene: je größer d, desto näher, desto mehr Verschiebung */
const Layer: React.FC<{
  t: number;
  d: number;
  children: React.ReactNode;
  flat?: boolean;
}> = ({ t, d, children, flat }) => {
  const z = depthOf(useContext(Lens));
  return (
    <g
      style={{
        filter: `${flat ? "" : "url(#card)"}${z.back > 0.2 ? ` blur(${z.back}px)` : ""}`,
      }}
      transform={`translate(540 700) scale(${z.grow}) translate(-540 -700) translate(${-t * 26 * d + d * 24} ${Math.exp(-t * 7) * 420 * d})`}
    >
      {children}
    </g>
  );
};
const Sky: React.FC<{ a?: string; b?: string; moon?: boolean; t: number }> = ({
  a = "#3a0a10",
  b = "#8e1a1e",
  moon,
  t,
}) => (
  <>
    <defs>
      <linearGradient
        id={`sky${a}${b}`.replace(/#/g, "")}
        x1="0"
        y1="0"
        x2="0"
        y2="1"
      >
        <stop offset="0" stopColor={a} />
        <stop offset="0.55" stopColor={b} />
      </linearGradient>
    </defs>
    <path
      d="M-100 -100H1200V2000H-100Z"
      fill={`url(#${`sky${a}${b}`.replace(/#/g, "")})`}
    />
    {moon ? (
      <g filter="url(#card)">
        <circle cx={800 - t * 5} cy={360} r={92} fill={CREAM} />
        <circle cx={772 - t * 5} cy={338} r={14} fill="#dccbb0" />
        <circle cx={830 - t * 5} cy={392} r={20} fill="#dccbb0" />
      </g>
    ) : null}
  </>
);
const Floor: React.FC<{ c?: string }> = ({ c = "#2a1013" }) => (
  <g filter="url(#card)">
    <path d={`M-100 ${FLOOR - 25}H1200V2000H-100Z`} fill={c} />
    <path
      d={`M-100 ${FLOOR + 60}H1200M-100 ${FLOOR + 190}H1200`}
      stroke="#000"
      opacity={0.25}
      strokeWidth={6}
    />
  </g>
);
const House: React.FC<{
  x: number;
  y?: number;
  w: number;
  h: number;
  c?: string;
  lit?: number;
  roof?: string;
}> = ({
  x,
  y = FLOOR - 20,
  w,
  h,
  c = "#5c2a28",
  lit = 1,
  roof = "#2c1215",
}) => {
  const cols = Math.max(2, Math.round(w / 85)),
    rows = Math.max(1, Math.round(h / 130));
  return (
    <g>
      <path d={`M${x} ${y}V${y - h}H${x + w}V${y}Z`} fill={c} />
      <path
        d={`M${x - 20} ${y - h}L${x + w / 2} ${y - h - w * 0.55}L${x + w + 20} ${y - h}Z`}
        fill={roof}
      />
      {arr(cols * rows).map((i) => (
        <path
          key={i}
          d={`M${x + ((i % cols) + 0.5) * (w / cols) - 20} ${y - h + 34 + Math.floor(i / cols) * 122}h40v56h-40Z`}
          fill={(i * 7 + Math.round(x)) % 3 && lit ? "#ffc868" : "#1a0a0c"}
          opacity={(i * 7 + Math.round(x)) % 3 && lit ? lit : 1}
        />
      ))}
    </g>
  );
};
const Flames: React.FC<{ x: number; y: number; s?: number; t: number }> = ({
  x,
  y,
  s = 1,
  t,
}) => {
  const q = t;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} filter="url(#card)">
      {[
        ["#c8321c", 1],
        ["#f08a24", 0.7],
        ["#ffd86a", 0.4],
      ].map(([c, k], j) => (
        <path
          key={j}
          transform={`scale(${k})`}
          fill={c as string}
          d={`M-90 0Q-118 -80 ${-66 + Math.sin(q * 9 + j) * 18} -170Q-52 -120 -38 -110Q-40 -210 ${6 + Math.sin(q * 11 + j) * 24} -272Q22 -180 44 -136Q56 -160 ${64 + Math.cos(q * 10 + j) * 14} -192Q116 -80 90 0Z`}
        />
      ))}
    </g>
  );
};
const Smoke: React.FC<{
  x: number;
  y: number;
  t: number;
  n?: number;
  c?: string;
  s?: number;
}> = ({ x, y, t, n = 9, c = "#cbb9a8", s = 1 }) => (
  <>
    {arr(n).map((i) => {
      const k = (t * 0.32 + i / n) % 1;
      return (
        <circle
          key={i}
          cx={x + Math.sin(i * 2.6 + t) * 26 * s + k * 90 * s}
          cy={y - k * 380 * s}
          r={(18 + k * 66) * s}
          fill={c}
          opacity={0.5 * (1 - k)}
        />
      );
    })}
  </>
);
const Candle: React.FC<{
  x: number;
  y: number;
  s?: number;
  t: number;
  h?: number;
}> = ({ x, y, s = 1, t, h = 90 }) => {
  const f = Math.sin(t * 11 + x) * 5;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle cy={-h - 26} r={74} fill="#ffb648" opacity={0.17} />
      <path
        d={`M-17 0V${-h}H17V0Z`}
        fill={CREAM}
        stroke={INK}
        strokeWidth={3}
      />
      <path d={`M0 ${-h}V${-h - 12}`} stroke={INK} strokeWidth={4} />
      <path
        d={`M-12 ${-h - 16}Q${f} ${-h - 74} 12 ${-h - 16}Q0 ${-h - 2} -12 ${-h - 16}Z`}
        fill="#ffc24a"
      />
    </g>
  );
};
const Bars: React.FC<{ n?: number }> = ({ n = 8 }) => (
  <g filter="url(#card)">
    {arr(n).map((i) => (
      <path
        key={i}
        d={`M${60 + i * (960 / (n - 1)) - 12} -100h24V1250h-24Z`}
        fill="#25191b"
      />
    ))}
    <path d="M-100 330H1200V360H-100ZM-100 900H1200V930H-100Z" fill="#25191b" />
  </g>
);
const Bubble: React.FC<{
  x: number;
  y: number;
  text: string;
  s: number;
  flip?: boolean;
}> = ({ x, y, text, s, flip }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} filter="url(#card)">
    <path
      d={`M${-text.length * 19 - 22} -52H${text.length * 19 + 22}V42H${flip ? 60 : -20}L${flip ? 70 : -52} 88L${flip ? 14 : -62} 42H${-text.length * 19 - 22}Z`}
      fill={CREAM}
    />
    <text
      y={16}
      textAnchor="middle"
      fontFamily="'Passion One'"
      fontWeight={900}
      fontSize={64}
      fill={INK}
    >
      {text}
    </text>
  </g>
);
const COP: Look = {
  coat: "#34475c",
  pants: "#26323f",
  style: "police",
  tie: INK,
};
const WIFE: Look = {
  coat: "#7c4a52",
  dress: true,
  style: "bun",
  hair: "#4a2f22",
};
const MAN = (i: number): Look => ({
  coat: ["#5a4a40", "#6a3a34", "#48505a", "#7a6448"][i % 4],
  style: (["cap", "hat", "short", "parted"] as const)[i % 4],
  hair: ["#3a2a20", "#5a4632", "#2a1e18"][i % 3],
  beard: i % 5 === 2,
});

/** Pinnwand mit allen sechs Fällen */
export const Board: React.FC<P> = ({ t, v }) => {
  const at = (i: number) => [
    215 + (i % 3) * 325,
    440 + Math.floor(i / 3) * 370,
  ];
  return (
    <>
      <path d="M-100 -100H1200V2000H-100Z" fill="#6b4630" />
      <path d="M-100 -100H1200V2000H-100Z" fill="#000" opacity={0.28} />
      {arr(90).map((i) => (
        <circle
          key={i}
          cx={r(`k${i}`) * 1080}
          cy={r(`l${i}`) * 1900}
          r={4 + r(`m${i}`) * 5}
          fill="#3c2417"
          opacity={0.6}
        />
      ))}
      {arr(6).map((i) => {
        const [x, y] = at(i),
          k = v ? 1 : ease(t, 0.1 + i * 0.22, 0.32 + i * 0.22),
          on = v === 1 ? (i === 5 ? 1.12 : 0.92) : 1;
        return (
          <g
            key={i}
            transform={`translate(${x} ${y - (1 - k) * 260}) rotate(${(r(`a${i}`) - 0.5) * 11}) scale(${(1.6 - k * 0.6) * on})`}
            opacity={k * (v === 1 && i !== 5 ? 0.45 : 1)}
            filter="url(#card)"
          >
            <path d="M-128 -158H128V162H-128Z" fill={CREAM} />
            <path
              d="M-108 -138H108V98H-108Z"
              fill={
                [
                  "#7a2024",
                  "#5a2c22",
                  "#33262e",
                  "#5c1c20",
                  "#3f3a2c",
                  "#29464a",
                ][i]
              }
            />
            <clipPath id={`bc${i}`}>
              <path d="M-108 -138H108V98H-108Z" />
            </clipPath>
            <g clipPath={`url(#bc${i})`}>
              <Puppet x={0} y={455} s={0.95} look={WHO[i]} t={t + i} />
            </g>
            <text
              y={146}
              textAnchor="middle"
              fontFamily="'Passion One'"
              fontWeight={900}
              fontSize={46}
              fill={INK}
            >
              {["1913", "1924", "1929", "1949", "1975", "2005"][i]}
            </text>
            <circle
              cy={-156}
              r={15}
              fill={BLOOD}
              stroke={INK}
              strokeWidth={3}
            />
          </g>
        );
      })}
      <path
        d={`M${arr(6)
          .map((i) => {
            const [x, y] = at([0, 1, 2, 5, 4, 3][i]);
            return `${x} ${y - 156}`;
          })
          .join("L")}`}
        stroke="#e0242a"
        strokeWidth={7}
        fill="none"
        strokeDasharray={2600}
        strokeDashoffset={v ? 0 : 2600 * (1 - ease(t, 0.7, 2.6))}
      />
    </>
  );
};

/** Akte: Figur links, Daten rechts werden getippt. v=1: geschlossene Akte mit Stempel */
export const Akte: React.FC<P> = ({ t, who = 0, lines = [], v }) => {
  const k = ease(t, 0, 0.3);
  let left = Math.max(0, Math.floor((t - 0.25) * 42));
  return (
    <>
      <path d="M-100 -100H1200V2000H-100Z" fill="#3b1a16" />
      {arr(12).map((i) => (
        <path
          key={i}
          d={`M-100 ${i * 170}H1200`}
          stroke="#241010"
          strokeWidth={8}
        />
      ))}
      <g
        transform={`translate(540 ${640 + (1 - k) * 300}) rotate(${-2.5 + (1 - k) * 9}) scale(0.92)`}
        filter="url(#card)"
      >
        <path d="M-478 -372H-140L-104 -330H478V352H-478Z" fill="#c79a5c" />
        <path
          d="M-452 -300H452V326H-452Z"
          fill={CREAM}
          transform="rotate(1.2)"
        />
        <path d="M-430 -278H-76V240H-430Z" fill={v ? "#8d857c" : "#8e2a2a"} />
        <clipPath id="ak">
          <path d="M-430 -278H-76V240H-430Z" />
        </clipPath>
        <g
          clipPath="url(#ak)"
          style={v ? undefined : { filter: `brightness(${ease(t, 0.55, 1)})` }}
        >
          {arr(5).map((i) => (
            <path
              key={i}
              d={`M-430 ${-190 + i * 90}H-76`}
              stroke="#000"
              opacity={0.2}
              strokeWidth={4}
            />
          ))}
          <Puppet
            x={-256}
            y={560}
            s={1.36}
            look={WHO[who]}
            t={t}
            pose={{ head: Math.sin(t * 1.6) * 4 }}
          />
        </g>
        <path d="M-300 -318H-262V-262H-300Z" fill="#9a9aa4" />
        <text
          x={-253}
          y={294}
          textAnchor="middle"
          fontFamily="'Barlow Condensed'"
          fontWeight={800}
          fontSize={40}
          fill={INK}
        >
          AKTE NR. {who + 1}
        </text>
        {lines.map(([a, c], i) => {
          const s = c.slice(0, left);
          left -= c.length + 3;
          return (
            <g
              key={a}
              transform={`translate(-44 ${-232 + i * 104})`}
              opacity={s ? 1 : 0}
            >
              <text
                fontFamily="'Barlow Condensed'"
                fontWeight={700}
                fontSize={32}
                fill={BLOOD}
              >
                {a}
              </text>
              <text
                y={50}
                fontFamily="'Barlow Condensed'"
                fontWeight={800}
                fontSize={Math.min(54, 1010 / c.length)}
                fill={INK}
              >
                {s}
              </text>
              <path d="M0 66H470" stroke={INK} opacity={0.25} strokeWidth={2} />
            </g>
          );
        })}
        {v ? (
          <g
            transform={`translate(-250 90) rotate(-17) scale(${2.4 - ease(t, 0.75, 0.9) * 1.4})`}
            opacity={t > 0.75 ? 0.92 : 0}
          >
            <path
              d="M-176 -48H176V44H-176Z"
              fill="none"
              stroke="#d8141b"
              strokeWidth={10}
            />
            <text
              y={25}
              textAnchor="middle"
              fontFamily="'Passion One'"
              fontWeight={900}
              fontSize={v === 2 ? 74 : 60}
              fill="#d8141b"
            >
              {v === 2 ? "IN HAFT" : "GESCHLOSSEN"}
            </text>
          </g>
        ) : null}
      </g>
    </>
  );
};

export const School: React.FC<P> = ({ t }) => (
  <>
    <path d="M-100 -100H1200V2000H-100Z" fill="#5a2a22" />
    <Layer t={t} d={0.4}>
      <path d="M80 250H1000V640H80Z" fill="#7a5030" />
      <path d="M104 274H976V616H104Z" fill="#1f2c26" />
      <text
        x={170}
        y={400}
        fontFamily="'Passion One'"
        fontSize={86}
        fill={CREAM}
        opacity={0.75}
      >
        A B C
      </text>
      <path
        d="M170 470H520M170 540H430"
        stroke={CREAM}
        opacity={0.4}
        strokeWidth={7}
      />
    </Layer>
    <Floor c="#3a1c16" />
    <Puppet
      x={540}
      y={FLOOR}
      s={1.02}
      look={WHO[0]}
      t={t}
      pose={{ head: Math.sin(t * 3) * 9, armR: [30, 150], armL: [-30, -150] }}
    />
    {[0, 1, 2, 3].map((i) => (
      <g key={i} opacity={0.93}>
        <Puppet
          x={[90, 235, 850, 1000][i]}
          y={FLOOR + 90}
          s={0.86}
          dir={i < 2 ? 1 : -1}
          look={{
            coat: "#1b0c0f",
            skin: "#1b0c0f",
            pants: "#1b0c0f",
            hair: "#1b0c0f",
            style: i % 2 ? "bun" : "cap",
            dress: !!(i % 2),
          }}
          t={t + i}
          pose={{ armR: [70, 95 + Math.sin(t * 9 + i) * 5], lean: 6 }}
        />
      </g>
    ))}
    {[0, 1, 2].map((i) => (
      <Bubble
        key={i}
        x={[210, 850, 480][i]}
        y={[420, 390, 330][i]}
        text={["HA HA", "HA HA!", "PSST"][i]}
        s={
          ease(t, 0.3 + i * 0.5, 0.5 + i * 0.5) *
          (1 + Math.sin(t * 10 + i) * 0.04)
        }
        flip={i === 1}
      />
    ))}
  </>
);
export const Plan: React.FC<P> = ({ t }) => (
  <>
    <Sky t={t} a="#12060a" b="#3d1016" />
    <Layer t={t} d={0.3}>
      <path d="M640 300H900V620H640Z" fill="#0c1420" />
      <path d="M770 300V620M640 460H900" stroke="#5a3222" strokeWidth={16} />
    </Layer>
    <Floor />
    <Puppet
      x={400}
      y={FLOOR + 30}
      s={1.1}
      look={WHO[0]}
      t={t}
      pose={{
        lean: 13,
        head: 12,
        armR: [48, 86 + Math.sin(t * 14) * 7],
        armL: [30, 70],
      }}
    />
    <g filter="url(#card)">
      <path
        d="M300 800H1010V840H300ZM350 840H390V1200H350ZM920 840H960V1200H920Z"
        fill="#6d4329"
      />
      <path d="M560 792L860 780L880 800H540Z" fill={CREAM} />
      <path
        d="M600 788L660 784L700 792L780 784"
        stroke={BLOOD}
        strokeWidth={6}
        fill="none"
      />
    </g>
    <Candle x={930} y={800} t={t} />
  </>
);
export const DarkHouse: React.FC<P> = ({ t }) => {
  const lit = 1 - ease(t, 0.5, 1.3);
  return (
    <>
      <Sky t={t} a="#0d0710" b="#3a1420" moon />
      <Layer t={t} d={0.3}>
        <House x={-40} w={260} h={300} c="#2c1518" lit={0} />
        <House x={860} w={260} h={340} c="#2c1518" lit={0} />
      </Layer>
      <Floor />
      <Layer t={t} d={0.7}>
        <House x={330} w={430} h={390} c="#6a3430" lit={lit} />
        <path d="M505 965V850h80v115Z" fill="#1a0a0c" />
      </Layer>
      {t > 1.3 ? <Candle x={540} y={1000} s={1.1} t={t} /> : null}
    </>
  );
};
export const Train: React.FC<P> = ({ t }) => {
  const q = t,
    x = -900 + t * 640;
  return (
    <>
      <Sky t={t} a="#170810" b="#74202a" moon />
      <Layer t={t} d={0.3}>
        {arr(6).map((i) => (
          <path
            key={i}
            d={`M${i * 230 - 160} 900L${i * 230 + 10} ${620 + r(`h${i}`) * 90}L${i * 230 + 200} 900Z`}
            fill="#40141c"
          />
        ))}
      </Layer>
      <Floor />
      <g transform={`translate(${x} ${Math.sin(q * 30) * 2})`}>
        <Smoke x={690} y={620} t={t * 2} s={1.1} />
        <g filter="url(#card)">
          <path d="M420 940V730H640V800H800V940Z" fill="#2b2326" />
          <path d="M670 800V670H708V800Z" fill="#2b2326" />
          <path d="M456 765H540V830H456Z" fill="#ffc868" />
          {[0, 1].map((i) => (
            <g key={i}>
              <path
                d={`M${-10 + i * 215 - 60} 930V740H${i * 215 + 130}V930Z`}
                fill="#7c2226"
              />
              {[0, 1, 2].map((j) => (
                <path
                  key={j}
                  d={`M${-50 + i * 215 + j * 58} 780h40v56h-40Z`}
                  fill="#ffc868"
                />
              ))}
            </g>
          ))}
        </g>
        {[0, 90, 215, 305, 470, 580, 690, 765].map((c) => (
          <g key={c} transform={`translate(${c - 20} 945) rotate(${q * 420})`}>
            <circle r={34} fill="#191012" stroke="#a89888" strokeWidth={6} />
            <path d="M-30 0H30M0 -30V30" stroke="#a89888" strokeWidth={5} />
          </g>
        ))}
      </g>
    </>
  );
};
export const VillageFire: React.FC<P> = ({ t }) => (
  <>
    <Sky t={t} a="#1c0508" b="#d14a1c" />
    <Smoke x={300} y={560} t={t} n={12} c="#2a1416" s={1.6} />
    <Smoke x={760} y={580} t={t + 1} n={12} c="#2a1416" s={1.6} />
    <Layer t={t} d={0.3}>
      <House x={120} w={250} h={270} c="#3a1418" lit={0} />
      <House x={700} w={260} h={300} c="#3a1418" lit={0} />
    </Layer>
    <Flames x={250} y={720} s={0.9 + ease(t, 0, 1) * 0.6} t={t} />
    <Flames x={830} y={690} s={0.8 + ease(t, 0.2, 1.2) * 0.8} t={t + 0.4} />
    <Layer t={t} d={0.6}>
      <House x={-90} w={220} h={220} c="#220c10" lit={0} />
      <House x={960} w={220} h={240} c="#220c10" lit={0} />
    </Layer>
    <Floor c="#1c0a0d" />
    <Puppet
      x={380 + t * 90}
      y={FLOOR + 20}
      s={0.98}
      look={{ ...WHO[0], style: "hat" }}
      t={t}
      walk={1}
    />
    {arr(24).map((i) => {
      const k = (t * 0.5 + r(`e${i}`)) % 1;
      return (
        <circle
          key={i}
          cx={r(`f${i}`) * 1080 + Math.sin(t * 3 + i) * 20}
          cy={980 - k * 800}
          r={5}
          fill="#ffc24a"
          opacity={1 - k}
        />
      );
    })}
  </>
);
const Street: React.FC<{ t: number; v?: number }> = ({ t, v }) => (
  <>
    <Sky
      t={t}
      a={v ? "#120a12" : "#1c0508"}
      b={v ? "#4a2430" : "#a83218"}
      moon={!!v}
    />
    <Layer t={t} d={0.3}>
      {arr(5).map((i) =>
        v ? (
          <path
            key={i}
            d={`M${i * 240 - 100} 980V${560 + r(`q${i}`) * 170}l60 -50l44 70l50 -40l46 60V980Z`}
            fill="#3a1c22"
          />
        ) : (
          <House
            key={i}
            x={i * 240 - 100}
            w={200}
            h={200 + r(`w${i}`) * 140}
            c="#3a1418"
            lit={0}
          />
        ),
      )}
    </Layer>
    {v ? null : <Flames x={900} y={760} s={1.1} t={t} />}
    <Floor c="#1e0c10" />
  </>
);
/** Schütze als Papierfigur: Waffe hoch, Mündungsfeuer, Rückstoß */
export const Shoot: React.FC<P> = ({ t, who = 0, v, n = 0.5 }) => {
  const up = ease(t, 0.02, n - 0.12),
    k = t - n,
    kick = k > 0.1 ? Math.exp(-(k - 0.1) * 7) : 0;
  return (
    <g
      transform={`translate(${kick * Math.sin(t * 90) * 16} ${kick * Math.cos(t * 77) * 12})`}
    >
      <Street t={t} v={v} />
      <Puppet
        x={330}
        y={FLOOR + 40}
        s={1.28}
        look={who ? WHO[who] : { ...WHO[0], style: "hat" }}
        t={t}
        pose={{
          item: "gun",
          armR: [10 + up * 80 + kick * 26, 14 + up * 76 + kick * 40],
          armL: [-20, 10],
          lean: -kick * 9,
          head: -kick * 6,
        }}
      />
      {k >= 0 && k < 0.13 ? (
        <g transform="translate(700 565)">
          <defs>
            <radialGradient id="glow">
              <stop offset="0" stopColor="#ffdf8a" stopOpacity="0.85" />
              <stop offset="1" stopColor="#ff9a30" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle r={520} fill="url(#glow)" />
          <path
            d="M-10 -14L60 -90L70 -30L210 -70L130 -8L280 6L130 26L200 96L70 46L40 100L0 22Z"
            fill="#fff0b0"
            stroke="#f08a24"
            strokeWidth={12}
            strokeLinejoin="round"
          />
        </g>
      ) : null}
      {k > 0 ? (
        <>
          <Smoke x={690} y={560} t={k * 2.5} n={7} s={0.7} />
          {[0].map((i) => (
            <g
              key={i}
              transform={`translate(${560 - k * 260} ${520 - k * 620 + k * k * 900}) rotate(${k * 900})`}
            >
              <path
                d="M-20 -8H20V8H-20Z"
                fill="#e0b040"
                stroke={INK}
                strokeWidth={3}
              />
            </g>
          ))}
        </>
      ) : null}
      {k > 0.02 ? (
        <path
          d={`M720 562H${720 + k * 5200}`}
          stroke={CREAM}
          strokeWidth={5}
          opacity={Math.max(0, 0.8 - k * 3)}
        />
      ) : null}
    </g>
  );
};
/** Zeitlupe: die Kugel fliegt an der Kamera vorbei. v=2: durch eine Scheibe */
export const Bullet: React.FC<P> = ({ t, dur, who = 0, v }) => {
  const k = Math.min(1, t / dur),
    s = 0.55 * Math.pow(15, Math.pow(k, 1.5)),
    x = 400 + Math.pow(k, 2.4) * 980,
    y = 560 + Math.pow(k, 2.2) * 210,
    glass = v === 2;
  const hit = Math.max(0, k - 0.32);
  return (
    <>
      <g
        style={{
          filter: `blur(${3 + k * 9}px) brightness(${0.62 - k * 0.12})`,
        }}
      >
        <Street t={t * 0.15} v={v} />
        <Puppet
          x={170 - k * 60}
          y={FLOOR + 40}
          s={1.1}
          look={who ? WHO[who] : { ...WHO[0], style: "hat" }}
          t={0}
          pose={{ item: "gun", armR: [92, 92], armL: [-20, 10] }}
        />
        <Smoke x={480} y={580} t={t * 0.3 + 1} n={8} />
      </g>
      {arr(34).map((i) => {
        const yy = r(`u${i}`) * 1400,
          l = 120 + r(`o${i}`) * 420;
        return (
          <path
            key={i}
            d={`M${((((r(`i${i}`) * 1500 - t * (260 + r(`p${i}`) * 500)) % 1500) + 1500) % 1500) - 300} ${yy}h${l}`}
            stroke={CREAM}
            strokeWidth={2 + r(`s${i}`) * 4}
            opacity={0.13 + 0.2 * k}
          />
        );
      })}
      {arr(7).map((i) => {
        const q = (t * 0.55 + i / 7) % 1;
        return (
          <ellipse
            key={i}
            cx={x - 60 * s - q * 330 * (0.6 + k)}
            cy={y - q * 40}
            rx={(12 + q * 34) * Math.sqrt(s)}
            ry={(34 + q * 95) * Math.sqrt(s)}
            fill="none"
            stroke="#fff"
            strokeWidth={5 * (1 - q)}
            opacity={0.55 * (1 - q)}
          />
        );
      })}
      {glass ? (
        <g>
          {hit === 0 ? (
            <path
              d="M560 200H640V1000H560Z"
              fill="#cfe4ee"
              opacity={0.22}
              stroke={CREAM}
              strokeWidth={6}
            />
          ) : (
            arr(38).map((i) => {
              const a = r(`ga${i}`) * 6.28,
                d = hit * (300 + r(`gd${i}`) * 900),
                z = 16 + r(`gs${i}`) * 44;
              return (
                <path
                  key={i}
                  transform={`translate(${600 + Math.cos(a) * d + hit * 260} ${620 + Math.sin(a) * d + hit * hit * 300}) rotate(${hit * 500 * (r(`gr${i}`) - 0.5)})`}
                  d={`M0 ${-z}L${z * 0.8} ${z * 0.3}L${-z * 0.5} ${z * 0.7}Z`}
                  fill="#e2f1f6"
                  opacity={0.75}
                  stroke="#fff"
                  strokeWidth={2}
                />
              );
            })
          )}
        </g>
      ) : null}
      <g
        transform={`translate(${x} ${y}) rotate(${5 + k * 8}) scale(${s})`}
        filter="url(#card)"
      >
        <path
          d="M-44 -17H8Q46 -14 60 0Q46 14 8 17H-44Z"
          fill="#c98f3c"
          stroke={INK}
          strokeWidth={2.5}
        />
        <path d="M-44 -17H-30V17H-44Z" fill="#8a5a22" />
        <path d="M-24 -13H6Q34 -11 46 -4Q10 -8 -24 -6Z" fill="#ffe3a0" />
        <path
          d={`M${-22 + ((t * 40) % 16)} -17l-8 34M${-6 + ((t * 40) % 16)} -17l-8 34`}
          stroke="#8a5a22"
          strokeWidth={3}
        />
      </g>
    </>
  );
};
export const Mob: React.FC<P> = ({ t }) => (
  <>
    <Street t={t} />
    <Puppet
      x={540}
      y={FLOOR + 20}
      s={1}
      look={{ ...WHO[0] }}
      t={t}
      pose={{
        lean: 34,
        head: 22,
        legR: [58, -40],
        legL: [30, -70],
        armR: [30, 10],
        armL: [10, 0],
      }}
    />
    {[0, 1, 2, 3].map((i) => (
      <Puppet
        key={i}
        x={[130, 280, 820, 970][i] + (i < 2 ? 1 : -1) * ease(t, 0, 0.7) * 50}
        y={FLOOR + [60, 20, 20, 60][i]}
        s={1}
        dir={i < 2 ? 1 : -1}
        look={MAN(i)}
        t={t + i * 0.3}
        pose={{
          item: i % 3 ? undefined : "fork",
          armR: i % 3 ? [70, 92] : [50 + Math.sin(t * 8 + i) * 6, 84],
          lean: 7,
        }}
      />
    ))}
  </>
);
export const Court: React.FC<P> = ({ t, who = 0, v }) => {
  const hit = (t * 1.1) % 1,
    a = v ? 60 : hit < 0.75 ? 130 : 130 - (hit - 0.75) * 280;
  return (
    <>
      <path d="M-100 -100H1200V2000H-100Z" fill="#4a1c18" />
      <Layer t={t} d={0.3}>
        {arr(5).map((i) => (
          <path
            key={i}
            d={`M${i * 240 - 30} 180h130v640h-130Z`}
            fill="#5e2a20"
          />
        ))}
        <g
          transform="translate(540 330)"
          stroke="#d9a441"
          strokeWidth={12}
          fill="none"
        >
          <path
            d="M0 -60V80M-120 -30H120M-120 -30L-160 40H-80ZM120 -30L80 40H160Z"
            transform={`rotate(${Math.sin(t * 2) * 5})`}
          />
        </g>
      </Layer>
      <Floor c="#30120f" />
      <Puppet
        x={760}
        y={FLOOR - 60}
        s={1.02}
        dir={-1}
        look={{ coat: "#1d1518", style: "robe", hair: "#8a8078", beard: true }}
        t={t}
        pose={{ armR: [a, a + 20], armL: [30, 80] }}
      />
      <g filter="url(#card)">
        <path d="M560 760H1100V1300H560Z" fill="#6d3a26" />
        <path d="M530 735H1130V775H530Z" fill="#8a5034" />
      </g>
      <Puppet
        x={250}
        y={FLOOR + 20}
        s={1}
        look={WHO[who]}
        t={t}
        pose={{ head: 12, armR: [-8, 30], armL: [8, 40] }}
      />
      <g filter="url(#card)">
        <path d="M90 830H420V1300H90Z" fill="#5a2c1e" />
        <path d="M70 806H440V842H70Z" fill="#7a4630" />
      </g>
    </>
  );
};
export const Cell: React.FC<P> = ({ t, who = 0, v }) => {
  const a = v === 1914 ? 1914 + Math.round(ease(t, 0.3, 2) * 24) : null;
  return (
    <>
      <path
        d="M-100 -100H1200V2000H-100Z"
        fill={v === 1914 ? "#6f6a5c" : "#5a4a50"}
      />
      <Layer t={t} d={0.3}>
        {arr(8).map((i) => (
          <path
            key={i}
            d={`M-100 ${150 + i * 110}H1200`}
            stroke="#000"
            opacity={0.2}
            strokeWidth={5}
          />
        ))}
        <path d="M640 300H880V540H640Z" fill="#9fb4bd" />
        <path
          d="M700 300V540M760 300V540M820 300V540"
          stroke={INK}
          strokeWidth={14}
        />
        {arr(v === 1914 ? 0 : 18).map((i) => (
          <path
            key={i}
            d={`M${170 + (i % 6) * 26 + Math.floor(i / 6) * 200} 450v70`}
            stroke={CREAM}
            opacity={t * 9 > i ? 0.65 : 0}
            strokeWidth={6}
            transform={
              i % 6 === 5
                ? `rotate(62 ${240 + Math.floor(i / 6) * 200} 485)`
                : undefined
            }
          />
        ))}
      </Layer>
      <path d="M640 540L880 540L620 1000H240Z" fill="#fff" opacity={0.1} />
      <Floor c="#241a1d" />
      <g filter="url(#card)">
        <path
          d="M180 850H880V900H180ZM200 900H236V1010H200ZM824 900H860V1010H824Z"
          fill="#6b5a4e"
        />
        <path d="M190 815H870V854H190Z" fill={CREAM} />
      </g>
      <Puppet
        x={520}
        y={FLOOR + 40}
        s={1}
        look={
          v === 1914
            ? {
                ...WHO[0],
                coat: "#b9ae98",
                tie: undefined,
                hair: a! > 1928 ? "#a8a098" : "#3a2a20",
              }
            : WHO[who]
        }
        t={t}
        pose={{
          legR: [82, 4],
          legL: [70, -4],
          lean: 14,
          head: 16,
          armR: [30, 74],
          armL: [20, 60],
        }}
      />
      {a ? (
        <text
          x={300}
          y={440}
          textAnchor="middle"
          fontFamily="'Passion One'"
          fontWeight={900}
          fontSize={170}
          fill={INK}
        >
          {a}
        </text>
      ) : null}
      <Bars />
    </>
  );
};
export const Market: React.FC<P> = ({ t }) => (
  <>
    <Sky t={t} a="#4a1c18" b="#a8543a" />
    <Layer t={t} d={0.3}>
      {arr(5).map((i) => (
        <House
          key={i}
          x={i * 235 - 100}
          w={205}
          h={330 + r(`x${i}`) * 120}
          c={["#7a4636", "#5e3530"][i % 2]}
        />
      ))}
    </Layer>
    <Floor />
    <Puppet
      x={560}
      y={FLOOR - 10}
      s={1.05}
      look={WHO[1]}
      t={t}
      pose={{ armR: [50 + Math.sin(t * 5) * 14, 110], armL: [-40, -10] }}
    />
    <g filter="url(#card)">
      <path d="M190 790H940V1250H190Z" fill="#6d4329" />
      {arr(8).map((i) => (
        <path
          key={i}
          d={`M${170 + i * 100} 360h100v90q-50 40 -100 0Z`}
          fill={i % 2 ? CREAM : BLOOD}
        />
      ))}
      <path d="M190 440H214V800H190ZM926 440H950V800H926Z" fill="#4a2c1c" />
      {arr(5).map((i) => (
        <path
          key={i}
          d={`M${240 + i * 140} 795q50 -70 104 0Z`}
          fill={["#8a6a4a", "#4a5668", "#7c2a2c"][i % 3]}
        />
      ))}
    </g>
    <Puppet
      x={90 + t * 40}
      y={FLOOR + 90}
      s={0.98}
      look={MAN(0)}
      t={t}
      walk={0.7}
    />
  </>
);
export const Police: React.FC<P> = ({ t, who = 1, v }) => (
  <>
    <path d="M-100 -100H1200V2000H-100Z" fill="#27313c" />
    <Layer t={t} d={0.3}>
      <path d="M290 250H790V370H290Z" fill="#d9b24a" />
      <text
        x={540}
        y={338}
        textAnchor="middle"
        fontFamily="'Passion One'"
        fontWeight={900}
        fontSize={88}
        fill={INK}
      >
        POLIZEI
      </text>
      <path d="M90 480H330V700H90Z" fill="#9fb4bd" />
      <path d="M210 480V700M90 590H330" stroke="#1a2129" strokeWidth={12} />
    </Layer>
    <Floor c="#18202a" />
    <Puppet
      x={330}
      y={FLOOR}
      s={1.08}
      look={v ? WIFE : WHO[who]}
      t={t}
      pose={
        v
          ? {
              armR: [60, 110 + Math.sin(t * 9) * 12],
              head: Math.sin(t * 6) * 4,
            }
          : { armR: [62, 104], lean: 6 }
      }
    />
    <Puppet
      x={760}
      y={FLOOR}
      s={1.1}
      dir={-1}
      look={COP}
      t={t + 1}
      pose={{
        armR: [58, 96],
        item: v ? "paper" : undefined,
        head: Math.sin(t * 3) * 6,
      }}
    />
    {v ? null : <Bubble x={500} y={430} text="PSST" s={ease(t, 0.3, 0.5)} />}
  </>
);
export const Station: React.FC<P> = ({ t, who = 1 }) => (
  <>
    <Sky t={t} a="#2c1014" b="#7c3428" />
    <Layer t={t} d={0.3}>
      <path d="M-60 900V420Q540 40 1140 420V900Z" fill="#4e221f" />
      <path
        d="M20 900V460Q540 130 1060 460V900Z"
        fill="#c98a4a"
        opacity={0.6}
      />
      {arr(9).map((i) => (
        <path
          key={i}
          d={`M${60 + i * 120} 900V${440 - Math.sin((i / 8) * Math.PI) * 190}`}
          stroke="#4e221f"
          strokeWidth={12}
        />
      ))}
      <circle
        cx={540}
        cy={410}
        r={86}
        fill={CREAM}
        stroke={INK}
        strokeWidth={12}
      />
      <path
        d="M540 410V350"
        stroke={INK}
        strokeWidth={10}
        transform={`rotate(${t * 40} 540 410)`}
      />
      <path
        d="M540 410V368"
        stroke={BLOOD}
        strokeWidth={12}
        transform={`rotate(${200 + t * 4} 540 410)`}
      />
    </Layer>
    <Smoke x={60} y={930} t={t} n={10} s={1.4} />
    <Floor c="#2c1412" />
    {arr(6).map((i) => {
      const d = i % 2 ? 1 : -1,
        x = ((r(`sx${i}`) * 1500 + t * 170) % 1500) - 200;
      return (
        <g key={i} opacity={0.96}>
          <Puppet
            x={d > 0 ? x : 1080 - x}
            y={FLOOR - 30}
            s={0.8}
            dir={d as 1 | -1}
            look={i % 3 === 2 ? { ...WIFE, coat: "#4a3a40" } : MAN(i)}
            t={t + i * 0.4}
            walk={1}
            pose={{ item: "bag" }}
          />
        </g>
      );
    })}
    <Puppet
      x={430}
      y={FLOOR + 80}
      s={1.18}
      look={WHO[who]}
      t={t}
      pose={{ head: Math.sin(t * 2) * 8, armR: [-10, 40] }}
    />
  </>
);
export const Alley: React.FC<P> = ({ t, who = 1 }) => (
  <>
    <Sky t={t} a="#0d060a" b="#38141a" />
    <Layer t={t} d={0.4}>
      <path d="M-100 100H330V1000H-100Z" fill="#33161a" />
      <path d="M690 60H1200V1000H690Z" fill="#33161a" />
      {arr(4).map((i) => (
        <path
          key={i}
          d={`M${[60, 200, 900, 1010][i]} ${300 + (i % 2) * 130}h70v100h-70Z`}
          fill="#120709"
        />
      ))}
      <path d="M740 960V560H890V960Z" fill="#ffb648" />
    </Layer>
    <path d="M740 960L890 960L720 1250H330Z" fill="#ffb648" opacity={0.25} />
    <Floor c="#170a0d" />
    <path d="M740 960L890 960L720 1300H280Z" fill="#ffb648" opacity={0.22} />
    <Puppet
      x={560 + ease(t, 0, 1.6) * 90}
      y={FLOOR + 10}
      s={1.02}
      look={WHO[who]}
      t={t}
      walk={0.6}
      pose={{ armR: [70, 100] }}
    />
    <g opacity={0.95}>
      <Puppet
        x={300 + ease(t, 0, 1.6) * 90}
        y={FLOOR + 30}
        s={0.92}
        look={{
          coat: "#12080a",
          skin: "#12080a",
          pants: "#12080a",
          hair: "#12080a",
          style: "cap",
        }}
        t={t + 0.3}
        walk={0.6}
      />
    </g>
  </>
);
export const Clothes: React.FC<P> = ({ t }) => (
  <>
    <Sky t={t} a="#3a1416" b="#8a4030" />
    <Layer t={t} d={0.3}>
      {arr(4).map((i) => (
        <House
          key={i}
          x={i * 300 - 100}
          w={260}
          h={300}
          c="#4e2624"
          lit={0.7}
        />
      ))}
    </Layer>
    <Floor />
    <path
      d="M-40 430Q540 520 1120 430"
      stroke={CREAM}
      strokeWidth={7}
      fill="none"
    />
    {arr(5).map((i) => {
      const x = 90 + i * 220,
        y = 465 + Math.sin(((x + 40) / 1160) * Math.PI) * 28;
      return (
        <g
          key={i}
          transform={`translate(${x} ${y}) rotate(${Math.sin(t * 2.2 + i) * 5})`}
          filter="url(#card)"
        >
          <path
            d="M-70 0L-22 -6Q0 16 22 -6L70 0L104 90L66 106L58 60V240H-58V60L-66 106L-104 90Z"
            fill={["#5a6474", "#7a5030", "#44403c", "#8a2c2c", "#5c6a50"][i]}
          />
          <path d="M0 14V236" stroke={INK} opacity={0.4} strokeWidth={4} />
          <path d="M28 60h44v64h-44Z" fill={CREAM} />
          <text
            x={50}
            y={104}
            textAnchor="middle"
            fontSize={40}
            fontWeight={900}
            fontFamily="'Passion One'"
            fill={BLOOD}
          >
            5
          </text>
        </g>
      );
    })}
    <Puppet
      x={540}
      y={FLOOR + 60}
      s={1}
      look={WHO[1]}
      t={t}
      pose={{ armR: [120, 160], armL: [-120, -160] }}
    />
  </>
);
export const River: React.FC<P> = ({ t }) => (
  <>
    <Sky t={t} a="#4a2220" b="#c07a4a" />
    <Layer t={t} d={0.3}>
      {arr(5).map((i) => (
        <House
          key={i}
          x={i * 240 - 100}
          y={820}
          w={200}
          h={200 + r(`v${i}`) * 90}
          c="#5a2c28"
        />
      ))}
    </Layer>
    <g filter="url(#card)">
      <path
        d="M-100 700H1200V760H1010Q900 640 790 760H700Q590 640 480 760H390Q280 640 170 760H-100Z"
        fill="#8a5a40"
      />
    </g>
    <path d="M-100 830H1200V2000H-100Z" fill="#27404a" />
    {arr(14).map((i) => (
      <path
        key={i}
        d={`M${((r(`rx${i}`) * 1400 + t * 60) % 1400) - 200} ${860 + i * 34}q40 -12 80 0t80 0`}
        stroke="#8fb0b4"
        strokeWidth={5}
        fill="none"
        opacity={0.5}
      />
    ))}
    <g
      transform={`translate(${620 + Math.sin(t) * 12} ${900 + Math.sin(t * 2.2) * 8}) rotate(${Math.sin(t * 1.4) * 8})`}
    >
      <circle r={120} fill="#ffe9b0" opacity={0.2 + 0.12 * Math.sin(t * 6)} />
      <g filter="url(#card)">
        <path
          d="M-46 0Q-50 -58 0 -58Q50 -58 46 0L30 14V34H-26V14Z"
          fill={CREAM}
        />
      </g>
      <ellipse cx={-16} cy={-8} rx={12} ry={14} fill={INK} />
      <ellipse cx={20} cy={-8} rx={12} ry={14} fill={INK} />
      <path d="M-70 26Q0 44 70 26V60H-70Z" fill="#27404a" />
    </g>
    <g filter="url(#card)">
      <path
        d="M-100 930Q220 900 380 1010Q420 1120 200 1300H-100Z"
        fill="#4a3a22"
      />
    </g>
    <Puppet
      x={110}
      y={990}
      s={0.66}
      look={{ coat: "#8a4a32", style: "cap", hair: "#6a4a30" }}
      t={t}
      pose={{ armR: [80, 96 + Math.sin(t * 9) * 5] }}
    />
    <Puppet
      x={270}
      y={1020}
      s={0.6}
      look={{ coat: "#4a5a64", style: "short", hair: "#b08a50" }}
      t={t + 0.7}
      pose={{ armR: [76, 90], lean: 10 }}
    />
  </>
);
/** Hinrichtungshof: nur das Gerät, keine Person */
export const Guillotine: React.FC<P> = ({ t, dur }) => {
  const at = Math.min(dur - 0.5, dur * 0.62),
    k = Math.min(1, Math.max(0, (t - at) / 0.16));
  return (
    <g
      transform={`translate(0 ${k === 1 ? Math.sin((t - at) * 70) * 14 * Math.exp(-(t - at - 0.16) * 8) : 0})`}
    >
      <Sky t={t} a="#0d0608" b="#6e151a" />
      <Layer t={t} d={0.25}>
        <path d="M-100 480H1200V1000H-100Z" fill="#2c1216" />
        {arr(8).map((i) => (
          <path key={i} d={`M${i * 160 - 30} 600h54v90h-54Z`} fill="#0f0608" />
        ))}
      </Layer>
      <Floor c="#170a0c" />
      <path d="M430 200L650 200L900 1100H180Z" fill={CREAM} opacity={0.1} />
      <g filter="url(#card)">
        <path
          d="M390 280H430V985H390ZM650 280H690V985H650ZM370 250H710V296H370ZM330 965H750V1010H330Z"
          fill="#5a3522"
        />
        <path
          d={`M430 ${330 + k * k * 420}H650V${400 + k * k * 420}L430 ${470 + k * k * 420}Z`}
          fill="#c9ced2"
        />
        <path
          d={`M430 ${310 + k * k * 420}H650V${336 + k * k * 420}H430Z`}
          fill="#3a3a40"
        />
      </g>
    </g>
  );
};
export const Jar: React.FC<P> = ({ t }) => (
  <>
    <path d="M-100 -100H1200V2000H-100Z" fill="#26343a" />
    <Layer t={t} d={0.3}>
      <path d="M60 300H1020V322H60ZM60 560H1020V582H60Z" fill="#5a3a26" />
      {arr(16).map((i) => (
        <path
          key={i}
          d={`M${90 + (i % 8) * 118} ${i < 8 ? 300 : 560}v${-60 - r(`j${i}`) * 90}h${46 + r(`jj${i}`) * 34}V${i < 8 ? 300 : 560}Z`}
          fill={["#6a8a86", "#8a5a3a", "#4a6a72"][i % 3]}
          opacity={0.7}
        />
      ))}
    </Layer>
    <g filter="url(#card)">
      <path
        d="M250 860H830V910H250ZM280 910H320V1200H280ZM760 910H800V1200H760Z"
        fill="#6d4329"
      />
    </g>
    <circle
      cx={540}
      cy={690}
      r={270}
      fill="#bfe0d8"
      opacity={0.12 + Math.sin(t * 2) * 0.03}
    />
    <g filter="url(#card)">
      <path
        d="M410 860V560Q410 520 450 520H630Q670 520 670 560V860Z"
        fill="#a9cfc6"
      />
      <path
        d={`M390 500Q540 450 690 500L${716 + Math.sin(t * 2) * 5} 780Q660 750 620 800Q570 760 520 806Q470 760 ${366 - Math.sin(t * 2) * 5} 790Z`}
        fill="#e9e0cc"
      />
      <path
        d="M470 500Q450 640 480 790M600 496Q610 640 590 780"
        stroke="#b8aa90"
        strokeWidth={6}
        fill="none"
      />
    </g>
    <g transform="translate(540 836)" filter="url(#card)">
      <path d="M-150 -34H150V34H-150Z" fill={CREAM} />
      <text
        y={18}
        textAnchor="middle"
        fontFamily="'Barlow Condensed'"
        fontWeight={800}
        fontSize={50}
        fill={INK}
      >
        {t < 1 ? "1925" : `1925 – ${Math.round(1925 + ease(t, 1, 3.4) * 89)}`}
      </text>
    </g>
  </>
);
export const Kids: React.FC<P> = ({ t }) => (
  <>
    <path d="M-100 -100H1200V2000H-100Z" fill="#40221c" />
    <Layer t={t} d={0.3}>
      <path d="M700 300H900V500H700Z" fill="#8090a0" />
      <path d="M800 300V500M700 400H900" stroke="#5a3222" strokeWidth={14} />
      {arr(6).map((i) => (
        <path
          key={i}
          d={`M${60 + i * 190} ${220 + (i % 3) * 90}l30 60l-20 50l26 70`}
          stroke="#22100d"
          strokeWidth={6}
          fill="none"
        />
      ))}
    </Layer>
    <Floor c="#28130f" />
    {arr(13).map((i) => {
      const row = i < 7 ? 0 : 1,
        x = row ? 175 + (i - 7) * 148 : 95 + i * 148;
      return t > 0.12 + i * 0.09 ? (
        <Puppet
          key={i}
          x={x}
          y={FLOOR - 70 + row * 95}
          s={
            (0.5 + r(`kid${i}`) * 0.17) *
            (1 + 0.25 * Math.exp(-(t - 0.12 - i * 0.09) * 12))
          }
          look={
            i === 9
              ? { coat: BLOOD, style: "parted", hair: "#5b452c" }
              : {
                  coat: ["#6a5a4c", "#54484a", "#70543c"][i % 3],
                  style: (["short", "bun", "cap"] as const)[i % 3],
                  dress: i % 3 === 1,
                  hair: "#4a3626",
                }
          }
          t={t + i}
          pose={{ head: 9 }}
        />
      ) : null;
    })}
  </>
);
export const Lamp: React.FC<P> = ({ t, who = 2, v }) => (
  <>
    <Sky t={t} a="#0b0709" b="#33161c" moon={!v} />
    <Layer t={t} d={0.3}>
      {arr(5).map((i) => (
        <House
          key={i}
          x={i * 235 - 90}
          w={200}
          h={420 + r(`z${i}`) * 90}
          c="#2c171c"
          lit={0.5}
        />
      ))}
    </Layer>
    {v ? null : (
      <g
        transform={`translate(${760 - t * 26} 985) scale(1.9)`}
        opacity={0.75}
        style={{ filter: "brightness(0) blur(3px)" }}
      >
        <Puppet
          x={0}
          y={0}
          s={1}
          look={{ ...WHO[who], style: "hat" }}
          t={t}
          walk={0.5}
        />
      </g>
    )}
    <Floor c="#150a0d" />
    <path
      d="M250 400L350 400L620 1100H-20Z"
      fill="#ffd27a"
      opacity={0.22 + Math.sin(t * 9) * 0.02}
    />
    <g filter="url(#card)">
      <path d="M290 420H310V1000H290Z" fill="#17100f" />
      <path d="M262 420L276 340H324L338 420Z" fill="#ffd27a" />
      <path d="M256 330H344V346H256Z" fill="#17100f" />
    </g>
    {v ? (
      <g filter="url(#card)">
        <path
          d="M560 480H890V900H560Z"
          fill={CREAM}
          transform={`rotate(${2 + Math.sin(t * 3) * 1.5} 725 480)`}
        />
        <g transform={`rotate(${2 + Math.sin(t * 3) * 1.5} 725 480)`}>
          <text
            x={725}
            y={570}
            textAnchor="middle"
            fontFamily="'Passion One'"
            fontWeight={900}
            fontSize={64}
            fill={BLOOD}
          >
            VERMISST
          </text>
          <path d="M640 610H810V800H640Z" fill="#8d857c" />
          <text
            x={725}
            y={750}
            textAnchor="middle"
            fontSize={140}
            fontWeight={900}
            fontFamily="'Passion One'"
            fill={CREAM}
          >
            ?
          </text>
          <path
            d="M610 836H840M610 866H780"
            stroke={INK}
            opacity={0.4}
            strokeWidth={8}
          />
        </g>
      </g>
    ) : (
      <Puppet
        x={330 + t * 34}
        y={FLOOR + 40}
        s={0.98}
        look={{ ...WHO[who], style: "hat" }}
        t={t}
        walk={0.5}
      />
    )}
    {arr(7).map((i) => (
      <ellipse
        key={i}
        cx={((i * 260 + t * 50) % 1500) - 200}
        cy={960 + (i % 3) * 60}
        rx={280}
        ry={50}
        fill={CREAM}
        opacity={0.07}
      />
    ))}
  </>
);
export const News: React.FC<P> = ({ t }) => {
  const k = ease(t, 0, 0.55);
  return (
    <>
      <path d="M-100 -100H1200V2000H-100Z" fill="#2a0d10" />
      {arr(16).map((i) => (
        <path
          key={i}
          d="M0 0L-90 -1600H90Z"
          fill="#5e1418"
          transform={`translate(540 640) rotate(${i * 22.5 + t * 10})`}
        />
      ))}
      {[1, 0].map((i) => (
        <g
          key={i}
          transform={`translate(${540 + i * 40} ${640 - i * 20}) rotate(${(1 - k) * 720 - 5 + i * 13}) scale(${0.1 + k * (0.9 + t * 0.03)})`}
          filter="url(#card)"
        >
          <path d="M-390 -330H390V340H-390Z" fill={i ? "#cbbca2" : "#e9dcc2"} />
          {i ? null : (
            <>
              <text
                y={-250}
                textAnchor="middle"
                fontFamily="'Barlow Condensed'"
                fontWeight={800}
                fontSize={48}
                fill={INK}
              >
                EXTRABLATT · DÜSSELDORF 1929
              </text>
              <path d="M-360 -228H360" stroke={INK} strokeWidth={6} />
              <text
                y={-122}
                textAnchor="middle"
                fontFamily="'Passion One'"
                fontWeight={900}
                fontSize={118}
                fill={INK}
              >
                DER VAMPIR
              </text>
              <text
                y={-46}
                textAnchor="middle"
                fontFamily="'Passion One'"
                fontWeight={900}
                fontSize={76}
                fill={BLOOD}
              >
                VON DÜSSELDORF
              </text>
              <path d="M-360 -10H-20V300H-360Z" fill="#54484a" />
              <clipPath id="nw">
                <path d="M-360 -10H-20V300H-360Z" />
              </clipPath>
              <g clipPath="url(#nw)" style={{ filter: "brightness(0)" }}>
                <Puppet
                  x={-190}
                  y={620}
                  s={1.05}
                  look={{ ...WHO[2], style: "hat" }}
                  t={0}
                />
              </g>
              <text
                x={-190}
                y={210}
                textAnchor="middle"
                fontSize={190}
                fontWeight={900}
                fontFamily="'Passion One'"
                fill={CREAM}
              >
                ?
              </text>
              {arr(9).map((j) => (
                <path
                  key={j}
                  d={`M16 ${8 + j * 34}H${j % 4 === 3 ? 250 : 360}`}
                  stroke={INK}
                  opacity={0.4}
                  strokeWidth={9}
                />
              ))}
            </>
          )}
        </g>
      ))}
    </>
  );
};
export const Couple: React.FC<P> = ({ t, v }) => (
  <>
    <path d="M-100 -100H1200V2000H-100Z" fill={v ? "#3a1418" : "#6a4232"} />
    <Layer t={t} d={0.3}>
      {arr(12).map((i) => (
        <path
          key={i}
          d={`M${i * 100 - 20} 100V960`}
          stroke="#000"
          opacity={0.12}
          strokeWidth={22}
        />
      ))}
      <path d="M420 260H660V440H420Z" fill="#8a5a34" />
      <path d="M440 280H640V420H440Z" fill="#c9a878" />
    </Layer>
    <Floor c="#35190f" />
    <path d="M540 100V330" stroke={INK} strokeWidth={6} />
    <path
      d="M480 380L510 320H570L600 380Z"
      fill="#d9a441"
      filter="url(#card)"
    />
    <path d="M480 380H600L860 960H220Z" fill="#ffd27a" opacity={0.17} />
    <Puppet
      x={250}
      y={FLOOR + 20}
      s={1.05}
      look={WHO[2]}
      t={t}
      pose={{
        lean: v ? 14 : 4,
        head: v ? 16 : 0,
        armR: v ? [50, 88] : [40, 100 + Math.sin(t * 4) * 8],
      }}
    />
    <Puppet
      x={830}
      y={FLOOR + 20}
      s={1.02}
      dir={-1}
      look={WIFE}
      t={t + 0.5}
      pose={
        v
          ? { armR: [40, 165], armL: [-30, -160], lean: -7 }
          : { armR: [40, 92], head: 5 }
      }
    />
    <g filter="url(#card)">
      <path d="M330 800H750V835H330ZM520 835H560V1120H520Z" fill="#7a4a2c" />
      <path d="M430 800v-36h44v36ZM620 800v-36h44v36Z" fill={CREAM} />
    </g>
    {v ? (
      <Bubble x={420} y={420} text="ICH WAR’S" s={ease(t, 0.5, 0.75) * 1.15} />
    ) : (
      <>
        <Smoke x={452} y={760} t={t} n={4} s={0.3} />
        <Smoke x={642} y={760} t={t + 1} n={4} s={0.3} />
      </>
    )}
  </>
);
export const Church: React.FC<P> = ({ t }) => (
  <>
    <Sky t={t} a="#2c1420" b="#b0563a" />
    <Layer t={t} d={0.3}>
      <path d="M360 980V520H720V980Z" fill="#54302c" />
      <path d="M330 520L540 330L750 520Z" fill="#2c1518" />
      <path d="M480 420V240H600V420Z" fill="#54302c" />
      <path d="M464 244L540 110L616 244Z" fill="#2c1518" />
      <path d="M540 118V60M518 82H562" stroke="#d9a441" strokeWidth={9} />
      <path d="M490 980V760Q540 690 590 760V980Z" fill="#1f0e10" />
      <circle cx={540} cy={610} r={46} fill="#ffc868" />
    </Layer>
    <Floor c="#2a1416" />
    <Puppet
      x={540}
      y={FLOOR + 30}
      s={1.08}
      look={WHO[2]}
      t={t}
      pose={{ armR: [40, 178], armL: [-40, -178], head: -4 }}
    />
    {[-1, 1].map((i) => (
      <Puppet
        key={i}
        x={540 + i * (430 - ease(t, 0, 0.6) * 150)}
        y={FLOOR + 50}
        s={1.08}
        dir={-i as 1 | -1}
        look={COP}
        t={t + i}
        walk={t < 0.6 ? 1.4 : undefined}
        pose={t < 0.6 ? {} : { armR: [80, 96] }}
      />
    ))}
  </>
);
export const Ruins: React.FC<P> = ({ t }) => (
  <>
    <Street t={t} v={1} />
    <Layer t={t} d={0.8}>
      <path
        d="M-100 985V640l70 -50l40 90l60 -60v90l70 40V985Z"
        fill="#5a2c2c"
      />
      <path
        d="M1200 985V560l-90 60l-30 -70l-50 110l-70 -20V985Z"
        fill="#5a2c2c"
      />
      {arr(16).map((i) => (
        <path
          key={i}
          d={`M${i * 72 - 20} 990l30 -${30 + r(`br${i}`) * 50}l50 14l14 40Z`}
          fill={["#6a3a34", "#47282a"][i % 2]}
        />
      ))}
    </Layer>
    <Puppet
      x={300 + t * 60}
      y={FLOOR + 50}
      s={1.02}
      look={{ ...WIFE, coat: "#6a5a50" }}
      t={t}
      walk={0.7}
      pose={{ item: "bag" }}
    />
  </>
);
export const Capone: React.FC<P> = ({ t }) => (
  <>
    <path d="M-100 -100H1200V2000H-100Z" fill="#5a1a1e" />
    <Layer t={t} d={0.2}>
      {arr(10).map((i) => (
        <path
          key={i}
          d={`M${i * 125 - 40} 0V980`}
          stroke="#000"
          opacity={0.18}
          strokeWidth={40}
        />
      ))}
    </Layer>
    <g
      transform={`translate(720 ${1010}) scale(${1.3 + ease(t, 0, 1.4) * 0.32})`}
      opacity={0.88}
      style={{ filter: "brightness(0)" }}
    >
      <Puppet
        x={0}
        y={0}
        dir={-1}
        look={{ coat: "#000", style: "hat" }}
        t={t}
        pose={{ armR: [40, 150] }}
      />
    </g>
    <Floor c="#2a0d10" />
    <Puppet
      x={330}
      y={FLOOR + 40}
      s={1.08}
      look={{ ...WHO[3], style: "hat" }}
      t={t}
      pose={{ armR: [120 - ease(t, 0.2, 0.8) * 30, 175], head: -6 }}
    />
    <g opacity={0.9}>
      <Smoke x={835} y={560} t={t} n={6} s={0.35} />
    </g>
  </>
);
export const Gang: React.FC<P> = ({ t }) => (
  <>
    <Street t={t} v={1} />
    {[3, 1, 4, 0, 2].map((i) => (
      <Puppet
        key={i}
        x={[120, 310, 540, 770, 960][i]}
        y={FLOOR + [0, 25, 60, 25, 0][i]}
        s={[0.94, 1, 1.16, 1, 0.94][i] * ease(t, i === 2 ? 0 : 0.15, 0.35)}
        dir={i > 2 ? -1 : 1}
        look={
          i === 2
            ? { ...WHO[3], style: "hat" }
            : {
                coat: ["#4a3a34", "#33353f", "", "#55403a", "#2c2a30"][i],
                style: i % 2 ? "cap" : "hat",
                tie: BLOOD,
                hair: "#2a1e18",
              }
        }
        t={t + i}
        pose={{ armR: i === 2 ? [30, 150] : [-8, 60] }}
      />
    ))}
  </>
);
export const Robbery: React.FC<P> = ({ t, v }) => (
  <>
    <Street t={t} v={1} />
    <Layer t={t} d={0.4}>
      {v ? (
        <g transform="translate(0 -125)">
          <path
            d="M420 1080V420H450V1080ZM700 1080V420H730V1080Z"
            fill="#3a2c26"
          />
          <path d="M300 360H850V620H300Z" fill={CREAM} />
          <text
            x={575}
            y={460}
            textAnchor="middle"
            fontFamily="'Passion One'"
            fontWeight={900}
            fontSize={76}
            fill={INK}
          >
            SEKTOR-
          </text>
          <text
            x={575}
            y={560}
            textAnchor="middle"
            fontFamily="'Passion One'"
            fontWeight={900}
            fontSize={76}
            fill={BLOOD}
          >
            GRENZE
          </text>
        </g>
      ) : (
        <>
          <path d="M230 960V400H850V960Z" fill="#6a3630" />
          <path d="M200 330H880V430H200Z" fill="#d9a441" />
          <text
            x={540}
            y={410}
            textAnchor="middle"
            fontFamily="'Passion One'"
            fontWeight={900}
            fontSize={90}
            fill={INK}
          >
            JUWELIER
          </text>
          <path d="M270 500H600V800H270Z" fill="#ffc868" />
          <path
            d="M430 500L380 640L460 660L400 800"
            stroke={INK}
            strokeWidth={8}
            fill="none"
          />
          <path d="M660 960V520H800V960Z" fill="#170a0c" />
        </>
      )}
    </Layer>
    {[0, 1, 2].map((i) => (
      <Puppet
        key={i}
        x={((-120 + i * 260 + t * 370) % 1500) - 100}
        y={FLOOR + 30 + i * 22}
        s={1}
        look={i === 1 ? { ...WHO[3], style: "hat" } : MAN(i)}
        t={t + i * 0.2}
        walk={1.9}
        pose={{ item: "bag", lean: 12 }}
      />
    ))}
  </>
);
export const Siege: React.FC<P> = ({ t, v }) => {
  const fl = (i: number) =>
      !!v && Math.sin(Math.floor(t * 9) * (3.7 + i) + i) > 0.35,
    blue = Math.sin(t * 9) * 0.5 + 0.5;
  return (
    <g
      transform={
        v
          ? `translate(${Math.sin(t * 80) * 5} ${Math.cos(t * 70) * 5})`
          : undefined
      }
    >
      <Sky t={t} a="#0c0810" b="#33202c" />
      <Layer t={t} d={0.3}>
        <path d="M200 990V230H900V990Z" fill="#5a3430" />
        <path d="M180 200H920V240H180Z" fill="#33191a" />
        {arr(9).map((i) => (
          <path
            key={i}
            d={`M${260 + (i % 3) * 210} ${290 + Math.floor(i / 3) * 210}h140v140h-140Z`}
            fill={i === 1 ? "#ffc868" : "#170c0f"}
          />
        ))}
      </Layer>
      {i4(t)}
      {fl(1) ? (
        <path
          d="M610 350L700 290L690 350L790 372L690 398L700 460Z"
          fill="#fff0b0"
          stroke="#f08a24"
          strokeWidth={9}
        />
      ) : null}
      <Floor c="#190e12" />
      <path
        d="M-100 -100H1200V2000H-100Z"
        fill={`rgb(${168 - blue * 126},${28 + blue * 62},${32 + blue * 136})`}
        opacity={0.16}
      />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <Puppet
            x={[150, 390, 930][i]}
            y={FLOOR + [70, 100, 80][i]}
            s={0.88}
            dir={i === 2 ? -1 : 1}
            look={COP}
            t={t + i}
            pose={{
              item: "gun",
              armR: [118, 124],
              armL: [90, 110],
              legR: [30, -20],
            }}
          />
          {fl(i + 2) ? (
            <path
              transform={`translate(${[366, 606, 714][i]} ${[600, 630, 610][i]}) scale(${i === 2 ? -1 : 1} 1) rotate(-30)`}
              d="M0 -10L50 -40L46 -12L120 0L46 14L50 40L0 12Z"
              fill="#fff0b0"
              stroke="#f08a24"
              strokeWidth={7}
            />
          ) : null}
        </g>
      ))}
    </g>
  );
};
const i4 = (t: number) => (
  <g>
    <clipPath id="win4">
      <path d="M470 290h140v140h-140Z" />
    </clipPath>
    <g clipPath="url(#win4)">
      <Puppet
        x={530 - t * 4}
        y={655}
        s={0.66}
        look={{ ...WHO[3], style: "hat" }}
        t={t}
        pose={{ item: "gun", armR: [70, 60] }}
      />
    </g>
  </g>
);
export const Bar: React.FC<P> = ({ t, v }) => (
  <>
    <path d="M-100 -100H1200V2000H-100Z" fill="#33201a" />
    <Layer t={t} d={0.3}>
      <path d="M60 380H1020V400H60ZM60 580H1020V600H60Z" fill="#6d4329" />
      {arr(20).map((i) => (
        <path
          key={i}
          d={`M${90 + (i % 10) * 94} ${i < 10 ? 380 : 580}v-80l10 -18v-34h16v34l10 18v80Z`}
          fill={["#5a6b3c", "#8a4a24", "#3c5a5a", "#a88a3a"][i % 4]}
        />
      ))}
    </Layer>
    {[250, 540, 830].map((x) => (
      <g key={x}>
        <path d={`M${x} -50V200`} stroke={INK} strokeWidth={6} />
        <path
          d={`M${x - 54} 256L${x - 26} 196H${x + 26}L${x + 54} 256Z`}
          fill={BLOOD}
          filter="url(#card)"
        />
        <path
          d={`M${x - 54} 256H${x + 54}L${x + 170} 900H${x - 170}Z`}
          fill="#ffb648"
          opacity={0.11}
        />
      </g>
    ))}
    <Floor c="#22120e" />
    <Puppet
      x={v ? 230 : 390}
      y={FLOOR + 20}
      s={1.1}
      look={WHO[4]}
      t={t}
      pose={{
        item: "bottle",
        armR: [60, 118 + Math.sin(t * 3) * 16],
        lean: 9,
        head: 6,
      }}
    />
    {v ? null : (
      <Puppet
        x={850}
        y={FLOOR}
        s={1}
        dir={-1}
        look={MAN(2)}
        t={t + 1}
        pose={{ armR: [50, 100], lean: 10 }}
      />
    )}
    <g filter="url(#card)">
      <path d="M-100 800H1200V850H-100Z" fill="#8a5034" />
      <path d="M-100 850H1200V1400H-100Z" fill="#5a3220" />
      {arr(8).map((i) => (
        <path key={i} d={`M${i * 160 - 40} 890h110v200h-110Z`} fill="#4a2818" />
      ))}
    </g>
    {v ? (
      <g
        transform={`translate(660 520) rotate(${Math.sin(t * 2) * 3} 0 -200)`}
        filter="url(#card)"
      >
        <circle r={215} fill="#170a0c" stroke="#d9a441" strokeWidth={16} />
        <path
          d="M-70 120V-10Q-104 -50 -92 -74Q-74 -92 -50 -56V-120Q-34 -146 -16 -120V-140Q2 -164 18 -138V-126Q36 -146 52 -120V-96Q72 -110 82 -84V20Q80 70 62 120Z"
          fill="#f0bf3e"
          stroke={INK}
          strokeWidth={5}
        />
        <path d="M-76 118H70V152H-76Z" fill={BLOOD} />
      </g>
    ) : null}
  </>
);
/** Kerzen für die Opfer, n = Anzahl */
export const Candles: React.FC<P> = ({ t, n = 4 }) => {
  const cols = n <= 4 ? n : n > 60 ? 12 : 8,
    rows = Math.ceil(n / cols),
    s = n <= 4 ? 1.5 : n > 60 ? 0.52 : 0.8;
  return (
    <>
      <path d="M-100 -100H1200V2000H-100Z" fill="#12080a" />
      <circle cx={540} cy={650} r={620} fill="#7a2a14" opacity={0.28} />
      {arr(n).map((i) => {
        const row = Math.floor(i / cols),
          at = 0.05 + (i / n) * Math.min(1.3, n * 0.2);
        return t > at ? (
          <g key={i} opacity={ease(t, at, at + 0.2)}>
            <Candle
              x={
                540 +
                ((i % cols) - (Math.min(cols, n - row * cols) - 1) / 2) *
                  (960 / Math.max(cols, 4.4))
              }
              y={rows === 1 ? 830 : 360 + row * (620 / Math.max(1, rows - 1))}
              s={s}
              t={t + i}
              h={n <= 4 ? 150 : 74}
            />
          </g>
        ) : null;
      })}
    </>
  );
};
export const AtticFire: React.FC<P> = ({ t }) => (
  <>
    <Sky t={t} a="#170a12" b="#5a2630" />
    <Smoke x={600} y={380} t={t} n={14} c="#1c1012" s={1.6} />
    <Layer t={t} d={0.3}>
      <House x={-60} w={230} h={440} c="#33191e" lit={0.4} />
      <House x={920} w={230} h={400} c="#33191e" lit={0.4} />
      <path d="M260 990V470H820V990Z" fill="#6e3a32" />
      {arr(6).map((i) => (
        <path
          key={i}
          d={`M${320 + (i % 3) * 170} ${540 + Math.floor(i / 3) * 190}h96v120h-96Z`}
          fill={i % 2 ? "#ffc868" : "#1f0e10"}
        />
      ))}
    </Layer>
    <Flames x={420} y={480} s={0.75} t={t} />
    <Flames x={660} y={480} s={0.95} t={t + 0.3} />
    <Layer t={t} d={0.3}>
      <path d="M225 475L360 340H720L855 475Z" fill="#26110f" opacity={0.92} />
      <path d="M480 460V380H600V460Z" fill="#ffb03a" />
    </Layer>
    <Floor c="#1c0d10" />
    {[0, 1].map((i) => (
      <g key={i}>
        <Puppet
          x={[170, 910][i]}
          y={FLOOR + 50}
          s={1.06}
          dir={i ? -1 : 1}
          look={{ coat: "#8a6a2a", pants: "#4a3a20", style: "helmet" }}
          t={t + i}
          pose={{ item: "hose", armR: [112, 128], armL: [80, 120], lean: -6 }}
        />
        {arr(16).map((j) => {
          const k = (t * 1.6 + j / 16) % 1,
            d = i ? -1 : 1;
          return (
            <circle
              key={j}
              cx={[330, 750][i] + d * k * 270}
              cy={630 - k * 420 + k * k * 260}
              r={10 + k * 12}
              fill="#a8d0dc"
              opacity={0.75 * (1 - k * 0.6)}
            />
          );
        })}
      </g>
    ))}
  </>
);
export const Home: React.FC<P> = ({ t }) => (
  <>
    <Sky t={t} a="#5a3a34" b="#d9a06a" />
    <circle cx={760} cy={640} r={90} fill="#ffe0a0" />
    <path d="M-100 700H1200V1000H-100Z" fill="#4a6a74" />
    {arr(9).map((i) => (
      <path
        key={i}
        d={`M${((i * 170 + t * 40) % 1400) - 150} ${730 + (i % 5) * 44}q34 -14 68 0t68 0`}
        stroke="#c8dcd8"
        opacity={0.6}
        strokeWidth={6}
        fill="none"
      />
    ))}
    {[0, 1, 2].map((i) => (
      <path
        key={i}
        d={`M${200 + i * 190 + t * 30} ${380 + i * 44}q24 -${22 + Math.sin(t * 8 + i) * 12} 44 0q20 -${22 + Math.sin(t * 8 + i) * 12} 44 0`}
        stroke={INK}
        strokeWidth={7}
        fill="none"
      />
    ))}
    <Floor c="#8a6a44" />
    <g filter="url(#card)">
      <path
        d="M230 720H720V760H230ZM230 850H760V884H230ZM260 720H290V1050H260ZM690 720H720V1050H690Z"
        fill="#5a3822"
      />
    </g>
    <Puppet
      x={470}
      y={FLOOR + 50}
      s={1.02}
      look={{ ...WHO[4], hair: "#b0a898", coat: "#6a6a72" }}
      t={t}
      pose={{ legR: [80, 2], legL: [66, -4], lean: 8, head: 9, armR: [30, 80] }}
    />
  </>
);
const Heart: React.FC<{ t: number; flat?: boolean; at: number }> = ({
  t,
  flat,
  at,
}) => {
  const w = 420,
    d = arr(85)
      .map((i) => {
        const u = i / 84,
          tt = t - 1.3 + u * 1.3,
          p = ((tt % 0.62) + 0.62) % 0.62,
          a =
            flat && tt > at
              ? 0
              : Math.exp(-(((p - 0.2) / 0.02) ** 2)) * 62 -
                Math.exp(-(((p - 0.26) / 0.022) ** 2)) * 28 +
                Math.exp(-(((p - 0.42) / 0.05) ** 2)) * 12;
        return `${i ? "L" : "M"}${u * w} ${-a}`;
      })
      .join("");
  return (
    <path
      d={d}
      stroke={flat && t > at ? "#ff3a3a" : "#7dffb0"}
      strokeWidth={7}
      fill="none"
      strokeLinejoin="round"
    />
  );
};
export const Ward: React.FC<P> = ({ t, v }) => {
  const alarm = v === 1 && t > 0.5 ? 0.5 - 0.5 * Math.cos((t - 0.5) * 9) : 0;
  return (
    <>
      <path d="M-100 -100H1200V2000H-100Z" fill="#2c4448" />
      <Layer t={t} d={0.3}>
        {arr(8).map((i) => (
          <path
            key={i}
            d={`M${i * 160 - 60} 0V980`}
            stroke="#000"
            opacity={0.12}
            strokeWidth={5}
          />
        ))}
        <path d="M560 280H1040V560H560Z" fill="#141c20" />
        <path d="M576 296H1024V544H576Z" fill="#0b1214" />
        <g transform="translate(590 450)">
          <Heart t={t} flat={v === 1} at={0.5} />
        </g>
      </Layer>
      <Floor c="#1b2b2e" />
      {alarm ? (
        <path
          d="M-100 -100H1200V2000H-100Z"
          fill="#e0141a"
          opacity={0.25 * alarm}
        />
      ) : null}
      <g filter="url(#card)">
        <path
          d="M480 830H1060V880H480ZM500 880H530V1040H500ZM1010 880H1040V1040H1010ZM1040 660H1066V900H1040Z"
          fill="#a8b4b4"
        />
        <path d="M490 780Q760 690 930 790H1040V832H490Z" fill={CREAM} />
        <path d="M930 750H1036V796H930Z" fill="#fff" />
      </g>
      <g filter="url(#paper)">
        <circle
          cx={985}
          cy={730}
          r={42}
          fill="#e6c4a8"
          stroke={INK}
          strokeWidth={4}
        />
        <path d="M948 716Q980 670 1024 712Q990 700 948 716Z" fill="#c8c0b8" />
        <path d="M966 730h14M990 730h14" stroke={INK} strokeWidth={4} />
      </g>
      <path d="M440 330V900M400 330H480" stroke="#a8b4b4" strokeWidth={10} />
      <path
        d="M408 340H452V430H408Z"
        fill="#bfe0d8"
        stroke={INK}
        strokeWidth={3}
      />
      <path
        d="M430 430Q440 700 620 780"
        stroke="#bfe0d8"
        strokeWidth={5}
        fill="none"
      />
      <Puppet
        x={v === 2 ? 620 : 240}
        y={FLOOR + 30}
        s={1.1}
        look={WHO[5]}
        t={t}
        pose={
          v === 2
            ? {
                lean: 24,
                head: 10,
                armR: [54, 40 + Math.sin(t * 13) * 9],
                armL: [60, 46 + Math.sin(t * 13) * 9],
              }
            : {
                item: "syringe",
                armR: [40 + ease(t, 0.3, 1) * 24, 72 + ease(t, 0.3, 1) * 14],
                lean: 5,
                head: 5,
              }
        }
      />
      {v === 2 ? (
        <g opacity={ease(t, 0.8, 1.2)}>
          <ellipse
            cx={680}
            cy={385}
            rx={120}
            ry={26}
            fill="none"
            stroke="#ffd86a"
            strokeWidth={12}
          />
        </g>
      ) : null}
    </>
  );
};
export const Caught: React.FC<P> = ({ t }) => {
  const k = ease(t, 0.15, 0.5);
  return (
    <>
      <path d="M-100 -100H1200V2000H-100Z" fill="#16262a" />
      <Layer t={t} d={0.3}>
        <path d="M640 990V320H960V990Z" fill="#fff0c0" />
        <path
          d={`M640 990V320H${960 - k * 250}V${990 + k * 40}Z`}
          fill="#4a6a6c"
        />
      </Layer>
      <path
        d="M660 960L960 960L700 1400H-100V1100Z"
        fill="#fff0c0"
        opacity={0.25 * k}
      />
      <Floor c="#101c1f" />
      <path
        d="M700 960L960 960L640 1400H-100V1130Z"
        fill="#fff0c0"
        opacity={0.2 * k}
      />
      <g opacity={k}>
        <Puppet
          x={840}
          y={FLOOR + 10}
          s={1.02}
          dir={-1}
          look={{
            coat: "#d8e4e0",
            pants: "#d8e4e0",
            style: "bun",
            hair: "#7a3a20",
            scrubs: true,
          }}
          t={t}
          pose={{ armR: [92, 92], armL: [-40, -160] }}
        />
      </g>
      <Puppet
        x={300}
        y={FLOOR + 30}
        s={1.1}
        dir={t > 0.55 ? 1 : -1}
        look={WHO[5]}
        t={t}
        pose={{
          item: "syringe",
          armR: t > 0.55 ? [20, 60] : [60, 80],
          lean: t > 0.55 ? -9 : 6,
          head: t > 0.55 ? -6 : 8,
        }}
      />
      {t > 0.6 ? (
        <text
          x={330}
          y={360}
          textAnchor="middle"
          fontFamily="'Passion One'"
          fontWeight={900}
          fontSize={190}
          fill="#ff3a3a"
          stroke={INK}
          strokeWidth={8}
        >
          !
        </text>
      ) : null}
    </>
  );
};
export const Graves: React.FC<P> = ({ t }) => {
  const n = Math.round(ease(t, 0.2, 2) * 130);
  return (
    <>
      <Sky t={t} a="#120a10" b="#4a2028" moon />
      <Floor c="#1c1012" />
      {arr(130).map((i) => {
        const row = Math.floor(i / 13),
          z = row / 9,
          x = 540 + ((i % 13) - 6 + (row % 2) * 0.4) * (58 + z * 48),
          y = 610 + z * z * 400;
        return i < n ? (
          <g
            key={i}
            transform={`translate(${x} ${y}) scale(${0.45 + z * 0.75})`}
          >
            <path
              d="M-9 0V-84H9V0ZM-32 -66H32V-50H-32Z"
              fill={["#a89888", "#8d7d70"][i % 2]}
              stroke={INK}
              strokeWidth={4}
            />
            <ellipse cy={3} rx={34} ry={9} fill="#3a2418" />
          </g>
        ) : null;
      })}
      {arr(6).map((i) => (
        <ellipse
          key={i}
          cx={((i * 280 + t * 40) % 1500) - 200}
          cy={760 + (i % 3) * 90}
          rx={300}
          ry={46}
          fill={CREAM}
          opacity={0.08}
        />
      ))}
    </>
  );
};
