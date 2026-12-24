// Testbild aller Tiere in Bewegung
import { ThreeCanvas } from "@remotion/three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import {
  Bear,
  Leopard,
  Mammoth,
  PolarBear,
  Salmon,
  Seal,
  Tiger,
} from "./animals";
import { Model } from "./models";

export const AnimalTest: React.FC = () => {
  const t = useCurrentFrame() / 30;
  const all = [
    <Bear key={0} c={t} />,
    <Bear key={1} c={t * 1.6} run />,
    <Tiger key={2} c={t} />,
    <Tiger key={3} c={t * 1.6} run />,
    <Leopard key={4} c={t} />,
    <PolarBear key={5} c={t} />,
    <Mammoth key={6} c={t} />,
    <group key={7} position={[0, 0.8, 0]}>
      <Seal c={t} />
    </group>,
    <group key={8} position={[0, 0.8, 0]} scale={2}>
      <Salmon c={t} />
    </group>,
    <Model key={9} name="Wolf" clip="Gallop" t={t} h={1.2} />,
    <Model key={10} name="Husky" clip="Walk" t={t} h={1.2} />,
    <Model key={11} name="Stag" clip="Walk" t={t} h={1.7} />,
  ];
  return (
    <AbsoluteFill style={{ background: "#777" }}>
      <ThreeCanvas
        width={1080}
        height={1920}
        flat
        shadows
        orthographic
        camera={{ position: [0, 0, 20], zoom: 165, near: 0.1, far: 60 }}
      >
        <ambientLight intensity={1} />
        <directionalLight position={[3, 6, 8]} intensity={2.4} />
        {all.map((a, i) => (
          <group
            key={i}
            position={[((i % 2) - 0.5) * 3.2, 4 - Math.floor(i / 2) * 1.9, 0]}
            rotation={[0.12, 1.15, 0]}
          >
            {a}
          </group>
        ))}
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
