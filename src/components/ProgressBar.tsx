import { useCurrentFrame, useVideoConfig } from "remotion";
import { SAFE } from "../layout";

export const ProgressBar: React.FC<{ color: string; handle: string }> = ({
  color,
  handle,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = (frame + 1) / durationInFrames;

  return (
    <div
      style={{
        position: "absolute",
        top: SAFE.top,
        left: SAFE.left,
        right: SAFE.right,
      }}
    >
      <div
        style={{
          height: 8,
          borderRadius: 4,
          overflow: "hidden",
          backgroundColor: "rgba(255,255,255,0.25)",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${progress * 100}%`,
            backgroundColor: color,
          }}
        />
      </div>
      <div style={{ marginTop: 20, fontSize: 36, fontWeight: 600 }}>
        {handle}
      </div>
    </div>
  );
};
