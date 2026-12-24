import { Audio } from "@remotion/media";
import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import { FONT } from "../layout";
import { asset, at, Camera, RED } from "./fx";
import * as S from "./scenes";

export const HEIST_FRAMES = 2025;

// Szene und Index des gesprochenen Wortes, mit dem sie beginnt
const SCENES: [string, React.FC<{ f: number }>, number][] = [
  ["Hook", S.Hook, 0],
  ["Dresden", S.Dresden, 15],
  ["Einbruch", S.BreakIn, 24],
  ["Beute", S.Loot, 45],
  ["Flucht", S.Escape, 51],
  ["Razzia", S.Raid, 67],
  ["Prozess", S.Trial, 73],
  ["Deal", S.Deal, 82],
  ["Urteil", S.Verdict, 98],
  ["Verschollen", S.Missing, 114],
];
const HITS = [
  5, 15, 24, 32, 38, 42, 44, 45, 50, 51, 59, 67, 70, 73, 75, 82, 90, 98, 102,
  112, 114, 120, 129,
].map(at);

const Run: React.FC<{ Scene: React.FC<{ f: number }>; from: number }> = ({
  Scene,
  from,
}) => <Scene f={useCurrentFrame() + from} />;

export const Heist: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: "white" }}>
      <Camera hits={[...HITS, at(131) + 22]}>
        {SCENES.map(([name, Scene, word], i) => {
          const from = at(word);
          const end =
            i + 1 < SCENES.length ? at(SCENES[i + 1][2]) : HEIST_FRAMES;
          return (
            <Sequence
              key={name}
              name={name}
              from={from}
              durationInFrames={end - from}
            >
              <Run Scene={Scene} from={from} />
            </Sequence>
          );
        })}
      </Camera>
      <div
        style={{
          position: "absolute",
          top: 275,
          left: 65,
          background: "#000",
          borderLeft: `10px solid ${RED}`,
          padding: "10px 20px",
          fontSize: 34,
          fontWeight: 800,
        }}
      >
        FALLAKTE · 01
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          bottom: 0,
          height: 10,
          background: RED,
          width: `${(f / HEIST_FRAMES) * 100}%`,
        }}
      />
      <Audio src={asset("stimme.mp3")} volume={1.1} />
      <Audio src={asset("sound.mp3")} volume={0.44} />
    </AbsoluteFill>
  );
};
