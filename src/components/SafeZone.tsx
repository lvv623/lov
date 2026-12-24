import { AbsoluteFill, useRemotionEnvironment } from "remotion";
import { SAFE } from "../layout";

export const SafeZone: React.FC = () => {
  if (useRemotionEnvironment().isRendering) return null;

  return (
    <AbsoluteFill
      style={{
        borderStyle: "solid",
        borderColor: "rgba(255,0,80,0.35)",
        borderTopWidth: SAFE.top,
        borderBottomWidth: SAFE.bottom,
        borderLeftWidth: SAFE.left,
        borderRightWidth: SAFE.right,
      }}
    />
  );
};
