"use client";

import { useState } from "react";

type Caller = { who: string; session: boolean; owner: boolean };

const CALLERS: Caller[] = [
  { who: "No session", session: false, owner: false },
  { who: "Made-up token", session: false, owner: false },
  { who: "Another customer", session: true, owner: false },
  { who: "The owner", session: true, owner: true },
];

type Stop = "session" | "owner" | "through";

function stopsAt(c: Caller, checksSession: boolean, checksOwner: boolean): Stop {
  if (checksSession && !c.session) return "session";
  if (checksOwner && !c.owner) return "owner";
  return "through";
}

const ANSWER: Record<Stop, string> = { session: "401", owner: "403", through: "200" };

function verdict(leaks: Caller[]): string {
  if (leaks.length === 0) return "Only the owner gets the invoice. Nothing to report.";
  if (leaks.length === 1) return "Another customer reads the invoice. The server knows who is asking and never compares it with whose invoice it is.";
  return "Anyone can read the invoice, with or without an account.";
}

/** One request sent as four callers. Switching the server's two checks shows which answers should not have come back. */
export function FourCallers() {
  const [checksSession, setSession] = useState(true);
  const [checksOwner, setOwner] = useState(false);
  const rows = CALLERS.map((c) => ({ ...c, stop: stopsAt(c, checksSession, checksOwner) }));
  const leaks = rows.filter((r) => r.stop === "through" && !r.owner);

  return (
    <div className="fc">
      <div className="fc-top">
        <p className="fc-req mono">GET /invoices/1042</p>
        <div className="fc-sw">
          <button type="button" role="switch" aria-checked={checksSession} onClick={() => setSession((v) => !v)}><i />checks the session</button>
          <button type="button" role="switch" aria-checked={checksOwner} onClick={() => setOwner((v) => !v)}><i />checks the owner</button>
        </div>
      </div>
      <ul className="fc-rows">
        {rows.map((r) => (
          <li key={r.who} data-stop={r.stop} data-leak={r.stop === "through" && !r.owner ? "" : undefined}>
            <span className="fc-who">{r.who}</span>
            <span className="fc-lane" aria-hidden="true"><i className="fc-beam" /><i className="fc-gate s" data-on={checksSession || undefined} /><i className="fc-gate o" data-on={checksOwner || undefined} /></span>
            <span className="fc-code mono">{ANSWER[r.stop]}</span>
          </li>
        ))}
      </ul>
      <p className="fc-verdict" aria-live="polite">{verdict(leaks)}</p>
      <p className="fc-note">An illustration of the method. The endpoint is invented.</p>
    </div>
  );
}
