/**
 * One leg of the medal ribbon: two Verlet rails joined into a strip, from an anchor above
 * the frame to the ring. The medal carries the load, so both ends are driven and the cloth
 * between them only has to hang, billow and gather.
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Vector3 } from "three";

const NODES = 13;
const ROWS = 49;
/** Points across one face of the strip. */
const COLS = 9;
const RING = COLS * 2;
const THICK = 0.011;
/** Width at the ring, where the ribbon is pinched through. */
const PINCH = 0.2;
/** Part of the leg, from the ring up, over which the pinch opens out. */
const GATHER = 0.42;

const smooth = (t: number) => t * t * (3 - 2 * t);

export class RibbonLeg {
  readonly geometry = new BufferGeometry();
  /** x, y, z of rail A then rail B, node by node. */
  private readonly p = new Float32Array(NODES * 6);
  private readonly q = new Float32Array(NODES * 6);
  private readonly widths = new Float32Array(NODES);
  private readonly position: BufferAttribute;
  private readonly normal: BufferAttribute;
  private readonly uv: BufferAttribute;
  private length = 1;
  private readonly spine = new Float32Array(ROWS * 3);
  private readonly across = new Float32Array(ROWS * 3);

  /** `turn` is the yaw of the strip where it leaves the frame, `side` which way its gather folds. */
  constructor(private readonly width: number, private readonly turn: number, private readonly side: number) {
    for (let i = 0; i < NODES; i++) {
      const fromRing = 1 - i / (NODES - 1);
      this.widths[i] = PINCH + (width - PINCH) * smooth(Math.min(1, fromRing / GATHER));
    }
    const count = ROWS * RING;
    this.position = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
    this.normal = new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
    this.uv = new BufferAttribute(new Float32Array(count * 2), 2).setUsage(DynamicDrawUsage);
    const index: number[] = [];
    for (let r = 0; r < ROWS - 1; r++) {
      for (let c = 0; c < RING; c++) {
        const a = r * RING + c;
        const b = r * RING + ((c + 1) % RING);
        index.push(a, b, a + RING, b, b + RING, a + RING);
      }
    }
    this.geometry.setIndex(index);
    this.geometry.setAttribute("position", this.position);
    this.geometry.setAttribute("normal", this.normal);
    this.geometry.setAttribute("uv", this.uv);
  }

  /** Put the leg straight between its ends, at rest. */
  reset(anchor: Vector3, ring: Vector3, twist: number): void {
    const cos = Math.cos(this.turn);
    const sin = Math.sin(this.turn);
    const ex = Math.sin(twist);
    const ez = Math.cos(twist);
    for (let i = 0; i < NODES; i++) {
      const t = i / (NODES - 1);
      const k = smooth(Math.max(0, (t - (1 - GATHER)) / GATHER));
      const half = this.widths[i] / 2;
      let ax = cos * (1 - k) + ex * k;
      let az = sin * (1 - k) + ez * k * this.side;
      const n = Math.hypot(ax, az) || 1;
      ax /= n;
      az /= n;
      const x = anchor.x + (ring.x - anchor.x) * t;
      const y = anchor.y + (ring.y - anchor.y) * t;
      const z = anchor.z + (ring.z - anchor.z) * t;
      this.p.set([x - ax * half, y, z - az * half, x + ax * half, y, z + az * half], i * 6);
    }
    this.q.set(this.p);
    this.length = anchor.distanceTo(ring) * 1.004;
  }

  /** One fixed step. `length` is the ribbon available to this leg. */
  step(anchor: Vector3, ring: Vector3, twist: number, length: number, gravity: number, dt: number): void {
    const { p, q, widths } = this;
    this.length = length;
    const drag = Math.exp(-3.2 * dt);
    const fall = gravity * dt * dt;
    for (let i = 6; i < p.length - 6; i += 3) {
      for (let c = 0; c < 3; c++) {
        const now = p[i + c];
        p[i + c] = now + (now - q[i + c]) * drag - (c === 1 ? fall : 0);
        q[i + c] = now;
      }
    }
    this.pin(0, anchor, Math.cos(this.turn), Math.sin(this.turn), this.width / 2);
    this.pin(NODES - 1, ring, Math.sin(twist), Math.cos(twist) * this.side, PINCH / 2);

    const rest = length / (NODES - 1);
    for (let pass = 0; pass < 9; pass++) {
      for (let i = 0; i < NODES - 1; i++) {
        const a = i * 6;
        this.link(a, a + 6, rest, 1);
        this.link(a + 3, a + 9, rest, 1);
        const mean = (widths[i] + widths[i + 1]) / 2;
        const diagonal = Math.sqrt(rest * rest + mean * mean);
        this.link(a, a + 9, diagonal, 0.5);
        this.link(a + 3, a + 6, diagonal, 0.5);
        if (i > 0) this.link(a, a + 3, widths[i], 0.8);
        if (i < NODES - 2) {
          this.link(a, a + 12, rest * 2, 0.12);
          this.link(a + 3, a + 15, rest * 2, 0.12);
        }
      }
    }
  }

  private pin(node: number, at: Vector3, ax: number, az: number, half: number): void {
    const o = node * 6;
    this.p[o] = at.x - ax * half;
    this.p[o + 1] = this.p[o + 4] = at.y;
    this.p[o + 2] = at.z - az * half;
    this.p[o + 3] = at.x + ax * half;
    this.p[o + 5] = at.z + az * half;
    this.q.set(this.p.subarray(o, o + 6), o);
  }

  private link(a: number, b: number, rest: number, stiffness: number): void {
    const { p } = this;
    const last = p.length - 6;
    const wa = a < 6 || a >= last ? 0 : 1;
    const wb = b < 6 || b >= last ? 0 : 1;
    if (wa + wb === 0) return;
    const dx = p[b] - p[a];
    const dy = p[b + 1] - p[a + 1];
    const dz = p[b + 2] - p[a + 2];
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    const k = (((d - rest) / d) * stiffness) / (wa + wb);
    p[a] += dx * k * wa;
    p[a + 1] += dy * k * wa;
    p[a + 2] += dz * k * wa;
    p[b] -= dx * k * wb;
    p[b + 1] -= dy * k * wb;
    p[b + 2] -= dz * k * wb;
  }

  /** Rebuild the strip surface from the rails. */
  skin(): void {
    const { p, spine, across } = this;
    for (let r = 0; r < ROWS; r++) {
      const f = (r / (ROWS - 1)) * (NODES - 1);
      const i = Math.min(NODES - 2, Math.floor(f));
      const t = f - i;
      const i0 = Math.max(0, i - 1) * 6;
      const i1 = i * 6;
      const i2 = (i + 1) * 6;
      const i3 = Math.min(NODES - 1, i + 2) * 6;
      const t2 = t * t;
      const t3 = t2 * t;
      // Catmull-Rom weights
      const w0 = -0.5 * t3 + t2 - 0.5 * t;
      const w1 = 1.5 * t3 - 2.5 * t2 + 1;
      const w2 = -1.5 * t3 + 2 * t2 + 0.5 * t;
      const w3 = 0.5 * t3 - 0.5 * t2;
      for (let c = 0; c < 3; c++) {
        const a = p[i0 + c] * w0 + p[i1 + c] * w1 + p[i2 + c] * w2 + p[i3 + c] * w3;
        const b = p[i0 + c + 3] * w0 + p[i1 + c + 3] * w1 + p[i2 + c + 3] * w2 + p[i3 + c + 3] * w3;
        spine[r * 3 + c] = (a + b) / 2;
        across[r * 3 + c] = b - a;
      }
    }

    const pos = this.position.array as Float32Array;
    const nor = this.normal.array as Float32Array;
    const uv = this.uv.array as Float32Array;
    const rowsPerWidth = this.length / this.width;
    for (let r = 0; r < ROWS; r++) {
      const o = r * 3;
      const before = Math.max(0, r - 1) * 3;
      const after = Math.min(ROWS - 1, r + 1) * 3;
      let tx = spine[after] - spine[before];
      let ty = spine[after + 1] - spine[before + 1];
      let tz = spine[after + 2] - spine[before + 2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl;
      ty /= tl;
      tz /= tl;
      const wide = Math.hypot(across[o], across[o + 1], across[o + 2]) || 1e-6;
      const ax = across[o] / wide;
      const ay = across[o + 1] / wide;
      const az = across[o + 2] / wide;
      // Face normal of the strip, across x along
      let nx = ay * tz - az * ty;
      let ny = az * tx - ax * tz;
      let nz = ax * ty - ay * tx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;
      // Cloth keeps its width: what the rails lose in the pinch goes into folds.
      // The folds close again in the last few rows, where the strip turns under the ring.
      const close = smooth(Math.min(1, (ROWS - 1 - r) / 13));
      const spare = close * Math.sqrt(Math.max(0, this.width * this.width - wide * wide));
      const arch = (0.02 * close + spare * 0.2) * this.side;
      const pleat = spare * 0.075;
      for (let c = 0; c < RING; c++) {
        const frontFace = c < COLS;
        const s = frontFace ? c / (COLS - 1) : 1 - (c - COLS) / (COLS - 1);
        const lift = Math.sin(Math.PI * s) * arch + Math.sin(3 * Math.PI * s) * pleat;
        const slope = (Math.PI * Math.cos(Math.PI * s) * arch + 3 * Math.PI * Math.cos(3 * Math.PI * s) * pleat) / wide;
        const sl = 1 / Math.sqrt(1 + slope * slope);
        const face = frontFace ? 1 : -1;
        const mx = (nx - ax * slope) * sl * face;
        const my = (ny - ay * slope) * sl * face;
        const mz = (nz - az * slope) * sl * face;
        const v = (r * RING + c) * 3;
        const off = (s - 0.5) * wide;
        pos[v] = spine[o] + ax * off + nx * lift + mx * THICK;
        pos[v + 1] = spine[o + 1] + ay * off + ny * lift + my * THICK;
        pos[v + 2] = spine[o + 2] + az * off + nz * lift + mz * THICK;
        nor[v] = mx;
        nor[v + 1] = my;
        nor[v + 2] = mz;
        const w = (r * RING + c) * 2;
        uv[w] = s;
        uv[w + 1] = (r / (ROWS - 1)) * rowsPerWidth * 9;
      }
    }
    this.position.needsUpdate = this.normal.needsUpdate = this.uv.needsUpdate = true;
  }
}
