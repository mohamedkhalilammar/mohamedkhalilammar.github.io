/** Renderer setup and the small procedural light studio that the metal reflects. */
import {
  ACESFilmicToneMapping,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  WebGLRenderer,
  type WebGLRenderTarget,
} from "three";

export function makeRenderer(canvas: HTMLCanvasElement): WebGLRenderer {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  return renderer;
}

/** dispose() alone keeps the context alive until garbage collection; browsers allow only a few. */
export function releaseRenderer(renderer: WebGLRenderer): void {
  renderer.dispose();
  if (!renderer.getContext().isContextLost()) renderer.forceContextLoss();
}

export interface Panel {
  /** Centre of the light, in units around the subject at the origin. */
  at: [number, number, number];
  size: [number, number];
  /** Linear colour, above 1 for light sources. */
  color: [number, number, number];
  /** Brightness at the lower edge relative to the upper one. */
  falloff?: number;
}

/** Bake a dark room with a few soft panels into a prefiltered environment map. */
export function bakeStudio(renderer: WebGLRenderer, room: [number, number, number], panels: Panel[]): WebGLRenderTarget {
  const studio = new Scene();
  const walls = new Mesh(
    new BoxGeometry(24, 24, 24),
    new MeshBasicMaterial({ color: new Color(...room), side: BackSide }),
  );
  studio.add(walls);
  const meshes: Mesh<BoxGeometry | PlaneGeometry, MeshBasicMaterial>[] = [walls];
  for (const p of panels) {
    const geometry = new PlaneGeometry(p.size[0], p.size[1], 1, 6);
    const pos = geometry.getAttribute("position");
    const tint = new Float32Array(pos.count * 3);
    const low = p.falloff ?? 1;
    for (let i = 0; i < pos.count; i++) {
      const v = pos.getY(i) / p.size[1] + 0.5;
      const k = low + (1 - low) * v * v;
      for (let c = 0; c < 3; c++) tint[i * 3 + c] = p.color[c] * k;
    }
    geometry.setAttribute("color", new BufferAttribute(tint, 3));
    const mesh = new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
    mesh.position.set(...p.at);
    mesh.lookAt(0, 0, 0);
    studio.add(mesh);
    meshes.push(mesh);
  }
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(studio, 0.015);
  pmrem.dispose();
  for (const m of meshes) {
    m.geometry.dispose();
    m.material.dispose();
  }
  return target;
}
