import { PALETTE, PIXEL_ICONS } from "@/data/pixel-icons";

/** One path per colour, with each horizontal run of pixels drawn as a single box. */
function toPaths(rows: string[]): [string, string][] {
  const paths: Record<string, string> = {};
  rows.forEach((row, y) => {
    for (const run of row.matchAll(/([a-z])\1*/g)) paths[run[1]] = (paths[run[1]] ?? "") + `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`;
  });
  return Object.entries(paths);
}

function iconFor(id: string, tags: string[]): string {
  if (PIXEL_ICONS[id]) return id;
  const t = tags.join(" ").toLowerCase();
  if (id.endsWith("-2026")) return "_flag";
  if (t.includes("mobile")) return "_phone";
  if (t.includes("reverse")) return "_chip";
  return "_flag";
}

/** The article's own pixel icon, or a general one picked from its tags. */
export function PixelIcon({ id, tags = [] }: { id: string; tags?: string[] }) {
  return (
    <svg className="px" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true" focusable="false">
      {toPaths(PIXEL_ICONS[iconFor(id, tags)]).map(([c, d]) => <path key={c} d={d} fill={PALETTE[c]} />)}
    </svg>
  );
}
