// Papierfiguren: flach ausgeschnitten, mit hellem Rand, Schatten und Bewegung wie im Stop-Motion-Film
import { useContext } from "react";
import { depthOf, Lens } from "./effects";
export type Look = {
  coat: string;
  pants?: string;
  hair?: string;
  skin?: string;
  style?:
    | "hat"
    | "cap"
    | "parted"
    | "slick"
    | "thin"
    | "bun"
    | "helmet"
    | "police"
    | "short"
    | "robe";
  stache?: boolean;
  beard?: boolean;
  tie?: string;
  dress?: boolean;
  scrubs?: boolean;
  shade?: boolean;
};
export type Pose = {
  armL?: [number, number];
  armR?: [number, number];
  legL?: [number, number];
  legR?: [number, number];
  lean?: number;
  head?: number;
  item?:
    | "gun"
    | "syringe"
    | "bottle"
    | "lantern"
    | "pointer"
    | "paper"
    | "fork"
    | "hose"
    | "bag";
};
export const INK = "#170a0c",
  CREAM = "#f3e7d2",
  BLOOD = "#b5151b";

/** Die sechs Täter, frei gezeichnet und bewusst nur angedeutet */
export const WHO: Look[] = [
  {
    coat: "#3b3436",
    hair: "#3a2a20",
    style: "parted",
    stache: true,
    tie: "#111",
  },
  {
    coat: "#6d5a48",
    hair: "#4a3526",
    style: "hat",
    stache: true,
    tie: "#7a1a1c",
  },
  { coat: "#474a55", hair: "#5b452c", style: "parted", tie: "#1c1c22" },
  { coat: "#23232b", hair: "#1c1512", style: "slick", tie: CREAM },
  {
    coat: "#5e6150",
    hair: "#6a5138",
    style: "thin",
    stache: true,
    shade: true,
  },
  {
    coat: "#7fa3a0",
    pants: "#7fa3a0",
    hair: "#5a4636",
    style: "short",
    beard: true,
    scrubs: true,
  },
];
const DEG = Math.PI / 180;
const Limb: React.FC<{
  x: number;
  y: number;
  a: [number, number];
  l: [number, number];
  w: number;
  c: string;
  end?: React.ReactNode;
  foot?: boolean;
  skin?: string;
}> = ({ x, y, a, l, w, c, end, foot, skin }) => {
  const kx = x + Math.sin(a[0] * DEG) * l[0],
    ky = y + Math.cos(a[0] * DEG) * l[0];
  const ex = kx + Math.sin(a[1] * DEG) * l[1],
    ey = ky + Math.cos(a[1] * DEG) * l[1];
  return (
    <g>
      <path
        d={`M${x} ${y}L${kx} ${ky}L${ex} ${ey}`}
        stroke={INK}
        strokeWidth={w + 6}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <path
        d={`M${x} ${y}L${kx} ${ky}L${ex} ${ey}`}
        stroke={c}
        strokeWidth={w}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {foot ? (
        <path
          d={`M${ex - 17} ${ey + 14}Q${ex - 15} ${ey - 13} ${ex + 10} ${ey - 9}Q${ex + 42} ${ey - 2} ${ex + 42} ${ey + 14}Z`}
          fill={INK}
        />
      ) : (
        <g transform={`translate(${ex} ${ey}) rotate(${90 - a[1]})`}>
          {end}
          <circle r={16} fill={skin} stroke={INK} strokeWidth={4} />
        </g>
      )}
    </g>
  );
};
const Item: React.FC<{ k: NonNullable<Pose["item"]> }> = ({ k }) => (
  <g stroke={INK} strokeWidth={4} strokeLinejoin="round">
    {k === "gun" ? (
      <>
        <path d="M-4 -20H78V-2H28L22 26H2L6 -2H-4Z" fill="#4a4a52" />
        <path d="M8 -14H70" stroke="#9a9aa4" />
      </>
    ) : null}
    {k === "syringe" ? (
      <>
        <path d="M10 -9H62V9H10Z" fill="#dff0ee" />
        <path d="M30 -7H60V7H30Z" fill={BLOOD} stroke="none" />
        <path d="M62 0H96M10 0H-16M-16 -11V11" />
      </>
    ) : null}
    {k === "bottle" ? (
      <path d="M-12 -14H26L40 -6H66V6H40L26 14H-12Z" fill="#5a6b3c" />
    ) : null}
    {k === "lantern" ? (
      <g transform="rotate(-90) scale(-1 1)">
        <path d="M0 0V22" />
        <path d="M-20 24H20L26 74H-26Z" fill="#ffd27a" />
        <path d="M-28 74H28V84H-28ZM-14 16H14V26H-14Z" fill="#3a2a22" />
      </g>
    ) : null}
    {k === "pointer" ? <path d="M-20 0H150" strokeWidth={8} /> : null}
    {k === "paper" ? <path d="M0 -30H56V34H0Z" fill={CREAM} /> : null}
    {k === "fork" ? (
      <path
        d="M-150 0H110M110 -26V26M110 -26H150M110 0H156M110 26H150"
        strokeWidth={8}
        fill="none"
      />
    ) : null}
    {k === "hose" ? (
      <path d="M-10 -9H60L78 -5V5L60 9H-10Z" fill="#c9a23a" />
    ) : null}
    {k === "bag" ? (
      <g transform="rotate(-90) scale(-1 1)">
        <path d="M0 0V14" />
        <path d="M-46 14H46V82H-46Z" fill="#7a4f30" />
      </g>
    ) : null}
  </g>
);
const Head: React.FC<{ k: Look }> = ({ k }) => {
  const skin = k.skin ?? "#e6b996",
    hair = k.hair ?? "#2c1f1a",
    s = k.style;
  return (
    <g stroke={INK} strokeWidth={4} strokeLinejoin="round">
      <path d="M-16 40H18V74H-16Z" fill={skin} />
      {s === "bun" ? (
        <>
          <circle cx={-44} cy={-46} r={28} fill={hair} />
          <path
            d="M-66 10Q-74 -72 4 -74Q70 -70 62 6Q40 -34 10 -36Q-40 -30 -48 40Z"
            fill={hair}
          />
        </>
      ) : null}
      <path
        d="M-54 -20Q-54 -66 4 -66Q60 -64 60 -14Q61 20 44 42Q26 62 4 60Q-30 58 -46 32Q-54 12 -54 -20Z"
        fill={skin}
      />
      <path d="M-52 -8Q-70 -14 -66 8Q-62 22 -48 16" fill={skin} />
      {k.beard ? (
        <path
          d="M-48 6Q-46 62 6 66Q52 62 59 2Q50 22 34 20Q18 12 4 22Q-26 26 -48 6Z"
          fill={hair}
        />
      ) : null}
      <g fill={INK} stroke="none">
        <ellipse cx={12} cy={-10} rx={5} ry={7} />
        <ellipse cx={42} cy={-10} rx={5} ry={7} />
      </g>
      <path
        d="M0 -26L22 -22M34 -22L54 -27"
        strokeWidth={6}
        strokeLinecap="round"
      />
      <path d="M29 -8Q42 10 27 12" fill="none" />
      <path
        d="M12 34Q26 28 40 33"
        fill="none"
        strokeWidth={5}
        strokeLinecap="round"
      />
      {k.shade ? (
        <path d="M2 2Q12 7 22 2M34 2Q44 6 52 2" fill="none" strokeWidth={3} />
      ) : null}
      {k.stache ? (
        <path
          d="M4 26Q14 14 28 19Q44 14 53 25Q40 28 28 25Q16 30 4 26Z"
          fill={hair}
        />
      ) : null}
      {s === "parted" ? (
        <path
          d="M-58 0Q-66 -78 6 -80Q68 -78 62 -26Q40 -44 -14 -50Q-40 -40 -44 -2Z"
          fill={hair}
        />
      ) : null}
      {s === "slick" ? (
        <path
          d="M-60 2Q-70 -82 2 -84Q60 -84 62 -36Q20 -52 -20 -46Q-42 -34 -44 4Z"
          fill={hair}
        />
      ) : null}
      {s === "short" ? (
        <path
          d="M-57 -4Q-62 -74 4 -75Q64 -74 62 -30Q36 -46 4 -46Q-36 -44 -44 -4Z"
          fill={hair}
        />
      ) : null}
      {s === "thin" ? (
        <>
          <path d="M-58 14Q-68 -40 -40 -52L-40 -6Z" fill={hair} />
          <path
            d="M-40 -56Q0 -82 46 -56M-34 -48Q4 -70 40 -50"
            fill="none"
            stroke={hair}
            strokeWidth={6}
          />
        </>
      ) : null}
      {s === "hat" ? (
        <>
          <path d="M-46 -42Q-50 -108 6 -104Q56 -104 54 -42Z" fill="#3a2c26" />
          <path d="M-48 -56H55V-42H-48Z" fill={BLOOD} stroke="none" />
          <path
            d="M-84 -34Q4 -62 92 -36Q40 -24 4 -26Q-40 -24 -84 -34Z"
            fill="#3a2c26"
          />
        </>
      ) : null}
      {s === "cap" ? (
        <>
          <path d="M-58 -30Q-60 -88 6 -86Q58 -84 56 -40Z" fill="#59493f" />
          <path d="M10 -46Q70 -52 88 -28Q50 -30 10 -30Z" fill="#40332c" />
        </>
      ) : null}
      {s === "helmet" ? (
        <>
          <path d="M-62 -26Q-62 -98 4 -98Q66 -96 66 -28Z" fill="#c9a23a" />
          <path d="M-82 -26H86V-14H-82Z" fill="#a67f22" />
        </>
      ) : null}
      {s === "police" ? (
        <>
          <path
            d="M-66 -56Q-60 -100 4 -100Q70 -98 70 -56L58 -34H-54Z"
            fill="#2c3a4c"
          />
          <path d="M10 -36Q62 -40 82 -20Q40 -22 10 -22Z" fill={INK} />
          <circle cx={16} cy={-62} r={10} fill="#d9b24a" />
        </>
      ) : null}
      {s === "robe" ? (
        <path
          d="M-60 -40H66V-62H50Q50 -88 4 -88Q-44 -88 -44 -62H-60Z"
          fill="#5a1116"
        />
      ) : null}
    </g>
  );
};

export const Puppet: React.FC<{
  x: number;
  y: number;
  s?: number;
  dir?: 1 | -1;
  look: Look;
  pose?: Pose;
  t: number;
  walk?: number;
}> = ({ x, y, s = 1, dir = 1, look, pose = {}, t, walk }) => {
  const lens = useContext(Lens),
    soft = depthOf(lens).front;
  const q = t,
    skin = look.skin ?? "#e6b996",
    pants = look.pants ?? "#2a2224";
  const c = Math.sin(q * 7.2 * (walk ?? 0)),
    wob = Math.sin(t * 2.3 + x) * 0.8;
  const w = walk ? 27 * c : 0;
  const lR = pose.legR ?? (walk ? [w, w - Math.max(0, -c) * 34 - 4] : [7, 3]),
    lL = pose.legL ?? (walk ? [-w, -w - Math.max(0, c) * 34 - 4] : [-7, -5]);
  const aR = pose.armR ?? (walk ? [-w * 0.8, -w * 0.8 + 18] : [10, 16]),
    aL = pose.armL ?? (walk ? [w * 0.8, w * 0.8 + 18] : [-12, -6]);
  const lift = walk ? Math.abs(c) * 7 : 0;
  return (
    <g
      transform={`translate(${x} ${y - lift}) scale(${s * dir} ${s}) rotate(${wob})`}
      style={{
        filter: `url(#${lens.neon ? "neon" : "paper"})${soft > 0.2 ? ` blur(${soft}px)` : ""}`,
      }}
    >
      <g transform={`rotate(${pose.lean ?? 0} 0 -200)`}>
        <Limb
          x={-34}
          y={-372}
          a={aL}
          l={[88, 82]}
          w={34}
          c={look.coat}
          skin={skin}
        />
      </g>
      {look.dress ? null : (
        <Limb x={-22} y={-212} a={lL} l={[104, 96]} w={42} c={pants} foot />
      )}
      {look.dress ? null : (
        <Limb x={20} y={-212} a={lR} l={[104, 96]} w={42} c={pants} foot />
      )}
      {look.dress ? (
        <path
          d={`M-34 -12Q-20 -2 -4 -10H34Q40 4 14 6H-30ZM-40 -240H40L${78 + w * 0.3} -24Q0 -8 ${-78 + w * 0.3} -24Z`}
          fill={look.coat}
          stroke={INK}
          strokeWidth={5}
        />
      ) : null}
      <g transform={`rotate(${pose.lean ?? 0} 0 -200)`}>
        <path
          d="M-52 -392Q0 -416 52 -392L62 -186Q0 -168 -62 -186Z"
          fill={look.coat}
          stroke={INK}
          strokeWidth={5}
          strokeLinejoin="round"
        />
        {look.style === "robe" ? (
          <path
            d="M-62 -186L-84 -10H84L62 -186Z"
            fill={look.coat}
            stroke={INK}
            strokeWidth={5}
          />
        ) : null}
        {look.tie ? (
          <>
            <path
              d="M-20 -404L8 -330L36 -404Z"
              fill={CREAM}
              stroke={INK}
              strokeWidth={3}
            />
            <path
              d="M2 -396H16L22 -334L9 -314L-4 -334Z"
              fill={look.tie}
              stroke={INK}
              strokeWidth={3}
            />
            <path d="M9 -310V-186" stroke={INK} strokeWidth={3} />
          </>
        ) : null}
        {look.scrubs ? (
          <>
            <path
              d="M-16 -402L8 -352L34 -402"
              fill={skin}
              stroke={INK}
              strokeWidth={4}
            />
            <path
              d="M-40 -320H-4V-282H-40Z"
              fill="none"
              stroke={INK}
              strokeWidth={3}
            />
            <path
              d="M20 -330H50V-312H20Z"
              fill={CREAM}
              stroke={INK}
              strokeWidth={2}
            />
          </>
        ) : null}
        <path
          d="M-48 -386Q-34 -300 -56 -190L-26 -182Q-20 -300 -30 -396Z"
          fill="#000"
          opacity={0.16}
        />
        <g transform={`translate(2 -462) rotate(${pose.head ?? 0})`}>
          <Head k={look} />
        </g>
        <Limb
          x={38}
          y={-372}
          a={aR}
          l={[88, 82]}
          w={34}
          c={look.coat}
          skin={skin}
          end={pose.item ? <Item k={pose.item} /> : null}
        />
      </g>
    </g>
  );
};
