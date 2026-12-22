/**
 * Surface maps for the medal, drawn on a canvas and turned into height, then into
 * normal, colour and roughness textures. The maps cover the square [-1, 1] of the medal face.
 */
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, SRGBColorSpace, UnsignedByteType } from "three";
import { drawMark } from "./mark";

export interface FaceMaps {
  normal: DataTexture;
  color: DataTexture;
  roughness: DataTexture;
}

type Field = Float32Array<ArrayBuffer>;
type Draw = (ctx: CanvasRenderingContext2D) => void;

/** Radius of the flat disc inside the rim. */
export const DISC = 0.7;

/** Small deterministic generator, so every visit gets the same scratches. */
function random(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Let the browser paint and take input between the heavier steps. */
const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function raster(size: number, draw: Draw): Field {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("2D canvas unavailable");
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, size, size);
  // Medal units: x right, y down, centre at the origin, rim at 1.
  ctx.setTransform(size / 2, 0, 0, size / 2, size / 2, size / 2);
  ctx.fillStyle = ctx.strokeStyle = "#fff";
  draw(ctx);
  const data = ctx.getImageData(0, 0, size, size).data;
  const out = new Float32Array(size * size);
  for (let i = 0; i < out.length; i++) out[i] = data[i * 4] / 255;
  canvas.width = canvas.height = 0; // Safari keeps the backing store otherwise
  return out;
}

/** Two box passes each way, close enough to a Gaussian for a bevel. `radius` in medal units. */
function blur(src: Field, size: number, radius: number): Field {
  const r = Math.max(1, Math.round((radius * size) / 2));
  const span = 2 * r + 1;
  let from: Field = src;
  for (let pass = 0; pass < 4; pass++) {
    const to = new Float32Array(src.length);
    // Each pass writes transposed, so rows then columns, twice.
    for (let y = 0; y < size; y++) {
      const row = y * size;
      let sum = from[row] * r;
      for (let k = 0; k <= r; k++) sum += from[row + k];
      for (let x = 0; x < size; x++) {
        to[x * size + y] = sum / span;
        sum += from[row + Math.min(size - 1, x + r + 1)] - from[row + Math.max(0, x - r)];
      }
    }
    from = to;
  }
  return from;
}

function text(ctx: CanvasRenderingContext2D, value: string, y: number, height: number, weight: number, width: number): void {
  ctx.save();
  // Canvas text is laid out in pixels, so set it large and scale into medal units.
  const px = 100;
  ctx.font = `${weight} ${px}px ${FACE_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const natural = ctx.measureText(value).width;
  const s = height / (px * 0.7);
  // Track the letters out to the asked width, never squeeze them.
  const gaps = Math.max(1, value.length - 1);
  const track = Math.max(0, (width / s - natural) / gaps);
  ctx.translate(0, y);
  ctx.scale(s, s);
  ctx.textAlign = "left";
  let x = -(natural + track * gaps) / 2;
  for (let i = 0; i < value.length; i++) {
    ctx.fillText(value[i], x, 0);
    x += ctx.measureText(value.slice(i, i + 2)).width - (i + 1 < value.length ? ctx.measureText(value[i + 1]).width : 0) + track;
  }
  ctx.restore();
}

let FACE_FONT = "sans-serif";

/** The site fonts arrive through CSS variables; read them, then make sure the file is loaded. */
export async function loadFaceFont(): Promise<void> {
  const root = getComputedStyle(document.documentElement);
  const body = root.getPropertyValue("--font-body").trim();
  FACE_FONT = `${body ? `${body}, ` : ""}Geist, system-ui, sans-serif`;
  try {
    await Promise.race([
      document.fonts.load(`700 64px ${FACE_FONT}`, "2ND PLACE"),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);
  } catch {
    /* the system font is an acceptable engraving */
  }
}

/** One laurel leaf at the origin pointing along +x. */
function leaf(ctx: CanvasRenderingContext2D, length: number, width: number): void {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length * 0.45, -width, length, 0);
  ctx.quadraticCurveTo(length * 0.45, width, 0, 0);
  ctx.fill();
}

/** Two laurel branches along the lower rim, as on the medal. */
function laurel(ctx: CanvasRenderingContext2D): void {
  const mid = 0.858;
  for (const side of [1, -1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.lineWidth = 0.009;
    ctx.beginPath();
    ctx.arc(0, 0, mid, Math.PI * 0.46, -Math.PI * 0.03, true);
    ctx.stroke();
    const count = 11;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const angle = Math.PI * (0.455 - 0.475 * t);
      const scale = 1 - 0.3 * t;
      ctx.save();
      ctx.rotate(angle);
      ctx.translate(mid, 0);
      ctx.rotate(-Math.PI / 2); // along the branch, away from the bottom
      for (const lean of [0.52, -0.52]) {
        ctx.save();
        ctx.rotate(lean);
        leaf(ctx, 0.142 * scale, 0.043 * scale);
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

const front: Draw = (ctx) => {
  drawMark(ctx, 0, -0.1, 0.86);
  text(ctx, "2ND PLACE", 0.44, 0.125, 700, 0.86);
};

const back: Draw = (ctx) => {
  text(ctx, "SECURINETS", -0.36, 0.088, 700, 0.76);
  text(ctx, "INTERNATIONAL", -0.215, 0.076, 700, 0.88);
  text(ctx, "CTF FINALS", -0.07, 0.088, 700, 0.76);
  ctx.fillRect(-0.17, 0.0, 0.34, 0.008);
  text(ctx, "20 DECEMBER 2026", 0.125, 0.06, 600, 0.78);
  text(ctx, "TUNIS", 0.235, 0.06, 600, 0.27);
  text(ctx, "MOJO-JOJO", 0.44, 0.1, 700, 0.7);
};

/** Fine directional brushing across the disc plus the scratches of a medal that has been handled. */
function brushing(size: number, seed: number): { lines: Field; scratch: Field } {
  const next = random(seed);
  const lines = new Float32Array(size * size);
  // Long streaks: each row is a slow random walk, so highlights break into threads.
  for (let y = 0; y < size; y++) {
    const base = next() - 0.5;
    let drift = 0;
    for (let x = 0; x < size; x++) {
      drift += (next() - 0.5) * 0.09;
      drift *= 0.988;
      lines[y * size + x] = base * 0.75 + drift;
    }
  }
  const scratch = raster(size, (ctx) => {
      ctx.lineCap = "round";
      for (let i = 0; i < 90; i++) {
        const a = next() * Math.PI * 2;
        const r = Math.sqrt(next()) * 0.97;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        const dir = next() * Math.PI;
        const len = 0.03 + next() * next() * 0.34;
        ctx.globalAlpha = 0.12 + next() * 0.5;
        ctx.lineWidth = 0.0018 + next() * 0.002;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(
          x + Math.cos(dir) * len * 0.5 + (next() - 0.5) * 0.02,
          y + Math.sin(dir) * len * 0.5 + (next() - 0.5) * 0.02,
          x + Math.cos(dir) * len,
          y + Math.sin(dir) * len,
        );
        ctx.stroke();
      }
      // A few small knocks.
      for (let i = 0; i < 16; i++) {
        const a = next() * Math.PI * 2;
        const r = 0.35 + next() * 0.6;
        ctx.globalAlpha = 0.25 + next() * 0.4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 0.003 + next() * 0.005, 0, Math.PI * 2);
        ctx.fill();
      }
  });
  return { lines, scratch };
}

/** Broad smudges: a few octaves of blurred noise around zero. */
function smudges(size: number, seed: number): Field {
  const next = random(seed);
  const cells = 9;
  const out = new Float32Array(size * size);
  for (const [scale, amp] of [[1, 0.6], [2.7, 0.4]] as const) {
    const n = Math.ceil(cells * scale) + 2;
    const grid = Float32Array.from({ length: n * n }, () => next() * 2 - 1);
    for (let y = 0; y < size; y++) {
      const gy = (y / size) * cells * scale;
      const iy = Math.floor(gy);
      const fy = (gy - iy) ** 2 * (3 - 2 * (gy - iy));
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * cells * scale;
        const ix = Math.floor(gx);
        const fx = (gx - ix) ** 2 * (3 - 2 * (gx - ix));
        const a = grid[iy * n + ix] + (grid[iy * n + ix + 1] - grid[iy * n + ix]) * fx;
        const b = grid[(iy + 1) * n + ix] + (grid[(iy + 1) * n + ix + 1] - grid[(iy + 1) * n + ix]) * fx;
        out[y * size + x] += (a + (b - a) * fy) * amp;
      }
    }
  }
  return out;
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function texture(data: Uint8Array<ArrayBuffer>, width: number, height: number, srgb = false): DataTexture {
  const t = new DataTexture(data, width, height, RGBAFormat, UnsignedByteType);
  t.generateMipmaps = true;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

export async function makeFace(side: "front" | "back", size: number): Promise<FaceMaps> {
  const raised = side === "front";
  const art = raster(size, raised ? front : back);
  const rim = raised ? raster(size, laurel) : new Float32Array(size * size);
  await breathe();
  // A tight and a wide blur together give a struck edge with a soft shoulder.
  const tight = blur(art, size, 0.004);
  const wide = blur(art, size, raised ? 0.016 : 0.008);
  await breathe();
  const hollow = blur(art, size, raised ? 0.05 : 0.022);
  const rimTight = raised ? blur(rim, size, 0.006) : rim;
  const rimWide = raised ? blur(rim, size, 0.014) : rim;
  const rimHollow = raised ? blur(rim, size, 0.035) : rim;
  await breathe();
  const { lines, scratch } = brushing(size, raised ? 11 : 23);
  const stain = smudges(size, raised ? 5 : 8);
  await breathe();

  const height = new Float32Array(size * size);
  const color = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(size * size * 4);
  const sign = raised ? 1 : -1;

  for (let y = 0; y < size; y++) {
    const flip = (size - 1 - y) * size; // textures start at the bottom row
    const v = (y / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const u = (x / size) * 2 - 1;
      const r = Math.sqrt(u * u + v * v);
      const inDisc = 1 - smooth(DISC - 0.03, DISC - 0.005, r);
      const onRim = smooth(0.775, 0.79, r) * (1 - smooth(0.925, 0.94, r));
      const relief = tight[i] * 0.45 + wide[i] * 0.55;
      const leaves = rimTight[i] * 0.6 + rimWide[i] * 0.4;
      const brush = lines[i] * (0.35 + 0.65 * inDisc);

      height[i] =
        relief * sign * (raised ? 0.026 : 0.015) +
        leaves * 0.02 +
        brush * 0.0003 -
        scratch[i] * 0.0011 +
        stain[i] * 0.0008;

      // Tarnish gathers in the low places next to the relief; handling polishes the high ones.
      const low = raised ? clamp01(hollow[i] * 1.5) * (1 - tight[i]) : tight[i];
      const rimLow = raised ? clamp01(rimHollow[i] * 1.7) * (1 - rimTight[i]) : 0;
      const high = raised ? tight[i] : 0;
      const groove = Math.max(1 - smooth(0.0, 0.022, Math.abs(r - (DISC + 0.004))), 1 - smooth(0, 0.016, Math.abs(r - 0.932)));
      const dirt = clamp01(low * (raised ? 0.62 : 0.86) + rimLow * 0.8 + groove * 0.55);
      const field = raised ? 0.3 + 0.7 * Math.max(high, 1 - inDisc) : 0.82;
      const tone = clamp01(field * (1 - dirt * 0.74) * (1 + stain[i] * 0.03) + scratch[i] * 0.04);

      const o = (flip + x) * 4;
      // Silver, a little warmer where it is tarnished.
      color[o] = 243 * tone ** 0.52;
      color[o + 1] = 243 * (tone * (1 - dirt * 0.06)) ** 0.52;
      color[o + 2] = 241 * (tone * (1 - dirt * 0.18)) ** 0.52;
      color[o + 3] = 255;

      const base = raised ? 0.46 - high * 0.2 - (1 - inDisc) * 0.17 : 0.33 - (1 - inDisc) * 0.06;
      const g = clamp01(base + onRim * 0.05 + dirt * 0.25 + brush * 0.05 + stain[i] * 0.035 - scratch[i] * 0.04);
      rough[o] = rough[o + 2] = 0;
      rough[o + 1] = g * 255;
      rough[o + 3] = 255;
    }
  }
  await breathe();

  const k = size / 4; // central difference over two texels, in medal units
  for (let y = 0; y < size; y++) {
    const up = Math.max(0, y - 1) * size;
    const down = Math.min(size - 1, y + 1) * size;
    for (let x = 0; x < size; x++) {
      const dx = (height[y * size + Math.min(size - 1, x + 1)] - height[y * size + Math.max(0, x - 1)]) * k;
      const dy = (height[up + x] - height[down + x]) * k;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const o = ((size - 1 - y) * size + x) * 4;
      normal[o] = (-dx * inv * 0.5 + 0.5) * 255;
      normal[o + 1] = (-dy * inv * 0.5 + 0.5) * 255;
      normal[o + 2] = (inv * 0.5 + 0.5) * 255;
      normal[o + 3] = 255;
    }
  }
  return { normal: texture(normal, size, size), color: texture(color, size, size, true), roughness: texture(rough, size, size) };
}

/** Ribbon weave: horizontal ribs with a finer thread across, and a denser edge on each side. */
export function makeWeave(): { normal: DataTexture; color: DataTexture } {
  const w = 128;
  const h = 32;
  const height = new Float32Array(w * h);
  const color = new Uint8Array(w * h * 4);
  const normal = new Uint8Array(w * h * 4);
  const next = random(3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const u = x / w;
      const edge = Math.min(u, 1 - u);
      const selvedge = edge < 0.055 ? 1 : 0;
      const rib = Math.sin(((y + 0.5) / h) * Math.PI * 2 * 4) * 0.5 + 0.5;
      const thread = Math.sin(((x + 0.5) / w) * Math.PI * 2 * 32 + (y % 8 < 4 ? 0 : Math.PI)) * 0.5 + 0.5;
      height[i] = selvedge ? 0.7 + 0.3 * Math.sin(((y + 0.5) / h) * Math.PI * 2 * 8) : rib * 0.75 + thread * 0.25;
      const gutter = Math.abs(edge - 0.06) < 0.009 ? 0.72 : 1;
      const shade = (0.8 + 0.2 * height[i]) * gutter * (0.97 + next() * 0.06);
      color[i * 4] = 255 * shade;
      color[i * 4 + 1] = 255 * shade * shade;
      color[i * 4 + 2] = 255 * shade * shade;
      color[i * 4 + 3] = 255;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = height[y * w + Math.min(w - 1, x + 1)] - height[y * w + Math.max(0, x - 1)];
      const dy = height[((y + 1) % h) * w + x] - height[((y + h - 1) % h) * w + x];
      const inv = 1 / Math.sqrt(dx * dx * 0.5 + dy * dy + 1);
      const o = (y * w + x) * 4;
      normal[o] = (-dx * 0.7 * inv * 0.5 + 0.5) * 255;
      normal[o + 1] = (-dy * inv * 0.5 + 0.5) * 255;
      normal[o + 2] = (inv * 0.5 + 0.5) * 255;
      normal[o + 3] = 255;
    }
  }
  return { normal: texture(normal, w, h), color: texture(color, w, h, true) };
}
