/**
 * Builds public/media/site/bitface/face.webp, the only file behind the face in the page background.
 *   node scripts/make-bitface.mjs <wallpaper> [preview.png]
 *
 * The wallpaper itself never ships. It gives the light: its digits are blurred away and only the
 * middle is kept, so the logo and the URL in its corners are never read. Its shadows do not say
 * how far forward a nose is, so the relief is modelled here, on the landmarks of that light.
 *
 * Output, 256x160: left half = light, right half = height (white is near).
 */
import sharp from "sharp";
import { fileURLToPath } from "node:url";

const [src, preview] = process.argv.slice(2);
if (!src) throw new Error("usage: node scripts/make-bitface.mjs <wallpaper> [preview.png]");
const OUT = fileURLToPath(new URL("../public/media/site/bitface/face.webp", import.meta.url));
const W = 128, H = 160;
/** the part of the 1920x1200 wallpaper that is read */
const CROP = { left: 494, top: 0, width: 912, height: 1140 };

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const bump = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);

/** Relief in wallpaper pixels: face centre x 955, eyes at y 618, chin at y 1005, crown at y 185. */
function relief(px, py) {
  const x = (px - 955) / 100, y = (py - 618) / 100, ax = Math.abs(x);
  // skull, narrowing to the jaw
  const wide = 2.75 * (1 - 0.36 * smooth(0.5, 3.9, y)) * (1 - 0.07 * smooth(-1, -4, y));
  const r = (ax / wide) ** 2.3 + (y < 0 ? (-y / 4.35) ** 2.5 : (y / 4.02) ** 2.8);
  const skull = Math.pow(Math.max(0, 1 - r), 0.42);
  let h = skull * 0.62;
  h += 0.075 * bump(ax, y, 0.95, -0.72, 0.85, 0.3); // brow
  h -= 0.05 * bump(ax, y, 0, -0.85, 0.22, 0.3); // the crease between
  h -= 0.17 * bump(ax, y, 1.02, 0.0, 0.62, 0.42); // sockets
  h += 0.075 * bump(ax, y, 1.02, 0.04, 0.34, 0.22); // eyeballs
  h -= 0.03 * bump(ax, y, 1.02, 0.06, 0.4, 0.05); // lid line
  h += 0.085 * bump(ax, y, 1.55, 1.0, 0.55, 0.5); // cheekbones
  h -= 0.07 * bump(ax, y, 1.3, 2.25, 0.4, 0.7); // hollow under them
  const along = clamp((y + 0.5) / 2.0); // nose, bridge to tip
  const nose = y < 1.5 ? 1 : Math.exp(-(((y - 1.5) / 0.2) ** 2));
  h += (0.05 + 0.2 * along ** 1.3) * nose * smooth(-0.9, -0.2, y) * Math.exp(-((x / (0.19 + 0.17 * along)) ** 2));
  h += 0.075 * bump(ax, y, 0.38, 1.46, 0.2, 0.2); // nostrils
  h += 0.075 * bump(x, y, 0, 2.5, 0.85, 0.5); // the mouth sits forward
  h += 0.05 * bump(x, y, 0, 2.3, 0.66, 0.13) + 0.055 * bump(x, y, 0, 2.68, 0.55, 0.15); // lips
  h -= 0.085 * bump(x, y, 0, 2.47, 0.8, 0.065); // the line between them
  h -= 0.045 * bump(x, y, 0, 3.0, 0.5, 0.14);
  h += 0.07 * bump(x, y, 0, 3.45, 0.55, 0.35); // chin
  return { h: clamp(h * smooth(0, 0.35, skull)), skull };
}

const at = (i, n, from, size) => from + ((i + 0.5) / n) * size;
const height = new Float32Array(W * H), inside = new Float32Array(W * H);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const { h, skull } = relief(at(i, W, CROP.left, CROP.width), at(j, H, CROP.top, CROP.height));
  height[j * W + i] = h; inside[j * W + i] = smooth(0.02, 0.5, skull);
}

const { data: raw } = await sharp(src).extract(CROP).greyscale().blur(11).resize(W, H, { fit: "fill" }).normalise().raw().toBuffer({ resolveWithObject: true });
const stride = raw.length / (W * H);

const L = [-0.42, -0.62, 0.66]; // key light, high on the left, where the wallpaper has it
const light = new Float32Array(W * H);
const hAt = (i, j) => height[clamp(j, 0, H - 1) * W + clamp(i, 0, W - 1)];
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const k = j * W + i, z = 30;
  const nx = (hAt(i - 1, j) - hAt(i + 1, j)) * z * 0.5, ny = (hAt(i, j - 1) - hAt(i, j + 1)) * z * 0.5, n = Math.hypot(nx, ny, 1);
  let lit = clamp((nx * L[0] + ny * L[1] + L[2]) / n);
  // march towards the light for the shadows of brow and nose
  let shade = 1;
  for (let s = 2; s < 22; s++) shade = Math.min(shade, 1 - 7 * (hAt(Math.round(i + L[0] * s), Math.round(j + L[1] * s)) - height[k] - s * 0.021));
  lit *= clamp(shade, 0.25, 1);
  const wall = Math.pow(raw[k * stride] / 255, 0.7);
  const hair = 1 - 0.8 * smooth(-330, -205, -at(j, H, CROP.top, CROP.height)); // the top of the head goes dark
  light[k] = clamp(hair * inside[k] * (Math.pow(lit, 1.5) * (0.36 + 0.8 * wall) + 0.16 * wall));
}

const px = Buffer.alloc(W * 2 * H);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  px[j * W * 2 + i] = Math.round(light[j * W + i] * 255);
  px[j * W * 2 + W + i] = Math.round(height[j * W + i] * 255);
}
const image = () => sharp(px, { raw: { width: W * 2, height: H, channels: 1 } });
const info = await image().webp({ quality: 88, effort: 6 }).toFile(OUT);
if (preview) await image().resize(W * 8).png().toFile(preview);
console.log(OUT, info.size, "bytes");
