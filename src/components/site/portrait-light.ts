/**
 * Relights the portrait in Path: raw WebGL, one full-screen triangle, no library.
 * The photo was taken in flat daylight. scripts/make-portrait.py gives it surface normals and a
 * matte, and the shader takes the daylight down and puts three lamps in: a warm key that follows
 * the pointer, a rim from behind and a low glow on the bricks. The edges fade to transparent, so
 * the page's own background carries on behind it.
 */
export type PortraitLight = { setMoving(on: boolean): void; setVisible(on: boolean): void; dispose(): void };

/** Where the key light rests, in the picture, 0 to 1 from the top left. portrait/still.webp is this frame. */
export const REST: [number, number] = [0.2, 0.2];
const MAX_DPR = 1.75;
const RISE_S = 2.6;

const VERT = "attribute vec2 p;varying vec2 s;void main(){s=vec2(p.x+1.,1.-p.y)*.5;gl_Position=vec4(p,0.,1.);}";
const FRAG = `precision highp float;
varying vec2 s;
uniform sampler2D photo,maps;
uniform vec2 key,pan;
uniform float up,breath;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  float near=texture2D(maps,s).b;
  vec2 uv=s+pan*mix(-.35,.65,near);
  vec3 m=texture2D(maps,uv).rgb;
  float me=smoothstep(.5,.97,m.b),core=smoothstep(.8,1.,m.b);
  vec3 c=texture2D(photo,uv).rgb;c*=c;
  float grey=dot(c,vec3(.213,.715,.072));
  vec3 n=vec3(m.rg*2.-1.,0.);n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));

  vec3 L=vec3(key-s,mix(.62,.34,me)*1.);
  float dist=length(L);L/=dist;
  float fall=1./(1.+dist*dist*mix(5.5,2.2,me));
  float dif=max(dot(n,L),0.);
  dif=mix(dif,dif*.75+.25,me*.6);
  vec3 warm=vec3(1.,.74,.5);

  vec3 wall=mix(vec3(grey),c,.72)*vec3(1.,.82,.72);
  vec3 col=wall*(.035+warm*dif*fall*1.25*up);
  float low=exp(-dot((s-vec2(.86,.74))*vec2(2.2,2.),(s-vec2(.86,.74))*vec2(2.2,2.))*2.6);
  col+=wall*vec3(1.,.42,.2)*low*.55*(.55+.45*up)*breath;

  vec3 skin=mix(vec3(grey),c,.9);
  vec3 body=skin*(.05+vec3(.05,.06,.09)+warm*dif*fall*2.7*up);
  float edge=1.-smoothstep(.0,.5,n.z*n.z);
  float side=max(dot(normalize(n.xy+1e-4),normalize(vec2(.9,-.42))),0.);
  body+=(skin*3.+.05)*vec3(1.,.5,.27)*edge*side*core*.8*breath;
  col=mix(col,body,me);

  col=col*(1.+col*.18)/(1.+col*.55);
  col=sqrt(max(col,0.));
  col+=(hash(gl_FragCoord.xy)-.5)*.018;

  vec2 q=(s-vec2(.5,.47))*vec2(1.,.96);
  float fadeWall=1.-smoothstep(.24,.5,length(q));
  float fadeMe=(1.-smoothstep(.72,.985,s.y));
  float a=mix(fadeWall*(1.-smoothstep(.7,.97,s.y)),fadeMe,me);
  gl_FragColor=vec4(clamp(col,0.,1.)*a,a);
}`;

const load = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); return i; };

/** Returns null when the browser has no usable WebGL; the still picture underneath stays as it is. */
export function createPortraitLight(host: HTMLElement, src: { photo: string; maps: string }, onLive: (live: boolean) => void): PortraitLight | null {
  const canvas = document.createElement("canvas");
  const opts: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false };
  const gl = (canvas.getContext("webgl2", opts) ?? canvas.getContext("webgl", opts)) as WebGLRenderingContext | null;
  if (!gl) return null;

  const at: Record<string, WebGLUniformLocation | null> = {};
  let images: HTMLImageElement[] = [];
  let ready = false, disposed = false, moving = true, visible = false;
  let raf = 0, last = 0, clock = 0, up = 0;
  let kx = REST[0], ky = REST[1], tx = kx, ty = ky, follow = false;

  function build(): boolean {
    if (!gl) return false;
    const program = gl.createProgram();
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
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    images.forEach((img, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
      for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
    });
    for (const name of ["photo", "maps", "key", "pan", "up", "breath"]) at[name] = gl.getUniformLocation(program, name);
    gl.uniform1i(at.photo, 0);
    gl.uniform1i(at.maps, 1);
    return true;
  }

  function draw() {
    if (!gl) return;
    gl.uniform2f(at.key, kx, ky);
    gl.uniform2f(at.pan, moving ? (0.5 - kx) * 0.012 : 0, moving ? (0.5 - ky) * 0.006 : 0);
    gl.uniform1f(at.up, up * up * (3 - 2 * up));
    gl.uniform1f(at.breath, moving ? 0.93 + 0.07 * Math.sin(clock * 0.9) : 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function tick(now: number) {
    raf = 0;
    if (!ready || !visible || document.hidden) return;
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0.016;
    last = now;
    clock += dt;
    up = moving ? Math.min(1, up + dt / RISE_S) : 1;
    // Nobody is pointing at it: the lamp swings slowly by itself.
    if (!follow) { tx = REST[0] + 0.13 * Math.sin(clock * 0.42); ty = REST[1] + 0.07 * Math.sin(clock * 0.31); }
    if (!moving) [tx, ty] = REST;
    const k = moving ? 1 - Math.exp(-dt * 4.2) : 1;
    kx += (tx - kx) * k;
    ky += (ty - ky) * k;
    draw();
    if (moving) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf && ready && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } };

  const resize = () => {
    if (!gl || !ready) return;
    const r = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    canvas.width = Math.max(1, Math.round(host.clientWidth * r));
    canvas.height = Math.max(1, Math.round(host.clientHeight * r));
    gl.viewport(0, 0, canvas.width, canvas.height);
    draw();
  };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !visible) return;
    const b = host.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
    follow = x > -1.2 && x < 1.4 && y > -0.4 && y < 1.4;
    if (follow) { tx = Math.min(1.05, Math.max(-0.05, x)); ty = Math.min(0.95, Math.max(-0.05, y)); }
  };
  const onLost = (e: Event) => { e.preventDefault(); ready = false; onLive(false); };
  const onRestored = () => { ready = build(); if (ready) { resize(); onLive(true); wake(); } };
  const sizes = new ResizeObserver(resize);

  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  window.addEventListener("pointermove", onPointer, { passive: true });
  document.addEventListener("visibilitychange", wake);

  void Promise.all([load(src.photo), load(src.maps)]).then((loaded) => {
    if (disposed) return;
    images = loaded;
    ready = build();
    if (!ready) return;
    host.append(canvas);
    sizes.observe(host);
    resize();
    onLive(true);
    wake();
  }).catch(() => { /* the still picture stays */ });

  return {
    setMoving(on) { moving = on; if (!on) follow = false; wake(); },
    setVisible(on) { visible = on; wake(); },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      sizes.disconnect();
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", wake);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    },
  };
}
