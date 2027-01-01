"use client";

import { useState } from "react";
import "@/app/case-file.css";

export type CaseImage = { src: string; alt: string; view?: string };
type Tab = { name: string; puzzle: string; solved?: string };

/** Images that share an alt text make one tab; the one titled "solved" is the marked version of the other. */
function toTabs(images: CaseImage[]): Tab[] {
  const tabs: Tab[] = [];
  for (const image of images) {
    const tab = tabs.find((t) => t.name === image.alt);
    if (!tab) tabs.push({ name: image.alt, puzzle: image.src });
    else if (image.view === "solved") tab.solved = image.src;
  }
  return tabs;
}

/** Puzzle screenshots you can try first: pick a tab, then switch from the raw puzzle to the same shot with the answer marked. */
export function CaseFile({ images }: { images: CaseImage[] }) {
  const tabs = toTabs(images);
  const [active, setActive] = useState(0);
  const [solved, setSolved] = useState(false);
  const tab = tabs[active];
  const isSolved = solved && !!tab.solved;
  const open = (i: number) => { setActive(i); setSolved(false); };

  return (
    <figure className="cf">
      <div className="cf-bar">
        <div className="cf-tabs" role="group" aria-label="Screenshots">
          {tabs.map((t, i) => <button type="button" key={t.name} aria-pressed={i === active} onClick={() => open(i)}>{t.name}</button>)}
        </div>
        {tab.solved && (
          <div className="cf-switch" role="group" aria-label="View">
            <button type="button" aria-pressed={!isSolved} onClick={() => setSolved(false)}>Puzzle</button>
            <button type="button" aria-pressed={isSolved} onClick={() => setSolved(true)}>Solved</button>
          </div>
        )}
      </div>
      <div className="cf-stage" key={tab.name}>
        <a className={"cf-shot" + (isSolved ? " is-solved" : "") + (tab.solved ? "" : " cf-single")} href={isSolved ? tab.solved : tab.puzzle} target="_blank" rel="noopener noreferrer">
          {/* eslint-disable @next/next/no-img-element -- static export */}
          <img src={tab.puzzle} alt={`${tab.name}, ${tab.solved ? "the puzzle" : "solved"}`} />
          {tab.solved && <img className="cf-over" src={tab.solved} alt={isSolved ? `${tab.name}, with the answer marked` : ""} aria-hidden={!isSolved} />}
          <span className="sr">Open full size</span>
        </a>
      </div>
    </figure>
  );
}
