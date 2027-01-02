/** Dreidimensionale Figurenvorschau mit Three.js; nutzt dieselben Posen wie das Spiel. */
import * as THREE from 'three';
import { MOVES, CHARACTERS, type Skin } from '@afterverse/shared';
import { IDLE_POSE, LEN, clipOf, mix, skinOf, solve, type Joints, type Pose } from './game/rig';
import { onSetting, settings } from './settings';

const S = 0.02;
type Limb = [keyof Joints, keyof Joints, number, number];
/** Von, nach, Dicke, Tiefe (z) – vordere Gliedmaßen liegen näher an der Kamera. */
const LIMBS: Limb[] = [['hip', 'neck', 1.2, 0], ['neck', 'ef', 0.95, 1], ['ef', 'hf', 0.85, 1.3], ['neck', 'eb', 0.95, -1], ['eb', 'hb', 0.85, -1.3], ['hip', 'kf', 1, 0.8], ['kf', 'ff', 0.9, 0.9], ['hip', 'kb', 1, -0.8], ['kb', 'fb', 0.9, -0.9]];

class Body {
  group = new THREE.Group();
  mat: THREE.MeshStandardMaterial;
  glow: THREE.MeshStandardMaterial;
  private limbs: THREE.Mesh[];
  private joints: THREE.Mesh[] = [];
  private head: THREE.Mesh;
  private acc = new THREE.Group();
  private v = { a: new THREE.Vector3(), b: new THREE.Vector3(), d: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) };
  constructor(readonly ghost: number) {
    const base = { roughness: 0.35, metalness: 0.15, transparent: ghost < 1, opacity: ghost, depthWrite: ghost === 1 };
    this.mat = new THREE.MeshStandardMaterial({ ...base, color: 0xffffff });
    this.glow = new THREE.MeshStandardMaterial({ ...base, color: 0x000000, emissiveIntensity: 1.6 });
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 14, 1);
    const ball = new THREE.SphereGeometry(1, 18, 12);
    this.limbs = LIMBS.map(() => new THREE.Mesh(cyl, this.mat));
    for (let i = 0; i < LIMBS.length * 2; i++) this.joints.push(new THREE.Mesh(ball, this.mat));
    this.head = new THREE.Mesh(new THREE.SphereGeometry(LEN.head * S, 28, 20), this.mat);
    this.group.add(...this.limbs, ...this.joints, this.head, this.acc);
  }
  skin(s: Skin, heavy: boolean) {
    this.mat.color.setHex(this.ghost < 1 ? s.glow : s.line);
    this.mat.emissive.setHex(s.glow);
    this.mat.emissiveIntensity = this.ghost < 1 ? 0.9 : 0.08;
    this.glow.emissive.setHex(s.glow);
    this.group.userData.w = (heavy ? 4.8 : 3.9) * S;
    this.acc.clear();
    if (this.ghost < 1) return;
    const r = LEN.head * S;
    const add = (g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, rz = 0) => {
      const m = new THREE.Mesh(g, this.glow);
      m.position.set(x, y, z);
      m.rotation.set(rx, 0, rz);
      this.acc.add(m);
      return m;
    };
    if (s.acc === 'band' || s.acc === 'visor') {
      add(new THREE.TorusGeometry(r * 1.0, r * (s.acc === 'visor' ? 0.24 : 0.15), 10, 40, s.acc === 'visor' ? Math.PI : Math.PI * 2), 0, r * 0.2, 0, Math.PI / 2, s.acc === 'visor' ? -Math.PI / 2 : 0);
      if (s.acc === 'band') for (const d of [-0.25, 0.25]) add(new THREE.BoxGeometry(r * 1.9, r * 0.22, 0.01), -r * 1.8, r * (0.05 - d), d * r, 0, 0.35 + d);
    }
    if (s.acc === 'halo') add(new THREE.TorusGeometry(r * 0.95, r * 0.09, 10, 40), 0, r * 1.5, 0, Math.PI / 2.2);
    if (s.acc === 'horns') for (const d of [-1, 1]) add(new THREE.ConeGeometry(r * 0.24, r * 1.1, 14), 0, r * 1.15, d * r * 0.6, d * 0.45);
    if (s.acc === 'crown') {
      add(new THREE.CylinderGeometry(r * 0.82, r * 0.78, r * 0.35, 24, 1, true), 0, r * 0.9);
      for (let i = 0; i < 6; i++) add(new THREE.ConeGeometry(r * 0.2, r * 0.6, 8), Math.cos(i * 1.047) * r * 0.78, r * 1.3, Math.sin(i * 1.047) * r * 0.78);
    }
    if (s.acc === 'mohawk') for (let i = 0; i < 5; i++) add(new THREE.ConeGeometry(r * 0.26, r * 0.9, 8), (0.75 - i * 0.38) * r, r * (1.2 - Math.abs(i - 1.6) * 0.14), 0, 0, (i - 2) * 0.32);
    if (s.acc === 'antenna') {
      add(new THREE.CylinderGeometry(0.008, 0.008, r * 1.1), -r * 0.35, r * 1.35, 0, 0, 0.35);
      add(new THREE.SphereGeometry(r * 0.2, 12, 10), -r * 0.56, r * 1.9);
    }
    if (s.acc === 'hood') add(new THREE.SphereGeometry(r * 1.22, 24, 16, 0, 6.3, 0, 1.75), -r * 0.18, r * 0.02, 0, 0, 0.5);
    if (s.acc === 'scarf') {
      add(new THREE.TorusGeometry(r * 0.55, r * 0.22, 10, 24), 0, -r * 1.1, 0, Math.PI / 2);
      add(new THREE.BoxGeometry(r * 2.4, r * 0.4, 0.015), -r * 1.6, -r * 1.25, 0, 0, 0.18);
    }
  }
  pose(p: Pose) {
    const j = solve(p, 1);
    const w = this.group.userData.w as number;
    const at = (v: THREE.Vector3, k: keyof Joints, z: number) => v.set(j[k][0] * S, -j[k][1] * S, z);
    LIMBS.forEach(([a, b, t, z], i) => {
      const { a: va, b: vb, d, up } = this.v;
      const zz = z * 5.5 * S;
      at(va, a, a === 'neck' || a === 'hip' ? zz * 0.55 : zz);
      at(vb, b, zz);
      const m = this.limbs[i]!;
      d.subVectors(vb, va);
      const len = d.length() || 0.001;
      m.position.addVectors(va, vb).multiplyScalar(0.5);
      m.scale.set(w * t, len, w * t);
      m.quaternion.setFromUnitVectors(up, d.divideScalar(len));
      this.joints[i * 2]!.position.copy(va);
      this.joints[i * 2]!.scale.setScalar(w * t);
      this.joints[i * 2 + 1]!.position.copy(vb);
      this.joints[i * 2 + 1]!.scale.setScalar(w * t * 1.04);
    });
    at(this.head.position, 'head', 0);
    this.acc.position.copy(this.head.position);
    const tilt = Math.atan2(j.head[0] - j.neck[0], -(j.head[1] - j.neck[1]));
    this.acc.rotation.z = -tilt;
  }
}

export interface Preview {
  el: HTMLElement;
  show(ch: number, skin: number): void;
  play(move: string): void;
  dispose(): void;
}
/** Erstellt eine drehbare Vorschau, die sich an die Größe ihres Elements anpasst. */
export function createPreview(ch: number, skin: number, o: { offset?: number } = {}): Preview {
  const el = document.createElement('div');
  el.className = 'preview3d';
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: settings.quality !== 'low' });
  } catch {
    // Ohne WebGL bleibt das gezeichnete Porträt (CSS-Hintergrund der Seite) stehen.
    return { el, show() {}, play() {}, dispose() {} };
  }
  el.append(renderer.domElement);
  const world = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  cam.position.set(0, 1.35, 5.4);
  cam.lookAt(0, 1.05, 0);
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(2, 4, 4);
  const rim = new THREE.DirectionalLight(0xffffff, 5);
  rim.position.set(-3, 2.4, -3);
  const rim2 = new THREE.PointLight(0xffffff, 14);
  rim2.position.set(2.2, 0.6, -1.6);
  world.add(key, rim, rim2, new THREE.AmbientLight(0x8877bb, 0.7));
  const turn = new THREE.Group();
  const main = new Body(1);
  const ghosts = [0.16, 0.09, 0.05].map((a) => new Body(a));
  turn.add(...ghosts.map((g) => g.group), main.group);
  world.add(turn);
  // Boden: konzentrische Ringe, die langsam nach außen laufen
  const rings = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 96), new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    world.add(m);
    return m;
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color() } },
    vertexShader: 'varying vec2 v; void main(){ v = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 v; uniform vec3 c; void main(){ float d = length(v); gl_FragColor = vec4(c, .34*pow(max(0.,1.-d),2.)); }',
  }));
  disc.rotation.x = -Math.PI / 2;
  world.add(disc);

  let pose: Pose = [...IDLE_POSE];
  const past: Pose[] = [];
  let act: { id: string; t: number } | null = null;
  let angle = -0.42;
  let drag: number | null = null;
  let raf = 0;
  let last = performance.now();
  const size = () => {
    const { clientWidth: w, clientHeight: hh } = el;
    if (!w || !hh) return;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio) * (settings.resolution / 100));
    renderer.setSize(w, hh);
    cam.aspect = w / hh;
    // Schmale Flächen: weiter weg, damit ausgestreckte Gliedmaßen hineinpassen.
    cam.position.z = 5.4 * Math.max(1, 0.82 / cam.aspect);
    cam.setViewOffset(w, hh, -(o.offset ?? 0) * w, 0, w, hh);
    cam.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(size);
  ro.observe(el);
  const off = onSetting((k) => (k === 'resolution' || k === 'quality') && size());
  el.onpointerdown = (e) => {
    drag = e.clientX;
    el.setPointerCapture(e.pointerId);
  };
  el.onpointermove = (e) => {
    if (drag === null) return;
    angle += (e.clientX - drag) * 0.01;
    drag = e.clientX;
  };
  el.onpointerup = el.onpointercancel = () => (drag = null);

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    if (settings.fps === 30 && now - last < 30) return;
    const dt = Math.min(50, now - last) / 16.667;
    last = now;
    let target = [...IDLE_POSE];
    const b = Math.sin(now / 420);
    target[1]! -= b * 0.7;
    target[2]! += b * 1.6;
    target[4]! += b * 4;
    target[6]! -= b * 4;
    let rate = 0.16;
    if (act) {
      act.t += dt;
      const m = MOVES.find((x) => x.id === act!.id);
      const c = clipOf(act.id);
      if (!m || !c || act.t > m.s + m.a + m.r) act = null;
      else if (act.t < m.s) [target, rate] = [[...c.w], 0.35];
      else if (act.t < m.s + m.a + 6) {
        [target, rate] = [[...(c.alt && Math.floor(act.t / 5) % 2 ? c.alt : c.s)], 0.7];
        if (c.spin) target[12] = Math.min(1, (act.t - m.s) / (m.a + 2)) * 360 * c.spin;
      }
    }
    if (pose[12]! > 200 && !act) pose[12]! -= 360 * Math.round(pose[12]! / 360);
    pose = mix(pose, target, 1 - Math.pow(1 - rate, dt));
    past.unshift(pose);
    past.length = Math.min(past.length, 26);
    main.pose(pose);
    ghosts.forEach((g, i) => {
      g.pose(past[Math.min(past.length - 1, (i + 1) * 7)]!);
      g.group.position.set(-(i + 1) * 0.17, 0, -(i + 1) * 0.12);
      g.group.visible = settings.quality !== 'low';
    });
    if (drag === null && !settings.reducedMotion) angle += (-0.42 + Math.sin(now / 4200) * 0.3 - angle) * 0.02 * dt;
    turn.rotation.y = angle;
    rings.forEach((r, i) => {
      const k = settings.reducedMotion ? (i + 1) / 4 : (now / 9000 + i / 4) % 1;
      r.scale.setScalar(0.3 + k * 1.7);
      (r.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - k);
    });
    renderer.render(world, cam);
  };
  const api: Preview = {
    el,
    show(c, s) {
      const k = skinOf(c, s);
      for (const b of [main, ...ghosts]) b.skin(k, CHARACTERS[c]?.id === 'grave');
      rim.color.setHex(k.glow);
      rim2.color.setHex(k.fx);
      rings.forEach((r) => (r.material as THREE.MeshBasicMaterial).color.setHex(k.glow));
      (disc.material as THREE.ShaderMaterial).uniforms.c!.value.setHex(k.glow);
    },
    play: (id) => void (act = { id, t: 0 }),
    dispose() {
      cancelAnimationFrame(raf);
      // Ohne Kontext zeigt der Browser eine graue Ersatzfläche, während der Bildschirm ausblendet.
      renderer.domElement.remove();
      ro.disconnect();
      off();
      world.traverse((x) => {
        if (!(x instanceof THREE.Mesh)) return;
        x.geometry.dispose();
        (x.material as THREE.Material).dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
  api.show(ch, skin);
  raf = requestAnimationFrame(frame);
  return api;
}
