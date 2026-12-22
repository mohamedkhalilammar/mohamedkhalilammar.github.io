/**
 * 2.5D renderer for the hero photos: raw WebGL, one full-screen triangle, no library.
 * Each photo has a depth map (white = near, see scripts/make-depth.py). The fragment shader
 * marches the view ray through that relief, so near things cover far things the way they
 * would in front of a real camera. It draws into its own canvas above the <img> stack, and
 * at rest it matches the <img> pixel for pixel, which is what makes the swap invisible.
 */

export type DepthPhoto = {
  img: HTMLImageElement;
  /** depth map url */
  depth: string;
  /** depth that stays still while everything else moves around it: the faces */
  focus: number;
  /** camera travel for this photo, 1 = full: less where straight lines pass right behind someone */
  travel: number;
  /** same number as the img's CSS brightness() */
  light: number;
  /** same numbers as the img's object-position, 0 to 1 */
  at: [number, number];
};

export type DepthStage = {
  show(n: number): void;
  setMoving(on: boolean): void;
  setVisible(on: boolean): void;
  dispose(): void;
};

/** Must equal the `scale()` on `.hero-bg img` in hero.css. It is also the overscan. */
const ZOOM = 1.045;
/** Camera travel between the nearest and farthest plane, as a share of the stage width. */
const PAN_X = 0.014;
const PAN_Y = 0.006;
const DOLLY = 0.14;
const PUSH = 0.022;
const CUT_S = 1.9;
const CUT_PAN = 0.012;
const MAX_DPR = 1.75;
/** The photos are 1600 to 2000px wide, so more canvas pixels than this only cost battery. */
const MAX_WIDTH = 2048;

const VERT = "attribute vec2 p;varying vec2 s;void main(){s=vec2(p.x+1.,1.-p.y)*.5;gl_Position=vec4(p,0.,1.);}";

const FRAG = `precision highp float;
varying vec2 s;
uniform sampler2D iA,dA,iB,dB;
uniform vec4 mA,mB,cA,cB;
uniform vec2 l;
uniform float t;
const float N=22.;
vec4 march(sampler2D img,sampler2D dep,vec4 m,vec4 c){
  vec2 uv=s*m.xy+m.zw,v=c.xy-c.z*(s-.5)*m.xy;
  float d=1.,h=0.,g=1.;
  for(float i=0.;i<=N;i++){
    d=1.-i/N;h=texture2D(dep,uv+v*(d-c.w)).r;
    if(h>=d)break;
    g=d-h;
  }
  d+=clamp((h-d)/(h-d+g+1e-4),0.,1.)/N;
  return vec4(texture2D(img,uv+v*(d-c.w)).rgb,d);
}
vec3 grade(vec3 c,float k){
  c=clamp(mix(vec3(dot(c,vec3(.213,.715,.072))),c,1.06),0.,1.);
  c=min(c*k,1.);
  return clamp((c-.5)*1.05+.5,0.,1.);
}
void main(){
  vec4 a=march(iA,dA,mA,cA);
  vec3 col=grade(a.rgb,l.x);
  if(t>0.){
    vec4 b=march(iB,dB,mB,cB);
    vec3 cb=grade(b.rgb,l.y);
    float x=s.x*.86+s.y*.14;
    float ea=x*.4+(1.-a.w)*.24,eb=.17+x*.38+b.w*.21;
    float out_=smoothstep(ea,ea+.24,t),in_=smoothstep(eb,eb+.24,t);
    float ga=(t-ea-.06)/.11,gb=(t-eb-.15)/.13,on=smoothstep(0.,.12,t)*(1.-smoothstep(.86,1.,t));
    vec3 la=vec3(1.,.7,.42)*exp(-ga*ga)*on,lb=vec3(1.,.7,.42)*exp(-gb*gb)*on;
    col=col*(1.-out_)*(1.+1.1*la)+cb*in_*(1.+1.2*lb);
    col=1.-(1.-min(col,1.))*(1.-.05*lb);
  }
  gl_FragColor=vec4(col,1.);
}`;

type Textures = { photo: WebGLTexture; depth: WebGLTexture; w: number; h: number };

const ease = (x: number) => x * x * x * (x * (6 * x - 15) + 10);
const loaded = async (img: HTMLImageElement) => { await img.decode(); return img; };

/** Returns null when the browser has no usable WebGL; the <img> stack then stays as it is. */
export function createDepthStage(host: HTMLElement, photos: DepthPhoto[], first: number, onLive: (live: boolean) => void): DepthStage | null {
  const canvas = document.createElement("canvas");
  const opts: WebGLContextAttributes = { alpha: false, antialias: false, depth: false, stencil: false };
  const gl = (canvas.getContext("webgl2", opts) ?? canvas.getContext("webgl", opts)) as WebGLRenderingContext | null;
  if (!gl) return null;
  host.appendChild(canvas);

  const touch = window.matchMedia("(hover: none)").matches;
  let uniforms: Record<string, WebGLUniformLocation | null> = {};
  let program: WebGLProgram | null = null;
  let textures: (Textures | undefined)[] = [];
  let epoch = 0, disposed = false, live = false, moving = true, visible = true;
  let current = first, next = -1, wanted = first, cut = 0;
  let raf = 0, last = 0, drawn = 0, clock = 0, gain = 0, hold = 0;
  let px = 0, py = 0, tx = 0, ty = 0, scroll = 0, width = 0, height = 0;
  let quality = 1, busyFrames = 0, slowFrames = 0;
  const age = photos.map(() => 0);

  const setLive = (on: boolean) => { if (live !== on) { live = on; onLive(on); } };

  function build(): boolean {
    if (!gl) return false;
    program = gl.createProgram();
    if (!program) return false;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const shader = gl.createShader(type);
      if (!shader) return false;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.bindAttribLocation(program, 0, "p");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    uniforms = {};
    ["iA", "dA", "iB", "dB", "mA", "mB", "cA", "cB", "l", "t"].forEach((name) => { uniforms[name] = gl.getUniformLocation(program as WebGLProgram, name); });
    ["iA", "dA", "iB", "dB"].forEach((name, unit) => gl.uniform1i(uniforms[name], unit));
    return true;
  }

  function upload(source: TexImageSource | null): WebGLTexture {
    const texture = gl!.createTexture() as WebGLTexture;
    gl!.bindTexture(gl!.TEXTURE_2D, texture);
    for (const [key, value] of [[gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE], [gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE], [gl!.TEXTURE_MIN_FILTER, gl!.LINEAR], [gl!.TEXTURE_MAG_FILTER, gl!.LINEAR]]) gl!.texParameteri(gl!.TEXTURE_2D, key, value);
    if (source) gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, source);
    // no depth map: a flat mid-grey plane, so the photo still shows and still cuts
    else gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, 1, 1, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
    return texture;
  }

  async function load(n: number): Promise<void> {
    const mine = epoch;
    if (textures[n]) return;
    const map = new Image();
    map.src = photos[n].depth;
    const [photo, depth] = await Promise.all([loaded(photos[n].img), loaded(map).catch(() => null)]);
    if (disposed || mine !== epoch || textures[n]) return;
    textures[n] = { photo: upload(photo), depth: upload(depth), w: photo.naturalWidth, h: photo.naturalHeight };
  }

  /** First photo, then go live, then fetch the rest one at a time. */
  async function start(): Promise<void> {
    const mine = epoch;
    try {
      do { current = wanted; await load(current); } while (!disposed && wanted !== current);
      if (disposed || mine !== epoch || !textures[current]) return;
      next = -1; cut = 0;
      kick();
      for (let n = 0; n < photos.length; n++) {
        await new Promise((r) => window.setTimeout(r, 250));
        await load(n).catch(() => undefined);
        if (disposed || mine !== epoch) return;
      }
    } catch { /* the photo itself failed to load: the <img> stack handles that */ }
  }

  function resize(): void {
    const box = host.getBoundingClientRect();
    width = box.width; height = box.height;
    const scale = Math.min(window.devicePixelRatio || 1, MAX_DPR, MAX_WIDTH / Math.max(width, 1)) * quality;
    const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl!.viewport(0, 0, w, h); }
  }

  /** Binds one photo: its object-fit/object-position crop and its camera. */
  function place(n: number, slot: "A" | "B", x: number, y: number, z: number): void {
    const { photo, depth, w, h } = textures[n] as Textures;
    const { at, focus, travel } = photos[n];
    const panX = x * travel, panY = y * travel, dolly = z * travel;
    const cover = Math.max(width / w, height / h);
    const zoom = ZOOM + dolly * focus + scroll * gain * 0.03;
    const sx = width / (w * cover), sy = height / (h * cover);
    gl!.uniform4f(uniforms["m" + slot], sx / zoom, sy / zoom, (1 - sx) * at[0] + (sx / 2) * (1 - 1 / zoom), (1 - sy) * at[1] + (sy / 2) * (1 - 1 / zoom));
    gl!.uniform4f(uniforms["c" + slot], panX * sx, panY * sy * (width / height), dolly, focus);
    const unit = slot === "A" ? 0 : 2;
    gl!.activeTexture(gl!.TEXTURE0 + unit); gl!.bindTexture(gl!.TEXTURE_2D, photo);
    gl!.activeTexture(gl!.TEXTURE1 + unit); gl!.bindTexture(gl!.TEXTURE_2D, depth);
  }

  function draw(): void {
    const drift = touch ? 0.8 : 0.32;
    const panX = gain * PAN_X * (px + drift * Math.sin(clock * 0.24));
    const panY = gain * (PAN_Y * (py + drift * Math.sin(clock * 0.17)) + scroll * 0.02);
    const dolly = (n: number) => gain * (PUSH * (1 - Math.exp(-age[n] / 5)) + DOLLY * scroll);
    const e = ease(cut);
    place(current, "A", panX + gain * CUT_PAN * e, panY, dolly(current) + gain * 0.05 * e);
    if (next >= 0) place(next, "B", panX - gain * CUT_PAN * (1 - e), panY, dolly(next));
    else place(current, "B", 0, 0, 0);
    gl!.uniform2f(uniforms.l, photos[current].light, photos[next < 0 ? current : next].light);
    gl!.uniform1f(uniforms.t, next >= 0 ? cut : 0);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
  }

  /** If the GPU cannot keep up, render fewer pixels; if that is not enough, hand back to the <img>s. */
  function watch(busy: boolean, dt: number): void {
    if (!busy) return;
    busyFrames++;
    if (dt > 0.026) slowFrames++;
    if (busyFrames < 50) return;
    if (slowFrames > 32) {
      if (quality > 0.5) { quality *= 0.7; resize(); draw(); } else { disposed = true; setLive(false); }
    }
    busyFrames = slowFrames = 0;
  }

  function frame(now: number): void {
    raf = 0;
    if (disposed || !visible || !textures[current]) return;
    const step = (now - last) / 1000, dt = Math.min(step, 0.05);
    last = now;

    if (next < 0 && wanted !== current && textures[wanted]) { next = wanted; cut = 0; age[next] = 0; }
    const near = (rate: number) => 1 - Math.exp(-dt * rate);
    const goalScroll = Math.min(1, Math.max(0, window.scrollY / Math.max(height, 1)));
    const busy = next >= 0 || Math.abs(tx - px) + Math.abs(ty - py) > 0.01 || Math.abs(goalScroll - scroll) > 0.001 || gain < 0.98;
    px += (tx - px) * near(3.2); py += (ty - py) * near(3.2);
    scroll += (goalScroll - scroll) * near(12);
    // stay at rest while the canvas fades in, so it lines up with the <img> below
    if (hold > 0) hold -= dt;
    else gain += ((moving ? 1 : 0) - gain) * near(moving ? 1.4 : 9);
    clock += dt; age[current] += dt;
    if (next >= 0) {
      age[next] += dt;
      // a second click during a cut hurries the first one along
      cut += (dt / CUT_S) * (wanted !== next || !moving ? 3 : 1);
      if (cut >= 1) { current = next; next = -1; cut = 0; }
    }

    if (!moving && gain < 0.01 && next < 0) { gain = 0; draw(); setLive(false); return; }
    // idle drift is slow enough for every second frame
    if (busy || now - drawn > 30) { draw(); drawn = now; if (moving) setLive(true); }
    watch(busy && step < 0.5, step);
    raf = requestAnimationFrame(frame);
  }

  /** While the <img>s are showing there is nothing to cut from: go straight to the wanted photo. */
  function settle(): void {
    if (live || next >= 0) return;
    current = wanted;
    if (!textures[current]) void load(current).then(kick, () => undefined);
  }

  function kick(): void {
    if (raf || disposed || !visible || !textures[current] || (!moving && !live)) return;
    if (!live) { gain = 0; hold = 0.6; }
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  const onPointer = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    tx = (e.clientX / window.innerWidth) * 2 - 1;
    ty = (e.clientY / window.innerHeight) * 2 - 1;
  };
  const onLeave = () => { tx = ty = 0; };
  const onLost = (e: Event) => { e.preventDefault(); epoch++; textures = []; cancelAnimationFrame(raf); raf = 0; setLive(false); };
  const onRestored = () => { if (!disposed && build()) { width = 0; resize(); gl.viewport(0, 0, canvas.width, canvas.height); void start(); } };

  const sizes = new ResizeObserver(() => { resize(); if (live && textures[current]) draw(); });
  sizes.observe(host);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  window.addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("pointerleave", onLeave);

  const stage: DepthStage = {
    show(n) { wanted = n; settle(); kick(); },
    setMoving(on) { moving = on; if (on) settle(); kick(); },
    setVisible(on) {
      visible = on;
      if (on) { scroll = Math.min(1, Math.max(0, window.scrollY / Math.max(height, 1))); kick(); }
      else { cancelAnimationFrame(raf); raf = 0; }
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      sizes.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("pointerleave", onLeave);
      textures.forEach((x) => { if (x) { gl.deleteTexture(x.photo); gl.deleteTexture(x.depth); } });
      gl.deleteProgram(program);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    },
  };
  if (!build()) { stage.dispose(); return null; }
  resize();
  void start();
  return stage;
}
