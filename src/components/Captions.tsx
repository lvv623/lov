import { type Caption, createTikTokStyleCaptions } from "@remotion/captions";
import { useEffect, useMemo, useState } from "react";
import {
  AbsoluteFill,
  staticFile,
  useCurrentFrame,
  useDelayRender,
  useVideoConfig,
} from "remotion";
import { CAPTION_HEIGHT, SAFE } from "../layout";

// Wörter, die innerhalb dieser Zeit fallen, erscheinen gemeinsam.
const COMBINE_WITHIN_MS = 1200;

export const Captions: React.FC<{ file: string; accentColor: string }> = ({
  file,
  accentColor,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { delayRender, continueRender, cancelRender } = useDelayRender();
  const [handle] = useState(() => delayRender("Untertitel laden"));
  const [captions, setCaptions] = useState<Caption[]>([]);

  useEffect(() => {
    fetch(staticFile(file))
      .then((res) => {
        if (!res.ok) throw new Error(`public/${file} nicht gefunden`);
        return res.json();
      })
      .then((data: Caption[]) => {
        setCaptions(data);
        continueRender(handle);
      })
      .catch(cancelRender);
  }, [file, handle, continueRender, cancelRender]);

  const { pages } = useMemo(
    () =>
      createTikTokStyleCaptions({
        captions,
        combineTokensWithinMilliseconds: COMBINE_WITHIN_MS,
      }),
    [captions],
  );

  const ms = (frame / fps) * 1000;
  const page = pages.find(
    (p) => ms >= p.startMs && ms < p.startMs + p.durationMs,
  );
  if (!page) return null;

  return (
    <AbsoluteFill
      style={{
        top: "auto",
        bottom: SAFE.bottom,
        height: CAPTION_HEIGHT,
        paddingLeft: SAFE.left,
        paddingRight: SAFE.right,
        justifyContent: "flex-end",
        textAlign: "center",
        fontSize: 64,
        fontWeight: 800,
        lineHeight: 1.15,
      }}
    >
      <div
        style={{
          whiteSpace: "pre-wrap",
          color: "white",
          WebkitTextStroke: "12px black",
          paintOrder: "stroke",
        }}
      >
        {page.tokens.map((token) => (
          <span
            key={token.fromMs}
            style={{
              color:
                ms >= token.fromMs && ms < token.toMs ? accentColor : undefined,
            }}
          >
            {token.text}
          </span>
        ))}
      </div>
    </AbsoluteFill>
  );
};
