// Fertige Tiermodelle (Quaternius, CC0) mit ihren eingebauten Animationen
import { useEffect, useMemo, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";
import * as THREE from "three";
import {
  type GLTF,
  GLTFLoader,
} from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";

export type ModelName = "Wolf" | "Husky" | "Stag";
const cache: Partial<Record<ModelName, Promise<GLTF>>> = {};
const load = (n: ModelName) =>
  (cache[n] ??= new GLTFLoader().loadAsync(staticFile(`russland/${n}.gltf`)));

const pose = (root: THREE.Object3D, mixer: THREE.AnimationMixer, t: number) => {
  mixer.setTime(t);
  root.updateMatrixWorld(true);
};
const Rig: React.FC<{ gltf: GLTF; clip: string; t: number; h: number }> = ({
  gltf,
  clip,
  t,
  h,
}) => {
  const { root, mixer, k } = useMemo(() => {
    const r = clone(gltf.scene);
    r.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.frustumCulled = false;
      }
    });
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const m = new THREE.AnimationMixer(r);
    m.clipAction(gltf.animations.find((a) => a.name === clip)!).play();
    return { root: r, mixer: m, k: h / (box.max.y - box.min.y) };
  }, [gltf, clip, h]);
  pose(root, mixer, t);
  return <primitive object={root} scale={k} />;
};
/** h = Höhe in Metern, blickt nach +z */
export const Model: React.FC<{
  name: ModelName;
  clip: string;
  t: number;
  h: number;
}> = ({ name, ...rest }) => {
  const [gltf, set] = useState<GLTF | null>(null);
  const [handle] = useState(() => delayRender(`Modell ${name}`));
  useEffect(() => {
    load(name).then((g) => {
      set(g);
    });
  }, [name]);
  useEffect(() => {
    if (gltf)
      requestAnimationFrame(() =>
        requestAnimationFrame(() => continueRender(handle)),
      );
  }, [gltf, handle]);
  return gltf ? <Rig gltf={gltf} {...rest} /> : null;
};
