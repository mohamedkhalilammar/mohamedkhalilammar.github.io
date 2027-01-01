import Link from "next/link";
import { bounty } from "@/data/portfolio";
import { SectionHead } from "@/components/site/section-head";
import { FourCallers } from "@/components/site/four-callers";
import { PixelIcon } from "@/components/site/pixel-icon";
import "@/app/bounty.css";

/** Bounty: the access-control test as a scene you can play with, then what the work covers and what can be read today. */
export function Bounty({ postIds }: { postIds: Set<string> }) {
  const reads = bounty.reads.filter((r) => postIds.has(r.id));
  return (
    <section className="region" id="bounty" aria-labelledby="bounty-h">
      <SectionHead region="bounty" name="bug-hunting" id="bounty-h" title="Bug hunting" lede="How I look for security bugs in real products, and what I can share about it." />
      <div className="rv bn">
        <div data-r>
          <FourCallers method={bounty.method} invoice={<PixelIcon id="_b-doc" />}
            sprites={{ ghost: <PixelIcon id="_b-ghost" />, fake: <PixelIcon id="_b-fake" />, customer: <PixelIcon id="_b-customer" />, owner: <PixelIcon id="_b-owner" /> }} />
        </div>
        <ul className="bb bn-tiles">
          {bounty.areas.map((a) => (
            <li className="bb-item bb-tile bb-2" key={a.title} data-r>
              <div className="bb-icon"><PixelIcon id={a.icon} /></div>
              <div className="bb-text"><h3>{a.title}</h3><p>{a.text}</p></div>
            </li>
          ))}
          <li className="bb-item bb-tile bb-2" data-r>
            <div className="bb-icon"><PixelIcon id="_b-redacted" /></div>
            <div className="bb-text">
              <h3>Reports</h3>
              <p>{bounty.disclosure} <span className="sr">redacted</span><span className="redact" aria-hidden="true">XXXXXXXXXX</span>.</p>
              <p className="bn-read">Public challenges: {reads.map((r, i) => <span key={r.id}>{i > 0 && ", "}<Link href={"/writeups/" + r.id}>{r.label}</Link></span>)}</p>
            </div>
          </li>
        </ul>
      </div>
    </section>
  );
}
