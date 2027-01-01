import type { Metadata } from "next";
import { POST_GROUPS, getArticles, getPostCards, getSeries, groupCounts, groupSlug, parentId, postGroup, type PostMeta } from "@/lib/posts";
import { pixelFont } from "@/lib/pixel-font";
import { SiteBar } from "@/components/site/site-bar";
import { SiteFooter } from "@/components/site/site-footer";
import { SectionHead } from "@/components/site/section-head";
import { BlogIndex, type BlogRow } from "@/components/site/blog-index";
import { PixelIcon } from "@/components/site/pixel-icon";
import { SeriesLogo } from "@/components/site/series";

export const metadata: Metadata = {
  title: "Blog — Khalil Ammar",
  description: "CTF writeups, the challenges I built, engineering notes and the odd opinion, by Khalil Ammar.",
};

const month = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

/** What a CTF holds: its category pages when it has them, otherwise a tally of its writeups' main tag. */
function partsOf(post: PostMeta, children: PostMeta[]) {
  if (post.series) return getSeries(post.series).tracks.map((t) => ({ name: t.page.title, count: t.posts.length }));
  const names = [...new Set(children.map((c) => c.tags[0]))];
  return names.map((name) => ({ name, count: children.filter((c) => c.tags[0] === name).length })).sort((a, b) => b.count - a.count);
}

/** Phone captures fanned out on a CTF's banner. */
const BANNER_PHONES: Record<string, string[]> = {
  "securinets-friendly-ctf-2026": ["menu", "splash", "challenge-detail"].map((n) => `/media/friendly-ctf-2026/${n}.webp`),
};

function Cover({ post }: { post: PostMeta }) {
  const phones = BANNER_PHONES[post.id];
  if (phones) {
    return (
      <div className="bb-phones" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- static export */}
        {phones.map((src) => <img key={src} src={src} alt="" width={788} height={1400} loading="lazy" />)}
      </div>
    );
  }
  if (post.seriesRole === "hub" && post.competitionLogo) return <SeriesLogo src={post.competitionLogo} flag={post.competitionFlag} />;
  return <PixelIcon id={post.id} tags={post.tags} />;
}

export default function BlogPage() {
  const cards = getPostCards();
  const articles = getArticles();
  const counts = groupCounts(articles);
  // a writeup that belongs to a CTF's page is reached from that page, so only its parent is listed
  const rows: BlogRow[] = cards.filter((p) => !parentId(p)).map((p) => {
    const group = postGroup(p);
    const children = articles.filter((c) => parentId(c) === p.id);
    return {
      id: p.id, title: p.title, summary: p.summary, date: p.dateIsPlaceholder ? undefined : month(p.date), minutes: p.readingMinutes,
      group, groupSlug: groupSlug(group), tags: p.tags, cover: <Cover post={p} />,
      kicker: children.length ? `${group === "CTF writeups" ? "CTF" : group} · ${children.length} writeups` : [p.competition ?? (group === "CTF writeups" ? "CTF" : group), p.tags[0]].filter(Boolean).join(" · "),
      inside: children.length ? {
        parts: partsOf(p, children),
        posts: children.map((c) => ({ id: c.id, title: c.title, text: [c.title, c.summary, ...c.tags].join(" ") })),
      } : undefined,
    };
  });

  return (
    <>
      <SiteBar active="writing" symbol="blog" />
      <main className={"wrap sub bb-page " + pixelFont.variable} id="main-content">
        <section className="region sub-head" aria-labelledby="blog-h">
          <SectionHead as="h1" region="writing" name="blog" id="blog-h" title="Blog"
            lede={<>Writeups for challenges I solved, the {counts["Challenges I built"]} I built for Friendly CTF, engineering notes and the odd opinion. {articles.length} posts so far.</>} />
          <div className="rv"><div data-r>
            <BlogIndex rows={rows} total={articles.length} groups={POST_GROUPS.map((g) => ({ name: g, slug: groupSlug(g), count: counts[g] }))} />
          </div></div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
