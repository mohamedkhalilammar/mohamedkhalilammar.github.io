/** The silver medal: geometry, materials, light, and the pendulum it hangs from. */
import {
  DirectionalLight,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  RepeatWrapping,
  Scene,
  TorusGeometry,
  Vector2,
  Vector3,
  type BufferGeometry,
  type Material,
  type Texture,
} from "three";
import type { StageScene } from "./lifecycle";
import { DISC, loadFaceFont, makeFace, makeWeave } from "./medal-maps";
import { RibbonLeg } from "./ribbon";
import { bakeStudio, makeRenderer, releaseRenderer } from "./studio";

export type MedalSide = "front" | "back";

export interface MedalPose {
  /** Centre and radius of the medal on the canvas, in CSS pixels. */
  x: number;
  y: number;
  radius: number;
  side: MedalSide;
}

export interface MedalScene extends StageScene {
  grab(x: number, y: number): void;
  drag(x: number, y: number): void;
  release(): void;
  /** Push it: x sideways, y up. 1 is a light tap. */
  nudge(x: number, y: number): void;
  turnOver(): void;
  /** Page scroll speed in pixels per second. */
  scrolled(speed: number): void;
  /** Pointer position over the page, -1 to 1 each way. */
  look(x: number, y: number): void;
}

/* The frame always contains this box, aligned to its top edge. Units are medal radii. */
const BOX_W = 3.52;
const BOX_H = 4.4;
const TOP = 3.05;
const CAMERA_Z = 13;

const RIBBON_W = 0.66;
const HOOK_X = 0.98;
const HOOK_Y = TOP + 0.75;
/** Medal centre to the point where the ribbon passes the ring. */
const DROP = 1.345;
const GRAVITY = 58;
const STEP = 1 / 120;
const REST_YAW = -0.2;

/** Half of the medal in section, from the centre out to the middle of the edge. */
const PROFILE: ReadonlyArray<readonly [radius: number, z: number]> = [
  ...[0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.65, DISC - 0.02].map((r) => [r, 0.05 + 0.026 * (1 - (r / DISC) ** 2)] as const), // slightly domed
  [DISC - 0.004, 0.048],
  [DISC + 0.004, 0.05], [DISC + 0.012, 0.074], [DISC + 0.022, 0.092], [DISC + 0.036, 0.101],
  [DISC + 0.05, 0.1], [DISC + 0.063, 0.09], [DISC + 0.073, 0.073], [DISC + 0.082, 0.066],
  [0.81, 0.068], [0.85, 0.074], [0.89, 0.073], [0.922, 0.067], [0.932, 0.068], [0.94, 0.084],
  [0.949, 0.1], [0.96, 0.108], [0.972, 0.107], [0.983, 0.099], [0.992, 0.084], [0.998, 0.064], [1, 0.045],
];

function faceGeometry(): BufferGeometry {
  const geometry = new LatheGeometry(PROFILE.map(([r, z]) => new Vector2(Math.max(r, 1e-4), z)).reverse(), 128);
  geometry.rotateX(Math.PI / 2);
  const pos = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) * 0.5 + 0.5, pos.getY(i) * 0.5 + 0.5);
  return geometry;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export async function createMedal(
  canvas: HTMLCanvasElement,
  motion: boolean,
  size: { width: number; height: number },
  onPose: (pose: MedalPose) => void,
): Promise<MedalScene> {
  const medalPixels = (Math.min(size.width / BOX_W, size.height / BOX_H) * 2) * Math.min(window.devicePixelRatio || 1, 1.75);
  const mapSize = medalPixels > 460 ? 1024 : 512;
  await loadFaceFont();
  const front = await makeFace("front", mapSize);
  const back = await makeFace("back", mapSize);
  const weave = makeWeave();
  weave.normal.wrapT = weave.color.wrapT = RepeatWrapping;

  const renderer = makeRenderer(canvas);
  renderer.toneMappingExposure = 1.02;
  // The camera side of the room carries the light: a flat medal shows whatever is behind the viewer.
  const studio = bakeStudio(renderer, [0.02, 0.019, 0.019], [
    { at: [-6.5, 7, 7], size: [7, 5], color: [10, 7.9, 5.7], falloff: 0.25 }, // amber key
    { at: [-3.4, 1.2, 11], size: [7.5, 9.5], color: [1.85, 1.68, 1.48], falloff: 0.1 }, // soft wall behind the viewer
    { at: [-1.6, 3.2, 10], size: [1.1, 6], color: [7.5, 6.1, 4.6], falloff: 0.2 }, // tall lamp that sweeps the face
    { at: [-10, -1, 2], size: [1.6, 9], color: [7, 5.7, 4.3] }, // warm strip
    { at: [9.5, 2.5, -1.5], size: [2.2, 10], color: [2.5, 3.1, 4.1] }, // cool rim
    { at: [3, 10, 1], size: [6, 1.6], color: [9, 7.6, 6] }, // stage batten overhead
    { at: [0, -9, 5], size: [12, 5], color: [0.5, 0.38, 0.29] }, // floor bounce
  ]);

  const scene = new Scene();
  scene.environment = studio.texture;
  const camera = new PerspectiveCamera(20, 1, 4, 24);
  const key = new DirectionalLight(0xffe2c2, 2.2);
  key.position.set(-4, 5.5, 6);
  const rim = new DirectionalLight(0x9db8ff, 0.7);
  rim.position.set(6, 1.5, -2);
  scene.add(key, rim);

  const silver = (maps?: typeof front) =>
    new MeshPhysicalMaterial({
      metalness: 1,
      color: maps ? 0xffffff : 0xe8e8e6,
      roughness: maps ? 1 : 0.27,
      map: maps?.color ?? null,
      normalMap: maps?.normal ?? null,
      roughnessMap: maps?.roughness ?? null,
      anisotropy: maps ? 0.45 : 0,
    });
  const frontMaterial = silver(front);
  const backMaterial = silver(back);
  const plain = silver();
  const cloth = new MeshPhysicalMaterial({
    color: 0xc80a14,
    map: weave.color,
    normalMap: weave.normal,
    normalScale: new Vector2(0.3, 0.3),
    roughness: 0.56,
    metalness: 0,
    specularIntensity: 0.4,
    sheen: 0.22,
    sheenColor: 0xd8281e,
    sheenRoughness: 0.5,
    envMapIntensity: 0.6,
  });

  const face = faceGeometry();
  const reverse = face.clone().rotateY(Math.PI);
  const edge = new LatheGeometry([new Vector2(1, -0.0452), new Vector2(1.002, -0.02), new Vector2(1.002, 0.02), new Vector2(1, 0.0452)], 128);
  edge.rotateX(Math.PI / 2);
  const loop = new TorusGeometry(0.135, 0.044, 14, 40);
  const ringGeometry = new TorusGeometry(0.125, 0.017, 10, 40);
  ringGeometry.rotateY(Math.PI / 2);

  const medal = new Group();
  const loopMesh = new Mesh(loop, plain);
  loopMesh.position.y = 1.085;
  loopMesh.scale.set(1.12, 1, 1);
  const ringMesh = new Mesh(ringGeometry, plain);
  ringMesh.position.y = 1.29;
  medal.add(new Mesh(face, frontMaterial), new Mesh(reverse, backMaterial), new Mesh(edge, plain), loopMesh, ringMesh);
  medal.matrixAutoUpdate = false;
  scene.add(medal);

  const legs = [new RibbonLeg(RIBBON_W, 0.5, 1), new RibbonLeg(RIBBON_W, -0.5, 1)];
  const hooks = [new Vector3(-HOOK_X, HOOK_Y, -0.25), new Vector3(HOOK_X, HOOK_Y, -0.25)];
  for (const leg of legs) {
    const strip = new Mesh(leg.geometry, cloth);
    strip.frustumCulled = false;
    scene.add(strip);
  }

  /* The pendulum: a ring point that slides along the ribbon loop, and the medal's own mass below it. */
  const ring = new Vector3(0, DROP, 0);
  const mass = new Vector3(0, 0, 0);
  const ringWas = ring.clone();
  const massWas = mass.clone();
  const loopLength = ring.distanceTo(hooks[0]) + ring.distanceTo(hooks[1]);
  let yaw = REST_YAW;
  let spin = 0;
  let aim: number | null = null;

  let moving = motion;
  let time = 0;
  let debt = 0;
  let width = 1;
  let height = 1;
  let unit = 100;
  let held = false;
  /** With motion off the medal hangs still until someone touches it. */
  let resting = !motion;
  let last = { x: 0, y: 0 };
  const target = new Vector3();
  const grip = new Vector3();
  const lookAt = { x: 0, y: 0 };
  const lookNow = { x: 0, y: 0 };
  let gust = 0;

  const v = new Vector3();
  const toA = new Vector3();
  const toB = new Vector3();
  const up = new Vector3();
  const right = new Vector3();
  const facing = new Vector3();
  const basis = new Matrix4();
  const screen = new Vector3();

  const constrain = () => {
    for (let i = 0; i < 8; i++) {
      toA.subVectors(ring, hooks[0]);
      toB.subVectors(ring, hooks[1]);
      const over = toA.length() + toB.length() - loopLength;
      if (over > 0) {
        v.copy(toA.normalize()).add(toB.normalize());
        ring.addScaledVector(v, -over / Math.max(0.2, v.lengthSq()));
      }
      v.subVectors(mass, ring);
      const d = v.length() || 1e-6;
      const k = (d - DROP) / d;
      // The ring weighs almost nothing next to the medal.
      ring.addScaledVector(v, k * 0.9);
      mass.addScaledVector(v, -k * 0.1);
    }
  };

  const face0 = () => Math.round((yaw - REST_YAW) / Math.PI) * Math.PI;

  const step = () => {
    time += STEP;
    const air = Math.exp(-(moving ? 0.55 : 3.5) * STEP);
    for (const [now, was, drag] of [[ring, ringWas, air * 0.985], [mass, massWas, air]] as const) {
      v.subVectors(now, was).multiplyScalar(drag);
      const speed = v.length() / STEP;
      if (speed > 16) v.multiplyScalar(16 / speed);
      was.copy(now);
      now.add(v);
      now.y -= GRAVITY * STEP * STEP;
    }
    mass.z += gust * STEP * STEP;
    gust *= Math.exp(-9 * STEP);
    if (held) {
      v.copy(grip).add(target);
      mass.lerp(v, 1 - Math.exp(-26 * STEP));
    }
    // Soft walls keep a hard flick inside the frame.
    const wall = Math.max(0.12, width / unit / 2 - 1.06);
    if (Math.abs(mass.x) > wall) mass.x += (Math.sign(mass.x) * wall - mass.x) * 0.12;
    mass.z = clamp(mass.z, -1.6, 1.6);
    constrain();

    if (!held) {
      if (aim !== null) {
        spin += (aim - yaw) * 34 * STEP;
        spin *= Math.exp(-7.5 * STEP);
        if (Math.abs(aim - yaw) < 0.03 && Math.abs(spin) < 0.1) aim = null;
      } else {
        const breeze = moving ? Math.sin(time * 0.62) * 0.17 : 0;
        const home = REST_YAW + breeze;
        // A free swivel that prefers to hang flat, either face out.
        spin -= Math.sin(2 * (yaw - home)) * 5.2 * STEP;
        spin *= Math.exp(-(moving ? 0.95 : 4) * STEP);
      }
    } else {
      spin *= Math.exp(-5 * STEP);
    }
    yaw += spin * STEP;

    const twist = 0.55 * Math.sin(2 * yaw);
    const a = ring.distanceTo(hooks[0]);
    const b = ring.distanceTo(hooks[1]);
    const share = Math.max(loopLength / (a + b), 1) * 1.004;
    legs[0].step(hooks[0], ring, twist, a * share, GRAVITY * 0.35, STEP);
    legs[1].step(hooks[1], ring, twist, b * share, GRAVITY * 0.35, STEP);
  };

  const settle = () => {
    ring.set(0, DROP, 0);
    mass.set(0, 0, 0);
    constrain();
    ringWas.copy(ring);
    massWas.copy(mass);
    const twist = 0.55 * Math.sin(2 * yaw);
    legs[0].reset(hooks[0], ring, twist);
    legs[1].reset(hooks[1], ring, twist);
    for (let i = 0; i < 50; i++) step();
  };

  const draw = () => {
    up.subVectors(ring, mass).normalize();
    facing.set(0, 0, 1).addScaledVector(up, -up.z).normalize();
    right.crossVectors(up, facing);
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    v.copy(facing).multiplyScalar(c).addScaledVector(right, s);
    right.multiplyScalar(c).addScaledVector(facing, -s);
    basis.makeBasis(right, up, v).setPosition(mass);
    medal.matrix.copy(basis);
    medal.matrixWorldNeedsUpdate = true;
    for (const leg of legs) leg.skin();
    scene.environmentRotation.set(lookNow.y * 0.12, lookNow.x * 0.3, 0);
    renderer.render(scene, camera);

    screen.copy(mass).project(camera);
    onPose({
      x: (screen.x * 0.5 + 0.5) * width,
      y: (0.5 - screen.y * 0.5) * height,
      radius: (unit * CAMERA_Z) / (CAMERA_Z - mass.z),
      side: Math.cos(yaw) >= 0 ? "front" : "back",
    });
  };

  const toWorld = (x: number, y: number, out: Vector3) =>
    out.set((x - width / 2) / unit, camera.position.y - (y - height / 2) / unit, 0);

  settle();
  camera.position.set(0, 0, CAMERA_Z);
  await renderer.compileAsync(scene, camera);

  return {
    resize(w, h, dpr) {
      width = w;
      height = h;
      unit = Math.min(w / BOX_W, h / BOX_H);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      const tall = h / unit;
      camera.aspect = w / h;
      camera.fov = (Math.atan(tall / 2 / CAMERA_Z) * 360) / Math.PI;
      camera.position.y = TOP - tall / 2;
      camera.updateProjectionMatrix();
    },
    frame(dt) {
      debt = resting ? 0 : Math.min(debt + dt, 0.06);
      while (debt >= STEP) {
        step();
        debt -= STEP;
      }
      const ease = 1 - Math.exp(-4 * dt);
      lookNow.x += ((moving ? lookAt.x : 0) - lookNow.x) * ease;
      lookNow.y += ((moving ? lookAt.y : 0) - lookNow.y) * ease;
      draw();
      if (resting) return false;
      if (moving || held || aim !== null) return true;
      const travel = ring.distanceTo(ringWas) + mass.distanceTo(massWas);
      resting = travel / STEP < 0.02 && Math.abs(spin) < 0.01;
      return !resting;
    },
    setMotion(on) {
      moving = on;
      resting = false;
    },
    grab(x, y) {
      held = true;
      resting = false;
      aim = null;
      last = { x, y };
      toWorld(x, y, target);
      grip.copy(mass).sub(target);
      grip.z = 0.18; // lifted slightly toward the hand
    },
    drag(x, y) {
      if (!held) return;
      toWorld(x, y, target);
      // Pulling sideways also turns it, so a long drag shows the back.
      const turn = ((x - last.x) / unit) * 0.95;
      yaw += turn * 0.55;
      spin = clamp(spin + turn * 7, -13, 13);
      last = { x, y };
    },
    release() {
      held = false;
    },
    nudge(x, y) {
      resting = false;
      aim = null;
      massWas.x -= x * 2.6 * STEP;
      massWas.y -= y * 3.4 * STEP;
      massWas.z += Math.abs(y) * 1.4 * STEP;
      spin += x * 1.5;
    },
    turnOver() {
      resting = false;
      aim = (aim ?? face0() + REST_YAW) + Math.PI;
    },
    scrolled(speed) {
      if (!moving) return;
      gust = clamp(gust + speed * 0.011, -34, 34);
      spin += clamp(speed * 0.00006, -0.12, 0.12);
    },
    look(x, y) {
      lookAt.x = x;
      lookAt.y = y;
    },
    dispose() {
      studio.dispose();
      const geometries: BufferGeometry[] = [face, reverse, edge, loop, ringGeometry, ...legs.map((l) => l.geometry)];
      const materials: Material[] = [frontMaterial, backMaterial, plain, cloth];
      const textures: Texture[] = [...Object.values(front), ...Object.values(back), weave.normal, weave.color];
      for (const item of [...geometries, ...materials, ...textures]) item.dispose();
      releaseRenderer(renderer);
    },
  };
}
