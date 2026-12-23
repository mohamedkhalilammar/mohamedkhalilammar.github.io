"use client";

import { useId, useState } from "react";
import { Standings } from "@/components/stage/standings";
import { finalsBoard } from "@/data/finals";

/** The finals scoreboard, closed until asked for. The 3D stage only loads once it is open. */
export function BoardToggle() {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="fin-more">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        {open ? "Hide the scoreboard" : `See the full scoreboard, ${finalsBoard.length} teams`}
      </button>
      <div id={id} hidden={!open}>{open && <Standings className="fin-board" />}</div>
    </div>
  );
}
