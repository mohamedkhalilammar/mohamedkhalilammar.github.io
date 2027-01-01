import Link from "next/link";
import type { Project } from "@/data/portfolio";
import { HoneypotDiagram } from "@/components/site/honeypot-diagram";
import { PixelIcon } from "@/components/site/pixel-icon";

/** Work: the first project as a banner with its diagram, the rest as tiles. Every tile opens the project page. */
export function WorkBoard({ projects }: { projects: Project[] }) {
  // a last row of one or two tiles stretches to fill the three columns
  const leftover = (projects.length - 1) % 3;
  const span = (i: number) => (i < projects.length - leftover ? "bb-2" : leftover === 2 ? "bb-3" : "wb-full");
  return (
    <ul className="bb wb">
      {projects.map((p, i) => i === 0 ? (
        <li className="bb-item bb-banner" key={p.slug} data-r>
          <div className="bb-text">
            <p className="k">{p.meta}</p>
            <h3><Link href={"/project/" + p.slug}>{p.title}</Link></h3>
            <p className="bb-s">{p.blurb}</p>
            <p className="bb-m"><span>{p.stack.slice(0, 4).join(" · ")}</span></p>
          </div>
          <div className="bb-art wb-art">{p.diagram === "honeypot" ? <HoneypotDiagram /> : <PixelIcon id={p.slug} />}</div>
        </li>
      ) : (
        <li className={"bb-item bb-tile " + span(i)} key={p.slug} data-r>
          <div className="bb-icon"><PixelIcon id={p.slug} /></div>
          <div className="bb-text">
            <p className="k">{p.meta}</p>
            <h3><Link href={"/project/" + p.slug}>{p.title}</Link></h3>
            <p className="bb-s">{p.blurb}</p>
            <p className="bb-m"><span>{p.stack.slice(0, 3).join(" · ")}</span></p>
          </div>
        </li>
      ))}
    </ul>
  );
}
