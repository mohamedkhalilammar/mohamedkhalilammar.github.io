"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { heroIntro, heroPhotos } from "@/data/portfolio";
import { MOTION_EVENT, readMotion } from "@/lib/motion";
import type { DepthStage } from "./hero-depth";
import "@/app/hero.css";

const ROTATE_MS = 7000;

const motionOn = () => readMotion() && !document.documentElement.classList.contains("still");
/** "46% 30%" to [0.46, 0.3] */
const toAnchor = (position: string) => position.split(" ").map((v) => parseFloat(v) / 100) as [number, number];

/**
 * Full-bleed photo backdrop that changes every 7s while motion is on. The <img> stack is the
 * page: first paint, no script, no WebGL and reduced motion all show it. When it can, the depth
 * renderer (hero-depth.ts, its own chunk) fades in on top and takes over the camera and the cuts.
 */
export function Hero() {
  const [shown, setShown] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [rest, setRest] = useState(false);
  const [mode, setMode] = useState<"" | "live" | "flat">("");
  const timer = useRef(0);
  const inView = useRef(true);
  const section = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<DepthStage | null>(null);
  const shownRef = useRef(0);

  const schedule = useCallback(() => {
    window.clearTimeout(timer.current);
    const auto = motionOn() && !document.hidden && inView.current;
    document.documentElement.classList.toggle("photos-paused", !auto);
    if (auto) timer.current = window.setTimeout(() => { setShown((n) => (n + 1) % heroPhotos.length); setCycle((c) => c + 1); }, ROTATE_MS);
  }, []);

  useEffect(() => {
    shownRef.current = shown;
    stage.current?.show(shown);
    schedule();
    return () => window.clearTimeout(timer.current);
  }, [shown, cycle, schedule]);

  // the other photos wait until the page itself has loaded
  useEffect(() => {
    const go = () => setRest(true);
    if (document.readyState === "complete") { const id = window.setTimeout(go, 0); return () => window.clearTimeout(id); }
    window.addEventListener("load", go, { once: true });
    return () => window.removeEventListener("load", go);
  }, []);

  useEffect(() => {
    let gone = false, loading = false;
    const boot = async () => {
      if (!rest || loading || stage.current || !motionOn() || !host.current) return;
      loading = true;
      const { createDepthStage } = await import("./hero-depth").catch(() => ({ createDepthStage: null }));
      const el = host.current;
      if (gone || !el) return;
      const imgs = Array.from(el.parentElement?.querySelectorAll("img") ?? []);
      const photos = heroPhotos.map((p, n) => ({ img: imgs[n], depth: p.depth, focus: p.focus, travel: p.travel, light: p.light, at: toAnchor(p.position) }));
      stage.current = createDepthStage?.(el, photos, shownRef.current, (live) => setMode(live ? "live" : "")) ?? null;
      if (!stage.current) { setMode("flat"); return; }
      stage.current.setVisible(inView.current);
      stage.current.setMoving(motionOn());
    };
    const onMotion = () => { schedule(); stage.current?.setMoving(motionOn()); void boot(); };
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === inView.current) return;
      inView.current = entry.isIntersecting;
      stage.current?.setVisible(inView.current);
      schedule();
    });
    if (section.current) io.observe(section.current);
    window.addEventListener(MOTION_EVENT, onMotion);
    document.addEventListener("visibilitychange", schedule);
    void boot();
    return () => {
      gone = true;
      io.disconnect();
      window.removeEventListener(MOTION_EVENT, onMotion);
      document.removeEventListener("visibilitychange", schedule);
      stage.current?.dispose();
      stage.current = null;
    };
  }, [rest, schedule]);

  const pick = (n: number) => { setRest(true); setShown(n); setCycle((c) => c + 1); };

  return (
    <section className="hero" id="entry" aria-labelledby="name" ref={section}>
      <div className={"hero-bg " + mode} id="herobg">
        {heroPhotos.map((p, n) => (
          // eslint-disable-next-line @next/next/no-img-element -- static export, photos are pre-sized webp
          <img key={p.src} className={n === shown ? "on" : undefined} src={n === 0 || rest ? p.src : undefined} alt={p.alt} width={p.width} height={p.height}
            style={{ objectPosition: p.position, "--light": p.light } as CSSProperties} aria-hidden={n === shown ? undefined : true} fetchPriority={n === 0 ? "high" : "low"} decoding="async" />
        ))}
        <div className="hero-gl" ref={host} aria-hidden="true" />
      </div>
      <div className="hero-copy">
        <h1 className="name" id="name" aria-label="Khalil Ammar"><span className="w"><span>Khalil</span></span> <span className="w"><span>Ammar</span></span></h1>
        <p className="aka">a.k.a. <b>fadigaa</b></p>
        <p className="role">{heroIntro}</p>
        <div className="ctas">
          <a href="#writing">Read the writeups</a>
          <a href="#contact">Get in touch</a>
        </div>
      </div>
      <div className="hero-foot">
        <div className="hero-sw" id="herosw" role="group" aria-label="Background photo">
          {heroPhotos.map((p, n) => (
            <button key={p.src + cycle} type="button" aria-label={"Photo " + (n + 1)} aria-pressed={n === shown} onClick={() => pick(n)}>
              <i /><span>{String(n + 1).padStart(2, "0")}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
