import { Video } from "@remotion/media";
import {
  AbsoluteFill,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

const VIDEO = /\.(mp4|mov|webm|mkv|m4v)$/i;

const fill: React.CSSProperties = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
};

export const Media: React.FC<{ file: string }> = ({ file }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const zoom = interpolate(frame, [0, durationInFrames], [1, 1.08]);

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {VIDEO.test(file) ? (
        // Stumm, damit der Originalton nicht mit Voiceover und Musik kollidiert.
        <Video
          src={staticFile(file)}
          muted
          loop
          objectFit="cover"
          style={fill}
        />
      ) : (
        <Img src={staticFile(file)} style={{ ...fill, scale: String(zoom) }} />
      )}
      {/* Abdunklung für lesbaren Text */}
      <AbsoluteFill style={{ backgroundColor: "rgba(0,0,0,0.4)" }} />
    </AbsoluteFill>
  );
};
