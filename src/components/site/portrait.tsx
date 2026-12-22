"use client";

import { useEffect, useRef, useState } from "react";
import { portrait } from "@/data/portfolio";
import { MOTION_EVENT, readMotion } from "@/lib/motion";
import type { PortraitLight } from "./portrait-light";

const motionOn = () => readMotion() && !document.documentElement.classList.contains("still");

/** Khalil, lit by a lamp that follows the pointer. The <img> is the same picture at rest, for no script and no WebGL. */
export function Portrait() {
  const host = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let light: PortraitLight | null = null, gone = false, booted = false, seen = false;
    const boot = async () => {
      if (booted) return;
      booted = true;
      const mod = await import("./portrait-light").catch(() => null);
      if (gone || !mod) return;
      light = mod.createPortraitLight(el, portrait, setLive);
      light?.setMoving(motionOn());
      light?.setVisible(seen);
    };
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); void boot(); } }, { rootMargin: "600px 0px" });
    const onScreen = new IntersectionObserver(([e]) => { seen = e.isIntersecting; light?.setVisible(seen); }, { threshold: 0.15 });
    const onMotion = () => light?.setMoving(motionOn());
    near.observe(el);
    onScreen.observe(el);
    window.addEventListener(MOTION_EVENT, onMotion);
    return () => {
      gone = true;
      near.disconnect();
      onScreen.disconnect();
      window.removeEventListener(MOTION_EVENT, onMotion);
      light?.dispose();
    };
  }, []);

  return (
    <div className={"path-me" + (live ? " live" : "")} ref={host}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static export, pre-sized webp */}
      <img src={portrait.still} alt={portrait.alt} width={portrait.width} height={portrait.height} loading="lazy" />
    </div>
  );
}
