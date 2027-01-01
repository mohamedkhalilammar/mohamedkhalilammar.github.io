import Link from "next/link";
import type { CSSProperties } from "react";
import type { Post, SeriesTrack } from "@/lib/posts";
import { PixelIcon } from "@/components/site/pixel-icon";
import "@/app/series.css";

/** The event's logo as large artwork beside a hub or track title. Used as a mask, so it takes the site's colours.
    With `flag`, the host country's flag hangs behind it. */
export function SeriesLogo({ src, flag, small }: { src: string; flag?: string; small?: boolean }) {
  return (
    <div className={"se-art" + (small ? " se-art-sm" : "")} style={{ "--logo": `url(${src})` } as CSSProperties} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
      {flag && <img className="se-flag" src={flag} alt="" />}
      <div className="se-shadow"><div className="se-logo" /></div>
    </div>
  );
}

const two = (n: number) => String(n).padStart(2, "0");

/** One card per category. The card title opens the category, and each challenge opens directly. */
export function SeriesTracks({ tracks, title, compact }: { tracks: SeriesTrack[]; title?: string; compact?: boolean }) {
  return (
    <section className={"se-tracks rv" + (compact ? " se-compact" : "")} aria-label={title ?? "Categories"}>
      {title && <h2 className="se-h">{title}</h2>}
      <div className="se-grid">
        {tracks.map(({ page, posts }) => (
          <div className="se-card" key={page.id} data-r>
            <span className="kr"><PixelIcon id={page.id} tags={page.tags} /><span className="mono dim">{two(posts.length)}</span></span>
            <h3><Link href={"/writeups/" + page.id}>{page.title}</Link></h3>
            {!compact && (
              <ol>{posts.map((p) => <li key={p.id}><Link href={"/writeups/" + p.id}><PixelIcon id={p.id} tags={p.tags} />{p.title}</Link></li>)}</ol>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

/** A category's challenges, in order. */
export function TrackList({ posts }: { posts: Post[] }) {
  return (
    <ol className="bl-list se-list">
      {posts.map((p, i) => (
        <li className="bl-row" key={p.id}>
          <span className="bl-d mono">{two(i + 1)}</span>
          <PixelIcon id={p.id} tags={p.tags} />
          <div className="bl-c">
            <h2><Link href={"/writeups/" + p.id}>{p.title}</Link></h2>
            <p className="bl-s">{p.summary}</p>
          </div>
          <span className="bl-m mono">{p.readingMinutes} min<span className="go" aria-hidden="true" /></span>
        </li>
      ))}
    </ol>
  );
}
