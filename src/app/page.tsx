import { featuredWriting, projects } from "@/data/portfolio";
import { POST_GROUPS, getArticles, getPostCards, groupCounts } from "@/lib/posts";
import { SiteBar } from "@/components/site/site-bar";
import { SiteFooter } from "@/components/site/site-footer";
import { Hero } from "@/components/site/hero";
import { PathGraph } from "@/components/site/path-graph";
import { RecordList } from "@/components/site/record-list";
import { Bounty } from "@/components/site/bounty";
import { SectionHead } from "@/components/site/section-head";
import { WorkBoard } from "@/components/site/work-board";
import { pixelFont } from "@/lib/pixel-font";
import "./blog-board.css";
import { WritingDeck, type DeckCard } from "@/components/site/writing-deck";
import { DeckCover } from "@/components/site/deck-cover";
import { Glyph } from "@/components/site/glyph";
import { Contact } from "@/components/site/contact";

export default function Home() {
  const posts = getPostCards();
  const articles = getArticles();
  const counts = groupCounts(articles);
  const work = [...projects].sort((a, b) => a.order - b.order);
  const cards: DeckCard[] = featuredWriting.flatMap((f) => {
    const post = posts.find((p) => p.id === f.id);
    if (!post) return [];
    return [{
      id: f.id, href: "/writeups/" + f.id, cover: <DeckCover cover={f.cover} id={f.id} />, glyph: <Glyph name={f.glyph} />,
      kicker: f.kicker, title: f.title ?? post.title, blurb: f.blurb ?? post.summary, date: post.date,
    }];
  });

  return (
    <>
      <SiteBar isHome />
      <main className={"wrap bb-steps " + pixelFont.variable} id="main-content">
        <Hero />
        <PathGraph />
        <RecordList />
        <Bounty postIds={new Set(posts.map((p) => p.id))} />
        <section className="region" id="work" aria-labelledby="work-h">
          <SectionHead region="work" id="work-h" title="Work" lede="Tools, labs and CTF challenges I built, alone or with a team." />
          <div className="rv"><WorkBoard projects={work} /></div>
        </section>
        <section className="region" id="writing" aria-labelledby="writing-h">
          <SectionHead region="writing" id="writing-h" title="Writing" lede="How I solved CTF challenges, how I made my own, and a few thoughts along the way." />
          <div className="rv">
            <WritingDeck cards={cards} total={articles.length} groups={POST_GROUPS.map((g) => ({ name: g, count: counts[g] }))} />
          </div>
        </section>
        <Contact />
      </main>
      <SiteFooter />
    </>
  );
}
