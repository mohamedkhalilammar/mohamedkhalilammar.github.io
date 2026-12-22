import Link from "next/link";
import { bounty } from "@/data/portfolio";
import { SectionHead } from "@/components/site/section-head";
import { FourCallers } from "@/components/site/four-callers";
import "@/app/bounty.css";

/** Bounty: what the work is, the access-control test as something you can poke, and what can be read today. */
export function Bounty({ postIds }: { postIds: Set<string> }) {
  const reads = bounty.reads.filter((r) => postIds.has(r.id));
  return (
    <section className="region" id="bounty" aria-labelledby="bounty-h">
      <SectionHead region="bounty" id="bounty-h" title="Bounty" />
      <div className="say-text rv"><p data-r>{bounty.intro}</p></div>
      <div className="bn">
        <div className="bn-test rv">
          <h3 data-r>One request, four callers</h3>
          <p className="bn-lede" data-r>{bounty.method}</p>
          <div data-r><FourCallers /></div>
        </div>
        <div className="bn-side rv">
          <ul className="bn-areas">
            {bounty.areas.map((a) => <li key={a.title} data-r><h3>{a.title}</h3><p>{a.text}</p></li>)}
          </ul>
          <div className="bn-read" data-r>
            <h3>To read</h3>
            <ul>{reads.map((r) => <li key={r.id}><Link href={"/writeups/" + r.id}>{r.label}</Link></li>)}</ul>
            <p>{bounty.disclosure} <span className="sr">redacted</span><span className="redact" aria-hidden="true">XXXXXXXXXX</span>.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
