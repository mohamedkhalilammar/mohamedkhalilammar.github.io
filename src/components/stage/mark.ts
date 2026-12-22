/** Securinets mark redrawn as an outline from public/media/site/logo-securinets.webp, on a 1200 unit square. */
const HALF =
  "M600 335Q450 335 315 400L333 487C285 440 262 372 313 268C200 290 130 420 130 560C130 700 215 860 333 930" +
  "C285 850 228 740 245 665Q290 765 375 802Q300 722 308 655Q365 768 455 792Q370 700 383 632C420 705 480 775 600 890Z";

/** Draw the mark centred on (cx, cy), `width` wide, in the current fill colour. */
export function drawMark(ctx: CanvasRenderingContext2D, cx: number, cy: number, width: number): void {
  const half = new Path2D(HALF);
  const s = width / 940;
  ctx.save();
  ctx.translate(cx, cy);
  for (const side of [1, -1]) {
    ctx.save();
    ctx.scale(s * side, s);
    // One unit of overlap hides the seam between the mirrored halves.
    ctx.translate(-599, -599);
    ctx.fill(half);
    ctx.restore();
  }
  ctx.restore();
}
