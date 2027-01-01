import "@/app/challenge-card.css";

/** Challenge text as the CTF platform shows it. Written in a post as a ```challenge block: "key: value" lines, a blank line, then the description. */
export function ChallengeCard({ source }: { source: string }) {
  const [head, ...rest] = source.trim().split(/\n\s*\n/);
  const meta = Object.fromEntries(head.split("\n").map((l) => [l.slice(0, l.indexOf(":")).trim(), l.slice(l.indexOf(":") + 1).trim()]));
  return (
    <section className="cc" aria-label={"Challenge description: " + meta.title}>
      <p className="cc-t">{meta.title}</p>
      <p className="cc-m"><span>{meta.category}</span>by {meta.author}</p>
      {meta.solves && <p className="cc-s">{meta.solves} solves · First blood by {meta.blood}</p>}
      <div className="cc-b">
        {rest.map((p) => <p key={p}>{p.split(/`([^`]+)`/).map((t, i) => i % 2 ? <code key={i}>{t}</code> : t)}</p>)}
      </div>
      {meta.site && <p className="cc-d"><span>Challenge data</span><a href={meta.site} target="_blank" rel="noopener noreferrer">{meta.site}</a></p>}
    </section>
  );
}
