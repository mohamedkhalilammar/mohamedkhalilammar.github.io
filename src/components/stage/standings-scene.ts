/** The final board as volumes on a stage: one block per team, in rank order, height by score. */
import {
  BoxGeometry,
  BufferAttribute,
  CircleGeometry,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Box3,
  Ray,
  Scene,
  SpotLight,
  Vector3,
  type BufferGeometry,
} from "three";
import type { FinalsTeam } from "@/data/finals";
import type { StageScene } from "./lifecycle";
import { bakeStudio, makeRenderer, releaseRenderer } from "./studio";

export interface StandingsLayout {
  /** Two points per team on the canvas, in CSS pixels: above the block, then at its foot. */
  points: Float32Array;
  /** 0 to 1: labels come up once the camera is nearly in place. */
  labels: number;
}

export interface StandingsScene extends StageScene {
  /** Team under a canvas point, or -1. */
  pick(x: number, y: number): number;
  setActive(index: number): void;
  /** 0 when the stage enters the viewport, 1 once it is in place. */
  setProgress(value: number): void;
  look(x: number, y: number): void;
}

const BLOCK = 0.8;
const FLAT = 0.05;
const RISER = 0.16;

/**
 * Wide frames get one row. Narrow ones get four rows of five on rising steps, read like
 * text: ranks 1 to 5 at the back, 16 to 20 in front, so no block hides another.
 */
interface Plan {
  perRow: number;
  /** Distance between block centres along a row. */
  spacing: number;
  /** Height of the leader's block. */
  tallest: number;
  /** Depth of each row and the height of the step it stands on, back to front. */
  rows: ReadonlyArray<{ z: number; step: number }>;
  riserDepth: number;
  yaw: number;
  pitch: number;
  fov: number;
}
const WIDE: Plan = { perRow: 20, spacing: 1.04, tallest: 5.2, rows: [{ z: 0, step: 0 }], riserDepth: 2.1, yaw: -0.3, pitch: 0.2, fov: 24 };
const NARROW: Plan = {
  perRow: 5,
  spacing: 1.98,
  tallest: 2.7,
  rows: [{ z: -7.6, step: 0.6 }, { z: -1.6, step: 0.4 }, { z: 3.6, step: 0.2 }, { z: 6.9, step: 0 }],
  riserDepth: 1.5,
  yaw: -0.07,
  pitch: 0.5,
  fov: 10,
};

/** A box with rounded edges, so each block catches a thin line of light. */
function roundedBox(w: number, h: number, d: number, radius: number): BufferGeometry {
  const r = Math.min(radius, h / 2.01, w / 2.01, d / 2.01);
  const geometry = new BoxGeometry(1, 1, 1, 5, 5, 5).toNonIndexed();
  const pos = geometry.getAttribute("position") as BufferAttribute;
  const nor = geometry.getAttribute("normal") as BufferAttribute;
  const p = new Vector3();
  const n = new Vector3();
  const face = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    face.fromBufferAttribute(nor, i);
    const corner = new Vector3(Math.sign(p.x) * (w / 2 - r), Math.sign(p.y) * (h / 2 - r), Math.sign(p.z) * (d / 2 - r));
    // Outer grid lines go to the corner arc, the innermost pair marks where it starts.
    n.set(edge(p.x), edge(p.y), edge(p.z));
    if (n.lengthSq() === 0) n.copy(face);
    n.normalize();
    corner.addScaledVector(n, r);
    pos.setXYZ(i, corner.x, corner.y, corner.z);
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  return geometry;

  function edge(v: number): number {
    const a = Math.abs(v);
    return a < 0.15 ? 0 : Math.sign(v) * (a > 0.45 ? 1 : 0.42);
  }
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeInOut = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

interface View {
  target: Vector3;
  distance: number;
}

export async function createStandings(
  canvas: HTMLCanvasElement,
  motion: boolean,
  teams: readonly FinalsTeam[],
  ours: number,
  onLayout: (layout: StandingsLayout) => void,
): Promise<StandingsScene> {
  const renderer = makeRenderer(canvas);
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const studio = bakeStudio(renderer, [0.05, 0.041, 0.034], [
    { at: [-4, 9, 4], size: [9, 4], color: [1.9, 1.35, 0.85] },
    { at: [-9, 2, -3], size: [3, 8], color: [1.5, 1.0, 0.6] },
    { at: [9, 3, -5], size: [3, 8], color: [0.5, 0.55, 0.66] },
  ]);

  const scene = new Scene();
  scene.environment = studio.texture;
  scene.environmentIntensity = 1.25;
  const camera = new PerspectiveCamera(24, 1, 2, 220);

  const best = Math.max(...teams.map((t) => t.score));

  const wash = new DirectionalLight(0xffdcb8, 1.1);
  wash.position.set(-8, 9, 10);
  scene.add(wash);

  // The follow spot, on MOJO-JOJO.
  const spot = new SpotLight(0xffc07c, 800, 0, 0.17, 0.75, 2);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.camera.near = 6;
  spot.shadow.camera.far = 30;
  spot.shadow.bias = -0.0006;
  spot.shadow.normalBias = 0.02;
  spot.shadow.radius = 5;
  scene.add(spot, spot.target);


  // Stage floor, fading out before its edge so the page shows no frame.
  const floorGeometry = new PlaneGeometry(64, 40, 32, 20);
  floorGeometry.rotateX(-Math.PI / 2);
  const floorPos = floorGeometry.getAttribute("position");
  const fade = new Float32Array(floorPos.count * 4);
  for (let i = 0; i < floorPos.count; i++) {
    const d = Math.hypot(floorPos.getX(i) / 15, floorPos.getZ(i) / 7);
    const a = 1 - clamp01((d - 0.25) / 0.75);
    fade.set([1, 1, 1, a * a * (3 - 2 * a)], i * 4);
  }
  floorGeometry.setAttribute("color", new BufferAttribute(fade, 4));
  const floorMaterial = new MeshStandardMaterial({ color: 0x2a211a, roughness: 0.62, vertexColors: true, transparent: true, depthWrite: false });
  const floor = new Mesh(floorGeometry, floorMaterial);
  floor.receiveShadow = true;
  floor.position.y = -RISER;
  scene.add(floor);

  const riserMaterial = new MeshStandardMaterial({ color: 0x3a2d23, roughness: 0.5 });
  const lampGeometry = new CircleGeometry(0.075, 20);
  const lampMaterial = new MeshBasicMaterial({ color: 0xff6a3c, toneMapped: false });
  const dimTone = new Color(0x7a7066);
  const oursTone = new Color(0xf3e2cb);
  const activeTone = new Color(0xd8c8b4);
  const materials = teams.map((_, i) => new MeshStandardMaterial({ color: i === ours ? oursTone : dimTone, roughness: i === ours ? 0.42 : 0.55 }));

  interface Block {
    x: number;
    z: number;
    /** Height of the step it stands on, then of the block. */
    y: number;
    h: number;
    box: Box3;
  }
  let plan: Plan | null = null;
  let blocks: Block[] = [];
  let built: BufferGeometry[] = [];
  const set = new Group();
  scene.add(set);
  const glow = new Float32Array(teams.length);

  const build = (next: Plan) => {
    plan = next;
    set.clear();
    for (const g of built) g.dispose();
    built = [];
    const add = (geometry: BufferGeometry, material: MeshStandardMaterial) => {
      built.push(geometry);
      const mesh = new Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      set.add(mesh);
      return mesh;
    };
    for (const { z, step } of next.rows) {
      const deep = RISER + step;
      add(roundedBox(next.perRow * next.spacing + 0.7, deep, next.riserDepth, 0.03), riserMaterial).position.set(0, step - deep / 2, z);
    }
    blocks = teams.map((team, i) => {
      const row = next.rows[Math.floor(i / next.perRow)];
      const x = ((i % next.perRow) - (next.perRow - 1) / 2) * next.spacing;
      const h = Math.max(FLAT, (team.score / best) * next.tallest);
      add(roundedBox(BLOCK, h, BLOCK, 0.035), materials[i]).position.set(x, row.step + h / 2, row.z);
      for (let k = 0; k < team.firstBloods; k++) {
        const lamp = new Mesh(lampGeometry, lampMaterial);
        lamp.position.set(x, row.step + h - 0.24 - k * 0.25, row.z + BLOCK / 2 + 0.004);
        set.add(lamp);
      }
      const box = new Box3(
        new Vector3(x - next.spacing / 2, row.step - RISER, row.z - BLOCK / 2),
        new Vector3(x + next.spacing / 2, row.step + Math.max(h, 0.6), row.z + next.riserDepth / 2),
      );
      return { x, z: row.z, y: row.step, h, box };
    });
    floor.scale.set(next === WIDE ? 1 : 0.7, 1, next === WIDE ? 1 : 1.9);
    const star = blocks[ours];
    spot.target.position.set(star.x, star.y + star.h * 0.55, star.z);
    spot.position.set(star.x - 4.5, 13, star.z + 9.5);
    renderer.shadowMap.needsUpdate = true;
  };
  build(WIDE);

  let width = 1;
  let height = 1;
  let moving = motion;
  let active = -1;
  let progress = 0;
  let shown = motion ? 0 : 1;
  let placed = false;
  const lookAt = { x: 0, y: 0 };
  const lookNow = { x: 0, y: 0 };
  let yaw = 0;
  let pitch = 0;
  let view: View = { target: new Vector3(), distance: 30 };
  const points = new Float32Array(teams.length * 4);
  const p = new Vector3();
  const ray = new Ray();
  const hit = new Vector3();

  /**
   * Place the camera, but keep it level and shift the lens instead of tilting it, so every
   * vertical edge stays vertical and heights can be compared.
   */
  const aimCamera = (y: number, x: number, distance: number, target: Vector3) => {
    camera.position.set(Math.sin(y) * Math.cos(x), Math.sin(x), Math.cos(y) * Math.cos(x)).multiplyScalar(distance).add(target);
    camera.rotation.set(0, y, 0);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    const m = camera.projectionMatrix;
    m.elements[9] = -m.elements[5] * Math.tan(x);
    camera.projectionMatrixInverse.copy(m).invert();
  };

  /** Find the distance and target that fit every block, with room for the labels. */
  const fit = () => {
    const next = width / height < 1.15 ? NARROW : WIDE;
    if (next !== plan) build(next);
    yaw = next.yaw;
    pitch = next.pitch;
    camera.fov = next.fov;
    camera.aspect = width / height;
    const padTop = clamp01((next === WIDE ? 74 : 50) / height);
    const padBottom = clamp01(34 / height);
    const padSide = clamp01((next === WIDE ? 30 : 10) / width);
    const target = new Vector3(0, 1.4, 0);
    let distance = next === WIDE ? 34 : 70;
    const rightAxis = new Vector3();
    for (let pass = 0; pass < 30; pass++) {
      aimCamera(yaw, pitch, distance, target);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const b of blocks) {
        for (const [dx, dz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
          for (const y of [b.y - RISER, b.y + b.h]) {
            p.set(b.x + (dx * BLOCK) / 2, y, b.z + (dz * BLOCK) / 2).project(camera);
            x0 = Math.min(x0, p.x);
            x1 = Math.max(x1, p.x);
            y0 = Math.min(y0, p.y);
            y1 = Math.max(y1, p.y);
          }
        }
      }
      const roomX = 2 - 4 * padSide;
      const roomY = 2 - 2 * (padTop + padBottom);
      const scale = Math.max((x1 - x0) / roomX, (y1 - y0) / roomY);
      const halfH = Math.tan((camera.fov * Math.PI) / 360) * distance;
      rightAxis.setFromMatrixColumn(camera.matrixWorld, 0);
      target.addScaledVector(rightAxis, ((x0 + x1) / 2) * halfH * camera.aspect * 0.8);
      target.y += ((y0 + y1) / 2 - (padBottom - padTop)) * halfH * 0.8;
      distance *= 1 + (scale - 1) * 0.8;
    }
    view = { target, distance };
  };

  const pose = () => {
    const k = easeInOut(shown);
    // The stepped layout is deep, so the same swing would throw it out of frame.
    const swing = plan === WIDE ? 1 : 0.3;
    aimCamera(
      lerp(yaw - 0.34 * swing, yaw, k) + lookNow.x * 0.05 * swing,
      lerp(pitch + 0.2 * swing, pitch, k) - lookNow.y * 0.025,
      view.distance * lerp(1.22, 1, k),
      view.target,
    );
  };

  const layout = () => {
    blocks.forEach((b, i) => {
      p.set(b.x, b.y + b.h, plan === WIDE ? b.z : b.z - BLOCK / 2).project(camera);
      points[i * 4] = (p.x * 0.5 + 0.5) * width;
      points[i * 4 + 1] = (0.5 - p.y * 0.5) * height;
      // Centred under the block's front face, clear of the riser's front edge.
      p.set(b.x, b.y, b.z + BLOCK / 2).project(camera);
      points[i * 4 + 2] = (p.x * 0.5 + 0.5) * width;
      if (plan === WIDE) p.set(b.x, -RISER, WIDE.riserDepth / 2).project(camera);
      points[i * 4 + 3] = (0.5 - p.y * 0.5) * height;
    });
    onLayout({ points, labels: easeInOut(clamp01((shown - 0.45) / 0.4)) });
  };

  await renderer.compileAsync(scene, camera);

  return {
    resize(w, h, dpr) {
      width = w;
      height = h;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      fit();
      placed = false;
    },
    frame(dt) {
      let busy = false;
      const ease = (rate: number) => 1 - Math.exp(-rate * dt);
      const goal = moving ? progress : 1;
      if (moving) {
        for (const axis of ["x", "y"] as const) {
          lookNow[axis] += (lookAt[axis] - lookNow[axis]) * ease(3.5);
          if (Math.abs(lookAt[axis] - lookNow[axis]) > 0.002) busy = true;
        }
        shown += (goal - shown) * ease(3.2);
        if (Math.abs(goal - shown) > 0.0006) busy = true;
        else shown = goal;
      } else {
        lookNow.x = lookNow.y = 0;
        shown = 1;
      }
      for (let i = 0; i < glow.length; i++) {
        const want = i === active ? 1 : 0;
        if (glow[i] === want) continue;
        glow[i] += (want - glow[i]) * (moving ? ease(14) : 1);
        if (Math.abs(want - glow[i]) < 0.01) glow[i] = want;
        else busy = true;
        if (i !== ours) materials[i].color.lerpColors(dimTone, activeTone, glow[i]);
      }
      pose();
      if (busy || !placed || dt === 0) layout();
      placed = true;
      renderer.render(scene, camera);
      return busy;
    },
    setMotion(on) {
      moving = on;
      placed = false;
    },
    pick(x, y) {
      ray.origin.setFromMatrixPosition(camera.matrixWorld);
      ray.direction.set((x / width) * 2 - 1, 1 - (y / height) * 2, 0.5).unproject(camera).sub(ray.origin).normalize();
      let found = -1;
      let near = Infinity;
      for (let i = 0; i < blocks.length; i++) {
        if (!ray.intersectBox(blocks[i].box, hit)) continue;
        const d = hit.distanceToSquared(ray.origin);
        if (d < near) {
          near = d;
          found = i;
        }
      }
      return found;
    },
    setActive(index) {
      active = index;
    },
    setProgress(value) {
      progress = clamp01(value);
    },
    look(x, y) {
      lookAt.x = x;
      lookAt.y = y;
    },
    dispose() {
      studio.dispose();
      for (const g of [...built, floorGeometry, lampGeometry]) g.dispose();
      for (const m of [floorMaterial, riserMaterial, lampMaterial, ...materials]) m.dispose();
      spot.dispose();
      releaseRenderer(renderer);
    },
  };
}
