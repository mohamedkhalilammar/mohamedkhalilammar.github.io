/**
 * The field of bits behind every page, and the face in it. Raw WebGL, one full-screen triangle.
 * The digits are real: ASCII, most significant bit first, of the words in WORDS. The face comes
 * from public/media/site/bitface/face.webp (left half light, right half height, made by
 * scripts/make-bitface.mjs). The shader bends the rows over that height, so they shift like a
 * relief when the view moves, and lights it with one lamp that drifts, or follows the pointer.
 *
 * Positions come from the page itself: section headings place the face, text rects darken the field.
 */
import { MOTION_EVENT, readMotion } from "@/lib/motion";

/** Handles, team, challenge titles and tools, all from src/data/portfolio.ts and content/posts. */
const WORDS =
  "fadigaa MOJO-JOJO Securinets INSAT Tunis f3d1gaa Backdrop Red Dead Dot AntiDbg Doorman DOR Echoes Face to Face Final Countdown " +
  "First Contact Forged Papers L0gIn License Nobody Called Paper Trail Patch&Go PINNED Relay Shift " +
  "Straight Key Strangers Twofold Warmup Water Run WideOpen GoCipher 13337 Mojo-Vault Super Fast Server " +
  "The Midnight Collection jadx apktool Frida Burp Ghidra GDB ltrace angr z3 IDA Arsenal Wazuh " +
  "Suricata YARA Sysmon TheHive jarvis-voice Haniny ";

const MAP_URL = "/media/site/bitface/face.webp";
const BITS_W = 256, BITS_H = 32;
const MAX_DPR = 1.5;
/** text mask: one texel per this many CSS pixels, which is also its feather */
const CELL = 16;
/** field row pitch, digit height and advance, CSS px */
const ROW = 21, GLYPH = 11, ADV = 7.3;
/** rows of digits over the height of the face map */
const FACE_ROWS = 40;
const IDLE_MS = 66, SETTLE_MS = 900;
/** the lamp's place in its drift for the static frame */
const STILL_T = 9;

const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

/**
 * F: face centre and size. lamp: position, radius, face strength. ptr: position, presence, field level.
 * view: shift of the relief at full height. cut: share of the atlas height and width per digit size.
 * main() walks the pixel's ray to the relief (five steps), lights that point, then prints the digit
 * that lies there: a large one on the face, a small one on the field. The baked light belongs to one
 * lamp position, so the further the lamp is from it, the more is relit from the height map.
 */
const FRAG = `precision highp float;
uniform sampler2D map,bits,atlas,mask;
uniform vec2 res,maskSize;
uniform vec4 F;
uniform vec4 lamp;
uniform vec4 ptr;
uniform vec2 view;
uniform vec3 ground,warm;
uniform float px,time,scroll,hero;
uniform vec2 cut;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 toMap(vec2 p){return clamp((p-F.xy)/F.zw+.5,.006,.994);}
float height(vec2 p){vec2 q=toMap(p);return texture2D(map,vec2(q.x*.5+.5,q.y)).r;}
float digit(vec2 id,vec2 f,float size,float near){
 float b=step(.5,texture2D(bits,(vec2(id.x+id.y*37.,id.y)+.5)/vec2(${BITS_W}.,${BITS_H}.)).r);
 float n=hash(id),slot=floor(time*1.6+n*9.);
 float flip=step(1.-.006-.16*near,hash(id+slot*vec2(3.,7.)));
 b=abs(b-flip);
 f=clamp(f,.01,.99);
 vec2 at=size<.5?vec2((b+f.x)*.5,f.y*cut.x):vec2((b+f.x)*.5*cut.y,cut.x+f.y*(1.-cut.x));
 return texture2D(atlas,at).r*(1.+flip*.5);
}
void main(){
 vec2 s=vec2(gl_FragCoord.x,res.y*px-gl_FragCoord.y)/px;
 float shown=smoothstep(hero-10.,hero+190.,s.y)*smoothstep(48.,120.,s.y);
 if(shown<=0.){gl_FragColor=vec4(ground,1.);return;}
 float text=texture2D(mask,s/maskSize).r;
 vec2 d=s-ptr.xy;
 float near=ptr.z*exp(-dot(d,d)/26000.);
 vec2 p=s;
 float big=0.,l=0.,K=lamp.w;
 vec2 e=abs(s-F.xy)/F.zw;
 if(K>.004&&max(e.x,e.y)<.56){
 float h=0.;
 for(int i=0;i<5;i++){h=mix(h,height(p),.8);p=s-view*h-(s-F.xy)*h*.17;}
 float row=F.w/${FACE_ROWS}.;
 vec2 adv=vec2(row*.66,row),q=(p-F.xy)/adv,id=floor(q),c=F.xy+(id+.5)*adv;
 big=smoothstep(.1,.3,height(c))*smoothstep(0.,.3,K);
 vec2 t=F.zw/vec2(128.,160.)*1.4;
 vec3 n=normalize(vec3(height(p-vec2(t.x,0.))-height(p+vec2(t.x,0.)),height(p-vec2(0.,t.y))-height(p+vec2(0.,t.y)),.085));
 vec2 m=toMap(p),v=lamp.xy-p;
 float baked=texture2D(map,vec2(m.x*.5,m.y)).r;
 float lit=pow(max(dot(n,normalize(vec3(v/F.w,.42))),0.),2.);
 float fall=exp(-dot(v,v)/(lamp.z*lamp.z));
 float moved=smoothstep(.08,.42,length((lamp.xy-F.xy)/F.w+.12));
 l=mix(baked*.72+lit*(.12+baked)*.5,lit*(.55+.45*baked),moved)*fall;
 l=l*l*(1.6-.6*l)+.035*big;
 float g=digit(id+vec2(400.),fract(q),0.,near);
 l*=big*(g+.09)*K*mix(1.,.1,text);
 }
 vec2 fp=p-view*.06;
 fp.y+=scroll*.16;
 vec2 fq=fp/vec2(${ADV},${ROW}.),fid=floor(fq);
 float patchy=.55+.45*sin(fid.x*.031+fid.y*.21+time*.05)*sin(fid.y*.13-fid.x*.017);
 float f=digit(fid,vec2(fract(fq.x),(fract(fq.y)-.5)*${(ROW / GLYPH).toFixed(3)}+.5),1.,near);
 f*=step(abs(fract(fq.y)-.5),${(GLYPH / ROW / 2).toFixed(4)});
 f*=ptr.w*(patchy*(.7+.3*hash(fid+9.))+near*.9)*(1.-big)*mix(1.,.16,text);
 float a=(l+f)*shown;
 gl_FragColor=vec4(ground+warm*mix(vec3(.74,.55,.38),vec3(1.),clamp(l*1.3,0.,1.))*a,1.);
}`;

type Box = { x: number; y: number; w: number; h: number; pin: number };
/**
 * y: the heading, in page px. rest: where the heading sits on screen when its section is in view.
 * cy: the face then. follow: how much of the scroll the face keeps up with, 1 being glued to the page.
 */
type Anchor = { y: number; rest: number; follow: number; cx: number; cy: number; size: number; strength: number; lamp: number[]; reach: number };
/**
 * One framing per section. `size` is in window heights, `spot` is the point of the face map that is
 * placed on screen, `at` where (x in window widths, or 0 for the middle of the empty right side; y in
 * window heights). The early sections only show part of it, so the whole face is kept for Contact.
 */
type Frame = { size: number; spot: [number, number]; at: [number, number]; strength: number; lamp: [number, number]; reach: number };
const FRAMES: Record<string, Frame> = {
  "path-h": { size: 1.3, spot: [0.5, 0.56], at: [0.985, 0.4], strength: 0.62, lamp: [-0.2, -0.02], reach: 0.36 }, // looks in from the edge
  "record-h": { size: 1.1, spot: [0.5, 0.56], at: [0, 0.31], strength: 0.8, lamp: [-0.06, -0.04], reach: 0.36 }, // eyes above the photo
  "bounty-h": { size: 0.78, spot: [0.5, 0.53], at: [0, 0.33], strength: 1, lamp: [0.27, -0.06], reach: 0.42 }, // lit from one side
  "work-h": { size: 1, spot: [0.5, 0.56], at: [0, 0.46], strength: 0.6, lamp: [-0.12, -0.16], reach: 0.36 }, // rises behind the pane
  "writing-h": { size: 0.86, spot: [0.5, 0.53], at: [0, 0.33], strength: 1, lamp: [0.02, 0.34], reach: 0.4 }, // lit from below
};
const PAGE: Frame = { size: 0.76, spot: [0.5, 0.53], at: [0, 0.36], strength: 0.34, lamp: [-0.12, -0.12], reach: 0.42 };
const LOST: Frame = { ...PAGE, strength: 0.9, reach: 0.62 };
export type Bitface = { refresh(): void; dispose(): void };

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function bitsTexture(): Uint8Array {
  const out = new Uint8Array(BITS_W * BITS_H);
  for (let i = 0; i < out.length; i++) out[i] = (WORDS.charCodeAt((i >> 3) % WORDS.length) >> (7 - (i & 7))) & 1 ? 255 : 0;
  return out;
}

/** Slanted chiselled digits: 0 is a leaning pentagon, 1 a wedge. Top row for the face, bottom row at field size. */
function drawAtlas(big: number, small: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  const wide = (h: number) => Math.round(h * 0.68);
  c.width = wide(big) * 2; c.height = big + small;
  const g = c.getContext("2d")!;
  const path = (pts: number[][]) => pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  for (const [h, top, sx, sy] of [[big, 0, 0.88, 0.84], [small, big, 0.86, 0.96]]) for (const bit of [0, 1]) {
    const w = wide(h);
    g.save();
    g.translate(bit * w + (w * (1 - sx)) / 2, top + (h * (1 - sy)) / 2);
    g.scale(w * sx, h * sy);
    const shade = g.createLinearGradient(0, 0, 0.5, 1);
    shade.addColorStop(0, "#fff"); shade.addColorStop(0.45, "#b4b4b4"); shade.addColorStop(1, "#f4f4f4");
    g.fillStyle = top ? "#fff" : shade;
    g.beginPath();
    if (bit) path([[0.4, 0.13], [0.74, 0.02], [0.52, 0.98], [0.27, 0.98]]);
    else {
      path([[0.62, 0.02], [0.98, 0.25], [0.86, 0.84], [0.6, 0.97], [0.05, 0.98], [0.02, 0.42]]);
      g.closePath();
      path([[0.61, 0.21], [0.27, 0.48], [0.27, 0.82], [0.52, 0.8], [0.66, 0.73], [0.75, 0.33]]);
    }
    g.fill("evenodd");
    g.restore();
  }
  return c;
}

const rgb = (name: string, fallback: number[]) => {
  const m = /^#([\da-f]{6})$/i.exec(getComputedStyle(document.documentElement).getPropertyValue(name).trim());
  return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255) : fallback;
};

export function createBitface(host: HTMLElement): Bitface | null {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;
  canvas.className = "bits";

  const maskCanvas = document.createElement("canvas");
  const pen = maskCanvas.getContext("2d")!;
  const map = new Image();
  const u: Record<string, WebGLUniformLocation | null> = {};

  let vw = 0, vh = 0, quality = MAX_DPR, scale = 1, phone = false;
  let boxes: Box[] = [], pins: Element[] = [], anchors: Anchor[] = [], heroBottom = -1e4, level = 0.2;
  let ready = false, lost = false, dead = false, still = false, tired = false;
  let raf = 0, timer = 0, measureTimer = 0, lastInput = 0, last = 0, clock = STILL_T, slow = 0;
  let maskKey = "";
  const mouse = { x: 0, y: 0, on: 0, sx: 0, sy: 0, son: 0 };

  function program(): boolean {
    const g = gl!;
    const prog = g.createProgram()!;
    for (const [type, src] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]] as const) {
      const s = g.createShader(type)!;
      g.shaderSource(s, src); g.compileShader(s); g.attachShader(prog, s); g.deleteShader(s);
    }
    g.linkProgram(prog);
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) return false;
    g.useProgram(prog);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(g.getAttribLocation(prog, "p"), 2, g.FLOAT, false, 0, 0);
    for (let i = g.getProgramParameter(prog, g.ACTIVE_UNIFORMS); i--;) {
      const { name } = g.getActiveUniform(prog, i)!;
      u[name] = g.getUniformLocation(prog, name);
    }
    ["map", "bits", "atlas", "mask"].forEach((n, i) => {
      g.activeTexture(g.TEXTURE0 + i);
      g.bindTexture(g.TEXTURE_2D, g.createTexture());
      const f = n === "bits" ? g.NEAREST : g.LINEAR, w = n === "bits" ? g.REPEAT : g.CLAMP_TO_EDGE;
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, f); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, f);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, w); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, w);
      g.uniform1i(u[n], i);
    });
    g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE);
    g.activeTexture(g.TEXTURE0);
    g.texImage2D(g.TEXTURE_2D, 0, g.LUMINANCE, g.LUMINANCE, g.UNSIGNED_BYTE, map);
    g.activeTexture(g.TEXTURE1);
    g.texImage2D(g.TEXTURE_2D, 0, g.LUMINANCE, BITS_W, BITS_H, 0, g.LUMINANCE, g.UNSIGNED_BYTE, bitsTexture());
    g.uniform3fv(u.ground, rgb("--ground", [0.051, 0.043, 0.039]));
    g.uniform3fv(u.warm, rgb("--accent", [0.949, 0.788, 0.659]));
    maskKey = "";
    return true;
  }

  function resize() {
    vw = window.innerWidth; vh = window.innerHeight; phone = vw < 900;
    scale = Math.min(window.devicePixelRatio || 1, quality);
    canvas.width = Math.round(vw * scale); canvas.height = Math.round(vh * scale);
    maskCanvas.width = Math.ceil(vw / CELL); maskCanvas.height = Math.ceil(vh / CELL);
    if (lost) return;
    gl!.viewport(0, 0, canvas.width, canvas.height);
    // both digit sizes are drawn close to the size they are shown at, so neither needs mipmaps
    gl!.activeTexture(gl!.TEXTURE2);
    const big = Math.round(clamp(vh * 0.027, 16, 30) * scale), small = Math.round(GLYPH * scale * 1.25);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.LUMINANCE, gl!.LUMINANCE, gl!.UNSIGNED_BYTE, drawAtlas(big, small));
    gl!.uniform2f(u.cut, big / (big + small), Math.round(small * 0.68) / Math.round(big * 0.68));
    maskKey = "";
  }

  /** Reads the page once per layout: where text is, where the headings are, how low the hero reaches. */
  function measure() {
    const page = document.querySelector(".page");
    if (!page) return;
    const top = window.scrollY, holds = new Map<Element, number>();
    boxes = []; pins = []; anchors = [];
    const pinOf = (el: Element | null): number => {
      if (!el || el === page) return -1;
      const known = holds.get(el);
      if (known !== undefined) return known;
      const pos = getComputedStyle(el).position;
      const n = pos === "sticky" || pos === "fixed" ? pins.push(el) - 1 : pinOf(el.parentElement);
      holds.set(el, n);
      return n;
    };
    const range = document.createRange();
    const walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n && boxes.length < 3000; n = walk.nextNode()) {
      const el = n.parentElement;
      if (!el || !n.nodeValue?.trim() || el.closest(".hero,.bar,.sheet,script,style")) continue;
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const pin = pinOf(el);
      const o = pin < 0 ? null : pins[pin].getBoundingClientRect();
      boxes.push({ x: r.left - (o?.left ?? 0), y: r.top + (o ? -o.top : top), w: r.width, h: r.height, pin });
    }
    const hero = document.querySelector(".hero");
    heroBottom = hero ? hero.getBoundingClientRect().bottom + top : -1e4;

    const lost404 = document.querySelector(".nf");
    const heads = hero ? document.querySelectorAll<HTMLElement>(".region .h2,.contact .h2") : document.querySelectorAll<HTMLElement>("main h1");
    heads.forEach((head, i) => {
      if (!hero && i) return;
      const end = head.id === "contact-h", block = head.closest(".region,.contact") ?? head.closest("main");
      const r = head.getBoundingClientRect(), y = r.top + top + r.height / 2;
      if (phone) {
        // text fills the width here, so the eyes sit in the gap above the heading and the rest sinks behind it
        const rest = 230, size = Math.min(vw * 1.45, vh * 0.72), lit = end || lost404;
        anchors.push({ y, rest, follow: 0.9, cx: vw / 2, cy: rest - 94 - 0.045 * size, size, strength: lit ? 0.75 : hero ? 0.5 : 0.36, lamp: [-0.1, -0.02], reach: lit ? 0.6 : 0.4 });
        return;
      }
      const lead = head.closest(".rv")?.querySelector(".lede,.contact-lead,.say-text");
      range.selectNodeContents(head);
      const left = Math.max(range.getBoundingClientRect().right, lead ? lead.getBoundingClientRect().right : 0) + 24;
      const right = Math.min(vw - 16, vw / 2 + 640), middle = Math.max((left + right) / 2, right - 330);
      const f = FRAMES[head.id] ?? (lost404 ? LOST : PAGE), low = document.documentElement.scrollHeight - vh;
      if (end) {
        // the whole face, to the right of the lists; it nearly stops, so it is still there at the end of the page
        const size = clamp(vh * 0.66, 430, 660);
        anchors.push({ y, rest: y - low, follow: 0.35, cx: right - size * 0.17, cy: 66 + size * 0.36, size, strength: 1, lamp: [-0.12, -0.1], reach: 0.8 });
        return;
      }
      const size = f.size * Math.min(vh, 1100);
      anchors.push({
        y, follow: 0.78, rest: hero && block ? r.top + r.height / 2 - block.getBoundingClientRect().top + 63 : y, size,
        cx: (f.at[0] ? f.at[0] * vw : middle) - (f.spot[0] - 0.5) * size * 0.8, cy: f.at[1] * vh - (f.spot[1] - 0.5) * size,
        strength: f.strength, lamp: f.lamp, reach: f.reach,
      });
    });
    level = phone ? 0.12 : 0.15;
    maskKey = "";
  }

  function paintMask(scrollY: number) {
    const key = scrollY + "|" + vw + "|" + vh;
    if (key === maskKey) return;
    maskKey = key;
    const offsets = pins.map((el) => el.getBoundingClientRect());
    pen.globalCompositeOperation = "source-over";
    pen.fillStyle = "#000"; pen.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
    pen.globalCompositeOperation = "lighten";
    for (const [pad, tone] of [[56, "#383838"], [38, "#8c8c8c"], [22, "#fff"]] as const) {
      pen.fillStyle = tone;
      for (const b of boxes) {
        const o = b.pin < 0 ? null : offsets[b.pin];
        const x = b.x + (o?.left ?? 0), y = b.y + (o ? o.top : -scrollY);
        if (y > vh + pad || y + b.h < -pad) continue;
        pen.fillRect((x - pad * 0.6) / CELL, (y - pad) / CELL, (b.w + pad * 1.2) / CELL, (b.h + pad * 2) / CELL);
      }
    }
    gl!.activeTexture(gl!.TEXTURE3);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.LUMINANCE, gl!.LUMINANCE, gl!.UNSIGNED_BYTE, maskCanvas);
  }

  /** Nothing to draw while the hero photo fills the window. */
  const covered = () => heroBottom - window.scrollY > vh;

  function draw() {
    const g = gl!, scrollY = window.scrollY;
    paintMask(scrollY);
    // the heading that is on stage decides where the face is and how far it has surfaced
    let on: Anchor | null = null, w = 0;
    for (const a of anchors) {
      const y = (a.y - scrollY) / vh, k = smooth(1.02, 0.6, y) * smooth(-0.16, 0.1, y);
      if (k > w) { w = k; on = a; }
    }
    const mx = mouse.sx / vw - 0.5, my = mouse.sy / vh - 0.5;
    if (on) {
      const { cx: x, size } = on, y = on.cy + (on.y - scrollY - on.rest) * on.follow, out = 1 - w;
      let lx = x + size * (on.lamp[0] + 0.1 * Math.sin(clock * 0.21) + 0.45 * out), ly = y + size * (on.lamp[1] + 0.08 * Math.sin(clock * 0.29 + 1));
      const reach = Math.hypot(mouse.sx - x, mouse.sy - y), pull = mouse.son * 0.7 * (1 - smooth(size * 0.35, size * 1.1, reach));
      lx += (mouse.sx - lx) * pull; ly += (mouse.sy - ly) * pull;
      g.uniform4f(u.F, x, y, size * 0.8, size);
      g.uniform4f(u.lamp, lx, ly, size * on.reach, on.strength * w);
      g.uniform2f(u.view, size * (0.035 * Math.sin(clock * 0.17) - 0.13 * mx * mouse.son), size * (-0.09 + 0.18 * (y / vh - 0.36) - 0.1 * my * mouse.son));
    } else {
      g.uniform4f(u.F, 0, 0, 1, 1);
      g.uniform4f(u.lamp, 0, 0, 1, 0);
      g.uniform2f(u.view, -60 * mx * mouse.son, -60 * my * mouse.son);
    }
    g.uniform2f(u.res, canvas.width / scale, canvas.height / scale);
    g.uniform2f(u.maskSize, maskCanvas.width * CELL, maskCanvas.height * CELL);
    g.uniform4f(u.ptr, mouse.sx, mouse.sy, still ? 0 : mouse.son, level);
    g.uniform1f(u.px, scale);
    g.uniform1f(u.time, clock);
    g.uniform1f(u.scroll, scrollY);
    g.uniform1f(u.hero, heroBottom - scrollY);
    // skip the rows the hero photo covers
    const hidden = clamp(Math.floor((heroBottom - scrollY - 12) * scale), 0, canvas.height);
    g.enable(g.SCISSOR_TEST);
    g.scissor(0, 0, canvas.width, canvas.height - hidden);
    g.drawArrays(g.TRIANGLES, 0, 3);
  }

  function frame(now: number) {
    raf = 0;
    if (!ready || lost || dead || document.hidden || covered()) return;
    const gap = now - last, dt = Math.min(0.1, gap / 1000), busy = now - lastInput < SETTLE_MS;
    last = now;
    if (still || tired) { draw(); return; }
    clock += dt;
    const ease = 1 - Math.exp(-dt * 5);
    mouse.sx += (mouse.x - mouse.sx) * ease; mouse.sy += (mouse.y - mouse.sy) * ease; mouse.son += (mouse.on - mouse.son) * ease;
    // a machine that cannot keep up gets fewer pixels, then a still field
    if (busy && gap < 900) slow = gap > 30 ? slow + Math.min(4, gap / 30) : Math.max(0, slow - 1);
    if (slow > 30) { slow = 0; tired = quality < 1; quality = quality > 1 ? 1 : 0.75; resize(); }
    draw();
    if (busy) raf = requestAnimationFrame(frame);
    else timer = window.setTimeout(kick, IDLE_MS);
  }
  function kick() {
    clearTimeout(timer);
    if (!raf && !dead) raf = requestAnimationFrame(frame);
  }
  const input = () => {
    lastInput = performance.now();
    if (!tired) return kick();
    // software rendering: one frame when the scroll settles, nothing in between
    clearTimeout(timer);
    timer = window.setTimeout(kick, 120);
  };

  const remeasure = () => { if (dead) return; measure(); kick(); };
  const refresh = () => { clearTimeout(measureTimer); measureTimer = window.setTimeout(remeasure, 180); };
  const onResize = () => { resize(); refresh(); kick(); };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch" || still) return;
    if (!mouse.on && mouse.son < 0.02) { mouse.sx = e.clientX; mouse.sy = e.clientY; }
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = 1;
    input();
  };
  const onLeave = () => { mouse.on = 0; };
  const onMotion = () => {
    still = !readMotion();
    if (still) { clock = STILL_T; mouse.on = mouse.son = 0; }
    kick();
  };
  const onLost = (e: Event) => { e.preventDefault(); lost = true; canvas.classList.remove("on"); };
  const onRestored = () => { lost = false; if (program()) { resize(); canvas.classList.add("on"); kick(); } };

  const off = new AbortController();
  const sizes = new ResizeObserver(refresh);
  const changes = new MutationObserver(refresh);
  const page = document.querySelector(".page");

  map.onload = () => {
    if (dead || !program()) return;
    host.prepend(canvas);
    resize(); measure(); onMotion();
    ready = true;
    if (!covered()) draw();
    canvas.classList.add("on");
    kick();
    const on = (target: EventTarget, type: string, fn: (e: never) => void) =>
      target.addEventListener(type, fn as EventListener, { passive: true, signal: off.signal });
    on(window, "scroll", input);
    on(window, "resize", onResize);
    on(window, "pointermove", onMove);
    on(window, MOTION_EVENT, onMotion);
    on(document, "pointerleave", onLeave);
    on(document, "visibilitychange", kick);
    canvas.addEventListener("webglcontextlost", onLost, off);
    canvas.addEventListener("webglcontextrestored", onRestored, off);
    if (page) { sizes.observe(page); changes.observe(page, { childList: true, subtree: true }); }
  };
  map.src = MAP_URL;

  return {
    refresh,
    dispose() {
      dead = true;
      map.onload = null;
      cancelAnimationFrame(raf); clearTimeout(timer); clearTimeout(measureTimer);
      sizes.disconnect(); changes.disconnect();
      off.abort();
      // frees the textures and buffers with it
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    },
  };
}
