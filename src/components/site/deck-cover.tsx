import type { DeckCover as Cover } from "@/data/portfolio";
import { PixelIcon } from "@/components/site/pixel-icon";

/** Cover art for a writing card: a capture, a phone capture in a lit frame, a CTF logo, or the post's own pixel icon. */
export function DeckCover({ cover, id }: { cover: Cover; id: string }) {
  switch (cover.kind) {
    case "shot":
      // eslint-disable-next-line @next/next/no-img-element -- static export
      return <figure className="dk-cover dk-shot"><img src={cover.src} alt={cover.alt} width={cover.width} height={cover.height} loading="lazy" draggable={false} /></figure>;
    case "phone":
      // eslint-disable-next-line @next/next/no-img-element -- static export
      return <figure className="dk-cover dk-phone"><img src={cover.src} alt="" width={cover.width} height={cover.height} loading="lazy" draggable={false} /></figure>;
    case "logo":
      // eslint-disable-next-line @next/next/no-img-element -- static export
      return <figure className="dk-cover dk-logo"><img src={cover.src} alt="" loading="lazy" draggable={false} /></figure>;
    case "pixel":
      return <figure className="dk-cover dk-pixel"><PixelIcon id={id} /></figure>;
  }
}
