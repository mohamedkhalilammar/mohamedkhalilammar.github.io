"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Glyph } from "@/components/site/glyph";
import "@/app/blog-board.css";

export type BlogChild = { id: string; title: string; text: string };
export type BlogRow = {
  id: string; title: string; summary: string; date?: string; minutes: number; group: string; groupSlug: string; kicker: string; tags: string[]; cover: ReactNode;
  /** Set on a CTF with its own index page: what it holds, and the writeups you reach through it. */
  inside?: { parts: { name: string; count: number }[]; posts: BlogChild[] };
};
type Props = { rows: BlogRow[]; total: number; groups: { name: string; slug: string; count: number }[] };

const has = (text: string, q: string) => text.toLowerCase().includes(q);

/** Tile widths, in sixths, that always fill their rows: 3+3, then 4+2, then thirds. */
function spans(n: number): number[] {
  if (n === 1) return [3];
  const lead = n % 3 === 0 ? [] : n % 3 === 2 ? [3, 3] : [3, 3, 4, 2];
  return [...lead, ...Array<number>(n - lead.length).fill(2)];
}

/** `alone`: the last of an odd run, which would sit by itself once tablets go to two columns. */
type Placed = { row: BlogRow; span: number; alone?: boolean };

/** Consecutive single posts become one run, so each run can fill its own rows; a CTF gets a banner to itself. */
function layout(rows: BlogRow[]): Placed[] {
  const out: Placed[] = [];
  let run: BlogRow[] = [];
  const flush = () => { const s = spans(run.length); run.forEach((row, i) => out.push({ row, span: s[i], alone: run.length % 2 === 1 && i === run.length - 1 })); run = []; };
  rows.forEach((row) => { if (row.inside) { flush(); out.push({ row, span: 6 }); } else run.push(row); });
  flush();
  return out;
}

function Banner({ row, query }: { row: BlogRow; query: string }) {
  const inside = row.inside!;
  const hits = query ? inside.posts.filter((p) => has(p.text, query)) : [];
  return (
    <li className="bb-item bb-banner">
      <div className="bb-text">
        <p className="bb-k"><span className="k">{row.kicker}</span>{row.date && <span className="mono dim">{row.date}</span>}</p>
        <h2><Link href={"/writeups/" + row.id}>{row.title}</Link></h2>
        <p className="bb-s">{row.summary}</p>
        {hits.length > 0 ? (
          <div className="bb-hits">
            <span className="mono dim">{hits.length} {hits.length === 1 ? "match" : "matches"} inside</span>
            <ul>{hits.map((p) => <li key={p.id}><Link href={"/writeups/" + p.id}>{p.title}</Link></li>)}</ul>
          </div>
        ) : (
          <ul className="bb-parts">{inside.parts.map((p) => <li key={p.name}><b>{p.count}</b>{p.name}</li>)}</ul>
        )}
      </div>
      <div className="bb-art">{row.cover}</div>
    </li>
  );
}

function Tile({ row, span, alone }: Placed) {
  return (
    <li className={"bb-item bb-tile bb-" + span + (alone ? " bb-alone" : "")}>
      <div className="bb-icon">{row.cover}</div>
      <div className="bb-text">
        <p className="k">{row.kicker}</p>
        <h2><Link href={"/writeups/" + row.id}>{row.title}</Link></h2>
        <p className="bb-s">{row.summary}</p>
        <p className="bb-m mono"><span>{[row.date, `${row.minutes} min`].filter(Boolean).join(" · ")}</span><span className="go" aria-hidden="true" /></p>
      </div>
    </li>
  );
}

/** Tabs per group, a grep box, and the posts as a board of pixel icons. Tab and query live in the URL. */
export function BlogIndex({ rows, total, groups }: Props) {
  const [group, setGroup] = useState("all");
  const [query, setQuery] = useState("");

  // the export is static, so the URL's tab and query are applied once the page is live
  useEffect(() => {
    // read now: the effect below rewrites the URL on this same mount
    const params = new URLSearchParams(window.location.search);
    const raf = requestAnimationFrame(() => {
      const g = params.get("group");
      if (g && groups.some((x) => x.slug === g)) setGroup(g);
      setQuery(params.get("q") ?? "");
    });
    return () => cancelAnimationFrame(raf);
  }, [groups]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (group !== "all") params.set("group", group);
    if (query) params.set("q", query);
    const qs = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : ""));
  }, [group, query]);

  const q = query.trim().toLowerCase();
  const shown = useMemo(() => layout(rows.filter((r) => (group === "all" || r.groupSlug === group) &&
    (!q || has([r.title, r.summary, r.group, r.kicker, ...r.tags].join(" "), q) || r.inside?.posts.some((p) => has(p.text, q))))), [rows, group, q]);

  const active = groups.find((g) => g.slug === group);
  const isEmptyGroup = active?.count === 0;

  return (
    <div className="bl">
      <div className="bl-bar">
        <div className="bl-tabs" role="tablist" aria-label="Filter posts">
          <button role="tab" type="button" aria-selected={group === "all"} onClick={() => setGroup("all")}>All<span>{total}</span></button>
          {groups.map((g) => (
            <button role="tab" type="button" key={g.slug} aria-selected={group === g.slug} onClick={() => setGroup(g.slug)}>{g.name}<span>{g.count}</span></button>
          ))}
        </div>
        <label className="bl-grep">
          <span className="mono" aria-hidden="true">grep -i</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="frida, coupon, strcmp…" aria-label="Search posts" />
        </label>
      </div>

      {isEmptyGroup ? (
        <div className="bl-empty">
          <Glyph name="lock" />
          <h2>Nothing disclosed yet.</h2>
          <p>Findings go up here once they are fixed and disclosure is allowed. The affected company always stays <span className="redact" aria-label="redacted">XXXXXXXXXX</span>.</p>
        </div>
      ) : shown.length === 0 ? (
        <div className="bl-empty">
          <Glyph name="doc" />
          <h2>No match.</h2>
          <p>Nothing in {active ? active.name.toLowerCase() : "the blog"} mentions &ldquo;{query}&rdquo;. <button type="button" className="bl-clear" onClick={() => { setQuery(""); setGroup("all"); }}>Clear the filter</button></p>
        </div>
      ) : (
        <ol className="bb">
          {shown.map(({ row, span, alone }) => row.inside ? <Banner key={row.id} row={row} query={q} /> : <Tile key={row.id} row={row} span={span} alone={alone} />)}
        </ol>
      )}
    </div>
  );
}
