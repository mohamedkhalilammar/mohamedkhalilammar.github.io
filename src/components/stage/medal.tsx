"use client";

import { useEffect, useId, useRef, useState } from "react";
import { mountStage, type StageHandle, type StageState } from "./lifecycle";
import type { MedalPose, MedalScene, MedalSide } from "./medal-scene";
import "./stage.css";

export interface MedalProps {
  className?: string;
}

const LABEL =
  "Silver medal on a red ribbon, 3D rendering based on the second place medal from the Securinets International CTF Finals 2026.";
const SIDE_TEXT: Record<MedalSide, string> = {
  front: "Front: the Securinets mark and 2ND PLACE.",
  back: "Back: SECURINETS INTERNATIONAL CTF FINALS, 20 DECEMBER 2026, TUNIS, MOJO-JOJO.",
};
/** A press shorter and stiller than this turns the medal over. */
const TAP_MS = 320;
const TAP_PX = 7;

/** The medal on its ribbon. Fills its parent's width; give the parent or `className` a height to override 4:5. */
export function Medal({ className }: MedalProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<StageHandle<MedalScene> | null>(null);
  const press = useRef<{ id: number; x: number; y: number; at: number; moved: boolean } | null>(null);
  const [state, setState] = useState<StageState>("idle");
  const [side, setSide] = useState<MedalSide>("front");
  const [turned, setTurned] = useState(false);
  const helpId = useId();

  useEffect(() => {
    const host = hostRef.current;
    const handle = handleRef.current;
    if (!host || !handle) return;

    const onPose = (pose: MedalPose) => {
      const r = pose.radius;
      handle.style.width = handle.style.height = `${(r * 2).toFixed(1)}px`;
      handle.style.transform = `translate(${(pose.x - r).toFixed(1)}px,${(pose.y - r).toFixed(1)}px)`;
      setSide(pose.side); // React skips the render when the side has not changed
    };
    const stage = mountStage<MedalScene>({
      host,
      onState: setState,
      create: (engine, canvas, motion, size) => engine.createMedal(canvas, motion, size, onPose),
    });
    stageRef.current = stage;

    let lastY = window.scrollY;
    let lastT = performance.now();
    const onScroll = () => {
      const now = performance.now();
      const gap = now - lastT;
      if (gap < 8) return;
      // After a pause the first event covers an unknown time; treat it as one frame.
      const speed = ((window.scrollY - lastY) / Math.min(gap, 60)) * 1000;
      lastY = window.scrollY;
      lastT = now;
      stage.scene?.scrolled(Math.max(-6000, Math.min(6000, speed)));
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      stage.scene?.look((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      stage.dispose();
      stageRef.current = null;
    };
  }, []);

  const local = (e: React.PointerEvent) => {
    const box = hostRef.current?.getBoundingClientRect();
    return { x: e.clientX - (box?.left ?? 0), y: e.clientY - (box?.top ?? 0) };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const scene = stageRef.current?.scene;
    if (!scene || press.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    const { x, y } = local(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    setTurned(true);
    press.current = { id: e.pointerId, x, y, at: e.timeStamp, moved: false };
    scene.grab(x, y);
    stageRef.current?.wake();
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    const { x, y } = local(e);
    if (Math.hypot(x - p.x, y - p.y) > TAP_PX) p.moved = true;
    stageRef.current?.scene?.drag(x, y);
    stageRef.current?.wake();
  };
  const onPointerEnd = (e: React.PointerEvent) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    press.current = null;
    const scene = stageRef.current?.scene;
    scene?.release();
    if (e.type === "pointerup" && !p.moved && e.timeStamp - p.at < TAP_MS) scene?.turnOver();
    stageRef.current?.wake();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const scene = stageRef.current?.scene;
    if (!scene || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowLeft") scene.nudge(-1, 0);
    else if (e.key === "ArrowRight") scene.nudge(1, 0);
    else if (e.key === "ArrowUp") scene.nudge(0, 1);
    else if (e.key === "ArrowDown") scene.nudge(0, -1);
    else if (e.key === "Enter" || e.key === " ") scene.turnOver();
    else return;
    e.preventDefault();
    setTurned(true);
    stageRef.current?.wake();
  };

  const live = state === "live";
  return (
    <div className={`medal${className ? ` ${className}` : ""}`} data-state={state}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
      <img
        className="medal-still"
        src="/media/site/stage/medal.webp"
        alt={live ? "" : LABEL}
        width={1200}
        height={1500}
        loading="lazy"
        draggable={false}
      />
      <div className="medal-view" ref={hostRef} />
      <div
        ref={handleRef}
        className="medal-handle"
        role="application"
        aria-roledescription="movable 3D object"
        aria-label={LABEL}
        aria-describedby={helpId}
        tabIndex={live ? 0 : -1}
        hidden={!live}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
        onKeyDown={onKeyDown}
      />
      <p className="sr" id={helpId}>Drag it, or press the arrow keys to swing it. Enter, Space or a tap turns it over.</p>
      <p className="sr" aria-live="polite">{live && turned ? SIDE_TEXT[side] : ""}</p>
    </div>
  );
}
