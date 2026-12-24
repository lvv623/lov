import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { CAPTION_HEIGHT, SAFE } from "../layout";
import type { SceneProps } from "../schema";
import { Media } from "./Media";

type Props = SceneProps & {
  accentColor: string;
  isFirst: boolean;
  hasCaptions: boolean;
};

// "Ein *ganzer Satz* hier" -> Wörter mit Markierung
const parseWords = (text: string) =>
  text.split("*").flatMap((part, i) =>
    part
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => ({ word, highlighted: i % 2 === 1 })),
  );

const fontSizeFor = (text: string) => {
  if (text.length <= 35) return 128;
  if (text.length <= 70) return 104;
  return 80;
};

export const Scene: React.FC<Props> = ({
  kicker,
  text,
  media,
  accentColor,
  isFirst,
  hasCaptions,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Der Hook ist ab Frame 0 lesbar, alle anderen Szenen bauen sich Wort für Wort auf.
  const enter = (delay: number) =>
    isFirst
      ? 1
      : spring({
          frame: frame - delay,
          fps,
          config: { damping: 200 },
          durationInFrames: 12,
        });

  const punch = isFirst
    ? interpolate(
        spring({ frame, fps, config: { damping: 14 } }),
        [0, 1],
        [1.05, 1],
      )
    : 1;

  return (
    <AbsoluteFill>
      {media ? <Media file={media} /> : null}
      <AbsoluteFill
        style={{
          paddingTop: SAFE.top,
          paddingBottom: SAFE.bottom + (hasCaptions ? CAPTION_HEIGHT : 0),
          paddingLeft: SAFE.left,
          paddingRight: SAFE.right,
          justifyContent: "center",
        }}
      >
        <div style={{ scale: String(punch), transformOrigin: "left center" }}>
          {kicker ? (
            <div
              style={{
                fontSize: 48,
                fontWeight: 700,
                color: accentColor,
                marginBottom: 24,
                opacity: enter(0),
              }}
            >
              {kicker}
            </div>
          ) : null}
          <div
            lang="de"
            style={{
              display: "flex",
              flexWrap: "wrap",
              columnGap: "0.26em",
              fontSize: fontSizeFor(text),
              fontWeight: 850,
              lineHeight: 1.08,
              letterSpacing: "-0.035em",
              textShadow: media ? "0 4px 32px rgba(0,0,0,0.5)" : undefined,
            }}
          >
            {parseWords(text).map(({ word, highlighted }, i) => {
              const progress = enter(3 + i * 2);
              return (
                <span
                  key={i}
                  style={{
                    maxWidth: "100%",
                    overflowWrap: "anywhere",
                    hyphens: "auto",
                    color: highlighted ? accentColor : undefined,
                    opacity: progress,
                    translate: `0 ${(1 - progress) * 50}px`,
                  }}
                >
                  {word}
                </span>
              );
            })}
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
