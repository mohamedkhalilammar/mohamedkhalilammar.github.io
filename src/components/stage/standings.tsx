"use client";

import { useEffect, useId, useRef, useState } from "react";
import { finalsBoard, finalsEvent, ourIndex } from "@/data/finals";
import { mountStage, type StageHandle, type StageState } from "./lifecycle";
import type { StandingsLayout, StandingsScene } from "./standings-scene";
import "./stage.css";

export interface StandingsProps {
  className?: string;
}

/** Fixed locale: the page is prerendered, so the server and the browser must agree. */
const points = (n: number) => n.toLocaleString("en-US");
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const PODIUM = 3;

/** The final scoreboard as a stage. Fills its parent's width. */
export function Standings({ className }: StandingsProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const topRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const footRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const stageRef = useRef<StageHandle<StandingsScene> | null>(null);
  const [state, setState] = useState<StageState>("idle");
  const [active, setActive] = useState(ourIndex);
  const id = useId();

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const onLayout = ({ points: p, labels }: StandingsLayout) => {
      host.parentElement?.style.setProperty("--labels", labels.toFixed(2));
      for (let i = 0; i < finalsBoard.length; i++) {
        const top = topRefs.current[i];
        const foot = footRefs.current[i];
        if (top) top.style.transform = `translate(${p[i * 4].toFixed(1)}px,${p[i * 4 + 1].toFixed(1)}px)`;
        if (foot) foot.style.transform = `translate(${p[i * 4 + 2].toFixed(1)}px,${p[i * 4 + 3].toFixed(1)}px)`;
      }
    };
    const progress = () => {
      const box = host.getBoundingClientRect();
      const view = window.innerHeight;
      // Done when the middle of the stage reaches the lower third of the window.
      return (view - box.top) / (box.height / 2 + view * 0.32);
    };
    const stage = mountStage<StandingsScene>({
      host,
      onState: setState,
      create: async (engine, canvas, motion) => {
        const scene = await engine.createStandings(canvas, motion, finalsBoard, ourIndex, onLayout);
        scene.setProgress(progress());
        return scene;
      },
    });
    stageRef.current = stage;

    const onScroll = () => {
      stage.scene?.setProgress(progress());
      stage.wake();
    };
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      stage.scene?.look((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
      stage.wake();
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

  useEffect(() => {
    stageRef.current?.scene?.setActive(active);
    stageRef.current?.wake();
  }, [active, state]);

  const pick = (e: React.PointerEvent) => {
    const box = hostRef.current?.getBoundingClientRect();
    const scene = stageRef.current?.scene;
    if (!box || !scene) return;
    const found = scene.pick(e.clientX - box.left, e.clientY - box.top);
    if (found >= 0) setActive(found);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const end = finalsBoard.length - 1;
    let next: number;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = Math.min(end, active + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = Math.max(0, active - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = end;
    else return;
    e.preventDefault();
    setActive(next);
  };

  const team = finalsBoard[active];
  const live = state === "live";
  const fallback = state === "fallback";

  const table = (
    <table className="standings-table">
      <caption className="sr">
        Final standings, {finalsEvent.name}, {finalsEvent.city}, {finalsEvent.date}
      </caption>
      <thead>
        <tr>
          <th scope="col">Rank</th>
          <th scope="col">Team</th>
          <th scope="col">Score</th>
          <th scope="col">Solves</th>
          <th scope="col">First bloods</th>
        </tr>
      </thead>
      <tbody>
        {finalsBoard.map((t, i) => (
          <tr key={t.name} data-ours={i === ourIndex || undefined}>
            <td>{t.rank}</td>
            <th scope="row">{t.name}</th>
            <td>{points(t.score)}</td>
            <td>{t.solves}</td>
            <td>{t.firstBloods}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div className={`standings${className ? ` ${className}` : ""}`} data-state={state}>
      {/* stays mounted in fallback: a lost context is retried into the same element */}
        <div
          className="standings-view"
          hidden={fallback}
          role="listbox"
          aria-label={`Final standings, ${finalsBoard.length} teams by rank`}
          aria-activedescendant={`${id}-${active}`}
          tabIndex={live ? 0 : -1}
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") setActive(ourIndex);
          }}
          onKeyDown={onKeyDown}
        >
          <div className="standings-canvas" ref={hostRef} />
          {finalsBoard.map((t, i) => (
            <div
              key={t.name}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              aria-label={`${t.rank}, ${t.name}, ${points(t.score)} points, ${plural(t.solves, "solve", "solves")}, ${plural(t.firstBloods, "first blood", "first bloods")}`}
            >
              <span
                ref={(el) => { topRefs.current[i] = el; }}
                className="st-top"
                data-podium={i < PODIUM || undefined}
                data-first={i === 0 || undefined}
                data-ours={i === ourIndex || undefined}
                data-on={i === active || undefined}
                data-near={(active >= PODIUM && i >= PODIUM && i !== active && Math.abs(i - active) <= 2) || undefined}
              >
                <span className="st-tag">
                  <b>{t.name}</b>
                  <i>{points(t.score)}</i>
                </span>
              </span>
              <span ref={(el) => { footRefs.current[i] = el; }} className="st-foot" data-ours={i === ourIndex || undefined} data-on={i === active || undefined}>
                <span>{t.rank}</span>
              </span>
            </div>
          ))}
        </div>
        <div className="standings-read" hidden={fallback}>
          <p className="st-team">
            <span className="st-rank">{team.rank}</span>
            <span className="st-name">{team.name}</span>
          </p>
          <dl>
            <div><dt>Score</dt><dd>{points(team.score)}</dd></div>
            <div><dt>Solves</dt><dd>{team.solves}</dd></div>
            <div><dt><span className="st-lamp" aria-hidden="true" />First bloods</dt><dd>{team.firstBloods}</dd></div>
          </dl>
        </div>
      {fallback ? (
        table
      ) : (
        <details className="standings-all">
          <summary>All {finalsBoard.length} teams as a table</summary>
          {table}
        </details>
      )}
    </div>
  );
}
