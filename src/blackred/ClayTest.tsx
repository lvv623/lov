// Testbild für alle Posen und Gegenstände aus clay-props.tsx
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import {
  CLAY_POSES,
  ClayFigure,
  ClayObject3D,
  type ClayObject,
  type ClayPoseName,
  ClayStudio,
} from "./clay-props";

const OBJECTS: ClayObject[] = [
  "heart",
  "broken-heart",
  "chain",
  "lock",
  "key",
  "phone",
  "hourglass",
  "rose",
  "stool",
  "message",
  "frame",
];

export const ClayTest: React.FC = () => {
  const t = useCurrentFrame() / 30;
  return (
    <AbsoluteFill style={{ background: "black" }}>
      <ThreeCanvas
        width={1080}
        height={1920}
        flat
        shadows
        camera={{ position: [0, 1.6, 9], fov: 42 }}
      >
        <ClayStudio dark>
          {(Object.keys(CLAY_POSES) as ClayPoseName[]).map((pose, i) => (
            <ClayFigure
              key={pose}
              pose={pose}
              breathe={t}
              turn={0.35}
              p={[(i - 2) * 0.72, 0, 0]}
            />
          ))}
          {OBJECTS.map((kind, i) => (
            <ClayObject3D
              key={kind}
              kind={kind}
              progress={0.5}
              s={0.8}
              p={[((i % 4) - 1.5) * 0.95, 2.4 + Math.floor(i / 4) * 0.95, 0]}
            />
          ))}
        </ClayStudio>
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
