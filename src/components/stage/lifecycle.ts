/**
 * Shared life of a WebGL stage: load three only when the stage comes near the viewport,
 * draw only while it is on screen and the tab is visible, follow the site motion switch,
 * survive a lost context, and give everything back on unmount.
 *
 * Nothing here imports three, so this file is safe in the main bundle.
 */
import { MOTION_EVENT, readMotion } from "@/lib/motion";

export type Engine = typeof import("./engine");
export type StageState = "idle" | "live" | "fallback";

export interface StageScene {
  resize(width: number, height: number, dpr: number): void;
  /** Advance by dt seconds and draw. Return true while something is still moving. */
  frame(dt: number): boolean;
  setMotion(on: boolean): void;
  dispose(): void;
}

export interface StageOptions<S extends StageScene> {
  host: HTMLElement;
  create(engine: Engine, canvas: HTMLCanvasElement, motion: boolean, size: { width: number; height: number }): Promise<S>;
  onState(state: StageState): void;
}

export interface StageHandle<S extends StageScene> {
  readonly scene: S | null;
  /** Ask for a frame. Cheap to call often. */
  wake(): void;
  dispose(): void;
}

const MAX_DPR = 1.75;
const MAX_RETRIES = 2;
/** Above this average frame time the pixel ratio steps down. */
const SLOW_FRAME_MS = 27;
const SLOW_WINDOW = 45;
const SLOW_BUDGET_MS = 1200;
/** Software rendering, in practice. */
const HOPELESS_FRAME_MS = 90;

let enginePromise: Promise<Engine> | null = null;
function loadEngine(): Promise<Engine> {
  enginePromise ??= import("./engine").catch((error: unknown) => {
    enginePromise = null; // a failed download may succeed next time
    throw error;
  });
  return enginePromise;
}

let webgl: boolean | null = null;
export function hasWebGL(): boolean {
  if (webgl !== null) return webgl;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    webgl = gl !== null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    webgl = false;
  }
  return webgl;
}

export function mountStage<S extends StageScene>({ host, create, onState }: StageOptions<S>): StageHandle<S> {
  if (!hasWebGL()) {
    onState("fallback");
    return { scene: null, wake() {}, dispose() {} };
  }

  let scene: S | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let disposed = false;
  let building = false;
  let visible = false;
  let retries = 0;
  let retryTimer = 0;
  let raf = 0;
  let last = 0;
  let quality = 1;
  let slowSum = 0;
  let slowCount = 0;
  let tooSlow = false;

  const measure = () => {
    if (!scene) return;
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (width < 2 || height < 2) return;
    scene.resize(width, height, Math.max(1, Math.min(window.devicePixelRatio || 1, MAX_DPR) * quality));
  };

  /** Drop resolution on slow machines, and if that is not enough hold still instead of stuttering. */
  const adapt = (elapsed: number) => {
    slowSum += elapsed;
    if (++slowCount < SLOW_WINDOW && slowSum < SLOW_BUDGET_MS) return;
    const average = slowSum / slowCount;
    slowSum = slowCount = 0;
    if (average <= SLOW_FRAME_MS) return;
    if (quality > 0.6) {
      quality = quality > 0.8 && average < HOPELESS_FRAME_MS ? 0.78 : 0.57;
      measure();
    } else if (average > HOPELESS_FRAME_MS && !tooSlow) {
      tooSlow = true;
      scene?.setMotion(false);
    }
  };

  const tick = (now: number) => {
    raf = 0;
    if (!scene || !visible || document.hidden) return;
    const elapsed = last ? now - last : 16;
    last = now;
    const more = scene.frame(Math.min(elapsed / 1000, 0.25));
    if (more) {
      adapt(elapsed);
      raf = requestAnimationFrame(tick);
    }
  };

  const wake = () => {
    if (raf || !scene || !visible || document.hidden) return;
    last = 0;
    slowSum = slowCount = 0;
    raf = requestAnimationFrame(tick);
  };

  const tearDown = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    canvas?.removeEventListener("webglcontextlost", onLost);
    scene?.dispose();
    canvas?.remove();
    scene = null;
    canvas = null;
  };

  function onLost(event: Event) {
    event.preventDefault();
    tearDown();
    onState("fallback");
    if (retries++ < MAX_RETRIES) retryTimer = window.setTimeout(build, 900);
  }

  async function build() {
    if (disposed || scene || building) return;
    building = true;
    const next = document.createElement("canvas");
    next.className = "stage-canvas";
    next.setAttribute("aria-hidden", "true");
    try {
      const engine = await loadEngine();
      if (disposed) return;
      const size = { width: host.clientWidth, height: host.clientHeight };
      const made = await create(engine, next, readMotion() && !tooSlow, size);
      if (disposed) {
        made.dispose();
        return;
      }
      canvas = next;
      scene = made;
      host.append(next);
      next.addEventListener("webglcontextlost", onLost);
      measure();
      scene.frame(0);
      onState("live");
      wake();
    } catch (error) {
      console.warn("Stage could not start, showing the static version.", error);
      if (!disposed) onState("fallback");
    } finally {
      building = false;
    }
  }

  const nearby = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      nearby.disconnect();
      void build();
    },
    { rootMargin: "700px 0px" },
  );
  const onScreen = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    wake();
  });
  const resizes = new ResizeObserver(() => {
    measure();
    // Setting the size clears the canvas, so draw in the same turn to avoid a blank frame.
    scene?.frame(0);
    wake();
  });
  const onMotion = () => {
    scene?.setMotion(readMotion() && !tooSlow);
    wake();
  };
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  nearby.observe(host);
  onScreen.observe(host);
  resizes.observe(host);
  document.addEventListener("visibilitychange", wake);
  window.addEventListener(MOTION_EVENT, onMotion);
  reduced.addEventListener("change", onMotion);

  return {
    get scene() {
      return scene;
    },
    wake,
    dispose() {
      disposed = true;
      window.clearTimeout(retryTimer);
      nearby.disconnect();
      onScreen.disconnect();
      resizes.disconnect();
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener(MOTION_EVENT, onMotion);
      reduced.removeEventListener("change", onMotion);
      tearDown();
    },
  };
}
