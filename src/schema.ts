import { zColor } from "@remotion/zod-types";
import { z } from "zod";
import { FPS } from "./layout";

export const sceneSchema = z.object({
  /** Kleine Zeile über dem Haupttext, leer = ausgeblendet */
  kicker: z.string(),
  /** Haupttext. *Sternchen* heben Wörter in der Akzentfarbe hervor. */
  text: z.string(),
  /** Bild oder Video in public/, z. B. "clip.mp4". Leer = Farbhintergrund */
  media: z.string(),
  durationInSeconds: z.number().min(0.5).max(60),
});

export const reelSchema = z.object({
  accentColor: zColor(),
  backgroundColor: zColor(),
  textColor: zColor(),
  handle: z.string(),
  scenes: z.array(sceneSchema).min(1),
  /** Audiodateien in public/, leer = kein Ton */
  voiceover: z.string(),
  music: z.string(),
  musicVolume: z.number().min(0).max(1).step(0.05),
  /** JSON in public/ im Format von @remotion/captions, leer = keine Untertitel */
  captions: z.string(),
  /** Nur zur Kontrolle im Studio, wird nie mitgerendert */
  showSafeZone: z.boolean(),
});

export type SceneProps = z.infer<typeof sceneSchema>;
export type ReelProps = z.infer<typeof reelSchema>;

export const sceneFrames = (scene: SceneProps) =>
  Math.round(scene.durationInSeconds * FPS);
