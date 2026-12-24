import "@fontsource/patua-one";
import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import type { PerspectiveCamera } from "three";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { SAFE } from "../layout";
import lines from "./lines.json";
import {
  type Arm,
  Bucket,
  CALL,
  Cup,
  DRINK,
  HOLD,
  Person,
  Phone,
  type V3,
} from "./people";
import {
  Garden,
  Kitchen,
  Parking,
  RING,
  Shop,
  Street,
  Wholesale,
} from "./sets";

type Cam = { p: V3; t: V3; fov?: number; to?: V3 };
type Ctx = { f: number; k: number; talk: boolean };
type Shot = {
  /** Index der gesprochenen Zeile, ohne = stumme Einstellung */
  line?: number;
  /** Pause vor und nach der Zeile in Sekunden */
  pre?: number;
  post: number;
  cam: Cam;
  sfx?: [string, number, number?][];
  scene: (c: Ctx) => React.ReactNode;
};

const ease = (f: number, a: number, b: number) =>
  interpolate(f, [a, b], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.quad),
  });
const mix = (a: Arm, b: Arm, k: number): Arm =>
  [0, 1, 2, 3].map(
    (i) => (a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * k,
  ) as unknown as Arm;

const CUP_DOWN: V3 = [RING[0], 0.96, RING[2]];
const work = (f: number): Arm => [
  -0.95 + Math.sin(f * 0.35) * 0.1,
  0.05,
  -0.55,
  -0.3,
];
const COUNTER: Arm = [-0.6, 0.12, -0.9, -0.2];

const shopCam: Record<string, Cam> = {
  over: { p: [0.75, 1.75, 2.1], t: [-0.12, 1.4, -0.6], fov: 42 },
  seller: { p: [0.22, 1.62, 0.42], t: [-0.02, 1.52, -0.9], fov: 44 },
  manni: { p: [-0.25, 1.6, -0.75], t: [0.02, 1.5, 0.75], fov: 42 },
};
const Store: React.FC<{
  f: number;
  m?: boolean;
  v?: boolean;
  nod?: number;
}> = ({ f, m, v, nod = 0 }) => (
  <>
    <Shop />
    <Person
      who="manni"
      f={f}
      p={[0.05, 0, 0.65]}
      turn={Math.PI}
      talk={m}
      left={COUNTER}
      nod={nod}
    />
    <Person
      who="verkaeufer"
      f={f + 31}
      p={[-0.05, 0, -0.95]}
      talk={v}
      right={COUNTER}
      left={COUNTER}
    />
  </>
);
const Caller: React.FC<{ f: number; talk?: boolean; down?: number }> = ({
  f,
  talk,
  down = 0,
}) => (
  <>
    <Parking f={f} />
    <Person
      who="manni"
      f={f}
      p={[0, 0, 0.35]}
      turn={0.15}
      talk={talk}
      right={mix(CALL, HOLD, down)}
      rightItem={<Phone />}
    />
  </>
);
const Uwe: React.FC<{ f: number; talk?: boolean; lift?: number }> = ({
  f,
  talk,
  lift = 0,
}) => (
  <>
    <Garden f={f} />
    <Person
      who="uwe"
      f={f}
      p={[0, 0, 0]}
      turn={-0.1}
      talk={talk}
      right={CALL}
      rightItem={<Phone />}
      left={mix(HOLD, [-1.5, 0.2, -0.7, -0.1], lift)}
      leftItem={<Bucket p={[0, 0.02, 0.1]} s={0.8} />}
    />
  </>
);
const callCam: Cam = { p: [0.35, 1.6, 2.1], t: [0, 1.42, 0.3], fov: 40 };
const uweCam: Cam = { p: [0.3, 1.55, 2], t: [0.03, 1.45, 0], fov: 46 };

const SHOTS: Shot[] = [
  {
    line: 0,
    pre: 0.5,
    post: 0.2,
    cam: {
      p: [1.15, 1.75, 2.1],
      to: [0.8, 1.65, 1.6],
      t: [-0.05, 1.1, -0.7],
      fov: 50,
    },
    sfx: [
      ["drip", 0.35],
      ["drip", 1.2],
      ["drip", 2.1],
      ["drip", 2.95],
      ["drip", 3.8],
    ],
    scene: ({ f }) => (
      <>
        <Kitchen f={f} />
        <Person
          who="manni"
          f={f}
          p={[-0.1, 0, -0.2]}
          turn={Math.PI}
          right={work(f)}
          left={work(f + 5)}
          lean={0.12}
          nod={0.25}
        />
      </>
    ),
  },
  {
    line: 1,
    post: 0.25,
    cam: {
      p: [0.42, 1.34, 0.12],
      to: [0.4, 1.28, -0.1],
      t: [0.19, 1, -0.85],
      fov: 52,
    },
    sfx: [
      ["drip", 0.45],
      ["drip", 1.3],
      ["drip", 2.2],
      ["drip", 3],
    ],
    scene: ({ f }) => <Kitchen f={f} />,
  },
  {
    line: 2,
    post: 0.35,
    cam: { p: [0.05, 1.5, 0.45], t: [1.3, 1.38, 0.3], fov: 44 },
    scene: ({ f, talk }) => (
      <>
        <Kitchen f={f} />
        <Person
          who="krause"
          f={f}
          p={[1.35, 0, 0.3]}
          turn={-Math.PI / 2}
          talk={talk}
          right={[-0.3, 0.35, -1.7, -0.8]}
          left={[-0.3, 0.35, -1.7, -0.8]}
        />
      </>
    ),
  },
  {
    line: 3,
    post: 0.9,
    cam: {
      p: [0.35, 1.58, 1.25],
      to: [0.25, 1.58, 1.05],
      t: [0.02, 1.48, -0.25],
      fov: 42,
    },
    sfx: [["slurp", 2.5]],
    scene: ({ f, k, talk }) => (
      <>
        <Kitchen f={f} />
        <Person
          who="manni"
          f={f}
          p={[0, 0, -0.2]}
          turn={0.15}
          talk={talk}
          right={mix(HOLD, DRINK, ease(k, 66, 78))}
          rightItem={<Cup r={[-0.5 * ease(k, 74, 82), 0, 0]} />}
          nod={-0.12 * ease(k, 74, 82)}
        />
      </>
    ),
  },
  {
    post: 1.15,
    cam: { p: [0.5, 1.38, 0.05], t: [0.36, 0.98, -0.75], fov: 38 },
    sfx: [["clink", 0.5]],
    scene: ({ f, k }) => {
      const y = 0.96 + 0.3 * (1 - ease(k, 2, 15));
      return <Kitchen f={f} cup={[RING[0], y, RING[2]]} />;
    },
  },
  {
    line: 4,
    pre: 0.3,
    post: 0.7,
    cam: {
      p: [2.2, 1.6, 6.8],
      to: [1.2, 1.5, 6.2],
      t: [0, 1.25, 0],
      fov: 50,
    },
    sfx: [["engine", 0, 0.5]],
    scene: ({ f }) => <Street f={f} />,
  },
  {
    line: 5,
    pre: 0.45,
    post: 0.15,
    cam: shopCam.over,
    sfx: [["bell", 0]],
    scene: ({ f, talk }) => <Store f={f} m={talk} />,
  },
  {
    line: 6,
    post: 0.2,
    cam: shopCam.seller,
    scene: ({ f, talk }) => <Store f={f} v={talk} />,
  },
  {
    line: 7,
    post: 0.2,
    cam: shopCam.manni,
    scene: ({ f, talk }) => <Store f={f} m={talk} />,
  },
  {
    line: 8,
    post: 0.15,
    cam: { ...shopCam.seller, p: [0.15, 1.62, 0.2] },
    scene: ({ f, talk }) => <Store f={f} v={talk} />,
  },
  {
    post: 1.5,
    cam: {
      p: [-0.2, 1.62, -0.55],
      to: [-0.08, 1.64, -0.02],
      t: [0.04, 1.6, 0.75],
      fov: 40,
    },
    sfx: [["cricket", 0.1, 0.5]],
    scene: ({ f }) => <Store f={f} />,
  },
  {
    line: 9,
    post: 0.3,
    cam: { p: [1.7, 1.6, 6.2], to: [1.3, 1.6, 5.2], t: [0, 1.75, -2], fov: 52 },
    sfx: [
      ["steps", 0, 0.6],
      ["water", 0, 0.35],
    ],
    scene: ({ f, k }) => (
      <>
        <Wholesale f={f} />
        <Person
          who="manni"
          f={f}
          p={[0.3, 0, 2.7 - k * 0.03]}
          turn={Math.PI}
          walk
        />
      </>
    ),
  },
  {
    line: 10,
    post: 0.45,
    cam: {
      p: [0.5, 1.35, 1.4],
      to: [0.3, 1.3, 0.8],
      t: [0, 1.15, -2.9],
      fov: 50,
    },
    sfx: [
      ["water", 0, 0.5],
      ["squeak", 2.5],
    ],
    scene: ({ f }) => <Wholesale f={f} />,
  },
  {
    line: 11,
    post: 0.6,
    cam: { p: [-0.3, 1.6, 2.1], t: [0.05, 1.42, 0.5], fov: 44 },
    sfx: [
      ["water", 0, 0.35],
      ["squeak", 2.05],
    ],
    scene: ({ f, talk }) => (
      <>
        <Wholesale f={f} />
        <Person who="manni" f={f} p={[0.15, 0, 0.6]} turn={-0.1} talk={talk} />
      </>
    ),
  },
  {
    line: 12,
    pre: 0.5,
    post: 0.2,
    cam: { p: [1, 1.65, 4.2], to: [0.8, 1.62, 3.4], t: [0, 1.25, 0], fov: 48 },
    sfx: [["dial", 0, 0.6]],
    scene: ({ f, talk }) => <Caller f={f} talk={talk} />,
  },
  {
    line: 13,
    post: 0.2,
    cam: uweCam,
    sfx: [["birds", 0, 0.5]],
    scene: ({ f, talk }) => <Uwe f={f} talk={talk} />,
  },
  {
    line: 14,
    post: 0.15,
    cam: callCam,
    scene: ({ f, talk }) => <Caller f={f} talk={talk} />,
  },
  {
    line: 15,
    post: 0.45,
    cam: uweCam,
    sfx: [["birds", 0, 0.5]],
    scene: ({ f, k, talk }) => <Uwe f={f} talk={talk} lift={ease(k, 2, 14)} />,
  },
  {
    line: 16,
    post: 0.3,
    cam: callCam,
    scene: ({ f, talk }) => <Caller f={f} talk={talk} />,
  },
  {
    line: 17,
    post: 0.5,
    cam: {
      p: [0.12, 1.66, 1.15],
      to: [0.1, 1.66, 1],
      t: [0.02, 1.66, 0],
      fov: 40,
    },
    sfx: [["birds", 0, 0.5]],
    scene: ({ f, talk }) => <Uwe f={f} talk={talk} />,
  },
  {
    line: 18,
    post: 0.6,
    cam: { p: [0.2, 1.63, 1.4], t: [0.02, 1.58, 0.35], fov: 40 },
    sfx: [["dial", 0.95, 0.5]],
    scene: ({ f, k, talk }) => (
      <Caller f={f} talk={talk} down={ease(k, 24, 34)} />
    ),
  },
  {
    line: 19,
    pre: 0.35,
    post: 0.15,
    cam: { p: [-0.75, 1.72, 0.85], t: [1.15, 1.38, 0.2], fov: 44 },
    sfx: [
      ["drip", 0.2],
      ["drip", 1.1],
      ["drip", 2],
      ["drip", 2.9],
    ],
    scene: ({ f, talk }) => (
      <>
        <Kitchen f={f} cup={CUP_DOWN} />
        <Person who="manni" f={f} p={[0.05, 0, 0.35]} turn={Math.PI / 2} />
        <Person
          who="krause"
          f={f}
          p={[1.3, 0, 0.25]}
          turn={-Math.PI / 2}
          talk={talk}
          right={[-0.8, 0.2, -0.9]}
        />
      </>
    ),
  },
  {
    line: 20,
    post: 1.3,
    cam: {
      p: [0.5, 1.4, 0.05],
      to: [0.46, 1.25, -0.25],
      t: [0.38, 0.97, -0.75],
      fov: 38,
    },
    sfx: [
      ["clink", 2.05],
      ["drip", 0.5],
      ["drip", 2.75],
    ],
    scene: ({ f, k }) => (
      <Kitchen f={f} cup={[RING[0], 0.96 + 0.5 * ease(k, 60, 76), RING[2]]} />
    ),
  },
  {
    line: 21,
    pre: 0.5,
    post: 1,
    cam: {
      p: [0.35, 1.6, 1.25],
      to: [0.2, 1.6, 0.85],
      t: [0.02, 1.52, -0.25],
      fov: 40,
    },
    sfx: [["slurp", 3.7]],
    scene: ({ f, k, talk }) => (
      <>
        <Kitchen f={f} />
        <Person
          who="manni"
          f={f}
          p={[0, 0, -0.2]}
          turn={0.15}
          talk={talk}
          right={mix(HOLD, DRINK, ease(k, 104, 114))}
          rightItem={<Cup r={[-0.5 * ease(k, 110, 118), 0, 0]} />}
          nod={-0.12 * ease(k, 110, 118)}
        />
      </>
    ),
  },
  {
    post: 2.8,
    cam: { p: [2.8, 1.7, 6], to: [2.4, 1.6, 5.4], t: [0.2, 1.3, -1], fov: 50 },
    sfx: [
      ["drip", 0.5],
      ["drip", 1.4],
      ["drip", 2.2],
    ],
    scene: ({ f }) => <Parking f={f} />,
  },
];

const TIMED = SHOTS.reduce<
  { shot: Shot; from: number; dur: number; say: number; end: number }[]
>((all, shot) => {
  const prev = all.at(-1);
  const from = prev ? prev.from + prev.dur : 0;
  const say = Math.round((shot.pre ?? 0) * 30);
  const end =
    say +
    Math.round((shot.line === undefined ? 0 : lines[shot.line].seconds) * 30);
  return [
    ...all,
    { shot, from, say, end, dur: end + Math.round(shot.post * 30) },
  ];
}, []);
export const MANNI_FRAMES = TIMED.at(-1)!.from + TIMED.at(-1)!.dur;

const aim = (camera: PerspectiveCamera, cam: Cam, k: number) => {
  const to = cam.to ?? cam.p;
  camera.position.set(...(cam.p.map((v, i) => v + (to[i] - v) * k) as V3));
  camera.fov = (cam.fov ?? 45) * 1.18;
  camera.near = 0.05;
  camera.far = 80;
  camera.lookAt(...cam.t);
  camera.updateProjectionMatrix();
};
const Camera: React.FC<{ cam: Cam; k: number }> = ({ cam, k }) => {
  const camera = useThree((s) => s.camera);
  aim(camera as PerspectiveCamera, cam, k);
  return null;
};

export const Manni: React.FC = () => {
  const f = useCurrentFrame();
  const now = TIMED.findLast((s) => f >= s.from)!;
  const k = f - now.from;
  const talk = k >= now.say && k < now.end;
  const line = now.shot.line === undefined ? null : lines[now.shot.line];
  const last = now === TIMED.at(-1);

  return (
    <AbsoluteFill style={{ background: "black" }}>
      {/* Halbe Auflösung, hart hochskaliert: das ergibt den Pixel-Look */}
      <div
        style={{ width: 540, height: 960, scale: "2", transformOrigin: "0 0" }}
      >
        <ThreeCanvas
          width={540}
          height={960}
          dpr={1}
          flat
          gl={{ antialias: false }}
          style={{ imageRendering: "pixelated" }}
        >
          <Camera cam={now.shot.cam} k={k / now.dur} />
          <group key={now.from}>{now.shot.scene({ f, k, talk })}</group>
        </ThreeCanvas>
      </div>

      {line && talk ? (
        <div
          style={{
            position: "absolute",
            left: SAFE.left,
            right: SAFE.right,
            bottom: SAFE.bottom + 20,
            textAlign: "center",
            whiteSpace: "pre-line",
            fontFamily: "'Patua One', serif",
            fontSize: 62,
            lineHeight: 1.15,
            fontStyle: line.who === "n" ? "italic" : "normal",
            color: line.who === "n" ? "#ffe9a0" : "#fffbe8",
            WebkitTextStroke: "12px #15110c",
            paintOrder: "stroke",
          }}
        >
          {line.sub}
        </div>
      ) : null}
      {last ? (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 330,
            textAlign: "center",
            fontFamily: "'Patua One', serif",
            color: "#ffe9a0",
            WebkitTextStroke: "16px #15110c",
            paintOrder: "stroke",
            scale: String(0.8 + 0.2 * ease(k, 4, 12)),
            opacity: ease(k, 4, 8),
          }}
        >
          <div style={{ fontSize: 112, lineHeight: 1 }}>MANNI PFÜTZNER</div>
          <div style={{ fontSize: 58, marginTop: 16, color: "#fffbe8" }}>
            Erst ma 'n Gaffee.
          </div>
        </div>
      ) : null}

      {TIMED.map(({ shot, from, say, dur }, i) => (
        <Sequence
          key={i}
          name={shot.line === undefined ? "Stumm" : lines[shot.line].sub}
          from={from}
          layout="none"
        >
          {shot.line === undefined ? null : (
            <Sequence from={say} layout="none">
              <Audio
                src={staticFile(
                  `manni/${String(shot.line).padStart(2, "0")}.mp3`,
                )}
              />
            </Sequence>
          )}
          {shot.sfx?.map(([name, at, volume = 0.8], j) => (
            <Sequence
              key={j}
              from={Math.round(at * 30)}
              durationInFrames={
                ["engine", "water", "birds", "steps"].includes(name) ? dur : 60
              }
              layout="none"
            >
              <Audio src={staticFile(`manni/fx-${name}.mp3`)} volume={volume} />
            </Sequence>
          ))}
        </Sequence>
      ))}
      <Audio
        src={staticFile("manni/fx-musik.mp3")}
        volume={(m) => (m > TIMED.at(-1)!.from ? 0.5 : 0.16)}
      />
    </AbsoluteFill>
  );
};
