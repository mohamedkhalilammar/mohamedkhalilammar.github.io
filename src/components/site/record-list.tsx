import Link from "next/link";
import { cybermazeResult, finalsResult, record, recordPhotos } from "@/data/portfolio";
import { SectionHead } from "@/components/site/section-head";
import { Medal } from "@/components/stage/medal";
import { Standings } from "@/components/stage/standings";
import "@/app/record.css";

type Photo = { src: string; alt: string; width: number; height: number };

function ResultPhoto({ photo }: { photo: Photo }) {
  return (
    <div className="fin-photo">
      {/* eslint-disable-next-line @next/next/no-img-element -- static export, both sizes are pre-made */}
      <img src={photo.src} srcSet={`${photo.src.replace(".webp", "-sm.webp")} 760w, ${photo.src} ${photo.width}w`} sizes="(max-width: 900px) 100vw, 62vw"
        alt={photo.alt} width={photo.width} height={photo.height} loading="lazy" />
    </div>
  );
}

/** Record: the finals as a full-bleed scene (photo, medal, final board), CyberMaze mirrored, then the older results. */
export function RecordList() {
  const f = finalsResult;
  const c = cybermazeResult;
  return (
    <section className="region" id="record" aria-labelledby="record-h">
      <SectionHead region="record" id="record-h" title="Record" lede="Competition results, most of them team efforts." />

      <article className="fin" aria-labelledby="fin-h">
        <ResultPhoto photo={f.photo} />
        <Medal className="fin-medal" />
        <div className="fin-copy rv">
          <p className="fin-rank" data-r><span className="sr">Second place</span><span aria-hidden="true">{f.rank}<sup>{f.sup}</sup></span></p>
          <h3 id="fin-h" data-r>{f.title}</h3>
          <p className="fin-when" data-r>{f.when}</p>
          <p className="fin-text" data-r>{f.text}</p>
          <dl className="fin-facts" data-r>
            {f.facts.map((x) => <div key={x.k}><dt>{x.k}</dt><dd>{x.v}</dd></div>)}
          </dl>
        </div>
      </article>
      <Standings className="fin-board" />

      <article className="fin flip" aria-labelledby="cmz-h">
        <ResultPhoto photo={c.photo} />
        <div className="fin-copy rv">
          <p className="fin-rank" data-r><span className="sr">Third place</span><span aria-hidden="true">{c.rank}<sup>{c.sup}</sup></span></p>
          <h3 id="cmz-h" data-r>{c.title}</h3>
          <p className="fin-when" data-r>{c.when}</p>
          <p className="fin-text" data-r>{c.text}</p>
          <p className="fin-link" data-r><Link href={c.link.href}>{c.link.label}</Link></p>
        </div>
      </article>

      <div className="rec">
        <div className="rphotos rv">
          {recordPhotos.map((p) => (
            <figure className="rphoto" data-r="clip" key={p.src}>
              {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
              <img src={p.src} alt={p.alt} width={p.width} height={p.height} loading="lazy" />
              <figcaption>{p.caption}</figcaption>
            </figure>
          ))}
        </div>
        <ol className="rlist rv" aria-label="Earlier results">
          {record.map((r) => (
            <li className="ri" data-r key={r.title}>
              <span className="big" aria-label={r.label}>{r.small && <small>{r.small}</small>}{r.rank}{r.sup && <sup>{r.sup}</sup>}</span>
              <div><h3>{r.title}</h3><p>{r.text}{r.link && <> <Link href={r.link.href}>{r.link.label}</Link></>}</p></div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
