// Eigener Einstieg, damit das Video auch ohne die privaten Dateien der anderen Reels baut:
// npx remotion render src/nahfunk/index.ts Nahfunk out/nahfunk.mp4
import { createElement } from "react";
import { Composition, registerRoot } from "remotion";
import { Nahfunk, NAHFUNK_FRAMES } from "./Nahfunk";

registerRoot(() =>
  createElement(Composition, {
    id: "Nahfunk", component: Nahfunk, width: 1080, height: 1920, fps: 30, durationInFrames: NAHFUNK_FRAMES,
  }),
);
