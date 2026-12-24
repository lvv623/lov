import { Audio } from "@remotion/media";
import { AbsoluteFill, Series, staticFile } from "remotion";
import { Captions } from "./components/Captions";
import { ProgressBar } from "./components/ProgressBar";
import { SafeZone } from "./components/SafeZone";
import { Scene } from "./components/Scene";
import { FONT } from "./layout";
import { type ReelProps, sceneFrames } from "./schema";

export const Reel: React.FC<ReelProps> = (props) => {
  const { accentColor, backgroundColor, textColor } = props;

  return (
    <AbsoluteFill
      style={{ backgroundColor, color: textColor, fontFamily: FONT }}
    >
      <Series>
        {props.scenes.map((scene, i) => (
          <Series.Sequence key={i} durationInFrames={sceneFrames(scene)}>
            <Scene
              {...scene}
              accentColor={accentColor}
              isFirst={i === 0}
              hasCaptions={props.captions !== ""}
            />
          </Series.Sequence>
        ))}
      </Series>

      {props.captions ? (
        <Captions file={props.captions} accentColor={accentColor} />
      ) : null}
      <ProgressBar color={accentColor} handle={props.handle} />

      {props.voiceover ? <Audio src={staticFile(props.voiceover)} /> : null}
      {props.music ? (
        <Audio src={staticFile(props.music)} volume={props.musicVolume} loop />
      ) : null}

      {props.showSafeZone ? <SafeZone /> : null}
    </AbsoluteFill>
  );
};
