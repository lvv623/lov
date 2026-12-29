import { AnimatedObjectDemo, DEMO_FRAMES } from "./atemweg/AnimatedObject";
import { Maybach, MAYBACH_FRAMES } from "./maybach/Maybach";
import { Anruf, ANRUF_FRAMES } from "./anruf/Anruf";
import { Suedstern, SUEDSTERN_FRAMES } from "./suedstern/Suedstern";
import { Nachtblau, NACHTBLAU_FRAMES } from "./nachtblau/Nachtblau";
import { Vektor, VEKTOR_FRAMES } from "./vektor/Vektor";
import { Italien, ITALIEN_FRAMES } from "./italien/Italien";
import { Batzen, BATZEN_FRAMES } from "./batzen/Batzen";
import { Zuhause, ZUHAUSE_FRAMES } from "./zuhause/Zuhause";
import { Planet, PLANET_FRAMES } from "./planet/Planet";
import { Studio, STUDIO_FRAMES } from "./studio/Studio";
import { FreierFallA, FREIERFALL_A_FRAMES } from "./freierfall/FreierFallA";
import { Doppel, doppelBilder } from "./doppel/Doppel";
import { DoppelSatz, satzBilder } from "./doppel/DoppelSatz";
import { FreierFallB, FREIERFALL_B_FRAMES } from "./freierfall/FreierFallB";
import { Wechselhaft, WECHSELHAFT_FRAMES } from "./wechselhaft/Wechselhaft";
import { Unter, UNTER_FRAMES } from "./unter/Unter";
import { Blau, BLAU_FRAMES } from "./blau/Blau";
import { Musso, MUSSO_FRAMES } from "./musso/Musso";
import { Zwei, ZWEI_FRAMES } from "./zwei/Zwei";
import { Touch, TOUCH_FRAMES } from "./touch/Touch";
import { Sera, SERA_FRAMES } from "./sera/Sera";
import { FLIEGEN_FRAMES, Fliegen } from "./fliegen/Fliegen";
import { ATEMWEG_FRAMES, Atemweg } from "./atemweg/Atemweg";
import { FUENF_FRAMES, FuenfUhr } from "./fuenf/FuenfUhr";
import { Kinshasa, KINSHASA_FRAMES } from "./kinshasa/Kinshasa";
import { Tatort, TATORT_FRAMES } from "./tatort/Tatort";
import { type CalculateMetadataFunction, Composition } from "remotion";
import { Heist, HEIST_FRAMES } from "./heist/Heist";
import { Manni, MANNI_FRAMES } from "./manni/Manni";
import { Russland, RUSSLAND_FRAMES } from "./russland/Russland";
import { AnimalTest } from "./russland/AnimalTest";
import { Herne } from "./herne/Herne";
import { TOTAL as HERNE_TOTAL } from "./herne/timing";
import { ClayTest } from "./blackred/ClayTest";
import { BlackRed } from "./blackred/BlackRed";
import { TOTAL } from "./blackred/timing";
import { FPS, HEIGHT, WIDTH } from "./layout";
import { Reel } from "./Reel";
import { type ReelProps, reelSchema, sceneFrames } from "./schema";

// Die Videolänge ergibt sich aus der Summe der Szenen.
const calculateMetadata: CalculateMetadataFunction<ReelProps> = ({
  props,
}) => ({
  durationInFrames: props.scenes.reduce((sum, s) => sum + sceneFrames(s), 0),
});

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="AnimatedObjectDemo"
        component={AnimatedObjectDemo}
        width={1080}
        height={1920}
        fps={60}
        durationInFrames={DEMO_FRAMES}
      />
      <Composition id="Musso" component={Musso} width={1080} height={1920} fps={60} durationInFrames={MUSSO_FRAMES} />
      <Composition id="MussoQuer" component={Musso} defaultProps={{ quer: true }} width={1920} height={1080} fps={60} durationInFrames={MUSSO_FRAMES} />
      <Composition id="Blau" component={Blau} width={1920} height={1080} fps={60} durationInFrames={BLAU_FRAMES} />
      <Composition id="Maybach" component={Maybach} width={1080} height={1920} fps={60} durationInFrames={MAYBACH_FRAMES} />
      <Composition id="Anruf" component={Anruf} width={1080} height={1920} fps={60} durationInFrames={ANRUF_FRAMES} />
      <Composition id="Suedstern" component={Suedstern} width={1920} height={1080} fps={60} durationInFrames={SUEDSTERN_FRAMES} />
      <Composition id="Suedstern4K" component={Suedstern} defaultProps={{ mass: 2 }} width={3840} height={2160} fps={60} durationInFrames={SUEDSTERN_FRAMES} />
      <Composition id="Nachtblau" component={Nachtblau} width={1920} height={1080} fps={60} durationInFrames={NACHTBLAU_FRAMES} />
      <Composition id="Vektor" component={Vektor} width={1440} height={1080} fps={60} durationInFrames={VEKTOR_FRAMES} />
      <Composition id="Italien" component={Italien} width={1920} height={1080} fps={60} durationInFrames={ITALIEN_FRAMES} />
      <Composition id="Batzen" component={Batzen} width={1920} height={1080} fps={60} durationInFrames={BATZEN_FRAMES} />
      <Composition id="Zuhause" component={Zuhause} width={1440} height={1080} fps={60} durationInFrames={ZUHAUSE_FRAMES} />
      <Composition id="FreierFallA" component={FreierFallA} width={1920} height={1280} fps={60} durationInFrames={FREIERFALL_A_FRAMES} />
      <Composition id="FreierFallB" component={FreierFallB} width={1920} height={1080} fps={60} durationInFrames={FREIERFALL_B_FRAMES} />
      <Composition id="DoppelEins" component={Doppel} width={1920} height={1280} fps={60} durationInFrames={doppelBilder("eins")} defaultProps={{ name: "eins" as const }} />
      <Composition id="DoppelZwei" component={Doppel} width={1920} height={1280} fps={60} durationInFrames={doppelBilder("zwei")} defaultProps={{ name: "zwei" as const }} />
      <Composition id="DoppelDrei" component={Doppel} width={1920} height={1280} fps={60} durationInFrames={doppelBilder("drei")} defaultProps={{ name: "drei" as const }} />
      <Composition id="DoppelVier" component={Doppel} width={1920} height={1280} fps={60} durationInFrames={doppelBilder("vier")} defaultProps={{ name: "vier" as const }} />
      <Composition id="DoppelFuenf" component={DoppelSatz} width={1920} height={1280} fps={60} durationInFrames={satzBilder("fuenf")} defaultProps={{ name: "fuenf" as const }} />
      <Composition id="DoppelSechs" component={DoppelSatz} width={1920} height={1280} fps={60} durationInFrames={satzBilder("sechs")} defaultProps={{ name: "sechs" as const }} />
      <Composition id="DoppelSieben" component={DoppelSatz} width={1920} height={1280} fps={60} durationInFrames={satzBilder("sieben")} defaultProps={{ name: "sieben" as const }} />
      <Composition id="DoppelAcht" component={DoppelSatz} width={1920} height={1280} fps={60} durationInFrames={satzBilder("acht")} defaultProps={{ name: "acht" as const }} />
      <Composition id="Wechselhaft" component={Wechselhaft} width={1080} height={1920} fps={60} durationInFrames={WECHSELHAFT_FRAMES} />
      <Composition id="Studio" component={Studio} width={1080} height={1920} fps={60} durationInFrames={STUDIO_FRAMES} />
      <Composition id="Planet" component={Planet} width={1080} height={1920} fps={60} durationInFrames={PLANET_FRAMES} />
      <Composition id="Unter" component={Unter} width={1920} height={1080} fps={60} durationInFrames={UNTER_FRAMES} />
      <Composition id="Zwei" component={Zwei} width={1920} height={1080} fps={60} durationInFrames={ZWEI_FRAMES} />
      <Composition id="Touch" component={Touch} width={1080} height={1920} fps={60} durationInFrames={TOUCH_FRAMES} />
      <Composition id="Sera" component={Sera} width={1080} height={1920} fps={60} durationInFrames={SERA_FRAMES} />
      <Composition
        id="Fliegen"
        component={Fliegen}
        width={1080}
        height={1920}
        fps={60}
        durationInFrames={FLIEGEN_FRAMES}
        defaultProps={{ ton: true }}
      />
      <Composition
        id="Atemweg"
        component={Atemweg}
        width={1080}
        height={1920}
        fps={60}
        durationInFrames={ATEMWEG_FRAMES}
        defaultProps={{ ton: true }}
      />
      <Composition
        id="Reel"
        component={Reel}
        schema={reelSchema}
        calculateMetadata={calculateMetadata}
        width={WIDTH}
        height={HEIGHT}
        fps={FPS}
        durationInFrames={300}
        defaultProps={{
          accentColor: "#ffd84d",
          backgroundColor: "#14213d",
          textColor: "#ffffff",
          handle: "@deinname",
          scenes: [
            {
              kicker: "",
              text: "Hier steht dein *Hook*",
              media: "",
              durationInSeconds: 2.5,
            },
            {
              kicker: "Punkt 1",
              text: "Eine Aussage *pro Szene*",
              media: "",
              durationInSeconds: 3,
            },
            {
              kicker: "Punkt 2",
              text: "Bild oder Video als *Hintergrund*",
              media: "",
              durationInSeconds: 3,
            },
            {
              kicker: "",
              text: "Zum Schluss dein *Aufruf*",
              media: "",
              durationInSeconds: 2.5,
            },
          ],
          voiceover: "",
          music: "",
          musicVolume: 0.15,
          captions: "",
          showSafeZone: false,
        }}
      />
      <Composition
        id="Juwelenraub"
        component={Heist}
        width={WIDTH}
        height={HEIGHT}
        fps={FPS}
        durationInFrames={HEIST_FRAMES}
      />
      <Composition
        id="Manni"
        component={Manni}
        width={WIDTH}
        height={HEIGHT}
        fps={FPS}
        durationInFrames={MANNI_FRAMES}
      />
      <Composition
        id="BlackRed"
        component={BlackRed}
        width={WIDTH}
        height={HEIGHT}
        fps={FPS}
        durationInFrames={TOTAL}
      />
      <Composition
        id="ClayTest"
        component={ClayTest}
        width={WIDTH}
        height={HEIGHT}
        fps={FPS}
        durationInFrames={90}
      />
      <Composition
        id="Herne"
        component={Herne}
        width={WIDTH}
        height={HEIGHT}
        fps={FPS}
        durationInFrames={HERNE_TOTAL}
      />
      <Composition
        id="AnimalTest"
        component={AnimalTest}
        width={WIDTH}
        height={HEIGHT}
        fps={FPS}
        durationInFrames={90}
      />
      <Composition
        id="Russland"
        component={Russland}
        width={WIDTH}
        height={HEIGHT}
        fps={FPS}
        durationInFrames={RUSSLAND_FRAMES}
      />
      <Composition
        id="Kinshasa"
        component={Kinshasa}
        durationInFrames={KINSHASA_FRAMES}
        fps={60}
        width={1080}
        height={1920}
      />
      <Composition
        id="Tatort"
        component={Tatort}
        width={WIDTH}
        height={HEIGHT}
        fps={60}
        durationInFrames={TATORT_FRAMES}
      />
      <Composition
        id="FuenfUhr"
        component={FuenfUhr}
        width={1080}
        height={1920}
        fps={60}
        durationInFrames={FUENF_FRAMES}
      />
    </>
  );
};
